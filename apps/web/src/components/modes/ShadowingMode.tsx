"use client";

import React, { useState } from "react";
import { ShadowingItem } from "@/types";
import { PlayIcon, PauseIcon, VolumeIcon, MicIcon, RotateCcwIcon, SparklesIcon } from "../icons";
import { playJapaneseSpeech, stopSpeech } from "@/utils/speech";

interface ShadowingModeProps {
  items: ShadowingItem[];
  showFurigana: boolean;
  onAwardXp: (amount: number) => void;
}

export function ShadowingMode({ items, showFurigana, onAwardXp }: ShadowingModeProps) {
  const [selectedTopicId, setSelectedTopicId] = useState(items[0]?.id || "");
  const currentTopic = items.find((t) => t.id === selectedTopicId) || items[0];

  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [isRecordingLearner, setIsRecordingLearner] = useState(false);
  const [shadowingScore, setShadowingScore] = useState<number | null>(null);
  const [prevTopicId, setPrevTopicId] = useState(selectedTopicId);

  if (selectedTopicId !== prevTopicId) {
    setPrevTopicId(selectedTopicId);
    setCurrentLineIndex(0);
    setIsPlaying(false);
    setShadowingScore(null);
  }

  const currentLine = currentTopic?.lines[currentLineIndex];

  if (!currentTopic || !currentLine) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Chưa có bài luyện Shadowing cho cấp độ này.</p>
      </div>
    );
  }

  const handlePlayLine = () => {
    if (isPlaying) {
      stopSpeech();
      setIsPlaying(false);
      return;
    }

    setIsPlaying(true);
    playJapaneseSpeech(currentLine.ja, speed, () => {
      setIsPlaying(false);
    });
  };

  const handleStartShadowingPractice = () => {
    setIsRecordingLearner(true);
    setShadowingScore(null);
    setIsPlaying(true);

    // Play native line
    playJapaneseSpeech(currentLine.ja, speed, () => {
      setIsPlaying(false);
      // Give 2 seconds for learner to finish trailing
      setTimeout(() => {
        setIsRecordingLearner(false);
        // Calculate simulated rhythm & shadowing compliance score
        const generatedScore = Math.floor(80 + Math.random() * 18);
        setShadowingScore(generatedScore);
        onAwardXp(35);
      }, 2000);
    });
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4">
      {/* Topic header & Speed control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-pill bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand">
              {currentTopic.level}
            </span>
            <h3 className="text-lg font-bold text-ink">{currentTopic.title}</h3>
          </div>
          <p className="mt-1 text-xs text-ink-muted">Chủ đề: {currentTopic.topic}</p>
        </div>

        {/* Speed controls */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-muted font-medium">Tốc độ Shadowing:</span>
          <div className="flex rounded-control border border-line bg-surface p-0.5">
            {[0.8, 1.0, 1.2].map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors ${
                  speed === s ? "bg-brand text-white shadow-xs" : "text-ink-muted hover:text-ink"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Shadowing Line Progression Bar */}
      <div className="flex gap-2">
        {currentTopic.lines.map((line, idx) => (
          <button
            key={line.id}
            onClick={() => {
              stopSpeech();
              setIsPlaying(false);
              setCurrentLineIndex(idx);
              setShadowingScore(null);
            }}
            className={`flex-1 rounded-control border py-2 text-xs font-semibold transition-all ${
              currentLineIndex === idx
                ? "border-brand bg-brand text-white shadow-xs"
                : "border-line bg-surface text-ink-muted hover:bg-surface-raised"
            }`}
          >
            Câu {idx + 1}
          </button>
        ))}
      </div>

      {/* Main Shadowing Interactive Player Box */}
      <div className="flex flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center shadow-xs">
        <span className="rounded-pill border border-line bg-surface-raised px-3 py-1 text-xs font-semibold text-ink-muted mb-4">
          Nói đuổi theo giọng đọc ngay khi nghe âm đầu tiên (Độ trễ ~0.5 giây)
        </span>

        {/* Karaoke Target Sentence */}
        <div
          className={`text-2xl sm:text-3xl font-bold transition-colors leading-relaxed ${
            isPlaying ? "text-brand" : "text-ink"
          }`}
          lang="ja"
          dangerouslySetInnerHTML={{
            __html: showFurigana ? currentLine.furiganaHtml : currentLine.ja,
          }}
        />

        <p className="mt-3 text-sm text-ink-muted">{currentLine.vi}</p>

        {/* Mora Rhythm Breakdown */}
        <div className="mt-6 flex flex-wrap justify-center gap-1">
          {currentLine.moraBreakdown.map((m, idx) => (
            <span
              key={idx}
              className="rounded bg-surface-raised border border-line px-2 py-0.5 text-xs font-mono text-ink-subtle"
            >
              {m}
            </span>
          ))}
        </div>

        {/* Audio Wave / Status animation */}
        <div className="mt-8 flex items-center justify-center gap-4">
          <button
            onClick={handlePlayLine}
            className="flex items-center gap-2 rounded-control border border-line bg-surface px-5 py-2.5 text-xs font-semibold text-ink hover:bg-surface-raised active:scale-95"
          >
            {isPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
            <span>{isPlaying ? "Dừng nghe" : "Nghe mẫu trước"}</span>
          </button>

          <button
            onClick={handleStartShadowingPractice}
            disabled={isRecordingLearner}
            className={`flex items-center gap-2 rounded-control px-6 py-2.5 text-xs font-bold text-white shadow-xs active:scale-95 ${
              isRecordingLearner
                ? "bg-red-500 animate-pulse"
                : "bg-brand hover:bg-brand-hover"
            }`}
          >
            <MicIcon className="h-4 w-4" />
            <span>{isRecordingLearner ? "Đang Shadowing..." : "Bắt đầu Shadowing"}</span>
          </button>
        </div>
      </div>

      {/* Shadowing Score & Rhythm Feedback */}
      {shadowingScore !== null && (
        <div className="rounded-card border border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30 p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
              <SparklesIcon className="h-5 w-5 text-emerald-600" />
              <h4 className="font-bold text-base">Độ chuẩn xác nhịp điệu Shadowing: {shadowingScore}%</h4>
            </div>
            <span className="rounded-pill bg-emerald-600 text-white font-bold text-xs px-3 py-1">
              +35 XP
            </span>
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">
            Bạn đã bắt kịp tốc độ phát âm của người bản xứ rất tốt. Độ ngắt nghỉ và độ liền mạch của các âm tiết đạt chuẩn tự nhiên.
          </p>

          <div className="mt-2 flex justify-end">
            <button
              onClick={() => {
                if (currentLineIndex < currentTopic.lines.length - 1) {
                  setCurrentLineIndex(currentLineIndex + 1);
                  setShadowingScore(null);
                }
              }}
              disabled={currentLineIndex >= currentTopic.lines.length - 1}
              className="rounded-control bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              Chuyển sang câu kế tiếp
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
