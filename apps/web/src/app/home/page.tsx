import { redirect } from "next/navigation";
import type { Route } from "next";
import { createServerApiClient, type components } from "@jpan/api-client";
import { AppShell } from "@/components/AppShell";
import { HomeDashboard } from "@/components/HomeDashboard";
import { getLessonById } from "@/data/curriculum/lessons";
import {
  LEVEL_OVERVIEWS,
  normalizeTargetLevel,
} from "@/data/curriculum/overview";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";
import { getUserProgress, summarizeUserProgress } from "@/lib/data/app-store";

type PonStateDto = components["schemas"]["PonStatePayload"];
type StreakSummaryDto = components["schemas"]["StreakSummaryPayload"];

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/home" as Route);
  }
  if (!user.onboardingCompleted) {
    redirect("/login?step=survey&next=/home" as Route);
  }

  const cookieHeader = await getApiCookieHeaderFromStore();
  const apiClient = createServerApiClient({ cookieHeader });

  const [progress, streakRes, ponRes] = await Promise.all([
    getUserProgress(user.id),
    apiClient.GET("/api/v1/streak").catch(() => null),
    apiClient.GET("/api/v1/pon").catch(() => null),
  ]);

  const liveStreak: StreakSummaryDto | null =
    streakRes && streakRes.response.ok && streakRes.data?.ok
      ? streakRes.data.data
      : null;
  const livePon: PonStateDto | null =
    ponRes && ponRes.response.ok && ponRes.data?.ok ? ponRes.data.data : null;

  const dailyGoalMinutes = user.dailyGoalMinutes ?? 20;
  const localSummary = summarizeUserProgress(progress, dailyGoalMinutes);
  const summary = liveStreak
    ? {
        ...localSummary,
        streakDays: liveStreak.current,
        todayMinutes: Math.max(localSummary.todayMinutes, liveStreak.todayActivity.minutes),
      }
    : localSummary;

  const targetLevel = normalizeTargetLevel(user.level);
  const overview = LEVEL_OVERVIEWS[targetLevel];

  const allLessonIds = overview.stages.flatMap((stage) => stage.lessonIds);
  const completedInLevel = allLessonIds.filter((id) =>
    progress.completedLessonIds.includes(id),
  );
  const nextLessonId =
    allLessonIds.find((id) => !progress.completedLessonIds.includes(id)) ??
    overview.sampleLessonId;
  const nextStage =
    overview.stages.find((stage) => stage.lessonIds.includes(nextLessonId)) ??
    overview.stages[0];

  const levelCompletionPercent =
    allLessonIds.length > 0
      ? Math.round((completedInLevel.length / allLessonIds.length) * 100)
      : 0;

  const nextLessonObj = getLessonById(nextLessonId);

  return (
    <AppShell
      user={{
        email: user.email,
        displayName: user.displayName,
        level: user.level,
        role: user.role,
        goals: user.goals,
      }}
    >
      <HomeDashboard
        user={{
          displayName: user.displayName ?? user.email.split("@")[0] ?? "bạn",
          email: user.email,
          level: user.level,
          goals: user.goals,
          dailyGoalMinutes,
        }}
        summary={summary}
        streakMeta={
          liveStreak
            ? {
                current: liveStreak.current,
                longest: liveStreak.longest,
                freezes: liveStreak.freezes,
                xp: liveStreak.xp,
                checkedInToday: liveStreak.checkedInToday,
                cardsToday: liveStreak.todayActivity.cards,
              }
            : null
        }
        ponData={
          livePon
            ? {
                mood: livePon.ponMood,
                dialog: livePon.dialog,
                unlockedCount: livePon.unlockedCount,
                totalCount: livePon.totalCount,
                equippedItems: Object.values(livePon.equippedBySlot)
                  .filter((item): item is NonNullable<typeof item> => Boolean(item))
                  .map((item) => ({
                    id: item.id,
                    slug: item.slug,
                    slot: item.slot,
                    nameVi: item.nameVi,
                    assetUrl: item.assetUrl,
                  })),
              }
            : null
        }
        nextLesson={{
          id: nextLessonId,
          title: nextLessonObj?.title ?? overview.sampleLessonTitle,
          stageTitle: nextLessonObj?.stageTitle ?? nextStage.title,
          level: targetLevel,
          durationMinutes: nextLessonObj?.durationMinutes ?? 15,
        }}
        levelCompletionPercent={levelCompletionPercent}
      />
    </AppShell>
  );
}
