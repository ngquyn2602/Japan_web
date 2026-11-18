"use client";

import React, { useState } from "react";
import { RoleplayItem } from "@/types";
import { VolumeIcon, CheckIcon, XIcon, RotateCcwIcon } from "../icons";
import { playJapaneseSpeech } from "@/utils/speech";

interface RoleplayModeProps {
  items: RoleplayItem[];
  showFurigana: boolean;
  audioRate: number;
  onAwardXp: (amount: number) => void;
}

export function RoleplayMode({ items, showFurigana, audioRate, onAwardXp }: RoleplayModeProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const current = items[currentIndex];

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

  if (!current) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-card border border-line bg-surface p-8 text-center">
        <p className="text-lg font-medium text-ink">Chưa có kịch bản hội thoại tình huống cho cấp độ này.</p>
      </div>
    );
  }

  const handlePlayPartner = () => {
    playJapaneseSpeech(current.partnerPromptJa, audioRate);
  };

  const handleSelectOption = (optId: string) => {
    setSelectedOptionId(optId);
    const opt = current.options.find((o) => o.id === optId);
    if (opt) {
      playJapaneseSpeech(opt.ja, audioRate);
      if (opt.isBestChoice) {
        onAwardXp(20);
      }
    }
  };

  const selectedOpt = current.options.find((o) => o.id === selectedOptionId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      {/* Scenario Context */}
      <div className="rounded-card border border-line bg-surface p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="rounded-pill bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand">
            {current.level}
          </span>
          <h3 className="text-base font-bold text-ink">{current.title}</h3>
        </div>
        <p className="mt-2 text-xs text-ink-muted leading-relaxed">
          <strong className="text-ink">Bối cảnh: </strong>
          {current.context}
        </p>
      </div>

      {/* Partner Prompt Message Bubble */}
      <div className="flex items-start gap-3 rounded-card border border-line bg-surface p-5 shadow-xs">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xl dark:bg-amber-950">
          💼
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-muted">Đối phương (相手)</span>
            <button
              onClick={handlePlayPartner}
              className="flex h-7 w-7 items-center justify-center rounded-full text-brand hover:bg-brand-soft"
              title="Nghe đối phương nói"
            >
              <VolumeIcon className="h-4 w-4" />
            </button>
          </div>
          <div
            className="mt-1 text-lg font-bold text-ink"
            lang="ja"
            dangerouslySetInnerHTML={{
              __html: showFurigana ? current.partnerPromptFurigana : current.partnerPromptJa,
            }}
          />
          <p className="mt-1 text-xs text-ink-muted">{current.partnerPromptVi}</p>
        </div>
      </div>

      {/* Response Options */}
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle mb-3 block">
          Chọn cách đáp lời phù hợp nhất theo văn hóa Nhật Bản:
        </span>

        <div className="flex flex-col gap-3">
          {current.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => handleSelectOption(opt.id)}
                className={`flex flex-col rounded-control border p-4 text-left transition-all ${
                  isSelected
                    ? "border-brand bg-brand-soft/60 shadow-xs ring-1 ring-brand/50"
                    : "border-line bg-surface hover:bg-surface-raised"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-brand">{opt.formality}</span>
                  {isSelected && opt.isBestChoice && (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckIcon className="h-4 w-4" /> Khuyên dùng
                    </span>
                  )}
                </div>

                <div
                  className="mt-1 text-base font-bold text-ink"
                  lang="ja"
                  dangerouslySetInnerHTML={{
                    __html: showFurigana ? opt.furiganaHtml : opt.ja,
                  }}
                />

                <p className="mt-1 text-xs text-ink-muted">{opt.vi}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cultural Nuance Feedback */}
      {selectedOpt && (
        <div
          className={`rounded-card border p-4 ${
            selectedOpt.isBestChoice
              ? "border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30"
              : "border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/30"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            {selectedOpt.isBestChoice ? (
              <>
                <CheckIcon className="h-4 w-4 text-emerald-600" />
                <span className="text-emerald-800 dark:text-emerald-200">
                  Phản xạ tự nhiên & Tinh tế (+20 XP)
                </span>
              </>
            ) : (
              <>
                <XIcon className="h-4 w-4 text-amber-600" />
                <span className="text-amber-800 dark:text-amber-200">
                  Lưu ý văn hóa ứng xử
                </span>
              </>
            )}
          </div>
          <p className="mt-1.5 text-xs text-ink-muted leading-relaxed">
            {selectedOpt.feedback}
          </p>
        </div>
      )}
    </div>
  );
}
