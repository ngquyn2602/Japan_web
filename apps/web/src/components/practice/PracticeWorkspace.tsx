"use client";

import { useState } from "react";
import type { ReadingArticle } from "@/data/articles";
import { KANJI_LIST } from "@/data/curriculum/kanjiData";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import {
  CLOZE_LIST,
  DICTATION_LIST,
  GRAMMAR_QUIZ_LIST,
  LISTENING_QUIZ_LIST,
  SENTENCE_BUILDER_LIST,
  SHADOWING_LIST,
  VOCABULARY_LIST,
} from "@/data/learningData";
import type { PracticeHistoryRecord } from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";
import { KanjiPracticeMode } from "./KanjiPracticeModes";
import {
  GrammarClozePractice,
  GrammarQuizPractice,
  SentenceBuilderPractice,
} from "./GrammarSentenceModes";
import {
  DictationPractice,
  ListeningQuizPractice,
  ShadowingPractice,
  TimedReadingPractice,
} from "./ReadingListeningModes";
import { VocabFlashcardPractice, VocabMeaningPractice } from "./VocabPracticeModes";
import { PRACTICE_MODES_11, type PracticeModeId } from "./modes-config";

interface PracticeWorkspaceProps {
  articles: ReadingArticle[];
  initialMode: PracticeModeId;
  initialLevel: JlptLevel | "ALL";
  initialShowFurigana: boolean;
  isAuthenticated: boolean;
  initialHistory: PracticeHistoryRecord[];
}

export function PracticeWorkspace({
  articles,
  initialMode,
  initialLevel,
  initialShowFurigana,
  isAuthenticated,
  initialHistory,
}: PracticeWorkspaceProps) {
  const [mode, setMode] = useState<PracticeModeId>(initialMode);
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel | "ALL">(initialLevel);
  const [showFurigana, setShowFurigana] = useState(initialShowFurigana);
  const [history, setHistory] = useState<PracticeHistoryRecord[]>(initialHistory);

  const refreshHistory = async () => {
    if (!isAuthenticated) return;
    try {
      const response = await fetch("/api/progress");
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        progress?: { practiceHistory?: PracticeHistoryRecord[] };
      };
      if (response.ok && data.ok && data.progress?.practiceHistory) {
        setHistory(data.progress.practiceHistory);
      }
    } catch {
      // ignore background refresh error
    }
  };

  const filterByLevel = <T extends { level: JlptLevel }>(list: T[]) =>
    selectedLevel === "ALL" ? list : list.filter((item) => item.level === selectedLevel);

  const vocabFiltered = filterByLevel(VOCABULARY_LIST);
  const kanjiFiltered = filterByLevel(KANJI_LIST);
  const grammarQuizFiltered = filterByLevel(GRAMMAR_QUIZ_LIST);
  const clozeFiltered = filterByLevel(CLOZE_LIST);
  const listeningFiltered = filterByLevel(LISTENING_QUIZ_LIST);
  const dictationFiltered = filterByLevel(DICTATION_LIST);
  const shadowingFiltered = filterByLevel(SHADOWING_LIST);
  const readingFiltered = filterByLevel(articles);

  // Also include sentence builders across all levels (importing via lazy require or learningData)
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            11 Chế độ luyện tập tương tác
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            Thực hành toàn diện từ N5 đến N1
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Mỗi bài luyện đều giải thích chi tiết câu sai, cho phép làm lại lỗi và lưu lịch sử học tập.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFurigana((prev) => !prev)}
            className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-ink)]"
          >
            Furigana: {showFurigana ? "Bật" : "Tắt"}
          </button>

          <div className="flex flex-wrap gap-1" role="group" aria-label="Chọn cấp độ luyện tập">
            {(["ALL", ...JLPT_LEVELS] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold ${
                  selectedLevel === lvl
                    ? "bg-[var(--color-sky)] text-white"
                    : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]"
                }`}
              >
                {lvl === "ALL" ? "Tất cả" : lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 11 Mode Selector */}
      <nav aria-label="11 chế độ luyện tập" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {PRACTICE_MODES_11.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              aria-pressed={active}
              className={`rounded-2xl border p-3 text-left transition-colors ${
                active
                  ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] shadow-xs"
                  : "border-[var(--color-line)] bg-white hover:bg-[var(--color-sky-soft)]/50"
              }`}
            >
              <div
                className={`text-xs font-extrabold ${
                  active ? "text-[var(--color-brand)]" : "text-[var(--color-ink)]"
                }`}
              >
                {item.label}
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
                {item.shortDesc}
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Mode Area (key resets cleanly on mode/level switch without useEffect setState) */}
      <div key={`${mode}-${selectedLevel}`} className="pt-2">
        {mode === "vocab-flashcard" && (
          <VocabFlashcardPractice
            items={vocabFiltered}
            allItems={VOCABULARY_LIST}
            showFurigana={showFurigana}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "vocab-meaning" && (
          <VocabMeaningPractice
            items={vocabFiltered}
            allItems={VOCABULARY_LIST}
            showFurigana={showFurigana}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "kanji-recognition" && (
          <KanjiPracticeMode
            items={kanjiFiltered}
            allItems={KANJI_LIST}
            variant="kanji-recognition"
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "kanji-reading" && (
          <KanjiPracticeMode
            items={kanjiFiltered}
            allItems={KANJI_LIST}
            variant="kanji-reading"
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "grammar-quiz" && (
          <GrammarQuizPractice
            items={grammarQuizFiltered}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "grammar-cloze" && (
          <GrammarClozePractice
            items={clozeFiltered}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "sentence-builder" && (
          <SentenceBuilderWrapper
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "timed-reading" && (
          <TimedReadingPractice
            articles={readingFiltered}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "listening-quiz" && (
          <ListeningQuizPractice
            items={listeningFiltered}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "dictation" && (
          <DictationPractice
            items={dictationFiltered}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
        {mode === "shadowing" && (
          <ShadowingPractice
            items={shadowingFiltered}
            selectedLevel={selectedLevel}
            isAuthenticated={isAuthenticated}
            onRecorded={() => void refreshHistory()}
          />
        )}
      </div>

      {/* Practice History */}
      {isAuthenticated && history.length > 0 && (
        <section
          aria-label="Lịch sử luyện tập gần đây"
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 space-y-3"
        >
          <h2 className="text-base font-extrabold text-[var(--color-ink)]">
            Lịch sử bài luyện gần đây
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {history.slice(0, 6).map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-[var(--color-sky-dark)]">
                  <span>{h.mode}</span>
                  <span>{h.level}</span>
                </div>
                <p className="mt-1 text-[var(--color-ink)]">
                  Đúng <strong>{h.correctCount}/{h.totalCount}</strong> · {h.durationSeconds}s
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SentenceBuilderWrapper({
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const filtered =
    selectedLevel === "ALL"
      ? SENTENCE_BUILDER_LIST
      : SENTENCE_BUILDER_LIST.filter((s) => s.level === selectedLevel);
  return (
    <SentenceBuilderPractice
      items={filtered}
      selectedLevel={selectedLevel}
      isAuthenticated={isAuthenticated}
      onRecorded={onRecorded}
    />
  );
}
