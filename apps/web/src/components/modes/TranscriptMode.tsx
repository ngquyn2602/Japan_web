"use client";

import React, { useState } from "react";
import { DialogueItem, DialogueLine } from "@/types";
import { PlayIcon, PauseIcon, VolumeIcon, EyeIcon, EyeOffIcon } from "../icons";
import { playJapaneseSpeech, stopSpeech } from "@/utils/speech";

interface TranscriptModeProps {
  dialogues: DialogueItem[];
  showFurigana: boolean;
  audioRate: number;
}

export function TranscriptMode({ dialogues, showFurigana, audioRate }: TranscriptModeProps) {
  const [selectedDialogueId, setSelectedDialogueId] = useState(dialogues[0]?.id || "");
  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  const [isPlayingFull, setIsPlayingFull] = useState(false);
  const [showTranslations, setShowTranslations] = useState(true);

  const activeDialogue = dialogues.find((d) => d.id === selectedDialogueId) || dialogues[0];

  if (!activeDialogue) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Chưa có bài hội thoại cho cấp độ này.</p>
      </div>
    );
  }

  const handlePlayLine = (line: DialogueLine) => {
    setActiveLineId(line.id);
    playJapaneseSpeech(line.ja, audioRate, () => {
      setActiveLineId(null);
    });
  };

  const handlePlayAll = () => {
    if (isPlayingFull) {
      stopSpeech();
      setIsPlayingFull(false);
      setActiveLineId(null);
      return;
    }

    setIsPlayingFull(true);
    let index = 0;

    const playNext = () => {
      if (index >= activeDialogue.lines.length) {
        setIsPlayingFull(false);
        setActiveLineId(null);
        return;
      }

      const line = activeDialogue.lines[index];
      setActiveLineId(line.id);
      index += 1;

      playJapaneseSpeech(line.ja, audioRate, () => {
        // Short pause between speakers
        setTimeout(playNext, 600);
      });
    };

    playNext();
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4">
      {/* Dialogue Selector & Global Player */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-pill bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand">
              {activeDialogue.level}
            </span>
            <h3 className="text-lg font-bold text-ink">{activeDialogue.title}</h3>
          </div>
          <p className="mt-1 text-xs text-ink-muted">{activeDialogue.scenario}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Toggle Vietnamese translation */}
          <button
            onClick={() => setShowTranslations(!showTranslations)}
            className="flex items-center gap-1.5 rounded-control border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-raised"
            title="Ẩn/Hiện bản dịch tiếng Việt"
          >
            {showTranslations ? <EyeIcon className="h-3.5 w-3.5" /> : <EyeOffIcon className="h-3.5 w-3.5" />}
            <span>Dịch nghĩa</span>
          </button>

          {/* Play All Button */}
          <button
            onClick={handlePlayAll}
            className={`flex items-center gap-2 rounded-control px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors ${
              isPlayingFull ? "bg-amber-600 hover:bg-amber-700" : "bg-brand hover:bg-brand-hover"
            }`}
          >
            {isPlayingFull ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
            <span>{isPlayingFull ? "Tạm dừng" : "Phát toàn bài"}</span>
          </button>
        </div>
      </div>

      {/* Dialogue tabs if multiple */}
      {dialogues.length > 1 && (
        <div className="flex gap-2 border-b border-line pb-2 overflow-x-auto">
          {dialogues.map((d) => (
            <button
              key={d.id}
              onClick={() => {
                stopSpeech();
                setIsPlayingFull(false);
                setActiveLineId(null);
                setSelectedDialogueId(d.id);
              }}
              className={`rounded-pill px-3 py-1 text-xs font-semibold transition-colors ${
                selectedDialogueId === d.id
                  ? "bg-brand text-white"
                  : "bg-surface border border-line text-ink-muted hover:text-ink"
              }`}
            >
              {d.title}
            </button>
          ))}
        </div>
      )}

      {/* Transcript Chat / Lines */}
      <div className="flex flex-col gap-3">
        {activeDialogue.lines.map((line) => {
          const isActive = activeLineId === line.id;
          const isUser = line.speaker.includes("あなた") || line.speaker.includes("Người học");

          return (
            <div
              key={line.id}
              onClick={() => handlePlayLine(line)}
              className={`group flex cursor-pointer items-start gap-3.5 rounded-card border p-4 transition-all ${
                isActive
                  ? "border-brand bg-brand-soft/40 shadow-xs ring-1 ring-brand/50 scale-[1.01]"
                  : "border-line bg-surface hover:border-line/80 hover:bg-surface-raised"
              }`}
            >
              {/* Speaker Avatar */}
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg shadow-xs ${
                  isUser ? "bg-indigo-100 dark:bg-indigo-950" : "bg-emerald-100 dark:bg-emerald-950"
                }`}
              >
                {line.speakerAvatar}
              </div>

              {/* Content */}
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink-muted">{line.speaker}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePlayLine(line);
                    }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                      isActive
                        ? "bg-brand text-white"
                        : "text-ink-subtle hover:bg-surface-raised hover:text-brand"
                    }`}
                    title="Nghe câu này"
                  >
                    <VolumeIcon className="h-4 w-4" />
                  </button>
                </div>

                {/* Japanese Sentence */}
                <div
                  className={`mt-1 text-base font-semibold transition-colors ${
                    isActive ? "text-brand" : "text-ink"
                  }`}
                  lang="ja"
                  dangerouslySetInnerHTML={{
                    __html: showFurigana ? line.furiganaHtml : line.ja,
                  }}
                />

                {/* Vietnamese Meaning */}
                {showTranslations && (
                  <p className="mt-1 text-xs text-ink-muted">{line.vi}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
