import { redirect } from "next/navigation";
import type { Route } from "next";
import { AppShell } from "@/components/AppShell";
import { HomeDashboard } from "@/components/HomeDashboard";
import { getLessonById } from "@/data/curriculum/lessons";
import {
  LEVEL_OVERVIEWS,
  normalizeTargetLevel,
} from "@/data/curriculum/overview";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress, summarizeUserProgress } from "@/lib/data/app-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/home" as Route);
  }
  if (!user.onboardingCompleted) {
    redirect("/login?step=survey&next=/home" as Route);
  }

  const progress = await getUserProgress(user.id);
  const dailyGoalMinutes = user.dailyGoalMinutes ?? 20;
  const summary = summarizeUserProgress(progress, dailyGoalMinutes);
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
