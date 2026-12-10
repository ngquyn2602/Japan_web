import crypto from "node:crypto";
import {
  generateOtpCode,
  generateSalt,
  generateSessionToken,
  hashOtp,
  hashSessionToken,
  isValidEmail,
  normalizeEmail,
  verifyOtpHash,
} from "./crypto";
import { sendOtpEmail } from "./mailer";
import { withStoreLock } from "./store";
import {
  LEGACY_SURVEY_GOAL_MAP,
  SURVEY_GOALS,
  SURVEY_LEVELS,
  type SurveyGoal,
  type SurveyLevel,
  type UserRecord,
  type UserRole,
} from "./types";

export function resolveUserRole(email: string): UserRole {
  const normalized = normalizeEmail(email);
  const configured = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (configured.includes(normalized)) return "admin";
  if (
    process.env.NODE_ENV !== "production" &&
    (normalized === "admin@kotoba.vn" || normalized === "admin@example.test")
  ) {
    return "admin";
  }
  return "learner";
}

export function normalizeSurveyGoals(rawGoals: unknown): SurveyGoal[] {
  if (!Array.isArray(rawGoals)) return [];
  const allowedGoals = new Set<string>(SURVEY_GOALS);
  const cleaned: SurveyGoal[] = [];
  for (const item of rawGoals) {
    if (typeof item !== "string") continue;
    const mapped = LEGACY_SURVEY_GOAL_MAP[item] ?? item;
    if (allowedGoals.has(mapped) && !cleaned.includes(mapped as SurveyGoal)) {
      cleaned.push(mapped as SurveyGoal);
    }
  }
  return cleaned;
}

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 45 * 1000;
export const EMAIL_WINDOW_MS = 15 * 60 * 1000;
export const EMAIL_MAX_PER_WINDOW = 5;
export const IP_WINDOW_MS = 15 * 60 * 1000;
export const IP_MAX_PER_WINDOW = 10;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function getDevDemoOtpCode(): string | null {
  if (
    process.env.NODE_ENV?.trim().toLowerCase() === "production" ||
    process.env.ENV?.trim().toLowerCase() === "production"
  ) {
    return null;
  }
  const raw = process.env.DEMO_OTP_CODE?.trim();
  if (!raw || !/^\d{6}$/.test(raw)) return null;
  return raw;
}

export interface ServiceFailure {
  ok: false;
  status: number;
  error: string;
  retryAfterSeconds?: number;
}

export type RequestOtpResult = { ok: true } | ServiceFailure;

export type VerifyOtpResult =
  | {
      ok: true;
      isNew: boolean;
      sessionToken: string;
      user: UserRecord;
    }
  | ServiceFailure;

export type SaveSurveyResult =
  | {
      ok: true;
      profile: {
        email: string;
        goals: SurveyGoal[];
        level: SurveyLevel;
        onboardingCompleted: boolean;
      };
    }
  | ServiceFailure;

export async function requestOtp({
  email: rawEmail,
  ip,
}: {
  email: string;
  ip: string;
}): Promise<RequestOtpResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return {
      ok: false,
      status: 400,
      error:
        "Email chưa đúng định dạng. Vui lòng nhập địa chỉ email hợp lệ (ví dụ: ten@gmail.com).",
    };
  }

  const now = Date.now();
  const normalizedIp = ip.trim() || "127.0.0.1";
  const otpCode = generateOtpCode();
  const salt = generateSalt();
  const codeHash = hashOtp(email, otpCode, salt);

  const prep = await withStoreLock<{
    allowed: boolean;
    failure?: ServiceFailure;
    challengeId?: string;
  }>((store) => {
    const emailHistory = (store.rateLimits.emailRequests[email] ?? []).filter(
      (ts) => now - ts < EMAIL_WINDOW_MS,
    );
    const lastEmailRequest = emailHistory[emailHistory.length - 1];
    if (lastEmailRequest !== undefined) {
      const elapsed = now - lastEmailRequest;
      if (elapsed < RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        return {
          result: {
            allowed: false,
            failure: {
              ok: false,
              status: 429,
              retryAfterSeconds: waitSeconds,
              error: `Bạn vừa yêu cầu mã gần đây. Vui lòng đợi ${waitSeconds} giây rồi bấm "Gửi lại mã".`,
            },
          },
        };
      }
    }

    if (emailHistory.length >= EMAIL_MAX_PER_WINDOW) {
      const oldest = emailHistory[0];
      const waitSeconds = Math.max(
        1,
        Math.ceil((EMAIL_WINDOW_MS - (now - oldest)) / 1000),
      );
      return {
        result: {
          allowed: false,
          failure: {
            ok: false,
            status: 429,
            retryAfterSeconds: waitSeconds,
            error:
              "Email này đã nhận quá nhiều mã trong 15 phút qua. Vui lòng đợi ít phút hoặc dùng email khác.",
          },
        },
      };
    }

    const ipHistory = (store.rateLimits.ipRequests[normalizedIp] ?? []).filter(
      (ts) => now - ts < IP_WINDOW_MS,
    );
    if (ipHistory.length >= IP_MAX_PER_WINDOW) {
      const oldest = ipHistory[0];
      const waitSeconds = Math.max(
        1,
        Math.ceil((IP_WINDOW_MS - (now - oldest)) / 1000),
      );
      return {
        result: {
          allowed: false,
          failure: {
            ok: false,
            status: 429,
            retryAfterSeconds: waitSeconds,
            error:
              "Thiết bị hoặc mạng của bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.",
          },
        },
      };
    }

    // Invalidate any previous unconsumed OTP for this email.
    for (const challenge of store.challenges) {
      if (challenge.email === email && challenge.consumedAt === null) {
        challenge.consumedAt = now;
      }
    }

    const challengeId = crypto.randomUUID();
    store.challenges.push({
      id: challengeId,
      email,
      salt,
      codeHash,
      attempts: 0,
      createdAt: now,
      expiresAt: now + OTP_TTL_MS,
      consumedAt: null,
    });

    store.rateLimits.emailRequests[email] = [...emailHistory, now];
    store.rateLimits.ipRequests[normalizedIp] = [...ipHistory, now];

    return {
      result: { allowed: true, challengeId },
      mutate: true,
    };
  });

  if (!prep.allowed) {
    return prep.failure!;
  }

  try {
    await sendOtpEmail(email, otpCode);
    return { ok: true };
  } catch (error) {
    // Roll back unconsumed challenge if email provider fails so the user can retry cleanly.
    await withStoreLock((store) => {
      const challenge = store.challenges.find((item) => item.id === prep.challengeId);
      if (challenge && challenge.consumedAt === null) {
        challenge.consumedAt = Date.now();
      }
      return { result: null, mutate: true };
    });

    console.error("[Kotoba Auth] Failed to send OTP email:", error);
    return {
      ok: false,
      status: 502,
      error:
        "Không thể gửi email chứa mã xác nhận lúc này. Vui lòng kiểm tra địa chỉ email hoặc thử lại sau vài phút.",
    };
  }
}

export async function verifyOtpAndCreateSession({
  email: rawEmail,
  code: rawCode,
}: {
  email: string;
  code: string;
}): Promise<VerifyOtpResult> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return {
      ok: false,
      status: 400,
      error:
        "Email chưa đúng định dạng. Vui lòng quay lại và nhập đúng địa chỉ email.",
    };
  }

  const code = rawCode.trim();
  if (!/^\d{6}$/.test(code)) {
    return {
      ok: false,
      status: 400,
      error: "Mã OTP phải gồm đúng 6 chữ số. Vui lòng kiểm tra và nhập đủ 6 ô.",
    };
  }

  const now = Date.now();

  return withStoreLock<VerifyOtpResult>((store) => {
    let challenge: (typeof store.challenges)[number] | undefined;
    for (let i = store.challenges.length - 1; i >= 0; i -= 1) {
      const candidate = store.challenges[i];
      if (candidate.email === email && candidate.consumedAt === null) {
        challenge = candidate;
        break;
      }
    }

    if (!challenge) {
      return {
        result: {
          ok: false,
          status: 400,
          error:
            "Mã xác nhận không tồn tại hoặc đã được sử dụng. Vui lòng bấm \"Gửi lại mã\" để nhận mã mới.",
        },
      };
    }

    if (now > challenge.expiresAt) {
      challenge.consumedAt = now;
      return {
        result: {
          ok: false,
          status: 400,
          error:
            "Mã xác nhận đã hết hạn sau 5 phút. Vui lòng bấm \"Gửi lại mã\" để nhận mã mới.",
        },
        mutate: true,
      };
    }

    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      challenge.consumedAt = now;
      return {
        result: {
          ok: false,
          status: 429,
          error:
            "Bạn đã nhập sai quá 5 lần cho mã này. Vui lòng bấm \"Gửi lại mã\" để lấy mã mới.",
        },
        mutate: true,
      };
    }

    const demoCode = getDevDemoOtpCode();
    const matched =
      verifyOtpHash(email, code, challenge.salt, challenge.codeHash) ||
      (demoCode !== null && email === "demo@kotoba.vn" && code === demoCode);
    if (!matched) {
      challenge.attempts += 1;
      const remaining = OTP_MAX_ATTEMPTS - challenge.attempts;
      if (remaining <= 0) {
        challenge.consumedAt = now;
        return {
          result: {
            ok: false,
            status: 429,
            error:
              "Mã xác nhận không đúng và bạn đã hết 5 lần thử. Vui lòng bấm \"Gửi lại mã\" để nhận mã mới.",
          },
          mutate: true,
        };
      }

      return {
        result: {
          ok: false,
          status: 400,
          error: `Mã xác nhận chưa đúng. Vui lòng kiểm tra lại email (còn ${remaining} lần thử).`,
        },
        mutate: true,
      };
    }

    challenge.consumedAt = now;

    const existingUser = store.users[email];
    const isDemoAccount = demoCode !== null && email === "demo@kotoba.vn";

    const user: UserRecord = existingUser ?? {
      id: crypto.randomUUID(),
      email,
      displayName: email.split("@")[0] ?? "Học viên",
      goals: isDemoAccount ? ["Thi JLPT", "Đọc báo/xem anime"] : [],
      level: isDemoAccount ? "N3" : null,
      dailyGoalMinutes: 20,
      showFurigana: true,
      emailReminders: false,
      role: resolveUserRole(email),
      onboardingCompleted: isDemoAccount,
      createdAt: now,
      updatedAt: now,
    };
    user.role = resolveUserRole(email);
    const isNew = !user.onboardingCompleted;
    user.updatedAt = now;
    store.users[email] = user;

    const sessionToken = generateSessionToken();
    const tokenHash = hashSessionToken(sessionToken);
    store.sessions[tokenHash] = {
      id: crypto.randomUUID(),
      tokenHash,
      userId: user.id,
      email: user.email,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };

    return {
      result: {
        ok: true,
        isNew,
        sessionToken,
        user,
      },
      mutate: true,
    };
  });
}

export async function getUserBySessionToken(
  token: string | undefined,
): Promise<UserRecord | null> {
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const now = Date.now();

  return withStoreLock<UserRecord | null>((store) => {
    const session = store.sessions[tokenHash];
    if (!session) return { result: null };
    if (session.expiresAt <= now) {
      delete store.sessions[tokenHash];
      return { result: null, mutate: true };
    }
    const user = store.users[session.email] ?? null;
    if (!user) return { result: null };
    return {
      result: {
        ...user,
        goals: normalizeSurveyGoals(user.goals),
        dailyGoalMinutes: user.dailyGoalMinutes ?? 20,
        showFurigana: user.showFurigana ?? true,
        emailReminders: user.emailReminders ?? false,
        role: resolveUserRole(user.email),
      },
    };
  });
}

export async function revokeSessionToken(token: string | undefined): Promise<void> {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  await withStoreLock((store) => {
    if (store.sessions[tokenHash]) {
      delete store.sessions[tokenHash];
      return { result: null, mutate: true };
    }
    return { result: null };
  });
}

export async function saveUserSurvey(
  token: string | undefined,
  {
    goals,
    level,
  }: {
    goals: unknown;
    level: unknown;
  },
): Promise<SaveSurveyResult> {
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  const cleanGoals = normalizeSurveyGoals(goals);

  if (cleanGoals.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Vui lòng chọn ít nhất một mục tiêu học tập trước khi tiếp tục.",
    };
  }

  const allowedLevels = new Set<string>(SURVEY_LEVELS);
  if (typeof level !== "string" || !allowedLevels.has(level)) {
    return {
      ok: false,
      status: 400,
      error:
        "Vui lòng chọn trình độ tiếng Nhật hiện tại của bạn (từ Mới bắt đầu đến N1).",
    };
  }
  const cleanLevel = level as SurveyLevel;

  const tokenHash = hashSessionToken(token);
  const now = Date.now();

  return withStoreLock<SaveSurveyResult>((store) => {
    const session = store.sessions[tokenHash];
    if (!session || session.expiresAt <= now) {
      if (session) delete store.sessions[tokenHash];
      return {
        result: {
          ok: false,
          status: 401,
          error:
            "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại bằng email để lưu khảo sát.",
        },
        mutate: Boolean(session),
      };
    }

    const user = store.users[session.email];
    if (!user) {
      return {
        result: {
          ok: false,
          status: 401,
          error: "Không tìm thấy tài khoản cho phiên hiện tại. Vui lòng đăng nhập lại.",
        },
      };
    }

    user.goals = cleanGoals;
    user.level = cleanLevel;
    user.dailyGoalMinutes = user.dailyGoalMinutes ?? 20;
    user.showFurigana = user.showFurigana ?? true;
    user.emailReminders = user.emailReminders ?? false;
    user.role = resolveUserRole(user.email);
    user.onboardingCompleted = true;
    user.updatedAt = now;

    return {
      result: {
        ok: true,
        profile: {
          email: user.email,
          goals: user.goals,
          level: cleanLevel,
          onboardingCompleted: true,
        },
      },
      mutate: true,
    };
  });
}

export type UpdateSettingsResult =
  | { ok: true; user: UserRecord }
  | ServiceFailure;

export async function updateUserSettings(
  token: string | undefined,
  patch: {
    displayName?: unknown;
    goals?: unknown;
    level?: unknown;
    dailyGoalMinutes?: unknown;
    showFurigana?: unknown;
    emailReminders?: unknown;
  },
): Promise<UpdateSettingsResult> {
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const allowedLevels = new Set<string>(SURVEY_LEVELS);

  return withStoreLock<UpdateSettingsResult>((store) => {
    const session = store.sessions[tokenHash];
    if (!session || session.expiresAt <= now) {
      if (session) delete store.sessions[tokenHash];
      return {
        result: {
          ok: false,
          status: 401,
          error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
        },
        mutate: Boolean(session),
      };
    }

    const user = store.users[session.email];
    if (!user) {
      return {
        result: {
          ok: false,
          status: 401,
          error: "Không tìm thấy tài khoản hiện tại. Vui lòng đăng nhập lại.",
        },
      };
    }

    if (patch.displayName !== undefined) {
      if (typeof patch.displayName !== "string" || patch.displayName.trim().length > 60) {
        return {
          result: {
            ok: false,
            status: 400,
            error: "Tên hiển thị không hợp lệ (tối đa 60 ký tự).",
          },
        };
      }
      user.displayName = patch.displayName.trim() || user.email.split("@")[0] || "Học viên";
    }

    if (patch.goals !== undefined) {
      const cleanGoals = normalizeSurveyGoals(patch.goals);
      if (cleanGoals.length === 0) {
        return {
          result: {
            ok: false,
            status: 400,
            error: "Vui lòng giữ ít nhất 1 mục tiêu học tập.",
          },
        };
      }
      user.goals = cleanGoals;
    }

    if (patch.level !== undefined) {
      if (typeof patch.level !== "string" || !allowedLevels.has(patch.level)) {
        return {
          result: {
            ok: false,
            status: 400,
            error: "Trình độ không hợp lệ. Vui lòng chọn từ Mới bắt đầu đến N1.",
          },
        };
      }
      user.level = patch.level as SurveyLevel;
    }

    if (patch.dailyGoalMinutes !== undefined) {
      const minutes = Number(patch.dailyGoalMinutes);
      if (!Number.isFinite(minutes) || minutes < 5 || minutes > 240) {
        return {
          result: {
            ok: false,
            status: 400,
            error: "Mục tiêu học mỗi ngày phải từ 5 đến 240 phút.",
          },
        };
      }
      user.dailyGoalMinutes = Math.round(minutes);
    }

    if (patch.showFurigana !== undefined) {
      user.showFurigana = Boolean(patch.showFurigana);
    }

    if (patch.emailReminders !== undefined) {
      user.emailReminders = Boolean(patch.emailReminders);
    }

    user.role = resolveUserRole(user.email);
    user.updatedAt = now;

    return {
      result: {
        ok: true,
        user: {
          ...user,
          goals: normalizeSurveyGoals(user.goals),
          dailyGoalMinutes: user.dailyGoalMinutes ?? 20,
          showFurigana: user.showFurigana ?? true,
          emailReminders: user.emailReminders ?? false,
          role: resolveUserRole(user.email),
        },
      },
      mutate: true,
    };
  });
}

export async function deleteUserAccount(
  token: string | undefined,
): Promise<{ ok: true; userId: string } | ServiceFailure> {
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Phiên đăng nhập chưa hợp lệ. Vui lòng đăng nhập lại.",
    };
  }

  const tokenHash = hashSessionToken(token);
  const now = Date.now();

  return withStoreLock<{ ok: true; userId: string } | ServiceFailure>((store) => {
    const session = store.sessions[tokenHash];
    if (!session || session.expiresAt <= now) {
      if (session) delete store.sessions[tokenHash];
      return {
        result: {
          ok: false,
          status: 401,
          error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
        },
        mutate: Boolean(session),
      };
    }

    const email = session.email;
    const userId = session.userId;
    delete store.users[email];

    for (const [key, item] of Object.entries(store.sessions)) {
      if (item.email === email || item.userId === userId) {
        delete store.sessions[key];
      }
    }

    return {
      result: { ok: true, userId },
      mutate: true,
    };
  });
}

export async function countRegisteredUsers(): Promise<number> {
  return withStoreLock<number>((store) => ({
    result: Object.keys(store.users).length,
  }));
}
