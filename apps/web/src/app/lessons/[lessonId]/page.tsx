import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LessonPlayer } from "@/components/LessonPlayer";
import { LoginGateBanner } from "@/components/LoginGateBanner";
import { KANJI_LIST } from "@/data/curriculum/kanjiData";
import { CURRICULUM_LESSONS, getLessonById } from "@/data/curriculum/lessons";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";

export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  const lesson = getLessonById(lessonId);
  if (!lesson) {
    notFound();
  }

  const user = await getServerUser();
  const isAuthenticated = Boolean(user);

  const sameLevelLessons = CURRICULUM_LESSONS.filter(
    (item) => item.level === lesson.level,
  );
  const currentIdx = sameLevelLessons.findIndex((item) => item.id === lesson.id);
  const nextLesson =
    currentIdx >= 0 && currentIdx + 1 < sameLevelLessons.length
      ? sameLevelLessons[currentIdx + 1]
      : null;

  if (!isAuthenticated && !lesson.isSample) {
    return (
      <AppShell user={null}>
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
          <div className="rounded-2xl border border-[var(--color-line)] bg-white p-6">
            <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)]">
              {lesson.level} · {lesson.stageTitle}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-[var(--color-ink)]">
              {lesson.title}
            </h1>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              {lesson.summary}
            </p>
          </div>
          <LoginGateBanner
            title="Bài học chuyên sâu dành cho học viên đã đăng nhập"
            description="Khách dùng thử có thể học trọn bài mẫu miễn phí của mỗi cấp N5–N1. Đăng nhập để mở bài tiếp theo, lưu tiến độ và tạo lộ trình cá nhân."
            nextPath={`/lessons/${lesson.id}`}
          />
        </div>
      </AppShell>
    );
  }

  const progress = user ? await getUserProgress(user.id) : null;
  const initialCompleted = progress
    ? progress.completedLessonIds.includes(lesson.id)
    : false;
  const kanjiDetails = KANJI_LIST.filter((k) =>
    lesson.kanjiLiterals.includes(k.literal),
  );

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
      <LessonPlayer
        lesson={lesson}
        kanjiDetails={kanjiDetails}
        isAuthenticated={isAuthenticated}
        initialCompleted={initialCompleted}
        initialShowFurigana={user?.showFurigana ?? true}
        nextLessonId={nextLesson?.id ?? null}
      />
    </AppShell>
  );
}
