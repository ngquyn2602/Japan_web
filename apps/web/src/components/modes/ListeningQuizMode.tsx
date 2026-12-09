"use client";

import React, { useState, useEffect } from "react";
import { ListeningQuizItem } from "@/types";
import { VolumeIcon, CheckIcon, XIcon, ChevronRightIcon, RotateCcwIcon } from "../icons";
import { playJapaneseSpeech } from "@/utils/speech";

interface ListeningQuizModeProps {
  items: ListeningQuizItem[];
  showFurigana: boolean;
  audioRate: number;
  onAwardXp: (amount: number) => void;
}

export function ListeningQuizMode({
  items,
  showFurigana,
  audioRate,
  onAwardXp,
}: ListeningQuizModeProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [score, setScore] = useState(0);

  const current = items[currentIndex];

  const playAudio = () => {
    if (!current) return;
    setIsPlayingAudio(true);
    playJapaneseSpeech(current.audioPrompt, audioRate, () => {
      setIsPlayingAudio(false);
    });
  };

  useEffect(() => {
    if (!current) return;
    playJapaneseSpeech(current.audioPrompt, audioRate);
  }, [currentIndex, current, audioRate]);

  if (!current) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Không có câu hỏi luyện nghe cho cấp độ này.</p>
      </div>
    );
  }

  const handleSelectOption = (optId: string) => {
    if (selectedOptionId !== null) return; // Đã trả lời rồi
    setSelectedOptionId(optId);

    const isCorrect = current.options.find((o) => o.id === optId)?.isCorrect;
    if (isCorrect) {
      setScore((prev) => prev + 1);
      onAwardXp(15);
    }
  };

  const handleNext = () => {
    setSelectedOptionId(null);
    if (currentIndex < items.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      // Quiz finished or loop
      setCurrentIndex(0);
    }
  };

  const isAnswered = selectedOptionId !== null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      {/* Quiz Progress & Score */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-brand">{current.level}</span>
          <span>•</span>
          <span>
            Câu {currentIndex + 1} / {items.length}
          </span>
        </div>
        <div className="font-semibold text-brand">Điểm: {score * 10} pts</div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div
          className="h-full bg-brand transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / items.length) * 100}%` }}
        />
      </div>

      {/* Audio Listening Box */}
      <div className="flex flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center shadow-xs">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Lắng nghe đoạn hội thoại ngắn
        </span>

        <button
          onClick={playAudio}
          className={`mt-4 flex h-20 w-20 items-center justify-center rounded-full transition-all ${
            isPlayingAudio
              ? "bg-brand text-white shadow-lg ring-8 ring-brand/20 scale-105"
              : "bg-brand-soft text-brand hover:scale-105"
          }`}
          title="Nhấn để nghe lại"
        >
          <VolumeIcon className="h-10 w-10" />
        </button>

        <p className="mt-3 text-xs text-ink-subtle">
          {isPlayingAudio ? "Đang phát âm thanh..." : "Bấm vào biểu tượng loa để nghe lại"}
        </p>

        {/* Reveal question text after answering */}
        {isAnswered && (
          <div className="mt-6 rounded-control bg-surface-raised border border-line p-3 w-full text-left">
            <span className="text-xs font-semibold text-ink-subtle">Văn bản câu nói:</span>
            <div
              className="text-lg font-semibold text-ink mt-1"
              lang="ja"
              dangerouslySetInnerHTML={{
                __html: showFurigana ? current.furiganaHtml : current.questionJa,
              }}
            />
          </div>
        )}
      </div>

      {/* Question prompt */}
      <div>
        <h3 className="text-base font-semibold text-ink">{current.questionVi}</h3>
      </div>

      {/* Options List */}
      <div className="grid grid-cols-1 gap-3">
        {current.options.map((option) => {
          const isSelected = selectedOptionId === option.id;
          let btnStyle = "border-line bg-surface hover:bg-surface-raised text-ink";

          if (isAnswered) {
            if (option.isCorrect) {
              btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold dark:bg-emerald-950 dark:text-emerald-200";
            } else if (isSelected && !option.isCorrect) {
              btnStyle = "border-red-500 bg-red-50 text-red-900 font-semibold dark:bg-red-950 dark:text-red-200";
            } else {
              btnStyle = "border-line bg-surface opacity-60 text-ink-subtle";
            }
          }

          return (
            <button
              key={option.id}
              onClick={() => handleSelectOption(option.id)}
              disabled={isAnswered}
              className={`flex items-center justify-between rounded-control border p-4 text-left text-sm transition-all ${btnStyle}`}
            >
              <span>{option.text}</span>
              {isAnswered && option.isCorrect && (
                <CheckIcon className="h-5 w-5 text-emerald-600 shrink-0" />
              )}
              {isAnswered && isSelected && !option.isCorrect && (
                <XIcon className="h-5 w-5 text-red-600 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Explanation Box */}
      {isAnswered && (
        <div className="flex flex-col gap-3 rounded-card border border-brand/20 bg-brand-soft/50 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand">
            <CheckIcon className="h-4 w-4" />
            <span>Giải thích ngữ cảnh</span>
          </div>
          <p className="text-sm text-ink-muted">{current.explanation}</p>

          <div className="mt-2 flex justify-end">
            <button
              onClick={handleNext}
              className="flex items-center gap-2 rounded-control bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover active:scale-95"
            >
              <span>{currentIndex < items.length - 1 ? "Câu tiếp theo" : "Làm lại bài luyện"}</span>
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
