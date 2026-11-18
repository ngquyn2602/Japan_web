import { NewsReader } from "@/components/NewsReader";
import { loadNews } from "@/lib/news";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { articles, apiConnected } = await loadNews();
  return <NewsReader articles={articles} apiConnected={apiConnected} />;
}
