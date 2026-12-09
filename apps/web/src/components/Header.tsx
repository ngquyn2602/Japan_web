"use client";

import Link from "next/link";
import React from "react";
import { JlptLevel, LearningMode, UserStats } from "@/types";
import { FlameIcon, SparklesIcon, EyeIcon, EyeOffIcon, HeadphonesIcon } from "./icons";

interface HeaderProps {
  currentMode: LearningMode;
  onSelectMode: (mode: LearningMode) => void;
  selectedLevel: JlptLevel | "ALL";
  onSelectLevel: (lvl: JlptLevel | "ALL") => void;
  showFurigana: boolean;
  onToggleFurigana: () => void;
  audioRate: number;
  onChangeAudioRate: (rate: number) => void;
  userStats: UserStats;
}

const MODES_CONFIG: Array<{ id: LearningMode; label: string; icon: string }> = [
  { id: "flashcard", label: "Từ vựng Flashcard", icon: "🃏" },
  { id: "listening-quiz", label: "Nghe — Chọn nghĩa", icon: "🎧" },
  { id: "grammar", label: "Ngữ pháp & Ví dụ", icon: "📖" },
  { id: "cloze", label: "Điền trợ từ / Động từ", icon: "✏️" },
  { id: "sentence-builder", label: "Sắp xếp câu", icon: "🧩" },
  { id: "transcript", label: "Hội thoại & Transcript", icon: "💬" },
  { id: "read-aloud", label: "Đọc mẫu & Chấm điểm", icon: "🎙️" },
  { id: "shadowing", label: "Shadowing", icon: "⚡" },
  { id: "roleplay", label: "Hội thoại tình huống", icon: "🎭" },
  { id: "srs", label: "Ôn tập SRS", icon: "🔄" },
  { id: "dashboard", label: "Dashboard Điểm yếu", icon: "📊" },
];

export function Header({
  currentMode,
  onSelectMode,
  selectedLevel,
  onSelectLevel,
  showFurigana,
  onToggleFurigana,
  audioRate,
  onChangeAudioRate,
  userStats,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
      {/* Top Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand font-bold text-white shadow-sm">
            日
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-ink">Japan Web</span>
              <span className="rounded-pill bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
                日本語
              </span>
            </div>
            <p className="text-xs text-ink-muted">Học tiếng Nhật chuẩn mực cho người Việt</p>
          </div>
        </div>

        {/* Status badges & Quick Controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/"
            className="rounded-control border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-raised"
          >
            ← Đọc tin Kotoba
          </Link>
          {/* Streak */}
          <div
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-amber-600 shadow-xs"
            title={`Chuỗi ${userStats.streakDays} ngày học liên tiếp`}
          >
            <FlameIcon className="h-4 w-4 text-amber-500 fill-amber-500" />
            <span>{userStats.streakDays} ngày</span>
          </div>

          {/* XP */}
          <div
            className="hidden sm:flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-brand shadow-xs"
            title={`Tổng điểm kinh nghiệm: ${userStats.xp} XP`}
          >
            <SparklesIcon className="h-4 w-4 text-brand" />
            <span>{userStats.xp} XP</span>
          </div>

          {/* Furigana Toggle */}
          <button
            onClick={onToggleFurigana}
            className={`flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs font-medium transition-colors ${
              showFurigana
                ? "border-brand bg-brand-soft text-brand"
                : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
            title="Bật / Tắt chữ phiên âm Hiragana trên đầu chữ Hán (Furigana)"
          >
            {showFurigana ? <EyeIcon className="h-3.5 w-3.5" /> : <EyeOffIcon className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">Furigana:</span>
            <span>{showFurigana ? "Bật" : "Tắt"}</span>
          </button>

          {/* Audio Speed Rate */}
          <div className="hidden lg:flex items-center gap-1 text-xs text-ink-muted">
            <HeadphonesIcon className="h-3.5 w-3.5 text-ink-subtle" />
            <select
              value={audioRate}
              onChange={(e) => onChangeAudioRate(parseFloat(e.target.value))}
              className="rounded-control border border-line bg-surface px-2 py-1 text-xs font-medium text-ink focus:outline-none focus:ring-1 focus:ring-brand"
              aria-label="Tốc độ giọng đọc"
            >
              <option value={0.8}>0.8x Chậm</option>
              <option value={1.0}>1.0x Chuẩn</option>
              <option value={1.2}>1.2x Nhanh</option>
            </select>
          </div>

          {/* JLPT Level Selector */}
          <div className="flex rounded-control border border-line bg-surface p-0.5">
            {(["ALL", "N5", "N4", "N3", "N2", "N1"] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => onSelectLevel(lvl)}
                className={`rounded-sm px-2 py-0.5 text-xs font-semibold transition-colors ${
                  selectedLevel === lvl
                    ? "bg-brand text-white shadow-xs"
                    : "text-ink-muted hover:text-ink hover:bg-surface-raised"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Modes Navigation Tabs */}
      <nav className="no-scrollbar flex overflow-x-auto border-t border-line bg-surface px-4 sm:px-6">
        <div className="flex gap-1 py-1.5">
          {MODES_CONFIG.map((m) => {
            const isActive = currentMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onSelectMode(m.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? "bg-brand text-white font-semibold shadow-xs"
                    : "text-ink-muted hover:bg-surface-raised hover:text-ink"
                }`}
              >
                <span>{m.icon}</span>
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
