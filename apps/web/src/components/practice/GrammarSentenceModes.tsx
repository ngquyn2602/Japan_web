"use client";

import { useRef, useState } from "react";
import type {
  ClozeItem,
  GrammarQuizItem,
  JlptLevel,
  SentenceBuilderItem,
} from "@/types";
import { playJapaneseSpeech } from "@/utils/speech";
import {
  logPracticeActivity,
  PracticeResultPanel,
  type PracticeMistake,
} from "./PracticeResultPanel";

export function GrammarQuizPractice({
  items,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  items: GrammarQuizItem[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(25);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  const pool = retryIds ? items.filter((i) => retryIds.includes(i.id)) : items;
  if (pool.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có câu hỏi ngữ pháp cho cấp độ này.
      </div>
    );
  }

  const mistakes: PracticeMistake[] = pool
    .filter((q) => answers[q.id] !== q.correctAnswer)
    .map((q) => ({
      id: q.id,
      prompt: `${q.prompt} (${q.translationVi})`,
      userAnswer: answers[q.id] ?? "Chưa chọn",
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 30;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = pool.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "grammar",
        mode: "grammar-quiz",
        targetId: `grammar-quiz-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: pool.length,
        correctCount,
        totalCount: pool.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: "grammar-quiz",
          skill: "grammar",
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
        title="Trắc nghiệm ngữ pháp"
        correctCount={pool.length - mistakes.length}
        totalCount={pool.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          mistakes.length > 0
            ? () => {
                setRetryIds(mistakes.map((m) => m.id));
                setAnswers({});
                setSubmitted(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryIds(null);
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
      {pool.map((q, idx) => (
        <fieldset
          key={q.id}
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs"
        >
          <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
            Câu {idx + 1} ({q.level}):{" "}
            <span className="font-ja text-base" lang="ja">
              {q.prompt}
            </span>
          </legend>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">{q.translationVi}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {q.options.map((opt) => {
              const selected = answers[q.id] === opt;
              return (
                <label
                  key={opt}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm ${
                    selected
                      ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold"
                      : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`gq-${q.id}`}
                    checked={selected}
                    onChange={() => {
                      if (startedAtRef.current === null) startedAtRef.current = Date.now();
                      setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                    }}
                    className="accent-[var(--color-brand)]"
                  />
                  <span className="font-ja" lang="ja">{opt}</span>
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
        Nộp bài ngữ pháp
      </button>
    </div>
  );
}

export function GrammarClozePractice({
  items,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  items: ClozeItem[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(25);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  const pool = retryIds ? items.filter((i) => retryIds.includes(i.id)) : items;
  if (pool.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có bài điền khuyết cho cấp độ này.
      </div>
    );
  }

  const mistakes: PracticeMistake[] = pool
    .filter((c) => answers[c.id] !== c.correctAnswer)
    .map((c) => ({
      id: c.id,
      prompt: `${c.sentencePre} [___] ${c.sentencePost} (${c.translationVi})`,
      userAnswer: answers[c.id] ?? "Chưa chọn",
      correctAnswer: c.correctAnswer,
      explanation: c.explanation,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 30;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = pool.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "grammar",
        mode: "grammar-cloze",
        targetId: `cloze-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: pool.length,
        correctCount,
        totalCount: pool.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: "grammar-cloze",
          skill: "grammar",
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
        title="Điền khuyết ngữ pháp"
        correctCount={pool.length - mistakes.length}
        totalCount={pool.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          mistakes.length > 0
            ? () => {
                setRetryIds(mistakes.map((m) => m.id));
                setAnswers({});
                setSubmitted(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryIds(null);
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
      {pool.map((item, idx) => (
        <fieldset
          key={item.id}
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs"
        >
          <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
            Câu {idx + 1} ({item.level}):{" "}
            <span className="font-ja text-base" lang="ja">
              {item.sentencePre}
              <span className="mx-1 rounded-md border border-dashed border-[var(--color-brand)] px-2 py-0.5 text-[var(--color-brand)]">
                {answers[item.id] ?? "＿＿"}
              </span>
              {item.sentencePost}
            </span>
          </legend>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">{item.translationVi}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {item.options.map((opt) => {
              const selected = answers[item.id] === opt;
              return (
                <label
                  key={opt}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm ${
                    selected
                      ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold"
                      : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`cloze-${item.id}`}
                    checked={selected}
                    onChange={() => {
                      if (startedAtRef.current === null) startedAtRef.current = Date.now();
                      setAnswers((prev) => ({ ...prev, [item.id]: opt }));
                    }}
                    className="accent-[var(--color-brand)]"
                  />
                  <span className="font-ja" lang="ja">{opt}</span>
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
        Nộp bài điền khuyết
      </button>
    </div>
  );
}

export function SentenceBuilderPractice({
  items,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  items: SentenceBuilderItem[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const [pickedIndices, setPickedIndices] = useState<Record<string, number[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(30);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  const pool = retryIds ? items.filter((i) => retryIds.includes(i.id)) : items;
  if (pool.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có bài sắp xếp câu cho cấp độ này.
      </div>
    );
  }

  const buildSentence = (item: SentenceBuilderItem): string =>
    (pickedIndices[item.id] ?? []).map((idx) => item.tokens[idx]).join("");

  const mistakes: PracticeMistake[] = pool
    .filter((item) => buildSentence(item) !== item.correctSentence)
    .map((item) => ({
      id: item.id,
      prompt: item.vietnameseMeaning,
      userAnswer: buildSentence(item) || "Chưa ghép",
      correctAnswer: item.correctSentence,
      explanation: item.explanation,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 35;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = pool.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "grammar",
        mode: "sentence-builder",
        targetId: `builder-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: pool.length,
        correctCount,
        totalCount: pool.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: "sentence-builder",
          skill: "grammar",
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
        title="Sắp xếp câu"
        correctCount={pool.length - mistakes.length}
        totalCount={pool.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          mistakes.length > 0
            ? () => {
                setRetryIds(mistakes.map((m) => m.id));
                setPickedIndices({});
                setSubmitted(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryIds(null);
          setPickedIndices({});
          setSubmitted(false);
          setSavedToServer(false);
          startedAtRef.current = null;
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {pool.map((item, qIdx) => {
        const chosen = pickedIndices[item.id] ?? [];
        const assembled = buildSentence(item);
        return (
          <div
            key={item.id}
            className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[var(--color-ink)]">
                Câu {qIdx + 1} ({item.level}): {item.vietnameseMeaning}
              </p>
              <button
                type="button"
                onClick={() => playJapaneseSpeech(item.correctSentence, 1.0)}
                className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1 text-xs font-bold text-[var(--color-sky-dark)]"
              >
                🔊 Nghe mẫu
              </button>
            </div>

            <div className="min-h-[52px] rounded-xl border border-dashed border-[var(--color-sky)] bg-[var(--color-canvas)] p-3 font-ja text-base font-bold text-[var(--color-ink)]" lang="ja">
              {assembled || <span className="text-xs font-sans text-[var(--color-ink-muted)]">Bấm lần lượt các mảnh từ bên dưới...</span>}
            </div>

            <div className="flex flex-wrap gap-2">
              {item.tokens.map((tok, tIdx) => {
                const used = chosen.includes(tIdx);
                return (
                  <button
                    key={tIdx}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      if (startedAtRef.current === null) startedAtRef.current = Date.now();
                      setPickedIndices((prev) => ({
                        ...prev,
                        [item.id]: [...(prev[item.id] ?? []), tIdx],
                      }));
                    }}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 font-ja text-sm font-bold ${
                      used
                        ? "border-transparent bg-slate-100 text-slate-400"
                        : "border-[var(--color-line)] bg-white text-[var(--color-ink)] hover:border-[var(--color-sky)]"
                    }`}
                    lang="ja"
                  >
                    {tok}
                  </button>
                );
              })}
              {chosen.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setPickedIndices((prev) => ({ ...prev, [item.id]: [] }))
                  }
                  className="min-h-[40px] rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800"
                >
                  Xóa làm lại
                </button>
              )}
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => void handleSubmit()}
        className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
      >
        Kiểm tra thứ tự câu
      </button>
    </div>
  );
}
