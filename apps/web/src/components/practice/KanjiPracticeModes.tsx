"use client";

import { useMemo, useRef, useState } from "react";
import type { KanjiItem } from "@/data/curriculum/kanjiData";
import type { JlptLevel } from "@/types";
import {
  logPracticeActivity,
  PracticeResultPanel,
  type PracticeMistake,
} from "./PracticeResultPanel";

interface KanjiModeProps {
  items: KanjiItem[];
  allItems: KanjiItem[];
  variant: "kanji-recognition" | "kanji-reading";
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}

export function KanjiPracticeMode({
  items,
  allItems,
  variant,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: KanjiModeProps) {
  const [retryLiterals, setRetryLiterals] = useState<string[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(25);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  const questions = useMemo(() => {
    const pool = retryLiterals
      ? items.filter((k) => retryLiterals.includes(k.literal))
      : items.slice(0, 8);

    return pool.map((target, idx) => {
      const correctAnswer =
        variant === "kanji-recognition"
          ? target.literal
          : `${target.kunyomi[0] || target.onyomi[0] || "—"} (${target.meaning})`;

      const distractors = allItems
        .filter((other) => other.literal !== target.literal)
        .slice(idx % Math.max(1, allItems.length - 4), (idx % Math.max(1, allItems.length - 4)) + 3)
        .map((other) =>
          variant === "kanji-recognition"
            ? other.literal
            : `${other.kunyomi[0] || other.onyomi[0] || "—"} (${other.meaning})`,
        );

      const fallbackDistractors = allItems
        .filter((o) => o.literal !== target.literal)
        .slice(0, 3)
        .map((o) =>
          variant === "kanji-recognition"
            ? o.literal
            : `${o.kunyomi[0] || o.onyomi[0] || "—"} (${o.meaning})`,
        );

      const merged = Array.from(
        new Set([correctAnswer, ...(distractors.length >= 3 ? distractors : fallbackDistractors)]),
      ).slice(0, 4);
      const rot = idx % merged.length;
      const options = [...merged.slice(rot), ...merged.slice(0, rot)];

      return { target, correctAnswer, options };
    });
  }, [items, allItems, variant, retryLiterals]);

  if (questions.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có Hán tự cho cấp độ này.
      </div>
    );
  }

  const mistakes: PracticeMistake[] = questions
    .filter(({ target, correctAnswer }) => answers[target.literal] !== correctAnswer)
    .map(({ target, correctAnswer }) => ({
      id: target.literal,
      prompt:
        variant === "kanji-recognition"
          ? `Tìm Hán tự: ${target.hanViet} (${target.meaning})`
          : `Đọc và hiểu chữ ${target.literal} (${target.hanViet})`,
      userAnswer: answers[target.literal] ?? "Chưa chọn",
      correctAnswer,
      explanation: `Bộ ${target.radical} (${target.strokes} nét). On: ${target.onyomi.join(", ") || "—"} · Kun: ${target.kunyomi.join(", ") || "—"}. Mẹo nhớ: ${target.mnemonic}`,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 30;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = questions.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "kanji",
        mode: variant,
        targetId: `${variant}-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: questions.length,
        correctCount,
        totalCount: questions.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: variant,
          skill: "kanji",
          level: selectedLevel === "ALL" ? "N5" : selectedLevel,
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
        })),
      });
      setSavedToServer(ok);
      if (ok) onRecorded();
    }
  };

  if (submitted) {
    return (
      <PracticeResultPanel
        title={variant === "kanji-recognition" ? "Nhận diện Hán tự" : "Đọc và hiểu Hán tự"}
        correctCount={questions.length - mistakes.length}
        totalCount={questions.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          mistakes.length > 0
            ? () => {
                setRetryLiterals(mistakes.map((m) => m.id));
                setAnswers({});
                setSubmitted(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryLiterals(null);
          setAnswers({});
          setSubmitted(false);
          setSavedToServer(false);
          startedAtRef.current = null;
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {questions.map(({ target, options }, idx) => (
        <fieldset
          key={target.literal}
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs"
        >
          <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
            {variant === "kanji-recognition" ? (
              <>
                Câu {idx + 1}: Chữ Hán nào mang âm Hán-Việt{" "}
                <span className="text-[var(--color-brand)]">{target.hanViet}</span> ({target.meaning})?
              </>
            ) : (
              <>
                Câu {idx + 1}: Cách đọc và nghĩa đúng của chữ{" "}
                <span className="font-ja text-2xl text-[var(--color-brand)]" lang="ja">
                  {target.literal}
                </span>{" "}
                là gì?
              </>
            )}
          </legend>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {options.map((opt) => {
              const selected = answers[target.literal] === opt;
              return (
                <label
                  key={opt}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm ${
                    selected
                      ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold"
                      : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`kanji-${target.literal}`}
                    checked={selected}
                    onChange={() => {
                      if (startedAtRef.current === null) startedAtRef.current = Date.now();
                      setAnswers((prev) => ({ ...prev, [target.literal]: opt }));
                    }}
                    className="accent-[var(--color-brand)]"
                  />
                  <span
                    className={variant === "kanji-recognition" ? "font-ja text-xl font-bold" : ""}
                    lang={variant === "kanji-recognition" ? "ja" : undefined}
                  >
                    {opt}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <button
        type="button"
        onClick={() => void handleSubmit()}
        className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
      >
        Nộp bài &amp; Xem phân tích Hán tự
      </button>
    </div>
  );
}
