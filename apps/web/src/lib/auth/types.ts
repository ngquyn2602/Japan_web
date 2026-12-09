export const SURVEY_GOALS = [
  "Thi JLPT",
  "Đi làm tại Nhật",
  "Du học",
  "Luyện nói/giao tiếp",
  "Đọc báo/xem anime",
] as const;

export const LEGACY_SURVEY_GOAL_MAP: Record<string, (typeof SURVEY_GOALS)[number]> = {
  "Luyện nói": "Luyện nói/giao tiếp",
  "Đọc báo xem anime": "Đọc báo/xem anime",
};

export const SURVEY_LEVELS = [
  "Mới bắt đầu",
  "N5",
  "N4",
  "N3",
  "N2",
  "N1",
] as const;

export type SurveyGoal = (typeof SURVEY_GOALS)[number];
export type SurveyLevel = (typeof SURVEY_LEVELS)[number];
export type UserRole = "learner" | "admin";

export interface UserRecord {
  id: string;
  email: string;
  displayName?: string;
  goals: SurveyGoal[];
  level: SurveyLevel | null;
  dailyGoalMinutes?: number;
  showFurigana?: boolean;
  emailReminders?: boolean;
  role?: UserRole;
  onboardingCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface OtpChallengeRecord {
  id: string;
  email: string;
  salt: string;
  codeHash: string;
  attempts: number;
  createdAt: number;
  expiresAt: number;
  consumedAt: number | null;
}

export interface SessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  email: string;
  createdAt: number;
  expiresAt: number;
}

export interface RateLimitBucket {
  emailRequests: Record<string, number[]>;
  ipRequests: Record<string, number[]>;
}

export interface AuthStoreData {
  users: Record<string, UserRecord>;
  challenges: OtpChallengeRecord[];
  sessions: Record<string, SessionRecord>;
  rateLimits: RateLimitBucket;
}
