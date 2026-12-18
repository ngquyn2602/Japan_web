"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useMemo, useRef, useState } from "react";
import { createBrowserApiClient, extractApiErrorMessage } from "@jpan/api-client";
import type { ReadingArticle, ReadingArticleVocabulary } from "@/data/articles";
import { extractKanjiDetails } from "@/data/curriculum/kanjiData";
import { playJapaneseSpeech, stopSpeech } from "@/utils/speech";

interface ArticleReaderViewProps {
  article: ReadingArticle;
  isAuthenticated: boolean;
  initialCompleted: boolean;
  initialSaved: boolean;
  initialShowFurigana: boolean;
}

export function ArticleReaderView({
  article,
  isAuthenticated,
  initialCompleted,
  initialSaved,
  initialShowFurigana,
}: ArticleReaderViewProps) {
  const [showFurigana, setShowFurigana] = useState(initialShowFurigana);
  const [showTranslation, setShowTranslation] = useState(true);
  const [showRomaji, setShowRomaji] = useState(false);
  const [rate, setRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [selectedVocabId, setSelectedVocabId] = useState<string | null>(
    article.vocabulary[0]?.id ?? null,
  );
  const [savedVocabIds, setSavedVocabIds] = useState<string[]>([]);
  const [isBookmarked, setIsBookmarked] = useState(initialSaved);
  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [notice, setNotice] = useState<string | null>(null);

  // Timed reading state (auto-active if article has timedLimitSeconds)
  const hasDefaultTimer = Boolean(article.timedLimitSeconds);
  const [timerActive, setTimerActive] = useState(hasDefaultTimer);
  const [secondsLeft, setSecondsLeft] = useState(
    article.timedLimitSeconds ?? article.readMinutes * 60,
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const interactedAtRef = useRef<number | null>(null);

  const markRealInteraction = () => {
    if (interactedAtRef.current === null) {
      interactedAtRef.current = Date.now();
      if (isAuthenticated) {
        void fetch("/api/read/bookmark", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            articleId: article.id,
            action: "progress",
            scrollPercent: 60,
          }),
        }).catch(() => undefined);
      }
    }
  };

  useEffect(() => {
    if (!timerActive || quizSubmitted || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerActive, quizSubmitted, secondsLeft]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const selectedVocab: ReadingArticleVocabulary | undefined = useMemo(
    () =>
      article.vocabulary.find((v) => v.id === selectedVocabId) ??
      article.vocabulary[0],
    [article.vocabulary, selectedVocabId],
  );

  const selectedKanjiDetails = useMemo(
    () => (selectedVocab ? extractKanjiDetails(selectedVocab.word) : []),
    [selectedVocab],
  );

  const handleSpeakArticle = () => {
    markRealInteraction();
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    const fullText = article.paragraphs
      .map((p) => p.tokens.map((t) => t.text).join(""))
      .join("。");
    setIsSpeaking(true);
    playJapaneseSpeech(fullText, rate, () => setIsSpeaking(false));
  };

  const handleSaveToNotebook = async (vocab: ReadingArticleVocabulary) => {
    markRealInteraction();
    if (!isAuthenticated) {
      setNotice("Vui lòng đăng nhập để lưu từ vào Sổ từ và ôn tập lặp lại ngắt quãng.");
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
          level: article.level,
          partOfSpeech: "noun",
          exampleJa: vocab.example,
          exampleVi: vocab.exampleTranslation,
          source: "article",
          tags: [article.title],
          notes: vocab.romaji ? `Romaji: ${vocab.romaji}` : "",
          mnemonicVi: "",
        },
      });
      if (response.response.ok && response.data?.ok) {
        setSavedVocabIds((prev) => (prev.includes(vocab.id) ? prev : [...prev, vocab.id]));
        setNotice(`Đã lưu "${vocab.word}" vào Sổ từ.`);
        void api.POST("/api/v1/activity/events", {
          body: {
            clientEventId: `word-save:${article.id}:${vocab.id}`,
            eventType: "word_save",
            count: 1,
            durationSeconds: 0,
            targetId: article.id,
          },
        });
      } else {
        setNotice(extractApiErrorMessage(response.error, "Không thể lưu từ lúc này. Vui lòng thử lại."));
      }
    } catch {
      setNotice("Không thể lưu từ lúc này. Vui lòng thử lại.");
    }
  };

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      setNotice("Vui lòng đăng nhập để lưu bài đọc.");
      return;
    }
    const response = await fetch("/api/read/bookmark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId: article.id, action: "toggle-save" }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      saved?: boolean;
    };
    if (response.ok && data.ok) {
      setIsBookmarked(Boolean(data.saved));
    }
  };

  const handleSubmitAndComplete = async (markOnly = false) => {
    markRealInteraction();
    if (!markOnly) {
      setQuizSubmitted(true);
    }

    const total = article.questions.length;
    const correct = markOnly
      ? total
      : article.questions.filter((q) => answers[q.id] === q.answerIndex).length;

    if (!isAuthenticated) {
      setIsCompleted(true);
      setNotice("Bạn đã hoàn thành bài đọc (đăng nhập để lưu kết quả và điểm yếu lâu dài).");
      return;
    }

    const wrongItems = markOnly
      ? []
      : article.questions
          .filter((q) => answers[q.id] !== q.answerIndex)
          .map((q) => ({
            mode: article.timedLimitSeconds ? "timed-reading" : "article-reading",
            skill: "reading" as const,
            level: article.level,
            prompt: q.question,
            userAnswer:
              typeof answers[q.id] === "number"
                ? q.options[answers[q.id]] ?? "Chưa chọn"
                : "Chưa chọn",
            correctAnswer: q.options[q.answerIndex] ?? "",
            explanation: q.explanation,
          }));

    const elapsedSec = interactedAtRef.current
      ? Math.max(20, Math.round((Date.now() - interactedAtRef.current) / 1000))
      : article.readMinutes * 45;

    setSubmitting(true);
    try {
      const response = await fetch("/api/progress/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skill: "reading",
          mode: article.timedLimitSeconds ? "timed-reading" : "article-reading",
          targetId: article.id,
          durationSeconds: elapsedSec,
          itemsCompleted: Math.max(1, total),
          correctCount: correct,
          totalCount: total,
          completedArticleId: article.id,
          wrongItems,
          level: article.level,
        }),
      });
      if (response.ok) {
        setIsCompleted(true);
        setNotice("Đã lưu kết quả đọc hiểu và đánh dấu hoàn thành bài đọc!");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const correctCount = article.questions.filter(
    (q) => answers[q.id] === q.answerIndex,
  ).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={"/read" as Route}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
          >
            ← Kho bài đọc
          </Link>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            {article.level}
          </span>
          {isCompleted && (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              ✓ Đã hoàn thành
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFurigana((prev) => !prev)}
            aria-pressed={showFurigana}
            className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold ${
              showFurigana
                ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)]"
                : "border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]"
            }`}
          >
            Furigana: {showFurigana ? "Bật" : "Tắt"}
          </button>

          <button
            type="button"
            onClick={() => setShowTranslation((prev) => !prev)}
            aria-pressed={showTranslation}
            className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold ${
              showTranslation
                ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)]"
                : "border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]"
            }`}
          >
            Dịch Việt: {showTranslation ? "Hiện" : "Ẩn"}
          </button>

          <button
            type="button"
            onClick={() => setShowRomaji((prev) => !prev)}
            aria-pressed={showRomaji}
            className="min-h-[38px] rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-ink-muted)]"
          >
            Romaji: {showRomaji ? "Hiện" : "Ẩn"}
          </button>

          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            className="min-h-[38px] rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-ink)]"
          >
            {isBookmarked ? "★ Đã lưu bài" : "☆ Lưu bài"}
          </button>

          {timerActive ? (
            <span
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                secondsLeft <= 30
                  ? "bg-rose-100 text-rose-800"
                  : "bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
              }`}
              aria-live="polite"
            >
              ⏱ {secondsLeft === 0 ? "Hết giờ!" : formatTimer(secondsLeft)}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSecondsLeft(article.timedLimitSeconds ?? article.readMinutes * 60);
                setTimerActive(true);
              }}
              className="min-h-[38px] rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)]"
            >
              ⏱ Bật bấm giờ
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--color-sky)] bg-[var(--color-sky-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-sky-dark)]"
        >
          {notice}
        </div>
      )}

      {/* Main grid: Article left + Word/Kanji Inspector right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <article className="rounded-3xl border border-[var(--color-line)] bg-white p-6 sm:p-8 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-sky)]">
              {article.heroKicker}
            </p>
            <h1 className="font-ja mt-2 text-2xl sm:text-3xl font-bold text-[var(--color-ink)]" lang="ja">
              {article.title}
            </h1>
            {showFurigana && (
              <p className="text-sm text-[var(--color-ink-muted)]" lang="ja">
                {article.titleReading}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-[var(--color-line)] py-3">
              <button
                type="button"
                onClick={handleSpeakArticle}
                className="min-h-[40px] rounded-xl bg-[var(--color-sky)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-sky-hover)]"
              >
                {isSpeaking ? "⏸ Dừng đọc" : "▶ Nghe đọc toàn bài"}
              </button>
              <label className="flex items-center gap-2 text-xs font-bold text-[var(--color-ink-muted)]">
                Tốc độ:
                <select
                  value={rate}
                  onChange={(e) => setRate(Number.parseFloat(e.target.value))}
                  className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-1 text-xs font-semibold text-[var(--color-ink)]"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1.0}>1.0x</option>
                  <option value={1.2}>1.2x</option>
                </select>
              </label>
              <span className="text-xs text-[var(--color-ink-muted)]">
                Nguồn: {article.sourceName} · {article.license}
              </span>
            </div>

            <div className="mt-6 space-y-6">
              {article.paragraphs.map((paragraph, pIdx) => (
                <div
                  key={pIdx}
                  className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4 sm:p-5"
                >
                  <p className="font-ja text-lg sm:text-xl leading-loose text-[var(--color-ink)]" lang="ja">
                    {paragraph.tokens.map((token, tIdx) => {
                      const content =
                        showFurigana && token.reading ? (
                          <ruby>
                            {token.text}
                            <rt>{token.reading}</rt>
                          </ruby>
                        ) : (
                          token.text
                        );
                      if (!token.vocabularyId) {
                        return <span key={tIdx}>{content}</span>;
                      }
                      const active = selectedVocab?.id === token.vocabularyId;
                      return (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => {
                            markRealInteraction();
                            setSelectedVocabId(token.vocabularyId!);
                          }}
                          className={`mx-0.5 rounded-md px-1 py-0.5 font-bold underline decoration-dotted underline-offset-4 transition-colors ${
                            active
                              ? "bg-[var(--color-brand)] text-white"
                              : "bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)] hover:bg-[var(--color-sky)] hover:text-white"
                          }`}
                          title="Chạm để xem nghĩa, Hán tự và lưu vào Sổ từ"
                        >
                          {content}
                        </button>
                      );
                    })}
                  </p>

                  {showRomaji && (
                    <p className="mt-2 text-xs italic text-[var(--color-ink-muted)]">
                      {paragraph.romaji}
                    </p>
                  )}

                  {showTranslation && (
                    <p className="mt-2.5 border-t border-[var(--color-line)] pt-2.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                      {paragraph.translation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </article>

          {/* End-of-article Comprehension Questions */}
          <section
            aria-labelledby="article-questions-heading"
            className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 shadow-xs space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="article-questions-heading" className="text-xl font-extrabold text-[var(--color-ink)]">
                Câu hỏi đọc hiểu cuối bài
              </h2>
              <button
                type="button"
                onClick={() => void handleSubmitAndComplete(true)}
                disabled={submitting}
                className="min-h-[38px] rounded-xl border border-[var(--color-sky)] bg-white px-3.5 py-1.5 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
              >
                {isCompleted ? "✓ Đã đánh dấu hoàn thành" : "Đánh dấu hoàn thành"}
              </button>
            </div>

            <div className="space-y-4">
              {article.questions.map((q, qIdx) => {
                const picked = answers[q.id];
                const isCorrect = picked === q.answerIndex;
                return (
                  <fieldset
                    key={q.id}
                    className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4"
                  >
                    <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
                      Câu {qIdx + 1}: {q.question}
                    </legend>
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = picked === optIdx;
                        let style = "border-[var(--color-line)] bg-white";
                        if (quizSubmitted) {
                          if (optIdx === q.answerIndex) {
                            style = "border-emerald-600 bg-emerald-50 font-bold text-emerald-900";
                          } else if (selected) {
                            style = "border-rose-600 bg-rose-50 text-rose-900";
                          }
                        } else if (selected) {
                          style = "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold";
                        }

                        return (
                          <label
                            key={optIdx}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm ${style}`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={selected}
                              onChange={() => {
                                markRealInteraction();
                                setQuizSubmitted(false);
                                setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                              }}
                              className="accent-[var(--color-brand)]"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>

                    {quizSubmitted && (
                      <p
                        className={`mt-3 text-xs font-semibold ${
                          isCorrect ? "text-emerald-800" : "text-rose-800"
                        }`}
                      >
                        {isCorrect ? "✓ Chính xác! " : "✕ Chưa đúng. "}
                        {q.explanation}
                      </p>
                    )}
                  </fieldset>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void handleSubmitAndComplete(false)}
                disabled={submitting}
                className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
              >
                {submitting ? "Đang lưu..." : "Kiểm tra đáp án & Hoàn thành bài"}
              </button>

              {quizSubmitted && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold text-[var(--color-sky-dark)]">
                    Đúng {correctCount}/{article.questions.length} câu
                  </span>
                  {correctCount < article.questions.length && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...answers };
                        for (const q of article.questions) {
                          if (next[q.id] !== q.answerIndex) delete next[q.id];
                        }
                        setAnswers(next);
                        setQuizSubmitted(false);
                      }}
                      className="rounded-lg border border-[var(--color-brand)] px-3 py-1.5 text-xs font-bold text-[var(--color-brand)]"
                    >
                      Làm lại câu sai
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Sticky Word & Kanji Inspector */}
        <aside className="lg:col-span-4" aria-label="Chi tiết từ vựng đã chọn">
          <div className="sticky top-24 rounded-3xl border-2 border-[var(--color-line)] bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
              <h2 className="text-base font-extrabold text-[var(--color-ink)]">
                Tra từ &amp; Hán tự trong bài
              </h2>
              <span className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Chạm từ được tô nền
              </span>
            </div>

            {selectedVocab ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-ja text-2xl font-bold text-[var(--color-ink)]" lang="ja">
                      {selectedVocab.word}
                    </div>
                    <div className="text-sm font-semibold text-[var(--color-sky)]" lang="ja">
                      {selectedVocab.reading} ({selectedVocab.romaji})
                    </div>
                    <span className="mt-1 inline-block rounded-full bg-[var(--color-sky-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-sky-dark)]">
                      {selectedVocab.level} · {selectedVocab.partOfSpeech}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => playJapaneseSpeech(selectedVocab.reading || selectedVocab.word, rate)}
                    className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)]"
                    aria-label={`Nghe phát âm ${selectedVocab.word}`}
                  >
                    🔊 Nghe
                  </button>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">Nghĩa</p>
                  <p className="mt-0.5 text-base font-bold text-[var(--color-ink)]">
                    {selectedVocab.meaning}
                  </p>
                  {selectedVocab.hanViet && (
                    <p className="mt-1 text-xs font-semibold text-[var(--color-sky-dark)]">
                      Âm Hán-Việt: {selectedVocab.hanViet}
                    </p>
                  )}
                </div>

                {selectedKanjiDetails.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3">
                    <p className="text-xs font-bold text-[var(--color-sky-dark)]">
                      Thông tin Hán tự thành phần
                    </p>
                    {selectedKanjiDetails.map((k) => (
                      <div key={k.literal} className="text-xs text-[var(--color-ink)]">
                        <strong className="font-ja text-base text-[var(--color-brand)]" lang="ja">
                          {k.literal}
                        </strong>{" "}
                        · <strong>{k.hanViet}</strong> ({k.meaning}) · On:{" "}
                        {k.onyomi.join(", ") || "—"} · Kun: {k.kunyomi.join(", ") || "—"} ·{" "}
                        {k.strokes} nét
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-xl bg-[var(--color-canvas)] p-3 text-xs">
                  <p className="font-bold text-[var(--color-ink-muted)]">Ví dụ:</p>
                  <p className="font-ja mt-1 font-bold text-[var(--color-ink)]" lang="ja">
                    {selectedVocab.example}
                  </p>
                  <p className="mt-0.5 text-[var(--color-ink-muted)]">
                    {selectedVocab.exampleTranslation}
                  </p>
                </div>

                {selectedVocab.relatedWords && selectedVocab.relatedWords.length > 0 && (
                  <div className="text-xs text-[var(--color-ink-muted)]">
                    <strong>Từ liên quan:</strong> {selectedVocab.relatedWords.join(" · ")}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleSaveToNotebook(selectedVocab)}
                  disabled={savedVocabIds.includes(selectedVocab.id)}
                  className={`min-h-[42px] w-full rounded-xl px-4 py-2 text-xs font-bold ${
                    savedVocabIds.includes(selectedVocab.id)
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)]"
                  }`}
                >
                  {savedVocabIds.includes(selectedVocab.id)
                    ? "✓ Đã lưu vào Sổ từ"
                    : "+ Lưu từ này vào Sổ từ"}
                </button>
              </div>
            ) : (
              <p className="text-sm text-[var(--color-ink-muted)]">
                Chọn một từ nổi bật trong bài để xem chi tiết.
              </p>
            )}

            {/* Quick list of all vocabulary in article */}
            <div className="border-t border-[var(--color-line)] pt-3">
              <p className="text-xs font-bold text-[var(--color-ink-muted)]">
                Từ vựng trong bài ({article.vocabulary.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {article.vocabulary.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      markRealInteraction();
                      setSelectedVocabId(v.id);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      selectedVocab?.id === v.id
                        ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
                        : "border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink)]"
                    }`}
                  >
                    <span className="font-ja" lang="ja">{v.word}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
