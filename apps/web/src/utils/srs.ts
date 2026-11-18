import { SrsProgress, UserStats } from "@/types";

const SRS_STORAGE_KEY = "japan_web_srs_progress";
const USER_STATS_KEY = "japan_web_user_stats";

const DEFAULT_USER_STATS: UserStats = {
  xp: 120,
  streakDays: 3,
  todayReviewsCount: 15,
  totalMasteredWords: 42,
  pronunciationAverageScore: 88,
  studiedDates: [
    new Date(Date.now() - 2 * 86400000).toISOString().split("T")[0],
    new Date(Date.now() - 1 * 86400000).toISOString().split("T")[0],
    new Date().toISOString().split("T")[0],
  ],
};

export function loadUserStats(): UserStats {
  if (typeof window === "undefined") return DEFAULT_USER_STATS;
  try {
    const raw = localStorage.getItem(USER_STATS_KEY);
    if (!raw) return DEFAULT_USER_STATS;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_USER_STATS;
  }
}

export function saveUserStats(stats: UserStats): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(USER_STATS_KEY, JSON.stringify(stats));
  } catch (e) {
    console.error("Failed to save user stats", e);
  }
}

export function addXpAndStreak(xpToAdd: number): UserStats {
  const stats = loadUserStats();
  const today = new Date().toISOString().split("T")[0];

  stats.xp += xpToAdd;
  stats.todayReviewsCount += 1;

  if (!stats.studiedDates.includes(today)) {
    stats.studiedDates.push(today);
    stats.streakDays += 1;
  }

  saveUserStats(stats);
  return stats;
}

export function loadAllSrsProgress(): Record<string, SrsProgress> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(SRS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveSrsProgress(progress: SrsProgress): void {
  if (typeof window === "undefined") return;
  try {
    const all = loadAllSrsProgress();
    all[progress.itemId] = progress;
    localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.error("Failed to save srs item", e);
  }
}

export type SrsRating = "again" | "hard" | "good" | "easy";

/**
 * Calculates new interval and ease factor based on SM-2 algorithm
 */
export function calculateNextReview(
  current: SrsProgress | undefined,
  rating: SrsRating,
  itemId: string,
  itemType: "vocab" | "grammar"
): SrsProgress {
  const now = new Date();
  const base: SrsProgress = current || {
    itemId,
    itemType,
    repetitionCount: 0,
    easeFactor: 2.5,
    intervalDays: 0,
    nextReviewDate: now.toISOString(),
    state: "new",
    mistakeCount: 0,
  };

  let newInterval = 1;
  let newRepetitions = base.repetitionCount;
  let newEase = base.easeFactor;
  let newState: SrsProgress["state"] = base.state;
  let mistakeCount = base.mistakeCount;

  if (rating === "again") {
    newRepetitions = 0;
    newInterval = 1; // 1 day
    newEase = Math.max(1.3, newEase - 0.2);
    newState = "learning";
    mistakeCount += 1;
  } else if (rating === "hard") {
    newRepetitions += 1;
    newInterval = Math.max(1, Math.round(base.intervalDays * 1.2));
    newEase = Math.max(1.3, newEase - 0.15);
    newState = "learning";
  } else if (rating === "good") {
    newRepetitions += 1;
    if (newRepetitions === 1) newInterval = 1;
    else if (newRepetitions === 2) newInterval = 3;
    else newInterval = Math.round(base.intervalDays * newEase);
    newState = newInterval >= 21 ? "mastered" : "review";
  } else if (rating === "easy") {
    newRepetitions += 2;
    if (newRepetitions <= 2) newInterval = 4;
    else newInterval = Math.round(base.intervalDays * newEase * 1.3);
    newEase += 0.15;
    newState = newInterval >= 21 ? "mastered" : "review";
  }

  const nextDate = new Date(now.getTime() + newInterval * 86400000);

  const updated: SrsProgress = {
    ...base,
    repetitionCount: newRepetitions,
    easeFactor: Number(newEase.toFixed(2)),
    intervalDays: newInterval,
    nextReviewDate: nextDate.toISOString(),
    lastReviewedDate: now.toISOString(),
    state: newState,
    mistakeCount,
  };

  saveSrsProgress(updated);
  return updated;
}
