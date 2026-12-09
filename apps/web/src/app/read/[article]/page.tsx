import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ArticleReaderView } from "@/components/ArticleReaderView";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";
import { getPublishedArticleById } from "@/lib/data/articles-server";

export const dynamic = "force-dynamic";

export default async function ReadArticlePage({
  params,
}: {
  params: Promise<{ article: string }>;
}) {
  const { article: articleId } = await params;
  const article = await getPublishedArticleById(articleId);
  if (!article) {
    notFound();
  }

  const user = await getServerUser();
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
      <ArticleReaderView
        article={article}
        isAuthenticated={Boolean(user)}
        initialCompleted={progress ? progress.completedArticleIds.includes(article.id) : false}
        initialSaved={progress ? progress.savedArticleIds.includes(article.id) : false}
        initialShowFurigana={user?.showFurigana ?? true}
      />
    </AppShell>
  );
}
