"use client";

import Link from "next/link";
import type { Route } from "next";
import { useRef, useState } from "react";
import { createBrowserApiClient, extractApiErrorMessage } from "@jpan/api-client";
import type { CurriculumLesson } from "@/data/curriculum/lessons";
import type { KanjiItem } from "@/data/curriculum/kanjiData";
import { playJapaneseSpeech } from "@/utils/speech";
import { LoginGateBanner } from "./LoginGateBanner";

interface LessonPlayerProps {
  lesson: CurriculumLesson;
  kanjiDetails: KanjiItem[];
  isAuthenticated: boolean;
  initialCompleted: boolean;
  initialShowFurigana: boolean;
  nextLessonId: string | null;
}

export function LessonPlayer({
  lesson,
  kanjiDetails,
  isAuthenticated,
  initialCompleted,
  initialShowFurigana,
  nextLessonId,
}: LessonPlayerProps) {
  const [showFurigana, setShowFurigana] = useState(initialShowFurigana);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(initialCompleted);
  const [savedVocabIds, setSavedVocabIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [requireLoginToast, setRequireLoginToast] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  const markStarted = () => {
    if (startedAtRef.current === null) {
      startedAtRef.current = Date.now();
    }
  };

  const handleSaveWord = async (vocab: CurriculumLesson["vocabulary"][number]) => {
    if (!isAuthenticated) {
      setRequireLoginToast(true);
      setNotice("Đăng nhập để lưu từ vựng vào Sổ từ cá nhân và tạo lộ trình cá nhân.");
      return;
    }

    try {
      const api = createBrowserApiClient();
      const response = await api.POST("/api/v1/vocab", {
        body: {
          word: vocab.word,
          reading: vocab.reading,
          meaningVi: vocab.meaning,
          hanViet: vocab.hanViet ?? null,
          level: lesson.level,
          partOfSpeech: "noun",
          exampleJa: vocab.example.ja,
          exampleVi: vocab.example.vi,
          source: "lesson",
          tags: [lesson.title],
          notes: vocab.romaji ? `Romaji: ${vocab.romaji}` : "",
          mnemonicVi: "",
        },
      });
      if (response.response.ok && response.data?.ok) {
        setSavedVocabIds((prev) => (prev.includes(vocab.id) ? prev : [...prev, vocab.id]));
        setNotice(`Đã lưu "${vocab.word}" vào Sổ từ của bạn.`);
      } else {
        setNotice(extractApiErrorMessage(response.error, "Không thể lưu từ vào Sổ từ."));
      }
    } catch {
      setNotice("Không thể kết nối máy chủ khi lưu vào Sổ từ.");
    }
  };

  const handleSubmitExercises = async () => {
    markStarted();
    setSubmitted(true);
    const total = lesson.exercises.length;
    const correct = lesson.exercises.filter(
      (ex) => answers[ex.id] === ex.answerIndex,
    ).length;

    if (!isAuthenticated) {
      setCompleted(true);
      return;
    }

    const wrongItems = lesson.exercises
      .filter((ex) => answers[ex.id] !== ex.answerIndex)
      .map((ex) => ({
        mode: "lesson-exercise",
        skill: "grammar" as const,
        level: lesson.level,
        prompt: ex.prompt,
        userAnswer:
          typeof answers[ex.id] === "number" ? ex.options[answers[ex.id]] ?? "Chưa chọn" : "Chưa chọn",
        correctAnswer: ex.options[ex.answerIndex] ?? "",
        explanation: ex.explanation,
      }));

    setSaving(true);
    try {
      const elapsedSec = startedAtRef.current
        ? Math.max(20, Math.round((Date.now() - startedAtRef.current) / 1000))
        : 60;
      const response = await fetch("/api/progress/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skill: "grammar",
          mode: "lesson-exercise",
          targetId: lesson.id,
          durationSeconds: elapsedSec,
          itemsCompleted: total,
          correctCount: correct,
          totalCount: total,
          completedLessonId: lesson.id,
          wrongItems,
          level: lesson.level,
        }),
      });
      if (response.ok) {
        setCompleted(true);
        setNotice("Đã ghi nhận hoàn thành bài học vào tiến độ của bạn.");
      }
    } finally {
      setSaving(false);
    }
  };

  const correctCount = lesson.exercises.filter(
    (ex) => answers[ex.id] === ex.answerIndex,
  ).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
      {/* Header */}
      <div className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/levels/${lesson.level}` as Route}
              className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
            >
              ← Lộ trình {lesson.level}
            </Link>
            <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)]">
              {lesson.stageTitle}
            </span>
            {lesson.isSample && (
              <span className="rounded-full bg-[var(--color-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--color-brand)]">
                Bài mẫu hoàn chỉnh ({lesson.level})
              </span>
            )}
            {completed && (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                ✓ Đã hoàn thành
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFurigana((prev) => !prev)}
            className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-1.5 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
            aria-pressed={showFurigana}
          >
            Furigana: {showFurigana ? "Bật" : "Tắt"}
          </button>
        </div>

        <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
          {lesson.title}
        </h1>
        <p className="font-ja mt-1 text-lg text-[var(--color-sky)]" lang="ja">
          {lesson.titleJa}
        </p>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{lesson.summary}</p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--color-sky)] bg-[var(--color-sky-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-sky-dark)]"
        >
          {notice}
        </div>
      )}

      {requireLoginToast && !isAuthenticated && (
        <LoginGateBanner
          compact
          title="Đăng nhập để lưu từ vựng vào Sổ từ"
          nextPath={`/lessons/${lesson.id}`}
        />
      )}

      {/* Beginner Guide (highlighted for N5) */}
      {lesson.beginnerGuide && (
        <section
          aria-labelledby="beginner-guide-heading"
          className="rounded-2xl border-2 border-[var(--color-sky)] bg-[var(--color-sky-soft)]/50 p-5 sm:p-6"
        >
          <h2 id="beginner-guide-heading" className="text-lg font-extrabold text-[var(--color-sky-dark)]">
            {lesson.beginnerGuide.title}
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-[var(--color-ink)]">
            {lesson.beginnerGuide.points.map((point) => (
              <li key={point} className="leading-relaxed">
                {point}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Grammar Lectures */}
      <section aria-labelledby="grammar-lecture-heading" className="space-y-4">
        <h2 id="grammar-lecture-heading" className="text-xl font-extrabold text-[var(--color-ink)]">
          1. Bài giảng ngữ pháp chi tiết
        </h2>
        {lesson.grammarLectures.map((lecture) => (
          <article
            key={lecture.id}
            className="rounded-2xl border border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-ja text-xl font-bold text-[var(--color-brand)]" lang="ja">
                {lecture.pattern}
              </h3>
              <span className="rounded-lg bg-[var(--color-canvas)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)] border border-[var(--color-line)]">
                {lecture.formula}
              </span>
            </div>

            <p className="text-sm font-bold text-[var(--color-ink)]">
              Nghĩa: {lecture.meaning}
            </p>
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {lecture.explanation}
            </p>

            {lecture.commonMistake && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Lưu ý lỗi hay gặp:</strong> {lecture.commonMistake}
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-sky)]">
                Ví dụ minh họa
              </p>
              {lecture.examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5"
                >
                  <div>
                    <p className="font-ja text-base font-bold text-[var(--color-ink)]" lang="ja">
                      {ex.ja}
                    </p>
                    {showFurigana && (
                      <p className="text-xs text-[var(--color-sky-dark)]" lang="ja">
                        {ex.reading} · <span className="italic">{ex.romaji}</span>
                      </p>
                    )}
                    <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{ex.vi}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => playJapaneseSpeech(ex.ja, 1.0)}
                    className="min-h-[40px] shrink-0 rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
                    aria-label={`Nghe ví dụ ${ex.ja}`}
                  >
                    🔊 Nghe câu
                  </button>
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>

      {/* Vocabulary */}
      <section aria-labelledby="lesson-vocab-heading" className="space-y-4">
        <h2 id="lesson-vocab-heading" className="text-xl font-extrabold text-[var(--color-ink)]">
          2. Từ vựng trọng tâm &amp; cách ghi nhớ
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {lesson.vocabulary.map((vocab) => {
            const isSaved = savedVocabIds.includes(vocab.id);
            return (
              <div
                key={vocab.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-ja text-2xl font-bold text-[var(--color-ink)]" lang="ja">
                        {vocab.word}
                      </span>
                      {showFurigana && (
                        <p className="text-sm text-[var(--color-sky)]" lang="ja">
                          {vocab.reading} ({vocab.romaji})
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => playJapaneseSpeech(vocab.reading || vocab.word, 1.0)}
                      className="min-h-[38px] rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
                      aria-label={`Phát âm ${vocab.word}`}
                    >
                      🔊 Nghe
                    </button>
                  </div>

                  {vocab.hanViet && (
                    <span className="mt-2 inline-block rounded-md bg-[var(--color-sky-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-sky-dark)]">
                      Hán-Việt: {vocab.hanViet}
                    </span>
                  )}

                  <p className="mt-2 text-sm font-bold text-[var(--color-ink)]">
                    {vocab.meaning}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                    <strong>Mẹo nhớ:</strong> {vocab.mnemonic}
                  </p>

                  <div className="mt-3 rounded-xl bg-[var(--color-canvas)] p-3 text-xs">
                    <p className="font-ja font-bold text-[var(--color-ink)]" lang="ja">
                      {vocab.example.ja}
                    </p>
                    <p className="mt-0.5 text-[var(--color-ink-muted)]">{vocab.example.vi}</p>
                  </div>

                  {vocab.relatedWords.length > 0 && (
                    <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                      <strong>Từ liên quan:</strong> {vocab.relatedWords.join(" · ")}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveWord(vocab)}
                  disabled={isSaved}
                  className={`min-h-[40px] w-full rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                    isSaved
                      ? "bg-emerald-100 text-emerald-800"
                      : "border border-[var(--color-sky)] bg-white text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
                  }`}
                >
                  {isSaved ? "✓ Đã lưu vào Sổ từ" : "+ Lưu vào Sổ từ"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Kanji */}
      {kanjiDetails.length > 0 && (
        <section aria-labelledby="lesson-kanji-heading" className="space-y-4">
          <h2 id="lesson-kanji-heading" className="text-xl font-extrabold text-[var(--color-ink)]">
            3. Hán tự xuất hiện trong bài
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {kanjiDetails.map((kanji) => (
              <div
                key={kanji.literal}
                className="rounded-2xl border border-[var(--color-line)] bg-white p-4 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="font-ja flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-sky-soft)] text-2xl font-bold text-[var(--color-sky-dark)]"
                    lang="ja"
                  >
                    {kanji.literal}
                  </span>
                  <div>
                    <div className="text-sm font-extrabold text-[var(--color-ink)]">
                      {kanji.hanViet} — {kanji.meaning}
                    </div>
                    <div className="text-xs text-[var(--color-ink-muted)]">
                      Bộ {kanji.radical} · {kanji.strokes} nét
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                  <strong>On:</strong> {kanji.onyomi.join(", ") || "—"} ·{" "}
                  <strong>Kun:</strong> {kanji.kunyomi.join(", ") || "—"}
                </p>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)]">{kanji.mnemonic}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related practice */}
      <section aria-labelledby="related-content-heading" className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
        <h2 id="related-content-heading" className="text-base font-extrabold text-[var(--color-ink)]">
          4. Nội dung luyện tập liên quan
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {lesson.relatedPracticeModes.map((item) => (
            <Link
              key={item.href}
              href={item.href as Route}
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
            >
              {item.label} →
            </Link>
          ))}
        </div>
      </section>

      {/* Exercises */}
      <section aria-labelledby="lesson-quiz-heading" className="rounded-2xl border-2 border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <h2 id="lesson-quiz-heading" className="text-xl font-extrabold text-[var(--color-ink)]">
          5. Bài tập ngắn kiểm tra nhanh
        </h2>

        <div className="space-y-4">
          {lesson.exercises.map((ex, qIdx) => {
            const picked = answers[ex.id];
            const isCorrect = picked === ex.answerIndex;
            return (
              <fieldset
                key={ex.id}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4"
              >
                <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
                  Câu {qIdx + 1}: {ex.prompt}
                </legend>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ex.options.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    let tone = "border-[var(--color-line)] bg-white hover:bg-[var(--color-sky-soft)]/50";
                    if (submitted) {
                      if (optIdx === ex.answerIndex) {
                        tone = "border-emerald-600 bg-emerald-50 text-emerald-900 font-bold";
                      } else if (selected) {
                        tone = "border-rose-600 bg-rose-50 text-rose-900";
                      }
                    } else if (selected) {
                      tone = "border-[var(--color-sky)] bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)] font-bold";
                    }

                    return (
                      <label
                        key={optIdx}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm transition-colors ${tone}`}
                      >
                        <input
                          type="radio"
                          name={ex.id}
                          checked={selected}
                          onChange={() => {
                            markStarted();
                            setSubmitted(false);
                            setAnswers((prev) => ({ ...prev, [ex.id]: optIdx }));
                          }}
                          className="accent-[var(--color-brand)]"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
                {submitted && (
                  <p
                    className={`mt-3 text-xs font-medium ${
                      isCorrect ? "text-emerald-800" : "text-rose-800"
                    }`}
                  >
                    {isCorrect ? "✓ Chính xác! " : "✕ Chưa đúng. "}
                    {ex.explanation}
                  </p>
                )}
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleSubmitExercises()}
            disabled={saving}
            className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
          >
            {saving ? "Đang lưu kết quả..." : "Nộp bài & Hoàn thành bài học"}
          </button>

          {submitted && (
            <p className="text-sm font-bold text-[var(--color-sky-dark)]">
              Kết quả: {correctCount}/{lesson.exercises.length} câu đúng
            </p>
          )}
        </div>
      </section>

      {/* Post-sample login gate for guest OR next lesson link for authenticated */}
      {!isAuthenticated && (completed || lesson.isSample) && (
        <LoginGateBanner
          title={
            completed
              ? `Bạn đã học xong bài mẫu ${lesson.level}!`
              : "Muốn học tiếp các bài sâu hơn và lưu tiến độ?"
          }
          description="Đăng nhập để mở bài tiếp theo, lưu tiến độ và tạo lộ trình cá nhân cho riêng bạn."
          nextPath={nextLessonId ? `/lessons/${nextLessonId}` : `/levels/${lesson.level}`}
        />
      )}

      {isAuthenticated && nextLessonId && (
        <div className="flex justify-end">
          <Link
            href={`/lessons/${nextLessonId}` as Route}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--color-sky)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-sky-hover)]"
          >
            Học bài tiếp theo →
          </Link>
        </div>
      )}
    </div>
  );
}
