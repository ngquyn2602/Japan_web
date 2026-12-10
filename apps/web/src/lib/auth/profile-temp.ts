import { LEGACY_SURVEY_GOAL_MAP, SURVEY_GOALS, SURVEY_LEVELS, type SurveyGoal, type SurveyLevel } from "./types";

/**
 * Temporary Phase 2.1 bridge helpers for profile settings fields not yet
 * exposed by apps/api (removed in Phase 2.2 when /profile/settings moves to FastAPI).
 */
export interface TempProfilePrefs {
  displayName?: string;
  goals?: SurveyGoal[];
  level?: SurveyLevel | null;
  dailyGoalMinutes?: number;
  showFurigana?: boolean;
  emailReminders?: boolean;
}

const tempPrefsByUserId = new Map<string, TempProfilePrefs>();

export function normalizeSurveyGoals(raw: unknown): SurveyGoal[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(SURVEY_GOALS);
  const out: SurveyGoal[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const mapped = LEGACY_SURVEY_GOAL_MAP[item] ?? item;
    if (validSet.has(mapped) && !out.includes(mapped as SurveyGoal)) {
      out.push(mapped as SurveyGoal);
    }
  }
  return out;
}

export function normalizeSurveyLevel(raw: unknown): SurveyLevel | null {
  if (typeof raw !== "string") return null;
  return (SURVEY_LEVELS as readonly string[]).includes(raw)
    ? (raw as SurveyLevel)
    : null;
}

export function toApiGoalValue(goal: string): string {
  if (goal === "Luyện nói/giao tiếp") return "Luyện nói";
  if (goal === "Đọc báo/xem anime") return "Đọc báo xem anime";
  return goal;
}

export function getTempProfilePrefs(userId: string): TempProfilePrefs {
  return tempPrefsByUserId.get(userId) ?? {};
}

export function setTempProfilePrefs(
  userId: string,
  patch: TempProfilePrefs,
): TempProfilePrefs {
  const prev = tempPrefsByUserId.get(userId) ?? {};
  const next: TempProfilePrefs = {
    ...prev,
    ...patch,
  };
  tempPrefsByUserId.set(userId, next);
  return next;
}

export function clearTempProfilePrefs(userId: string): void {
  tempPrefsByUserId.delete(userId);
}

/**
 * Temporary count until Phase 2.6 moves admin overview stats to apps/api.
 */
export async function countRegisteredUsersTemp(): Promise<number> {
  return 0;
}
