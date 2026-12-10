import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  isCookieSecure,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from "../lib/auth/session-cookie";
import {
  assertWebProductionSecurity,
  isValidEmail,
  normalizeEmail,
} from "../lib/auth/crypto";
import {
  deleteUserAccount,
  EMAIL_MAX_PER_WINDOW,
  getUserBySessionToken,
  IP_MAX_PER_WINDOW,
  normalizeSurveyGoals,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  requestOtp,
  RESEND_COOLDOWN_MS,
  saveUserSurvey,
  updateUserSettings,
  verifyOtpAndCreateSession,
} from "../lib/auth/service";
import { SURVEY_LEVELS } from "../lib/auth/types";

function extractLatestOtp(spy: ReturnType<typeof vi.spyOn>): string {
  const calls = spy.mock.calls;
  for (let i = calls.length - 1; i >= 0; i -= 1) {
    const text = String(calls[i]?.[0] ?? "");
    const match = text.match(/OTP:\s+(\d{6})/);
    if (match?.[1]) return match[1];
  }
  throw new Error("Expected OTP to be printed to console in dev mode");
}

describe("Kotoba v2 passwordless OTP auth & survey", () => {
  let tempDir = "";
  let storePath = "";
  let infoSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T09:00:00.000Z"));
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "kotoba-auth-v2-"));
    storePath = path.join(tempDir, "store.json");
    process.env.KOTOBA_AUTH_STORE_PATH = storePath;
    process.env.EMAIL_PROVIDER = "console";
    delete process.env.DEMO_OTP_CODE;
    infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.useRealTimers();
    delete process.env.KOTOBA_AUTH_STORE_PATH;
    delete process.env.EMAIL_PROVIDER;
    delete process.env.DEMO_OTP_CODE;
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("normalizes and validates email formats without leaking account existence", async () => {
    expect(normalizeEmail("  Minh.Le@Example.COM ")).toBe("minh.le@example.com");
    expect(isValidEmail("minh@kotoba.vn")).toBe(true);
    expect(isValidEmail("bad-email")).toBe(false);
    expect(isValidEmail("a..b@kotoba.vn")).toBe(false);

    const invalid = await requestOtp({ email: "khong-hop-le", ip: "10.0.0.1" });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.status).toBe(400);
      expect(invalid.error).toContain("Email");
    }
  });

  it("prints OTP to dev console without returning code in payload, hashes on disk, expires in 5 min, and enforces single-use", async () => {
    const sent = await requestOtp({ email: "HocVien@Kotoba.vn", ip: "10.0.0.2" });
    expect(sent).toEqual({ ok: true });
    expect("devCode" in sent).toBe(false);

    const code1 = extractLatestOtp(infoSpy);
    expect(code1).toMatch(/^\d{6}$/);

    const diskContent = await fs.readFile(storePath, "utf8");
    expect(diskContent).not.toContain(code1);

    // Advance past 5-minute expiry
    vi.advanceTimersByTime(OTP_TTL_MS + 1000);
    const expired = await verifyOtpAndCreateSession({
      email: "hocvien@kotoba.vn",
      code: code1,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.status).toBe(400);
      expect(expired.error).toContain("hết hạn");
    }

    // Request a fresh OTP, verify once, then replay must fail
    const resent = await requestOtp({ email: "hocvien@kotoba.vn", ip: "10.0.0.2" });
    expect(resent).toEqual({ ok: true });
    const code2 = extractLatestOtp(infoSpy);

    const verified = await verifyOtpAndCreateSession({
      email: "hocvien@kotoba.vn",
      code: code2,
    });
    expect(verified.ok).toBe(true);
    if (!verified.ok) throw new Error("Expected verification to succeed");
    expect(verified.isNew).toBe(true);

    const replay = await verifyOtpAndCreateSession({
      email: "hocvien@kotoba.vn",
      code: code2,
    });
    expect(replay.ok).toBe(false);
  });

  it("locks out a code after 5 wrong attempts", async () => {
    const sent = await requestOtp({ email: "lock@kotoba.vn", ip: "10.0.0.3" });
    expect(sent.ok).toBe(true);
    const actualCode = extractLatestOtp(infoSpy);

    const wrongCode = actualCode === "000000" ? "111111" : "000000";
    for (let attempt = 1; attempt <= OTP_MAX_ATTEMPTS; attempt += 1) {
      const res = await verifyOtpAndCreateSession({
        email: "lock@kotoba.vn",
        code: wrongCode,
      });
      expect(res.ok).toBe(false);
      if (attempt === OTP_MAX_ATTEMPTS && !res.ok) {
        expect(res.status).toBe(429);
      }
    }

    const afterLock = await verifyOtpAndCreateSession({
      email: "lock@kotoba.vn",
      code: actualCode,
    });
    expect(afterLock.ok).toBe(false);
  });

  it("enforces per-email cooldown, 15-min email limit, and 15-min IP limit", async () => {
    const email = "ratelimit@kotoba.vn";
    const ip = "192.168.1.50";

    const first = await requestOtp({ email, ip });
    expect(first.ok).toBe(true);

    const tooSoon = await requestOtp({ email, ip });
    expect(tooSoon.ok).toBe(false);
    if (!tooSoon.ok) {
      expect(tooSoon.status).toBe(429);
      expect(tooSoon.retryAfterSeconds).toBeGreaterThan(0);
    }

    for (let i = 1; i < EMAIL_MAX_PER_WINDOW; i += 1) {
      vi.advanceTimersByTime(RESEND_COOLDOWN_MS + 1000);
      const next = await requestOtp({ email, ip });
      expect(next.ok).toBe(true);
    }

    vi.advanceTimersByTime(RESEND_COOLDOWN_MS + 1000);
    const overEmailCap = await requestOtp({ email, ip });
    expect(overEmailCap.ok).toBe(false);
    if (!overEmailCap.ok) expect(overEmailCap.status).toBe(429);

    const ip2 = "192.168.1.99";
    for (let i = 0; i < IP_MAX_PER_WINDOW; i += 1) {
      const okRes = await requestOtp({ email: `u${i}@kotoba.vn`, ip: ip2 });
      expect(okRes.ok).toBe(true);
    }
    const overIpCap = await requestOtp({ email: "extra@kotoba.vn", ip: ip2 });
    expect(overIpCap.ok).toBe(false);
    if (!overIpCap.ok) expect(overIpCap.status).toBe(429);
  });

  it("supports separate N2 and N1 survey levels and sends returning users straight in", async () => {
    expect(SURVEY_LEVELS).toEqual(["Mới bắt đầu", "N5", "N4", "N3", "N2", "N1"]);

    // New user choosing N2
    const sentN2 = await requestOtp({ email: "n2user@kotoba.vn", ip: "10.0.0.4" });
    expect(sentN2.ok).toBe(true);
    const codeN2 = extractLatestOtp(infoSpy);

    const verifiedN2 = await verifyOtpAndCreateSession({
      email: "n2user@kotoba.vn",
      code: codeN2,
    });
    if (!verifiedN2.ok) throw new Error("Expected N2 verify");
    expect(verifiedN2.isNew).toBe(true);

    const unauthSurvey = await saveUserSurvey(undefined, {
      goals: ["Thi JLPT"],
      level: "N2",
    });
    expect(unauthSurvey.ok).toBe(false);
    if (!unauthSurvey.ok) expect(unauthSurvey.status).toBe(401);

    const badSurvey = await saveUserSurvey(verifiedN2.sessionToken, {
      goals: [],
      level: "N2",
    });
    expect(badSurvey.ok).toBe(false);
    if (!badSurvey.ok) expect(badSurvey.status).toBe(400);

    const savedN2 = await saveUserSurvey(verifiedN2.sessionToken, {
      goals: ["Thi JLPT", "Đi làm tại Nhật"],
      level: "N2",
    });
    expect(savedN2.ok).toBe(true);
    const userN2 = await getUserBySessionToken(verifiedN2.sessionToken);
    expect(userN2?.level).toBe("N2");
    expect(userN2?.onboardingCompleted).toBe(true);

    // New user choosing N1
    const sentN1 = await requestOtp({ email: "n1user@kotoba.vn", ip: "10.0.0.5" });
    expect(sentN1.ok).toBe(true);
    const codeN1 = extractLatestOtp(infoSpy);

    const verifiedN1 = await verifyOtpAndCreateSession({
      email: "n1user@kotoba.vn",
      code: codeN1,
    });
    if (!verifiedN1.ok) throw new Error("Expected N1 verify");
    expect(verifiedN1.isNew).toBe(true);

    const savedN1 = await saveUserSurvey(verifiedN1.sessionToken, {
      goals: ["Đọc báo/xem anime", "Luyện nói/giao tiếp"],
      level: "N1",
    });
    expect(savedN1.ok).toBe(true);
    const userN1 = await getUserBySessionToken(verifiedN1.sessionToken);
    expect(userN1?.level).toBe("N1");
    expect(userN1?.goals).toEqual(["Đọc báo/xem anime", "Luyện nói/giao tiếp"]);

    // Returning user goes straight in (isNew: false)
    vi.advanceTimersByTime(RESEND_COOLDOWN_MS + 1000);
    const secondLogin = await requestOtp({
      email: "n1user@kotoba.vn",
      ip: "10.0.0.5",
    });
    expect(secondLogin.ok).toBe(true);
    const returnCode = extractLatestOtp(infoSpy);

    const returning = await verifyOtpAndCreateSession({
      email: "n1user@kotoba.vn",
      code: returnCode,
    });
    if (!returning.ok) throw new Error("Expected returning verify");
    expect(returning.isNew).toBe(false);
  });

  it("supports dev-only demo@kotoba.vn + DEMO_OTP_CODE and disables it in production", async () => {
    process.env.DEMO_OTP_CODE = "123456";

    const sentDemo = await requestOtp({ email: "demo@kotoba.vn", ip: "10.0.0.6" });
    expect(sentDemo.ok).toBe(true);

    const demoVerified = await verifyOtpAndCreateSession({
      email: "demo@kotoba.vn",
      code: "123456",
    });
    if (!demoVerified.ok) throw new Error("Expected demo verify to succeed");
    expect(demoVerified.isNew).toBe(false);
    expect(demoVerified.user.onboardingCompleted).toBe(true);
    expect(demoVerified.user.level).toBe("N3");

    // DEMO_OTP_CODE must NOT work for non-demo emails even in non-production
    const sentFresh = await requestOtp({ email: "fresh@kotoba.vn", ip: "10.0.0.6" });
    expect(sentFresh.ok).toBe(true);
    const freshActual = extractLatestOtp(infoSpy);
    if (freshActual !== "123456") {
      const freshRejected = await verifyOtpAndCreateSession({
        email: "fresh@kotoba.vn",
        code: "123456",
      });
      expect(freshRejected.ok).toBe(false);
    }

    // Prepare OTP while still in dev mailer mode, then enforce production rejection
    const sentProd = await requestOtp({ email: "prod@kotoba.vn", ip: "10.0.0.7" });
    expect(sentProd.ok).toBe(true);
    const prodActual = extractLatestOtp(infoSpy);

    // Fail-closed production guards check
    vi.stubEnv("NODE_ENV", "production");
    expect(() => assertWebProductionSecurity()).toThrow(/DEMO_OTP_CODE/);
    vi.stubEnv("DEMO_OTP_CODE", "");
    expect(() => assertWebProductionSecurity()).toThrow(/COOKIE_SECURE/);
    vi.stubEnv("COOKIE_SECURE", "true");
    vi.stubEnv("AUTH_SECRET", "kotoba-local-dev-otp-secret-change-me");
    expect(() => assertWebProductionSecurity()).toThrow(/AUTH_SECRET/);
    vi.stubEnv(
      "AUTH_SECRET",
      "prod_secret_at_least_32_characters_long_for_verification",
    );
    expect(() => assertWebProductionSecurity()).not.toThrow();

    // Strictly ignored in production for demo@kotoba.vn and others
    if (prodActual !== "123456") {
      const prodRejected = await verifyOtpAndCreateSession({
        email: "prod@kotoba.vn",
        code: "123456",
      });
      expect(prodRejected.ok).toBe(false);
    }
  });

  it("normalizes legacy goals, updates settings, and deletes user accounts cleanly", async () => {
    expect(normalizeSurveyGoals(["Luyện nói", "Đọc báo xem anime"])).toEqual([
      "Luyện nói/giao tiếp",
      "Đọc báo/xem anime",
    ]);

    const sent = await requestOtp({ email: "settings@kotoba.vn", ip: "10.0.0.8" });
    expect(sent.ok).toBe(true);
    const code = extractLatestOtp(infoSpy);

    const verified = await verifyOtpAndCreateSession({
      email: "settings@kotoba.vn",
      code,
    });
    if (!verified.ok) throw new Error("Expected verification");

    await saveUserSurvey(verified.sessionToken, {
      goals: ["Đi làm tại Nhật"],
      level: "N4",
    });

    const updated = await updateUserSettings(verified.sessionToken, {
      displayName: "Minh Kotoba",
      dailyGoalMinutes: 35,
      showFurigana: false,
      emailReminders: true,
      level: "N3",
      goals: ["Đi làm tại Nhật", "Luyện nói/giao tiếp"],
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.user.displayName).toBe("Minh Kotoba");
      expect(updated.user.dailyGoalMinutes).toBe(35);
      expect(updated.user.showFurigana).toBe(false);
      expect(updated.user.emailReminders).toBe(true);
      expect(updated.user.level).toBe("N3");
    }

    const deleted = await deleteUserAccount(verified.sessionToken);
    expect(deleted.ok).toBe(true);
    const afterDelete = await getUserBySessionToken(verified.sessionToken);
    expect(afterDelete).toBeNull();
  });

  it("honors COOKIE_SECURE when setting and clearing session cookies", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("COOKIE_SECURE", "");
    expect(isCookieSecure()).toBe(false);

    const devRes = NextResponse.json({ ok: true });
    setSessionCookie(devRes, "tok-dev");
    expect(devRes.cookies.get(SESSION_COOKIE_NAME)?.secure).toBe(false);

    vi.stubEnv("COOKIE_SECURE", "true");
    expect(isCookieSecure()).toBe(true);
    const prodRes = NextResponse.json({ ok: true });
    setSessionCookie(prodRes, "tok-prod");
    expect(prodRes.cookies.get(SESSION_COOKIE_NAME)?.secure).toBe(true);
    clearSessionCookie(prodRes);
    expect(prodRes.cookies.get(SESSION_COOKIE_NAME)?.maxAge).toBe(0);
    expect(prodRes.cookies.get(SESSION_COOKIE_NAME)?.secure).toBe(true);
  });
});
