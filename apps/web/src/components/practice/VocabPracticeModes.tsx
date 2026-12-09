"use client";

import { useMemo, useRef, useState } from "react";
import type { JlptLevel, VocabularyItem } from "@/types";
import { playJapaneseSpeech } from "@/utils/speech";
import {
  logPracticeActivity,
  PracticeResultPanel,
  type PracticeMistake,
} from "./PracticeResultPanel";

interface VocabModeProps {
  items: VocabularyItem[];
  allItems: VocabularyItem[];
  showFurigana: boolean;
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}

export function VocabFlashcardPractice({
  items,
  showFurigana,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: VocabModeProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [rememberedIds, setRememberedIds] = useState<string[]>([]);
  const [forgotItems, setForgotItems] = useState<VocabularyItem[]>([]);
  const [retryPool, setRetryPool] = useState<VocabularyItem[] | null>(null);
  const [finished, setFinished] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(25);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  const deck = retryPool ?? items;
  const current = deck[index];

  if (deck.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Không có từ vựng cho cấp độ này.
      </div>
    );
  }

  const handleAnswer = async (remembered: boolean) => {
    if (!current) return;
    if (startedAtRef.current === null) startedAtRef.current = Date.now();

    const nextRemembered = remembered
      ? [...rememberedIds, current.id]
      : rememberedIds;
    const nextForgot = remembered ? forgotItems : [...forgotItems, current];

    if (remembered) setRememberedIds(nextRemembered);
    else setForgotItems(nextForgot);

    if (index + 1 < deck.length) {
      setFlipped(false);
      setIndex(index + 1);
      return;
    }

    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 30;
    setElapsedSeconds(dur);
    setFinished(true);
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "vocab",
        mode: "vocab-flashcard",
        targetId: `flashcard-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: deck.length,
        correctCount: nextRemembered.length,
        totalCount: deck.length,
        level: selectedLevel,
        wrongItems: nextForgot.map((v) => ({
          mode: "vocab-flashcard",
          skill: "vocab",
          level: v.level,
          prompt: `${v.kanji} (${v.hiragana})`,
          userAnswer: "Chưa nhớ",
          correctAnswer: v.vietnameseMeaning,
          explanation: `${v.hanViet}: ${v.mnemonic ?? v.exampleSentence.vi}`,
        })),
      });
      setSavedToServer(ok);
      if (ok) onRecorded();
    }
  };

  if (finished) {
    const mistakes: PracticeMistake[] = forgotItems.map((v) => ({
      id: v.id,
      prompt: `${v.kanji} (${v.hiragana})`,
      userAnswer: "Chưa nhớ",
      correctAnswer: v.vietnameseMeaning,
      explanation: `Hán-Việt: ${v.hanViet}. ${v.mnemonic ?? v.exampleSentence.vi}`,
    }));

    return (
      <PracticeResultPanel
        title="Thẻ ghi nhớ từ vựng"
        correctCount={rememberedIds.length}
        totalCount={deck.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          forgotItems.length > 0
            ? () => {
                setRetryPool(forgotItems);
                setIndex(0);
                setFlipped(false);
                setRememberedIds([]);
                setForgotItems([]);
                setFinished(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryPool(null);
          setIndex(0);
          setFlipped(false);
          setRememberedIds([]);
          setForgotItems([]);
          setFinished(false);
          setSavedToServer(false);
          startedAtRef.current = null;
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between text-xs font-bold text-[var(--color-ink-muted)]">
        <span>
          Thẻ {index + 1} / {deck.length} · {current.level}
        </span>
        <button
          type="button"
          onClick={() => playJapaneseSpeech(current.audioText, 1.0)}
          className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)]"
        >
          🔊 Nghe phát âm
        </button>
      </div>

      <div className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-8 text-center shadow-xs space-y-4">
        <p className="font-ja text-4xl font-bold text-[var(--color-ink)]" lang="ja">
          {current.kanji}
        </p>
        {showFurigana && (
          <p className="text-lg font-semibold text-[var(--color-sky)]" lang="ja">
            {current.hiragana} ({current.romaji})
          </p>
        )}

        {flipped ? (
          <div className="mt-4 space-y-2 border-t border-[var(--color-line)] pt-4 text-left">
            <p className="text-base font-extrabold text-[var(--color-brand)]">
              {current.vietnameseMeaning}
            </p>
            <p className="text-xs font-semibold text-[var(--color-sky-dark)]">
              Hán-Việt: {current.hanViet}
            </p>
            {current.mnemonic && (
              <p className="text-xs text-[var(--color-ink-muted)]">
                Mẹo nhớ: {current.mnemonic}
              </p>
            )}
            <div className="rounded-xl bg-[var(--color-canvas)] p-3 text-xs">
              <p className="font-ja font-bold text-[var(--color-ink)]" lang="ja">
                {current.exampleSentence.ja}
              </p>
              <p className="mt-0.5 text-[var(--color-ink-muted)]">
                {current.exampleSentence.vi}
              </p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setFlipped(true)}
            className="min-h-[42px] rounded-xl bg-[var(--color-sky-soft)] px-5 py-2 text-sm font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky)] hover:text-white"
          >
            Lật xem nghĩa &amp; mẹo nhớ
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => void handleAnswer(false)}
          className="min-h-[46px] rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-800 hover:bg-rose-100"
        >
          Chưa nhớ (Ôn lại)
        </button>
        <button
          type="button"
          onClick={() => void handleAnswer(true)}
          className="min-h-[46px] rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
        >
          ✓ Đã nhớ
        </button>
      </div>
    </div>
  );
}

export function VocabMeaningPractice({
  items,
  allItems,
  showFurigana,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: VocabModeProps) {
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const questions = useMemo(() => {
    const pool = retryIds ? items.filter((v) => retryIds.includes(v.id)) : items;
    return pool.map((target, idx) => {
      const distractors = allItems
        .filter((other) => other.id !== target.id)
        .slice(idx % Math.max(1, allItems.length - 3), (idx % Math.max(1, allItems.length - 3)) + 3)
        .map((other) => other.vietnameseMeaning);
      const uniqueDistractors = Array.from(
        new Set(
          distractors.length >= 3
            ? distractors
            : allItems
                .filter((o) => o.id !== target.id)
                .slice(0, 3)
                .map((o) => o.vietnameseMeaning),
        ),
      );
      const rawOptions = [target.vietnameseMeaning, ...uniqueDistractors.slice(0, 3)];
      // Deterministic rotation so options don't shift across renders
      const rotate = idx % rawOptions.length;
      const options = [...rawOptions.slice(rotate), ...rawOptions.slice(0, rotate)];
      return { target, options };
    });
  }, [items, allItems, retryIds]);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(30);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number | null>(null);

  if (questions.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có dữ liệu từ vựng cho cấp độ này.
      </div>
    );
  }

  const mistakes: PracticeMistake[] = questions
    .filter(({ target }) => answers[target.id] !== target.vietnameseMeaning)
    .map(({ target }) => ({
      id: target.id,
      prompt: `${target.kanji} (${target.hiragana})`,
      userAnswer: answers[target.id] ?? "Chưa chọn",
      correctAnswer: target.vietnameseMeaning,
      explanation: `Hán-Việt: ${target.hanViet}. ${target.mnemonic ?? target.exampleSentence.vi}`,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 35;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = questions.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "vocab",
        mode: "vocab-meaning",
        targetId: `meaning-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: questions.length,
        correctCount,
        totalCount: questions.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: "vocab-meaning",
          skill: "vocab",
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
        title="Nhớ nghĩa từ vựng"
        correctCount={questions.length - mistakes.length}
        totalCount={questions.length}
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
      {questions.map(({ target, options }, qIdx) => (
        <fieldset
          key={target.id}
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs"
        >
          <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
            Câu {qIdx + 1}: Nghĩa của từ{" "}
            <span className="font-ja text-lg text-[var(--color-brand)]" lang="ja">
              {target.kanji}
            </span>
            {showFurigana ? ` (${target.hiragana})` : ""} là gì?
          </legend>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {options.map((opt) => {
              const selected = answers[target.id] === opt;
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
                    name={`vm-${target.id}`}
                    checked={selected}
                    onChange={() => {
                      if (startedAtRef.current === null) startedAtRef.current = Date.now();
                      setAnswers((prev) => ({ ...prev, [target.id]: opt }));
                    }}
                    className="accent-[var(--color-brand)]"
                  />
                  <span>{opt}</span>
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
        Nộp bài &amp; Xem giải thích
      </button>
    </div>
  );
}
