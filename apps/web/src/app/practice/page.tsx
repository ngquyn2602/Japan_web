import { AppShell } from "@/components/AppShell";
import { normalizePracticeMode } from "@/components/practice/modes-config";
import { PracticeWorkspace } from "@/components/practice/PracticeWorkspace";
import { normalizeTargetLevel } from "@/data/curriculum/overview";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";
import { getAllPublishedArticles } from "@/lib/data/articles-server";
import type { JlptLevel } from "@/types";

export const dynamic = "force-dynamic";

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const rawMode = Array.isArray(resolved.mode) ? resolved.mode[0] : resolved.mode;
  const rawLevel = Array.isArray(resolved.level) ? resolved.level[0] : resolved.level;

  const user = await getServerUser();
  const articles = await getAllPublishedArticles();
  const progress = user ? await getUserProgress(user.id) : null;

  const initialLevel: JlptLevel | "ALL" =
    rawLevel && ["ALL", "N5", "N4", "N3", "N2", "N1"].includes(rawLevel.toUpperCase())
      ? (rawLevel.toUpperCase() as JlptLevel | "ALL")
      : user
        ? normalizeTargetLevel(user.level)
        : "ALL";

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
      <PracticeWorkspace
        articles={articles}
        initialMode={normalizePracticeMode(rawMode)}
        initialLevel={initialLevel}
        initialShowFurigana={user?.showFurigana ?? true}
        isAuthenticated={Boolean(user)}
        initialHistory={progress?.practiceHistory ?? []}
      />
    </AppShell>
  );
}
