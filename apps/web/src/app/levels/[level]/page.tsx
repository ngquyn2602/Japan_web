import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LevelRoadmapView } from "@/components/LevelRoadmapView";
import { CURRICULUM_LESSONS } from "@/data/curriculum/lessons";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress, summarizeUserProgress } from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";

export const dynamic = "force-dynamic";

export default async function LevelPage({
  params,
}: {
  params: Promise<{ level: string }>;
}) {
  const { level: rawLevel } = await params;
  const upper = rawLevel.toUpperCase() as JlptLevel;
  if (!JLPT_LEVELS.includes(upper)) {
    notFound();
  }

  const user = await getServerUser();
  let completedLessonIds: string[] = [];
  let skillProgress = { vocab: 0, kanji: 0, grammar: 0, reading: 0, listening: 0 };

  if (user) {
    const progress = await getUserProgress(user.id);
    completedLessonIds = progress.completedLessonIds;
    const summary = summarizeUserProgress(progress, user.dailyGoalMinutes ?? 20);
    const levelLessonsCount = Math.max(
      1,
      CURRICULUM_LESSONS.filter((l) => l.level === upper).length,
    );
    const completedInLevel = CURRICULUM_LESSONS.filter(
      (l) => l.level === upper && completedLessonIds.includes(l.id),
    ).length;
    const baseLessonPct = Math.round((completedInLevel / levelLessonsCount) * 100);

    skillProgress = {
      vocab: summary.skillStats.vocab.accuracy ?? baseLessonPct,
      kanji: summary.skillStats.kanji.accuracy ?? baseLessonPct,
      grammar: summary.skillStats.grammar.accuracy ?? baseLessonPct,
      reading: summary.skillStats.reading.accuracy ?? Math.min(100, progress.completedArticleIds.length * 25),
      listening: summary.skillStats.listening.accuracy ?? 0,
    };
  }

  return (
    <AppShell
      user={
        user
          ? {
              email: user.email,
              displayName: user.displayName,
              level: user.level,
              role: user.role,
              goals: user.goals,
            }
          : null
      }
    >
      <LevelRoadmapView
        level={upper}
        isAuthenticated={Boolean(user)}
        completedLessonIds={completedLessonIds}
        skillProgress={skillProgress}
      />
    </AppShell>
  );
}
