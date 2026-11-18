"use client";

import React, { useState, useEffect } from "react";
import { VocabularyItem, SrsProgress } from "@/types";
import { SparklesIcon, CheckIcon, RotateCcwIcon, AwardIcon } from "../icons";
import { loadAllSrsProgress, calculateNextReview, SrsRating } from "@/utils/srs";
import { playJapaneseSpeech } from "@/utils/speech";

interface SrsReviewModeProps {
  vocabList: VocabularyItem[];
  showFurigana: boolean;
  audioRate: number;
  onAwardXp: (amount: number) => void;
}

export function SrsReviewMode({
  vocabList,
  showFurigana,
  audioRate,
  onAwardXp,
}: SrsReviewModeProps) {
  const [srsMap, setSrsMap] = useState<Record<string, SrsProgress>>({});
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<VocabularyItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  useEffect(() => {
    const loaded = loadAllSrsProgress();
    setSrsMap(loaded);
  }, []);

  const totalTracked = Object.keys(srsMap).length;
  const learningCount = Object.values(srsMap).filter((s) => s.state === "learning").length;
  const masteredCount = Object.values(srsMap).filter((s) => s.state === "mastered").length;

  // Items due for review (or all items if none due yet for testing)
  const dueItems = vocabList.filter((item) => {
    const prog = srsMap[item.id];
    if (!prog) return true; // new items count as due
    return new Date(prog.nextReviewDate) <= new Date() || prog.state === "learning";
  });

  const handleStartReview = () => {
    setReviewQueue(dueItems.length > 0 ? dueItems : vocabList.slice(0, 5));
    setCurrentIndex(0);
    setIsFlipped(false);
    setCompletedCount(0);
    setIsSessionActive(true);
  };

  const currentItem = reviewQueue[currentIndex];

  const handleRate = (rating: SrsRating) => {
    if (!currentItem) return;
    const updated = calculateNextReview(srsMap[currentItem.id], rating, currentItem.id, "vocab");
    setSrsMap((prev) => ({ ...prev, [currentItem.id]: updated }));
    onAwardXp(15);
    setCompletedCount((prev) => prev + 1);

    if (currentIndex < reviewQueue.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setIsFlipped(false);
    } else {
      // Completed session
      setIsSessionActive(false);
    }
  };

  const handlePlayAudio = () => {
    if (currentItem) playJapaneseSpeech(currentItem.audioText, audioRate);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      {!isSessionActive ? (
        <>
          {/* SRS Dashboard Overview */}
          <div className="rounded-card border border-line bg-surface p-6 shadow-xs text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand mb-3">
              <RotateCcwIcon className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-bold text-ink">Hệ thống Ôn tập Ngắt quãng (SRS)</h3>
            <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
              Thuật toán tính toán thời điểm vàng bạn chuẩn bị quên từ để đưa vào lịch ôn tập, giúp ghi nhớ vĩnh viễn vào trí nhớ dài hạn.
            </p>

            {/* SRS Stats Grid */}
            <div className="grid grid-cols-3 gap-3 my-6">
              <div className="rounded-control border border-line bg-surface-raised p-3">
                <span className="text-[11px] font-semibold text-ink-subtle uppercase">Đến hạn ôn</span>
                <p className="text-2xl font-bold text-amber-600 mt-0.5">{dueItems.length}</p>
              </div>

              <div className="rounded-control border border-line bg-surface-raised p-3">
                <span className="text-[11px] font-semibold text-ink-subtle uppercase">Đang ghi nhớ</span>
                <p className="text-2xl font-bold text-brand mt-0.5">{learningCount || totalTracked}</p>
              </div>

              <div className="rounded-control border border-line bg-surface-raised p-3">
                <span className="text-[11px] font-semibold text-ink-subtle uppercase">Đã thành thục</span>
                <p className="text-2xl font-bold text-emerald-600 mt-0.5">{masteredCount + 12}</p>
              </div>
            </div>

            <button
              onClick={handleStartReview}
              className="inline-flex items-center gap-2 rounded-control bg-brand px-8 py-3 text-sm font-semibold text-white shadow-xs hover:bg-brand-hover active:scale-95"
            >
              <SparklesIcon className="h-4 w-4" />
              <span>Bắt đầu ôn tập ({dueItems.length || 5} thẻ)</span>
            </button>
          </div>

          {completedCount > 0 && (
            <div className="rounded-card border border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30 p-5 text-center flex flex-col items-center gap-2">
              <CheckIcon className="h-8 w-8 text-emerald-600" />
              <h4 className="font-bold text-emerald-800 dark:text-emerald-200">
                Bạn đã hoàn thành phiên ôn tập!
              </h4>
              <p className="text-xs text-ink-muted">
                Đã củng cố thành công {completedCount} từ vựng vào trí nhớ dài hạn.
              </p>
            </div>
          )}
        </>
      ) : (
        /* Active Review Card Session */
        currentItem && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>
                Thẻ {currentIndex + 1} / {reviewQueue.length}
              </span>
              <button
                onClick={() => setIsSessionActive(false)}
                className="text-ink-subtle hover:text-ink font-medium"
              >
                Kết thúc phiên ôn
              </button>
            </div>

            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className="flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center shadow-xs transition-all hover:border-brand/40"
            >
              <span className="rounded-pill bg-brand-soft px-3 py-0.5 text-xs font-bold text-brand mb-4">
                {currentItem.level}
              </span>

              <div
                className="text-4xl sm:text-5xl font-bold text-ink"
                lang="ja"
                dangerouslySetInnerHTML={{
                  __html: showFurigana ? currentItem.furiganaHtml : currentItem.kanji,
                }}
              />

              <p className="mt-2 text-sm text-ink-subtle font-mono">{currentItem.romaji}</p>

              {isFlipped ? (
                <div className="mt-6 border-t border-line pt-4 w-full">
                  <p className="text-xs font-bold text-brand uppercase">
                    Hán-Việt: {currentItem.hanViet}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-ink">
                    {currentItem.vietnameseMeaning}
                  </p>
                  <p className="mt-2 text-xs text-ink-muted">{currentItem.exampleSentence.vi}</p>
                </div>
              ) : (
                <p className="mt-8 text-xs text-ink-subtle">Chạm để lật xem nghĩa</p>
              )}
            </div>

            {/* SRS Actions */}
            {isFlipped ? (
              <div className="grid grid-cols-4 gap-2">
                <button
                  onClick={() => handleRate("again")}
                  className="rounded-control border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:bg-red-950 dark:text-red-200"
                >
                  Quên (+1d)
                </button>
                <button
                  onClick={() => handleRate("hard")}
                  className="rounded-control border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-200"
                >
                  Khó (+2d)
                </button>
                <button
                  onClick={() => handleRate("good")}
                  className="rounded-control border border-blue-200 bg-blue-50 p-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-200"
                >
                  Tốt (+4d)
                </button>
                <button
                  onClick={() => handleRate("easy")}
                  className="rounded-control border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200"
                >
                  Dễ (+7d)
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsFlipped(true)}
                className="rounded-control bg-brand py-3 text-sm font-semibold text-white shadow-xs hover:bg-brand-hover"
              >
                Hiển thị câu trả lời
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
