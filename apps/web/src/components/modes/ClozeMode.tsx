"use client";

import React, { useState } from "react";
import { ClozeItem } from "@/types";
import { CheckIcon, XIcon, VolumeIcon, ChevronRightIcon } from "../icons";
import { playJapaneseSpeech } from "@/utils/speech";

interface ClozeModeProps {
  items: ClozeItem[];
  showFurigana: boolean;
  audioRate: number;
  onAwardXp: (amount: number) => void;
}

export function ClozeMode({ items, showFurigana, audioRate, onAwardXp }: ClozeModeProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const current = items[currentIndex];

  if (!current) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Không có bài tập điền từ cho cấp độ này.</p>
      </div>
    );
  }

  const handleSelect = (option: string) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(option);
    if (option === current.correctAnswer) {
      onAwardXp(15);
      playJapaneseSpeech(current.fullJa, audioRate);
    }
  };

  const handleNext = () => {
    setSelectedAnswer(null);
    setCurrentIndex((prev) => (prev + 1) % items.length);
  };

  const isAnswered = selectedAnswer !== null;
  const isCorrect = selectedAnswer === current.correctAnswer;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      {/* Header info */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-brand">{current.level}</span>
          <span>•</span>
          <span>
            Bài tập {currentIndex + 1} / {items.length}
          </span>
        </div>
        <span className="text-ink-subtle">Chọn đáp án điền vào chỗ trống</span>
      </div>

      {/* Exercise sentence box */}
      <div className="flex flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center shadow-xs">
        <span className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-4">
          Điền trợ từ hoặc thể động từ thích hợp:
        </span>

        {/* Japanese sentence with blank */}
        <div className="text-2xl sm:text-3xl font-bold text-ink flex items-center justify-center flex-wrap gap-2" lang="ja">
          <span>{current.sentencePre}</span>
          <span
            className={`inline-flex min-w-[70px] h-11 items-center justify-center rounded-control border-2 px-3 text-2xl transition-all ${
              !isAnswered
                ? "border-dashed border-brand bg-brand-soft/40 text-brand font-mono"
                : isCorrect
                ? "border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                : "border-red-500 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100"
            }`}
          >
            {selectedAnswer || "?"}
          </span>
          <span>{current.sentencePost}</span>
        </div>

        {/* Translation */}
        <p className="mt-4 text-sm font-medium text-ink-muted">{current.translationVi}</p>

        {isAnswered && (
          <button
            onClick={() => playJapaneseSpeech(current.fullJa, audioRate)}
            className="mt-4 flex items-center gap-1.5 rounded-pill bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/20 active:scale-95"
          >
            <VolumeIcon className="h-4 w-4" />
            <span>Nghe toàn bộ câu</span>
          </button>
        )}
      </div>

      {/* Choices pills */}
      <div className="flex flex-wrap justify-center gap-3">
        {current.options.map((opt) => {
          let btnStyle = "border-line bg-surface hover:border-brand hover:bg-surface-raised text-ink";
          if (isAnswered) {
            if (opt === current.correctAnswer) {
              btnStyle = "border-emerald-500 bg-emerald-600 text-white font-bold";
            } else if (opt === selectedAnswer && !isCorrect) {
              btnStyle = "border-red-500 bg-red-600 text-white font-bold";
            } else {
              btnStyle = "border-line bg-surface opacity-40 text-ink-subtle";
            }
          }

          return (
            <button
              key={opt}
              onClick={() => handleSelect(opt)}
              disabled={isAnswered}
              className={`min-w-[90px] rounded-control border px-6 py-3 text-lg font-bold transition-all active:scale-95 ${btnStyle}`}
              lang="ja"
            >
              {opt}
            </button>
          );
        })}
      </div>

      {/* Feedback & explanation */}
      {isAnswered && (
        <div
          className={`flex flex-col gap-3 rounded-card border p-4 ${
            isCorrect
              ? "border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30"
              : "border-red-500/30 bg-red-50/60 dark:bg-red-950/30"
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            {isCorrect ? (
              <>
                <CheckIcon className="h-5 w-5 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-300">Chính xác! (+15 XP)</span>
              </>
            ) : (
              <>
                <XIcon className="h-5 w-5 text-red-600" />
                <span className="text-red-700 dark:text-red-300">
                  Chưa chính xác. Đáp án đúng là: &ldquo;{current.correctAnswer}&rdquo;
                </span>
              </>
            )}
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">{current.explanation}</p>

          <div className="mt-2 flex justify-end">
            <button
              onClick={handleNext}
              className="flex items-center gap-2 rounded-control bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover active:scale-95"
            >
              <span>{currentIndex < items.length - 1 ? "Câu tiếp theo" : "Lặp lại bài tập"}</span>
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
