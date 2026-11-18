"use client";

import React, { useState } from "react";
import { GrammarItem } from "@/types";
import { VolumeIcon, BookOpenIcon } from "../icons";
import { playJapaneseSpeech } from "@/utils/speech";

interface GrammarModeProps {
  items: GrammarItem[];
  showFurigana: boolean;
  audioRate: number;
}

export function GrammarMode({ items, showFurigana, audioRate }: GrammarModeProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(items[0]?.id || null);

  const filteredItems = items.filter(
    (item) =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.meaning.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.explanation.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePlayExample = (text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playJapaneseSpeech(text, audioRate);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4">
      {/* Search Bar */}
      <div className="flex items-center gap-3">
        <input
          type="text"
          placeholder="Tìm kiếm mẫu ngữ pháp (ví dụ: てください, ようにする...)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 rounded-control border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
        />
        <div className="text-xs font-semibold text-ink-muted">
          {filteredItems.length} mẫu ngữ pháp
        </div>
      </div>

      {/* Grammar Cards List */}
      <div className="flex flex-col gap-4">
        {filteredItems.map((item) => {
          const isExpanded = expandedId === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-card border transition-all ${
                isExpanded ? "border-brand/40 bg-surface shadow-xs" : "border-line bg-surface hover:border-line/80"
              }`}
            >
              {/* Card Header */}
              <div
                onClick={() => setExpandedId(isExpanded ? null : item.id)}
                className="flex cursor-pointer items-center justify-between p-4 sm:p-5"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-pill bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand">
                      {item.level}
                    </span>
                    <h3 className="text-lg font-bold text-ink" lang="ja">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-sm font-medium text-ink-muted">{item.meaning}</p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono rounded bg-surface-raised border border-line px-2 py-1 text-ink-subtle">
                    {item.formula}
                  </span>
                </div>
              </div>

              {/* Card Body (Collapsible) */}
              {isExpanded && (
                <div className="border-t border-line px-5 py-4 flex flex-col gap-4 bg-surface-raised/40">
                  {/* Detailed explanation */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                      Ý nghĩa & Cách dùng:
                    </h4>
                    <p className="mt-1 text-sm text-ink leading-relaxed">{item.explanation}</p>
                  </div>

                  {/* Caution note if any */}
                  {item.caution && (
                    <div className="rounded-control bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-900 dark:text-amber-200">
                      <span className="font-bold">Lưu ý ngữ cảnh: </span>
                      <span>{item.caution}</span>
                    </div>
                  )}

                  {/* Sample sentences */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-ink-subtle mb-2">
                      Câu ví dụ thực tế ({item.examples.length}):
                    </h4>
                    <div className="flex flex-col gap-2.5">
                      {item.examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between rounded-control border border-line bg-surface p-3"
                        >
                          <div className="flex flex-col gap-0.5">
                            <div
                              className="text-base font-semibold text-ink"
                              lang="ja"
                              dangerouslySetInnerHTML={{
                                __html: showFurigana ? ex.furiganaHtml : ex.ja,
                              }}
                            />
                            <p className="text-xs text-ink-muted">{ex.vi}</p>
                          </div>
                          <button
                            onClick={(e) => handlePlayExample(ex.ja, e)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand hover:scale-105 active:scale-95"
                            title="Nghe câu này"
                          >
                            <VolumeIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
