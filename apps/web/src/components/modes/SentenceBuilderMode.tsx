"use client";

import React, { useState } from "react";
import { SentenceBuilderItem } from "@/types";
import { CheckIcon, XIcon, RotateCcwIcon, VolumeIcon, ChevronRightIcon } from "../icons";
import { playJapaneseSpeech } from "@/utils/speech";

interface SentenceBuilderModeProps {
  items: SentenceBuilderItem[];
  audioRate: number;
  onAwardXp: (amount: number) => void;
}

export function SentenceBuilderMode({ items, audioRate, onAwardXp }: SentenceBuilderModeProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const current = items[currentIndex];

  const [availableTokens, setAvailableTokens] = useState<string[]>(() =>
    current ? [...current.tokens] : [],
  );
  const [placedTokens, setPlacedTokens] = useState<string[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [prevKey, setPrevKey] = useState(`${currentIndex}-${current?.id ?? ""}`);

  const nextKey = `${currentIndex}-${current?.id ?? ""}`;
  if (nextKey !== prevKey) {
    setPrevKey(nextKey);
    setAvailableTokens(current ? [...current.tokens] : []);
    setPlacedTokens([]);
    setIsSubmitted(false);
    setIsCorrect(false);
  }

  if (!current) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Không có bài tập sắp xếp câu cho cấp độ này.</p>
      </div>
    );
  }

  const handlePlaceToken = (token: string, index: number) => {
    if (isSubmitted) return;
    setPlacedTokens([...placedTokens, token]);
    setAvailableTokens(availableTokens.filter((_, i) => i !== index));
  };

  const handleRemovePlacedToken = (token: string, index: number) => {
    if (isSubmitted) return;
    setAvailableTokens([...availableTokens, token]);
    setPlacedTokens(placedTokens.filter((_, i) => i !== index));
  };

  const handleReset = () => {
    const shuffled = [...current.tokens].sort(() => Math.random() - 0.5);
    setAvailableTokens(shuffled);
    setPlacedTokens([]);
    setIsSubmitted(false);
    setIsCorrect(false);
  };

  const handleCheck = () => {
    const built = placedTokens.join("");
    const correct = current.correctSentence.replace(/\s+/g, "");
    const pass = built === correct;

    setIsSubmitted(true);
    setIsCorrect(pass);

    if (pass) {
      onAwardXp(20);
      playJapaneseSpeech(current.correctSentence, audioRate);
    }
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % items.length);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      {/* Progress */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-brand">{current.level}</span>
          <span>•</span>
          <span>
            Câu {currentIndex + 1} / {items.length}
          </span>
        </div>
        <button
          onClick={handleReset}
          className="flex items-center gap-1 text-ink-subtle hover:text-ink"
        >
          <RotateCcwIcon className="h-3.5 w-3.5" />
          <span>Đặt lại</span>
        </button>
      </div>

      {/* Target Vietnamese meaning */}
      <div className="rounded-card border border-line bg-surface p-6 text-center">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Sắp xếp các từ tiếng Nhật để tạo thành câu mang nghĩa:
        </span>
        <h3 className="mt-2 text-xl font-bold text-ink">&ldquo;{current.vietnameseMeaning}&rdquo;</h3>
      </div>

      {/* Built sentence area */}
      <div className="min-h-[90px] rounded-card border-2 border-dashed border-line bg-surface-raised/50 p-4 flex flex-wrap items-center justify-center gap-2">
        {placedTokens.length === 0 ? (
          <span className="text-xs text-ink-subtle">
            Chạm vào các mảnh từ vựng bên dưới theo đúng trật tự câu
          </span>
        ) : (
          placedTokens.map((token, idx) => (
            <button
              key={idx}
              onClick={() => handleRemovePlacedToken(token, idx)}
              disabled={isSubmitted}
              className={`rounded-control border px-3.5 py-2 text-base font-bold transition-transform hover:scale-105 active:scale-95 ${
                !isSubmitted
                  ? "border-brand bg-brand text-white shadow-xs"
                  : isCorrect
                  ? "border-emerald-500 bg-emerald-600 text-white"
                  : "border-red-500 bg-red-600 text-white"
              }`}
              lang="ja"
            >
              {token}
            </button>
          ))
        )}
      </div>

      {/* Available tokens pool */}
      <div className="flex flex-wrap justify-center gap-2.5 min-h-[50px]">
        {availableTokens.map((token, idx) => (
          <button
            key={idx}
            onClick={() => handlePlaceToken(token, idx)}
            disabled={isSubmitted}
            className="rounded-control border border-line bg-surface px-4 py-2 text-base font-bold text-ink shadow-xs hover:border-brand hover:bg-surface-raised active:scale-95"
            lang="ja"
          >
            {token}
          </button>
        ))}
      </div>

      {/* Action / Check Button */}
      {!isSubmitted ? (
        <div className="flex justify-center">
          <button
            onClick={handleCheck}
            disabled={availableTokens.length > 0}
            className={`rounded-control px-8 py-3 text-sm font-semibold transition-all ${
              availableTokens.length === 0
                ? "bg-brand text-white shadow-xs hover:bg-brand-hover active:scale-95"
                : "bg-line text-ink-subtle cursor-not-allowed"
            }`}
          >
            Kiểm tra đáp án
          </button>
        </div>
      ) : (
        <div
          className={`flex flex-col gap-3 rounded-card border p-4 ${
            isCorrect
              ? "border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30"
              : "border-red-500/30 bg-red-50/60 dark:bg-red-950/30"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              {isCorrect ? (
                <>
                  <CheckIcon className="h-5 w-5 text-emerald-600" />
                  <span className="text-emerald-700 dark:text-emerald-300">
                    Chính xác hoàn toàn! (+20 XP)
                  </span>
                </>
              ) : (
                <>
                  <XIcon className="h-5 w-5 text-red-600" />
                  <span className="text-red-700 dark:text-red-300">
                    Chưa đúng trật tự từ vựng.
                  </span>
                </>
              )}
            </div>

            <button
              onClick={() => playJapaneseSpeech(current.correctSentence, audioRate)}
              className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              <VolumeIcon className="h-4 w-4" />
              <span>Nghe câu mẫu</span>
            </button>
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">{current.explanation}</p>

          <div className="mt-2 flex justify-end gap-2">
            {!isCorrect && (
              <button
                onClick={handleReset}
                className="rounded-control border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-raised"
              >
                Xếp lại
              </button>
            )}
            <button
              onClick={handleNext}
              className="flex items-center gap-1.5 rounded-control bg-brand px-5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              <span>{currentIndex < items.length - 1 ? "Câu tiếp theo" : "Lặp lại bài tập"}</span>
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
