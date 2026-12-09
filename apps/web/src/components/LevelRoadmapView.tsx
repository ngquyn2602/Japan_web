import Link from "next/link";
import type { Route } from "next";
import { CURRICULUM_LESSONS } from "@/data/curriculum/lessons";
import { JLPT_LEVELS, LEVEL_OVERVIEWS } from "@/data/curriculum/overview";
import type { JlptLevel } from "@/types";
import { LoginGateBanner } from "./LoginGateBanner";

interface LevelRoadmapViewProps {
  level: JlptLevel;
  isAuthenticated: boolean;
  completedLessonIds: string[];
  skillProgress: {
    vocab: number;
    kanji: number;
    grammar: number;
    reading: number;
    listening: number;
  };
}

export function LevelRoadmapView({
  level,
  isAuthenticated,
  completedLessonIds,
  skillProgress,
}: LevelRoadmapViewProps) {
  const overview = LEVEL_OVERVIEWS[level];
  const levelLessons = CURRICULUM_LESSONS.filter((lesson) => lesson.level === level);
  const nextRecommendedId =
    levelLessons.find((lesson) => !completedLessonIds.includes(lesson.id))?.id ??
    overview.sampleLessonId;

  const progressCards = [
    { label: "Từ vựng", percent: skillProgress.vocab, href: `/practice?mode=vocab-flashcard&level=${level}` },
    { label: "Hán tự", percent: skillProgress.kanji, href: `/practice?mode=kanji-recognition&level=${level}` },
    { label: "Ngữ pháp", percent: skillProgress.grammar, href: `/practice?mode=grammar-quiz&level=${level}` },
    { label: "Đọc hiểu", percent: skillProgress.reading, href: `/read` },
    { label: "Nghe hiểu", percent: skillProgress.listening, href: `/listen` },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Level switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            Lộ trình {overview.label}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            {overview.label} — {overview.tagline}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--color-ink-muted)]">
            {overview.description}
          </p>
        </div>

        <nav aria-label="Chuyển cấp độ JLPT" className="flex flex-wrap gap-2">
          {JLPT_LEVELS.map((lvl) => {
            const active = lvl === level;
            return (
              <Link
                key={lvl}
                href={`/levels/${lvl}` as Route}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[40px] items-center justify-center rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                  active
                    ? "bg-[var(--color-sky)] text-white shadow-xs"
                    : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)] hover:bg-[var(--color-sky-soft)] hover:text-[var(--color-ink)]"
                }`}
              >
                {lvl}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* 5 skill progress cards */}
      <section
        aria-label={`Tiến độ ${level} theo 5 kỹ năng`}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      >
        {progressCards.map((item) => (
          <Link
            key={item.label}
            href={item.href as Route}
            className="rounded-2xl border border-[var(--color-line)] bg-white p-4 shadow-xs hover:border-[var(--color-sky)] transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky-dark)]">
              <span>{item.label}</span>
              <span>{item.percent}%</span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-sky-soft)]">
              <div
                className="h-full rounded-full bg-[var(--color-sky)]"
                style={{ width: `${item.percent}%` }}
              />
            </div>
            <span className="mt-2 block text-[11px] font-semibold text-[var(--color-ink-muted)]">
              Luyện {item.label.toLowerCase()} →
            </span>
          </Link>
        ))}
      </section>

      {/* Transparency banner for guest */}
      {!isAuthenticated && (
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-sky-soft)]/60 p-4 text-xs sm:text-sm text-[var(--color-ink)]">
          <strong>Chế độ dùng thử:</strong> Bạn có thể học trọn vẹn <strong>bài mẫu miễn phí</strong> của cấp {level} bên dưới. Nội dung do Kotoba tự biên soạn làm bài mẫu tham khảo, không phải toàn bộ đề/giáo trình JLPT chính thức.
        </div>
      )}

      {/* Stages & lessons */}
      <section aria-label="Các chặng học" className="space-y-6">
        {overview.stages.map((stage) => {
          const stageLessons = levelLessons.filter(
            (lesson) => lesson.stageIndex === stage.stageIndex,
          );
          return (
            <div
              key={stage.stageIndex}
              className="rounded-2xl border border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs"
            >
              <div className="border-b border-[var(--color-line)] pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-sky)]">
                  Chặng {stage.stageIndex}
                </span>
                <h2 className="mt-0.5 text-lg font-extrabold text-[var(--color-ink)]">
                  {stage.title}
                </h2>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                  {stage.description}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {stageLessons.map((lesson) => {
                  const isDone = completedLessonIds.includes(lesson.id);
                  const isLockedForGuest = !isAuthenticated && !lesson.isSample;
                  const isRecommended = isAuthenticated && lesson.id === nextRecommendedId;

                  return (
                    <div
                      key={lesson.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 ${
                        isLockedForGuest
                          ? "border-[var(--color-line)] bg-[var(--color-canvas)]/70"
                          : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-sky-dark)] border border-[var(--color-line)]">
                            ~{lesson.durationMinutes} phút
                          </span>
                          {lesson.isSample && (
                            <span className="rounded-full bg-[var(--color-brand-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-brand)]">
                              Bài mẫu miễn phí
                            </span>
                          )}
                          {isDone && (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              ✓ Đã hoàn thành
                            </span>
                          )}
                          {isRecommended && !isDone && (
                            <span className="rounded-full bg-[var(--color-sky)] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              Gợi ý tiếp theo
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2.5 text-base font-extrabold text-[var(--color-ink)]">
                          {lesson.title}
                        </h3>
                        <p className="font-ja mt-0.5 text-sm text-[var(--color-sky-dark)]" lang="ja">
                          {lesson.titleJa}
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                          {lesson.summary}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[var(--color-line)]">
                        <span className="text-[11px] text-[var(--color-ink-muted)]">
                          {lesson.grammarLectures.length} ngữ pháp · {lesson.vocabulary.length} từ · {lesson.exercises.length} bài tập
                        </span>
                        {isLockedForGuest ? (
                          <Link
                            href={`/login?next=${encodeURIComponent(`/lessons/${lesson.id}`)}` as Route}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--color-brand)] bg-white px-3.5 py-1.5 text-xs font-bold text-[var(--color-brand)] hover:bg-[var(--color-brand-soft)]"
                          >
                            🔒 Đăng nhập để mở
                          </Link>
                        ) : (
                          <Link
                            href={`/lessons/${lesson.id}` as Route}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[var(--color-brand)] px-4 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)]"
                          >
                            {isDone ? "Ôn lại bài" : "Vào học"}
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {!isAuthenticated && (
        <LoginGateBanner
          title={`Mở toàn bộ lộ trình ${level} & lưu tiến độ của bạn`}
          description="Đăng nhập chỉ mất vài giây qua OTP email để mở các bài học sâu hơn và đồng bộ Sổ từ."
          nextPath={`/levels/${level}`}
        />
      )}
    </div>
  );
}
