import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress, summarizeUserProgress } from "@/lib/data/app-store";

export async function GET() {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để xem tiến độ học tập của bạn." },
      { status: 401 },
    );
  }

  const progress = await getUserProgress(user.id);
  const summary = summarizeUserProgress(progress, user.dailyGoalMinutes ?? 20);

  return NextResponse.json({
    ok: true,
    summary,
    progress: {
      completedLessonIds: progress.completedLessonIds,
      completedArticleIds: progress.completedArticleIds,
      savedArticleIds: progress.savedArticleIds,
      readingProgress: progress.readingProgress,
      practiceHistory: progress.practiceHistory.slice(0, 20),
      wrongBank: progress.wrongBank.slice(0, 30),
      activityLogs: progress.activityLogs.slice(-30).reverse(),
    },
  });
}
