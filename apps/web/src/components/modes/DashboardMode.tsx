"use client";

import React from "react";
import { UserStats, VocabularyItem, LearningMode } from "@/types";
import { FlameIcon, SparklesIcon, AwardIcon, BarChartIcon, RotateCcwIcon } from "../icons";

interface DashboardModeProps {
  stats: UserStats;
  weakVocabList: VocabularyItem[];
  onNavigateMode: (mode: LearningMode) => void;
}

export function DashboardMode({ stats, weakVocabList, onNavigateMode }: DashboardModeProps) {
  const skillProficiency = [
    { skill: "Từ vựng & Kanji", percentage: 78, color: "bg-blue-600" },
    { skill: "Ngữ pháp & Trợ từ", percentage: 65, color: "bg-indigo-600" },
    { skill: "Nghe hiểu thực tế", percentage: 70, color: "bg-emerald-600" },
    { skill: "Phát âm & Shadowing", percentage: 88, color: "bg-amber-600" },
  ];

  const jlptProgress = [
    { level: "N5 Cơ bản", percentage: 88, words: "180/200 từ" },
    { level: "N4 Sơ cấp", percentage: 54, words: "162/300 từ" },
    { level: "N3 Trung cấp", percentage: 22, words: "110/500 từ" },
  ];

  const daysOfWeek = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 py-4">
      {/* Top Banner Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-card border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
            <FlameIcon className="h-4 w-4 fill-amber-500" />
            <span>Chuỗi ngày học</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">{stats.streakDays} ngày</p>
          <span className="text-[11px] text-ink-subtle">Học đều đặn mỗi ngày</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-brand">
            <SparklesIcon className="h-4 w-4" />
            <span>Kinh nghiệm (XP)</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">{stats.xp} XP</p>
          <span className="text-[11px] text-ink-subtle">Cấp độ 4: Học giả</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
            <AwardIcon className="h-4 w-4" />
            <span>Từ đã thuộc</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">{stats.totalMasteredWords} từ</p>
          <span className="text-[11px] text-ink-subtle">Trí nhớ dài hạn</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <BarChartIcon className="h-4 w-4" />
            <span>Phát âm trung bình</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">{stats.pronunciationAverageScore}%</p>
          <span className="text-[11px] text-ink-subtle">Chuẩn ngữ điệu bản xứ</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Skill Proficiency Breakdown */}
        <div className="rounded-card border border-line bg-surface p-5 shadow-xs">
          <h3 className="text-sm font-bold text-ink mb-4 flex items-center gap-2">
            <span>Độ thành thục 4 Kỹ năng</span>
          </h3>

          <div className="flex flex-col gap-4">
            {skillProficiency.map((item) => (
              <div key={item.skill} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-medium text-ink">
                  <span>{item.skill}</span>
                  <span className="font-bold">{item.percentage}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className={`h-full ${item.color} rounded-full transition-all duration-500`}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* 7-Day Streak Calendar */}
          <div className="mt-6 border-t border-line pt-4">
            <span className="text-xs font-semibold text-ink-subtle block mb-2">
              Hoạt động 7 ngày gần nhất:
            </span>
            <div className="flex justify-between gap-1">
              {daysOfWeek.map((day, idx) => {
                const isActive = idx >= 4; // Recent days active
                return (
                  <div key={day} className="flex flex-col items-center gap-1">
                    <div
                      className={`h-7 w-7 rounded-control flex items-center justify-center text-xs font-bold ${
                        isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-surface-raised border border-line text-ink-subtle"
                      }`}
                    >
                      {isActive ? "✓" : ""}
                    </div>
                    <span className="text-[10px] text-ink-subtle">{day}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* JLPT Progress Roadmap */}
        <div className="rounded-card border border-line bg-surface p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-ink mb-4">Tiến trình theo cấp độ JLPT</h3>

            <div className="flex flex-col gap-4">
              {jlptProgress.map((jp) => (
                <div key={jp.level} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs font-medium text-ink">
                    <span className="font-semibold text-brand">{jp.level}</span>
                    <span className="text-ink-muted">{jp.words}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full bg-brand rounded-full transition-all duration-500"
                      style={{ width: `${jp.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-control bg-brand-soft/60 border border-brand/20 p-3">
            <span className="text-xs font-bold text-brand block">Mục tiêu hiện tại:</span>
            <p className="mt-0.5 text-xs text-ink-muted">
              Hoàn thành 100% mục tiêu từ vựng và ngữ pháp N5 để sẵn sàng bước vào luyện tập đọc hiểu N4.
            </p>
          </div>
        </div>
      </div>

      {/* Weak Points & Targeted Review */}
      <div className="rounded-card border border-line bg-surface p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-ink">Danh sách điểm yếu cần cải thiện (Top Weaknesses)</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Những từ vựng hoặc trợ từ bạn thường xuyên chọn sai hoặc quên trong bài tập
            </p>
          </div>

          <button
            onClick={() => onNavigateMode("flashcard")}
            className="flex items-center gap-1.5 rounded-control bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover active:scale-95"
          >
            <RotateCcwIcon className="h-3.5 w-3.5" />
            <span>Ôn tập ngay</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {weakVocabList.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-control border border-line bg-surface-raised p-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-ink" lang="ja">
                    {item.kanji}
                  </span>
                  <span className="text-xs text-ink-subtle">({item.hiragana})</span>
                  <span className="text-[10px] font-semibold text-brand">{item.hanViet}</span>
                </div>
                <p className="text-xs text-ink-muted mt-0.5">{item.vietnameseMeaning}</p>
              </div>

              <span className="rounded-pill bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 text-[10px] font-bold px-2 py-0.5">
                Sai 2 lần
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
