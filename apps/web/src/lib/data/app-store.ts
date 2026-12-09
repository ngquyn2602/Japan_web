import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { JlptLevel, SrsProgress } from "@/types";

export type SkillCategory =
  | "vocab"
  | "kanji"
  | "grammar"
  | "reading"
  | "listening"
  | "speaking";

export interface WrongItemRecord {
  id: string;
  mode: string;
  skill: SkillCategory;
  level: JlptLevel;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  timestamp: number;
}

export interface ActivityLogRecord {
  id: string;
  date: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh or UTC local
  timestamp: number;
  skill: SkillCategory;
  mode: string;
  targetId: string;
  durationSeconds: number;
  itemsCompleted: number;
  correctCount: number;
  totalCount: number;
}

export interface PracticeHistoryRecord {
  id: string;
  mode: string;
  skill: SkillCategory;
  level: JlptLevel | "ALL";
  timestamp: number;
  durationSeconds: number;
  correctCount: number;
  totalCount: number;
  wrongItems: WrongItemRecord[];
}

export type NotebookSource = "Bài đọc" | "Bài học" | "Từ điển" | "Tự thêm";

export interface NotebookEntry {
  id: string;
  word: string;
  reading: string;
  romaji: string;
  hanViet?: string;
  meaning: string;
  level: JlptLevel;
  source: NotebookSource;
  sourceRef?: string;
  example?: string;
  exampleTranslation?: string;
  notes?: string;
  savedAt: number;
  srs: SrsProgress;
}

export interface ReadingProgressItem {
  articleId: string;
  status: "reading" | "completed";
  scrollPercent: number;
  lastReadAt: number;
}

export interface UserProgressRecord {
  completedLessonIds: string[];
  completedArticleIds: string[];
  savedArticleIds: string[];
  readingProgress: Record<string, ReadingProgressItem>;
  activityLogs: ActivityLogRecord[];
  notebook: NotebookEntry[];
  practiceHistory: PracticeHistoryRecord[];
  wrongBank: WrongItemRecord[];
}

export type AdminArticleStatus = "draft" | "approved" | "published";

export interface AdminArticleRecord {
  id: string;
  title: string;
  titleReading: string;
  category: string;
  topic: string;
  level: JlptLevel;
  readMinutes: number;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  status: AdminArticleStatus;
  paragraphs: Array<{
    tokens: Array<{ text: string; reading?: string; vocabularyId?: string }>;
    romaji: string;
    translation: string;
  }>;
  vocabulary: Array<{
    id: string;
    word: string;
    reading: string;
    romaji: string;
    meaning: string;
    partOfSpeech: string;
    level: string;
    example: string;
    exampleTranslation: string;
  }>;
  questions: Array<{
    question: string;
    options: string[];
    answerIndex: number;
    explanation: string;
  }>;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface LicensedImportRecord {
  id: string;
  title: string;
  kind: "vocab" | "kanji" | "article";
  level: JlptLevel;
  sourceName: string;
  sourceUrl: string;
  license: string;
  attributionText: string;
  itemCount: number;
  items: unknown[];
  importedBy: string;
  importedAt: number;
}

export interface AppStoreData {
  userProgress: Record<string, UserProgressRecord>;
  adminArticles: AdminArticleRecord[];
  licensedImports: LicensedImportRecord[];
}

let appLockQueue: Promise<void> = Promise.resolve();

export function createEmptyUserProgress(): UserProgressRecord {
  return {
    completedLessonIds: [],
    completedArticleIds: [],
    savedArticleIds: [],
    readingProgress: {},
    activityLogs: [],
    notebook: [],
    practiceHistory: [],
    wrongBank: [],
  };
}

function createEmptyAppStore(): AppStoreData {
  return {
    userProgress: {},
    adminArticles: [],
    licensedImports: [],
  };
}

export function getAppStorePath(): string {
  const override = process.env.KOTOBA_APP_STORE_PATH?.trim();
  if (override) return override;
  return path.join(process.cwd(), ".data", "kotoba-app-data.json");
}

async function readAppStore(filePath: string): Promise<AppStoreData> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<AppStoreData>;
    return {
      userProgress: parsed.userProgress ?? {},
      adminArticles: Array.isArray(parsed.adminArticles) ? parsed.adminArticles : [],
      licensedImports: Array.isArray(parsed.licensedImports) ? parsed.licensedImports : [],
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return createEmptyAppStore();
    throw error;
  }
}

async function writeAppStore(filePath: string, data: AppStoreData): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tempPath, filePath);
}

export async function withAppStoreLock<T>(
  fn: (store: AppStoreData) => Promise<{ result: T; mutate?: boolean }> | { result: T; mutate?: boolean },
): Promise<T> {
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = appLockQueue;
  appLockQueue = previous.then(() => next);
  await previous;

  try {
    const filePath = getAppStorePath();
    const store = await readAppStore(filePath);
    const { result, mutate } = await fn(store);
    if (mutate) {
      await writeAppStore(filePath, store);
    }
    return result;
  } finally {
    release();
  }
}

export function getTodayDateString(now = new Date()): string {
  // Use UTC+7 (Vietnam) consistently so local study day boundaries match Vietnamese learners
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  return new Date(vnMs).toISOString().slice(0, 10);
}

export function computeStreakDays(dates: string[], todayStr = getTodayDateString()): number {
  const uniqueDates = new Set(dates);
  if (uniqueDates.size === 0) return 0;

  const toDayNumber = (dateStr: string): number => {
    const [y, m, d] = dateStr.split("-").map((part) => Number.parseInt(part, 10));
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  const todayNum = toDayNumber(todayStr);
  let cursor = uniqueDates.has(todayStr) ? todayNum : todayNum - 1;
  let streak = 0;

  const daySet = new Set(Array.from(uniqueDates).map(toDayNumber));
  while (daySet.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

export interface ProgressSummary {
  todayMinutes: number;
  totalMinutes: number;
  streakDays: number;
  studiedDates: string[];
  completedLessonsCount: number;
  completedArticlesCount: number;
  savedArticlesCount: number;
  notebookCount: number;
  skillStats: Record<
    SkillCategory,
    { attempts: number; accuracy: number | null; minutes: number }
  >;
  recentDays: Array<{ date: string; minutes: number }>;
  weakestSkill: SkillCategory | null;
  mascotMessage: {
    mood: "idle" | "happy";
    title: string;
    body: string;
  };
}

export function buildMascotMessage(
  progress: UserProgressRecord,
  todayMinutes: number,
  dailyGoalMinutes: number,
  streakDays: number,
  todayStr: string,
): ProgressSummary["mascotMessage"] {
  const hasStudiedToday = progress.activityLogs.some((log) => log.date === todayStr);
  const totalSessions = progress.activityLogs.length;

  if (totalSessions === 0) {
    return {
      mood: "idle",
      title: "Chào bạn mới! Mình là Pon, gấu trúc đỏ đồng hành cùng bạn.",
      body: "Bạn không cần học quá nhiều ngay hôm nay — chỉ cần chọn 1 bài học hoặc 1 bài nghe ngắn để làm quen nhé.",
    };
  }

  if (todayMinutes >= dailyGoalMinutes) {
    return {
      mood: "happy",
      title: "Tuyệt vời! Bạn đã đạt mục tiêu hôm nay rồi!",
      body: `Bạn đã học thực chất ${todayMinutes} phút hôm nay${streakDays > 1 ? ` và giữ chuỗi ${streakDays} ngày liên tiếp` : ""}. Nghỉ ngơi nhẹ hoặc ôn vài thẻ Sổ từ nếu còn hứng nhé!`,
    };
  }

  if (hasStudiedToday) {
    const remaining = Math.max(1, dailyGoalMinutes - todayMinutes);
    return {
      mood: "happy",
      title: "Bạn đang giữ nhịp học rất tốt!",
      body: `Hôm nay bạn đã học ${todayMinutes} phút. Chỉ còn khoảng ${remaining} phút nữa là chạm mục tiêu ngày rồi đó.`,
    };
  }

  // Missed yesterday or haven't studied today — warm, zero guilt/shaming
  if (streakDays === 0) {
    return {
      mood: "idle",
      title: "Chào mừng bạn quay lại Kotoba!",
      body: "Nghỉ một ngày để nạp năng lượng là chuyện hoàn toàn bình thường. Hôm nay chỉ cần 5–10 phút nhẹ nhàng để khởi động lại nhịp học nhé.",
    };
  }

  return {
    mood: "idle",
    title: `Bạn đang có chuỗi ${streakDays} ngày đáng khen!`,
    body: "Hôm nay bạn muốn chọn kỹ năng nào? Nghe vài câu ngắn, đọc 1 tin nhanh hay ôn Sổ từ đều giúp giữ nhịp nhẹ nhàng.",
  };
}

export function summarizeUserProgress(
  progress: UserProgressRecord,
  dailyGoalMinutes = 20,
  now = new Date(),
): ProgressSummary {
  const todayStr = getTodayDateString(now);
  const dates = progress.activityLogs.map((log) => log.date);
  const streakDays = computeStreakDays(dates, todayStr);

  let todaySeconds = 0;
  let totalSeconds = 0;

  const skillAcc: Record<
    SkillCategory,
    { seconds: number; correct: number; total: number; attempts: number }
  > = {
    vocab: { seconds: 0, correct: 0, total: 0, attempts: 0 },
    kanji: { seconds: 0, correct: 0, total: 0, attempts: 0 },
    grammar: { seconds: 0, correct: 0, total: 0, attempts: 0 },
    reading: { seconds: 0, correct: 0, total: 0, attempts: 0 },
    listening: { seconds: 0, correct: 0, total: 0, attempts: 0 },
    speaking: { seconds: 0, correct: 0, total: 0, attempts: 0 },
  };

  const daySecondsMap = new Map<string, number>();

  for (const log of progress.activityLogs) {
    const dur = Math.max(0, log.durationSeconds);
    totalSeconds += dur;
    if (log.date === todayStr) {
      todaySeconds += dur;
    }
    daySecondsMap.set(log.date, (daySecondsMap.get(log.date) ?? 0) + dur);

    const bucket = skillAcc[log.skill];
    if (bucket) {
      bucket.seconds += dur;
      bucket.attempts += 1;
      bucket.correct += Math.max(0, log.correctCount);
      bucket.total += Math.max(0, log.totalCount);
    }
  }

  const skillStats = {} as ProgressSummary["skillStats"];
  let weakestSkill: SkillCategory | null = null;
  let lowestAcc = 101;

  for (const skill of Object.keys(skillAcc) as SkillCategory[]) {
    const item = skillAcc[skill];
    const accuracy =
      item.total > 0 ? Math.round((item.correct / item.total) * 100) : null;
    skillStats[skill] = {
      attempts: item.attempts,
      accuracy,
      minutes: Math.round(item.seconds / 60),
    };
    if (accuracy !== null && accuracy < lowestAcc) {
      lowestAcc = accuracy;
      weakestSkill = skill;
    }
  }

  const recentDays: Array<{ date: string; minutes: number }> = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    const dateStr = getTodayDateString(d);
    recentDays.push({
      date: dateStr,
      minutes: Math.round((daySecondsMap.get(dateStr) ?? 0) / 60),
    });
  }

  const todayMinutes = Math.round(todaySeconds / 60);
  const totalMinutes = Math.round(totalSeconds / 60);

  return {
    todayMinutes,
    totalMinutes,
    streakDays,
    studiedDates: Array.from(new Set(dates)).sort(),
    completedLessonsCount: progress.completedLessonIds.length,
    completedArticlesCount: progress.completedArticleIds.length,
    savedArticlesCount: progress.savedArticleIds.length,
    notebookCount: progress.notebook.length,
    skillStats,
    recentDays,
    weakestSkill,
    mascotMessage: buildMascotMessage(
      progress,
      todayMinutes,
      dailyGoalMinutes,
      streakDays,
      todayStr,
    ),
  };
}

export async function getUserProgress(userId: string): Promise<UserProgressRecord> {
  return withAppStoreLock((store) => ({
    result: store.userProgress[userId] ?? createEmptyUserProgress(),
  }));
}

export async function recordUserActivity(
  userId: string,
  input: {
    skill: SkillCategory;
    mode: string;
    targetId: string;
    durationSeconds: number;
    itemsCompleted?: number;
    correctCount?: number;
    totalCount?: number;
    completedLessonId?: string;
    completedArticleId?: string;
    wrongItems?: Omit<WrongItemRecord, "id" | "timestamp">[];
    level?: JlptLevel | "ALL";
  },
): Promise<UserProgressRecord> {
  const now = Date.now();
  const date = getTodayDateString(new Date(now));
  const durationSeconds = Math.max(5, Math.min(7200, Math.round(input.durationSeconds || 30)));
  const itemsCompleted = Math.max(1, Math.round(input.itemsCompleted ?? 1));
  const totalCount = Math.max(0, Math.round(input.totalCount ?? 0));
  const correctCount = Math.max(0, Math.min(totalCount, Math.round(input.correctCount ?? 0)));

  return withAppStoreLock((store) => {
    const progress = store.userProgress[userId] ?? createEmptyUserProgress();

    progress.activityLogs.push({
      id: crypto.randomUUID(),
      date,
      timestamp: now,
      skill: input.skill,
      mode: input.mode,
      targetId: input.targetId,
      durationSeconds,
      itemsCompleted,
      correctCount,
      totalCount,
    });

    if (
      input.completedLessonId &&
      !progress.completedLessonIds.includes(input.completedLessonId)
    ) {
      progress.completedLessonIds.push(input.completedLessonId);
    }

    if (
      input.completedArticleId &&
      !progress.completedArticleIds.includes(input.completedArticleId)
    ) {
      progress.completedArticleIds.push(input.completedArticleId);
      progress.readingProgress[input.completedArticleId] = {
        articleId: input.completedArticleId,
        status: "completed",
        scrollPercent: 100,
        lastReadAt: now,
      };
    }

    const mappedWrongs: WrongItemRecord[] = (input.wrongItems ?? []).map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      timestamp: now,
    }));

    if (mappedWrongs.length > 0) {
      progress.wrongBank = [...mappedWrongs, ...progress.wrongBank].slice(0, 120);
    }

    if (totalCount > 0) {
      progress.practiceHistory = [
        {
          id: crypto.randomUUID(),
          mode: input.mode,
          skill: input.skill,
          level: input.level ?? "ALL",
          timestamp: now,
          durationSeconds,
          correctCount,
          totalCount,
          wrongItems: mappedWrongs,
        },
        ...progress.practiceHistory,
      ].slice(0, 100);
    }

    store.userProgress[userId] = progress;
    return { result: progress, mutate: true };
  });
}

export async function deleteUserProgress(userId: string): Promise<void> {
  await withAppStoreLock((store) => {
    if (store.userProgress[userId]) {
      delete store.userProgress[userId];
      return { result: null, mutate: true };
    }
    return { result: null };
  });
}
