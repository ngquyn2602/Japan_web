import { NextResponse } from "next/server";
import { createServerApiClient } from "@jpan/api-client";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";
import {
  recordUserActivity,
  summarizeUserProgress,
  type SkillCategory,
  type WrongItemRecord,
} from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";

const ALLOWED_SKILLS = new Set<SkillCategory>([
  "vocab",
  "kanji",
  "grammar",
  "reading",
  "listening",
  "speaking",
]);

const ALLOWED_LEVELS = new Set<string>(["ALL", "N5", "N4", "N3", "N2", "N1"]);

export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Bạn cần đăng nhập để lưu tiến độ học tập." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu ghi nhận buổi học không hợp lệ." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { ok: false, error: "Thiếu thông tin hoạt động học tập." },
      { status: 400 },
    );
  }

  const data = body as Record<string, unknown>;
  const skill = data.skill as SkillCategory;
  if (!ALLOWED_SKILLS.has(skill)) {
    return NextResponse.json(
      { ok: false, error: "Kỹ năng ghi nhận không hợp lệ." },
      { status: 400 },
    );
  }

  const mode = typeof data.mode === "string" && data.mode.trim() ? data.mode.trim() : skill;
  const targetId =
    typeof data.targetId === "string" && data.targetId.trim()
      ? data.targetId.trim()
      : `${skill}-${Date.now()}`;
  const durationSeconds =
    typeof data.durationSeconds === "number" && Number.isFinite(data.durationSeconds)
      ? data.durationSeconds
      : 30;
  const itemsCompleted =
    typeof data.itemsCompleted === "number" && Number.isFinite(data.itemsCompleted)
      ? data.itemsCompleted
      : 1;
  const correctCount =
    typeof data.correctCount === "number" && Number.isFinite(data.correctCount)
      ? data.correctCount
      : 0;
  const totalCount =
    typeof data.totalCount === "number" && Number.isFinite(data.totalCount)
      ? data.totalCount
      : 0;

  const completedLessonId =
    typeof data.completedLessonId === "string" ? data.completedLessonId : undefined;
  const completedArticleId =
    typeof data.completedArticleId === "string" ? data.completedArticleId : undefined;
  const level =
    typeof data.level === "string" && ALLOWED_LEVELS.has(data.level)
      ? (data.level as JlptLevel | "ALL")
      : "ALL";

  const wrongItems: Omit<WrongItemRecord, "id" | "timestamp">[] = Array.isArray(
    data.wrongItems,
  )
    ? data.wrongItems
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .slice(0, 30)
        .map((item) => ({
          mode: typeof item.mode === "string" ? item.mode : mode,
          skill: ALLOWED_SKILLS.has(item.skill as SkillCategory)
            ? (item.skill as SkillCategory)
            : skill,
          level:
            typeof item.level === "string" &&
            ["N5", "N4", "N3", "N2", "N1"].includes(item.level)
              ? (item.level as JlptLevel)
              : "N5",
          prompt: String(item.prompt ?? ""),
          userAnswer: String(item.userAnswer ?? ""),
          correctAnswer: String(item.correctAnswer ?? ""),
          explanation: String(item.explanation ?? ""),
        }))
    : [];

  const updated = await recordUserActivity(user.id, {
    skill,
    mode,
    targetId,
    durationSeconds,
    itemsCompleted,
    correctCount,
    totalCount,
    completedLessonId,
    completedArticleId,
    wrongItems,
    level,
  });

  const summary = summarizeUserProgress(updated, user.dailyGoalMinutes ?? 20);

  let streakEventResult: unknown = null;
  if (completedLessonId || completedArticleId) {
    try {
      const cookieHeader = await getApiCookieHeaderFromStore();
      const apiClient = createServerApiClient({ cookieHeader });
      const eventRes = await apiClient.POST("/api/v1/activity/events", {
        body: {
          clientEventId: completedLessonId
            ? `web-lesson:${completedLessonId}:${Date.now()}`
            : `web-article:${completedArticleId}:${Date.now()}`,
          eventType: completedLessonId ? "lesson_complete" : "article_read",
          count: 1,
          durationSeconds,
          targetId: completedLessonId ?? completedArticleId,
        },
      });
      if (eventRes.response.ok && eventRes.data?.ok) {
        streakEventResult = eventRes.data.data;
        summary.streakDays = eventRes.data.data.streak.current;
      }
    } catch {
      // Non-fatal bridge fallback while remaining progress routes migrate in Phase 2.3
    }
  }

  return NextResponse.json({ ok: true, summary, streakEvent: streakEventResult });
}
