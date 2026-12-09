import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/server";
import { createEmptyUserProgress, withAppStoreLock } from "@/lib/data/app-store";

export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để lưu bài đọc và đánh dấu tiến độ đọc." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const articleId = typeof data.articleId === "string" ? data.articleId : "";
  const action = data.action === "progress" ? "progress" : "toggle-save";
  if (!articleId) {
    return NextResponse.json({ ok: false, error: "Thiếu mã bài đọc." }, { status: 400 });
  }

  const result = await withAppStoreLock<{
    savedArticleIds: string[];
    status?: string;
    saved?: boolean;
  }>((store) => {
    const progress = store.userProgress[user.id] ?? createEmptyUserProgress();

    if (action === "progress") {
      const current = progress.readingProgress[articleId];
      if (!current || current.status !== "completed") {
        const scrollPercent =
          typeof data.scrollPercent === "number"
            ? Math.max(10, Math.min(100, Math.round(data.scrollPercent)))
            : 50;
        progress.readingProgress[articleId] = {
          articleId,
          status: "reading",
          scrollPercent,
          lastReadAt: Date.now(),
        };
        store.userProgress[user.id] = progress;
        return {
          result: { savedArticleIds: progress.savedArticleIds, status: "reading" },
          mutate: true,
        };
      }
      return {
        result: { savedArticleIds: progress.savedArticleIds, status: current.status },
      };
    }

    const exists = progress.savedArticleIds.includes(articleId);
    progress.savedArticleIds = exists
      ? progress.savedArticleIds.filter((id) => id !== articleId)
      : [articleId, ...progress.savedArticleIds];
    store.userProgress[user.id] = progress;
    return {
      result: {
        saved: !exists,
        savedArticleIds: progress.savedArticleIds,
      },
      mutate: true,
    };
  });

  return NextResponse.json({ ok: true, ...result });
}
