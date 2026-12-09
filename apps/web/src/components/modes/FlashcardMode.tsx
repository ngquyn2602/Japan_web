"use client";

import React, { useState, useEffect } from "react";
import { VocabularyItem } from "@/types";
import { VolumeIcon, ShuffleIcon, ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon, SparklesIcon } from "../icons";
import { playJapaneseSpeech } from "@/utils/speech";
import { calculateNextReview, loadAllSrsProgress, SrsRating } from "@/utils/srs";

interface FlashcardModeProps {
  items: VocabularyItem[];
  showFurigana: boolean;
  audioRate: number;
  onAwardXp: (amount: number) => void;
}

export function FlashcardMode({ items, showFurigana, audioRate, onAwardXp }: FlashcardModeProps) {
  const [deck, setDeck] = useState<VocabularyItem[]>(items);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [prevItems, setPrevItems] = useState(items);

  if (items !== prevItems) {
    setPrevItems(items);
    setDeck(items);
    setCurrentIndex(0);
    setIsFlipped(false);
  }

  const current = deck[currentIndex];

  useEffect(() => {
    if (current && autoPlayAudio && !isFlipped) {
      playJapaneseSpeech(current.audioText, audioRate);
    }
  }, [current, autoPlayAudio, audioRate, isFlipped]);

  if (!current) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Không có từ vựng nào thuộc cấp độ này.</p>
        <p className="text-sm text-ink-muted mt-1">Vui lòng chọn cấp độ khác ở thanh trên.</p>
      </div>
    );
  }

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % deck.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + deck.length) % deck.length);
  };

  const handleShuffle = () => {
    const shuffled = [...deck].sort(() => Math.random() - 0.5);
    setDeck(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handlePlayAudio = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    playJapaneseSpeech(current.audioText, audioRate);
  };

  const handlePlayExampleAudio = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    playJapaneseSpeech(current.exampleSentence.ja, audioRate);
  };

  const handleSrsRate = (rating: SrsRating) => {
    const allProgress = loadAllSrsProgress();
    calculateNextReview(allProgress[current.id], rating, current.id, "vocab");
    onAwardXp(rating === "again" ? 2 : 10);
    handleNext();
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      {/* Deck controls & Progress */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-brand">{current.level}</span>
          <span>•</span>
          <span>
            Từ {currentIndex + 1} / {deck.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoPlayAudio(!autoPlayAudio)}
            className={`rounded-pill px-2.5 py-1 font-medium transition-colors ${
              autoPlayAudio ? "bg-brand-soft text-brand" : "bg-surface-raised text-ink-subtle"
            }`}
          >
            Tự phát âm: {autoPlayAudio ? "Bật" : "Tắt"}
          </button>
          <button
            onClick={handleShuffle}
            className="flex items-center gap-1 rounded-control border border-line bg-surface px-2.5 py-1 text-ink hover:bg-surface-raised"
            title="Xáo trộn danh sách"
          >
            <ShuffleIcon className="h-3.5 w-3.5" />
            <span>Xáo trộn</span>
          </button>
        </div>
      </div>

      {/* Progress line */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div
          className="h-full bg-brand transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / deck.length) * 100}%` }}
        />
      </div>

      {/* 3D Flip Card Container */}
      <div
        onClick={handleFlip}
        className="group relative h-[380px] w-full cursor-pointer select-none perspective-1000"
      >
        <div
          className={`relative h-full w-full rounded-card border border-line bg-surface p-8 shadow-sm transition-transform duration-500 transform-style-preserve-3d flex flex-col justify-between ${
            isFlipped ? "rotate-y-180" : ""
          }`}
        >
          {/* Card Front */}
          <div
            className={`flex flex-col items-center justify-center text-center h-full gap-4 ${
              isFlipped ? "hidden" : "flex"
            }`}
          >
            <div className="absolute top-4 right-4">
              <button
                onClick={handlePlayAudio}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand transition-transform hover:scale-110 active:scale-95"
                title="Nghe phát âm"
              >
                <VolumeIcon className="h-6 w-6" />
              </button>
            </div>

            <span className="rounded-pill border border-line bg-surface-raised px-3 py-0.5 text-xs font-medium text-ink-muted">
              {current.partOfSpeech} {current.pitchAccent && `• Cao độ: ${current.pitchAccent}`}
            </span>

            {/* Kanji & Furigana display */}
            <div className="my-auto">
              {showFurigana ? (
                <div
                  className="text-4xl sm:text-5xl font-bold tracking-wide text-ink"
                  lang="ja"
                  dangerouslySetInnerHTML={{ __html: current.furiganaHtml }}
                />
              ) : (
                <div className="text-4xl sm:text-5xl font-bold tracking-wide text-ink" lang="ja">
                  {current.kanji}
                </div>
              )}
              <p className="mt-3 text-lg font-mono text-ink-subtle">{current.romaji}</p>
            </div>

            <div className="text-xs text-ink-subtle flex items-center gap-1">
              <RotateCcwIcon className="h-3.5 w-3.5" />
              <span>Chạm hoặc click để lật xem nghĩa & âm Hán-Việt</span>
            </div>
          </div>

          {/* Card Back */}
          <div
            className={`flex flex-col justify-between h-full transform-rotate-y-180 text-left ${
              isFlipped ? "flex" : "hidden"
            }`}
          >
            <div>
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <h3 className="text-2xl font-bold text-ink" lang="ja">
                    {current.kanji} ({current.hiragana})
                  </h3>
                  <p className="text-xs font-semibold text-brand tracking-wide">
                    Hán-Việt: {current.hanViet}
                  </p>
                </div>
                <button
                  onClick={handlePlayAudio}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand hover:scale-105"
                  title="Nghe phát âm từ"
                >
                  <VolumeIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Meaning */}
              <div className="mt-4">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-subtle">Ý nghĩa:</span>
                <p className="text-xl font-semibold text-ink mt-0.5">{current.vietnameseMeaning}</p>
              </div>

              {/* Mnemonic / Mẹo nhớ */}
              {current.mnemonic && (
                <div className="mt-3 rounded-control bg-amber-500/10 border border-amber-500/20 p-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <span className="font-bold flex items-center gap-1">
                    <SparklesIcon className="h-3.5 w-3.5 text-amber-500" />
                    Mẹo nhớ cho người Việt:
                  </span>
                  <p className="mt-1 text-ink-muted">{current.mnemonic}</p>
                </div>
              )}

              {/* Example sentence */}
              <div className="mt-4 rounded-control bg-surface-raised border border-line p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-subtle">Câu ví dụ:</span>
                  <button
                    onClick={handlePlayExampleAudio}
                    className="text-brand hover:text-brand-hover p-1"
                    title="Nghe câu ví dụ"
                  >
                    <VolumeIcon className="h-4 w-4" />
                  </button>
                </div>
                <div
                  className="text-base font-medium text-ink mt-1"
                  lang="ja"
                  dangerouslySetInnerHTML={{
                    __html: showFurigana
                      ? current.exampleSentence.furiganaHtml
                      : current.exampleSentence.ja,
                  }}
                />
                <p className="text-xs text-ink-muted mt-1">{current.exampleSentence.vi}</p>
              </div>
            </div>

            <div className="text-center text-xs text-ink-subtle pt-2">
              Chạm để lật lại mặt trước
            </div>
          </div>
        </div>
      </div>

      {/* SRS Rating Actions (When flipped) or Navigation (When front) */}
      {isFlipped ? (
        <div className="flex flex-col gap-2">
          <p className="text-center text-xs font-semibold text-ink-muted">
            Đánh giá độ nhớ từ này (Spaced Repetition System):
          </p>
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => handleSrsRate("again")}
              className="flex flex-col items-center justify-center rounded-control border border-red-200 bg-red-50 p-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
            >
              <span>Quên</span>
              <span className="text-[10px] font-normal text-red-500">1 ngày</span>
            </button>
            <button
              onClick={() => handleSrsRate("hard")}
              className="flex flex-col items-center justify-center rounded-control border border-amber-200 bg-amber-50 p-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              <span>Khó</span>
              <span className="text-[10px] font-normal text-amber-500">2 ngày</span>
            </button>
            <button
              onClick={() => handleSrsRate("good")}
              className="flex flex-col items-center justify-center rounded-control border border-blue-200 bg-blue-50 p-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200"
            >
              <span>Tốt</span>
              <span className="text-[10px] font-normal text-blue-500">4 ngày</span>
            </button>
            <button
              onClick={() => handleSrsRate("easy")}
              className="flex flex-col items-center justify-center rounded-control border border-emerald-200 bg-emerald-50 p-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
            >
              <span>Dễ</span>
              <span className="text-[10px] font-normal text-emerald-500">7 ngày</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={handlePrev}
            className="flex items-center gap-1.5 rounded-control border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-raised active:scale-95"
          >
            <ChevronLeftIcon className="h-4 w-4" />
            <span>Từ trước</span>
          </button>

          <button
            onClick={handleFlip}
            className="flex-1 rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-hover active:scale-95"
          >
            Lật thẻ xem nghĩa
          </button>

          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 rounded-control border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-raised active:scale-95"
          >
            <span>Từ kế</span>
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
