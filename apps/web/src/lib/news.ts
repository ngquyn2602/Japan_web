import newsSeed from "../../../../packages/content/news.json";
import type { NewsArticle } from "@/types/article";

const seedArticles = newsSeed as unknown as NewsArticle[];

export async function loadNews(): Promise<{
  articles: NewsArticle[];
  apiConnected: boolean;
}> {
  const apiBase = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

  try {
    const response = await fetch(`${apiBase}/api/v1/news`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });

    if (response.ok) {
      const articles = (await response.json()) as NewsArticle[];
      if (articles.length > 0) return { articles, apiConnected: true };
    }
  } catch {
    // Keep the reader available while the local API is stopped.
  }

  return { articles: seedArticles, apiConnected: false };
}
