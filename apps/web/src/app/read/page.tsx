import { AppShell } from "@/components/AppShell";
import { ReadLibrary } from "@/components/ReadLibrary";
import { normalizeTargetLevel } from "@/data/curriculum/overview";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";
import { getAllPublishedArticles } from "@/lib/data/articles-server";

export const dynamic = "force-dynamic";

export default async function ReadPage() {
  const user = await getServerUser();
  const articles = await getAllPublishedArticles();
  const progress = user ? await getUserProgress(user.id) : null;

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
      <ReadLibrary
        articles={articles}
        isAuthenticated={Boolean(user)}
        initialLevel={user ? normalizeTargetLevel(user.level) : "ALL"}
        initialSavedIds={progress?.savedArticleIds ?? []}
        completedIds={progress?.completedArticleIds ?? []}
        readingProgress={progress?.readingProgress ?? {}}
      />
    </AppShell>
  );
}
