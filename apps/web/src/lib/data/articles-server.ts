import { STATIC_READING_ARTICLES, type ReadingArticle } from "@/data/articles";
import { withAppStoreLock, type AdminArticleRecord } from "@/lib/data/app-store";

function mapAdminArticleToReadingArticle(record: AdminArticleRecord): ReadingArticle {
  return {
    id: record.id,
    title: record.title,
    titleReading: record.titleReading,
    category: record.category,
    topic: record.topic || record.category,
    level: record.level,
    readMinutes: record.readMinutes,
    displayDate: "Bài đọc biên tập Kotoba",
    sourceName: record.sourceName,
    sourceUrl: record.sourceUrl,
    license: record.license,
    summary: record.summary,
    heroKicker: `${record.level} · ${record.category.toUpperCase()}`,
    heroCaption: `Nguồn: ${record.sourceName} (${record.license})`,
    paragraphs: record.paragraphs,
    vocabulary: record.vocabulary,
    questions: record.questions.map((q, idx) => ({
      id: `${record.id}-q${idx + 1}`,
      question: q.question,
      options: q.options,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
    })),
  };
}

export async function getAllPublishedArticles(): Promise<ReadingArticle[]> {
  const publishedAdmin = await withAppStoreLock((store) => ({
    result: store.adminArticles
      .filter((article) => article.status === "published")
      .map(mapAdminArticleToReadingArticle),
  }));

  return [...publishedAdmin, ...STATIC_READING_ARTICLES];
}

export async function getPublishedArticleById(
  articleId: string,
): Promise<ReadingArticle | undefined> {
  const all = await getAllPublishedArticles();
  return all.find((item) => item.id === articleId);
}
