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
import { getLevelTheme } from "@/lib/theme/levels";
import type { PracticeHistoryRecord } from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";
import { GuidedPracticeRunner } from "./GuidedPracticeRunner";
import {
  buildGuidedPracticeSession,
  type PracticeSkillFilter,
  type SessionQuestion,
} from "./session-builder";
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

const GUIDED_SKILL_OPTIONS: Array<{
  id: PracticeSkillFilter;
  label: string;
  desc: string;
  icon: string;
}> = [
  { id: "all", label: "Tổng hợp", desc: "Trộn đều Từ vựng, Kanji, Ngữ pháp & Nghe", icon: "✨" },
  { id: "vocab", label: "Từ vựng", desc: "Nghĩa tiếng Việt & cách đọc hiragana", icon: "🃏" },
  { id: "kanji", label: "Hán tự", desc: "Âm Hán-Việt, bộ thủ & ví dụ ghép từ", icon: "漢" },
  { id: "grammar", label: "Ngữ pháp", desc: "Trợ từ, mẫu câu & điền khuyết", icon: "📖" },
  { id: "listening", label: "Nghe hiểu", desc: "Nghe hội thoại ngắn & chọn đáp án", icon: "🎧" },
];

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
  const [selectedSkill, setSelectedSkill] = useState<PracticeSkillFilter>("all");
  const [sessionLength, setSessionLength] = useState<10 | 15 | 20>(10);
  const [sessionRunKey, setSessionRunKey] = useState(0);
  const [activeSessionQuestions, setActiveSessionQuestions] = useState<
    SessionQuestion[] | null
  >(null);
  const [freePracticeOpen, setFreePracticeOpen] = useState(
    initialMode !== "vocab-flashcard",
  );
  const [showFurigana, setShowFurigana] = useState(initialShowFurigana);
  const [history, setHistory] = useState<PracticeHistoryRecord[]>(initialHistory);

  const startGuidedSession = () => {
    const built = buildGuidedPracticeSession({
      level: selectedLevel,
      skill: selectedSkill,
      length: sessionLength,
    });
    setActiveSessionQuestions(built);
    setSessionRunKey((k) => k + 1);
  };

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

  // Guided Level + Skill flow first; 11 Free Practice modes tucked cleanly below
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-sun)] px-3 py-0.5 text-xs font-extrabold text-[var(--kotoba-navy)] shadow-[0_2px_0_#16233B]">
            Luyện tập theo phiên 10–20 câu
          </span>
          <h1 className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-[var(--kotoba-navy)]">
            Thực hành toàn diện từ N5 đến N1
          </h1>
          <p className="mt-1 text-sm text-[#223656]">
            Chọn cấp độ và kỹ năng để bắt đầu bài luyện tập có thanh tiến độ, giải thích tức thì và phân tích điểm yếu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFurigana((prev) => !prev)}
          aria-pressed={showFurigana}
          className={`min-h-[40px] self-start rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition-all lg:self-auto ${
            showFurigana
              ? "border-[var(--kotoba-navy)] bg-[var(--kotoba-sky)] text-[var(--kotoba-navy)] shadow-[0_3px_0_#16233B]"
              : "border-[#16233B]/25 bg-white text-[#223656] hover:border-[var(--kotoba-navy)]"
          }`}
        >
          Furigana: {showFurigana ? "Đang bật" : "Đang tắt"}
        </button>
      </div>

      {/* Step 1 -> Active Guided Session -> Summary Screen */}
      {activeSessionQuestions ? (
        <GuidedPracticeRunner
          key={`${selectedLevel}-${selectedSkill}-${sessionLength}-${sessionRunKey}`}
          questions={activeSessionQuestions}
          selectedLevel={selectedLevel}
          selectedSkill={selectedSkill}
          isAuthenticated={isAuthenticated}
          onExit={() => setActiveSessionQuestions(null)}
          onStartNewSession={startGuidedSession}
          onSessionSaved={() => void refreshHistory()}
        />
      ) : (
        <section
          aria-label="Thiết lập phiên luyện tập mới"
          className="kotoba-card-playful bg-[var(--kotoba-cream)] p-6 sm:p-8 space-y-6"
        >
          {/* Step A: Level Selection (with consistent per-level colors + clear hover/selected state) */}
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--kotoba-navy)]">
              1. Chọn cấp độ JLPT
            </h2>
            <div className="flex flex-wrap gap-2.5" role="group" aria-label="Chọn cấp độ luyện tập">
              {(["ALL", ...JLPT_LEVELS] as const).map((lvl) => {
                const selected = selectedLevel === lvl;
                const lvlTheme = lvl === "ALL" ? null : getLevelTheme(lvl);
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedLevel(lvl)}
                    style={{
                      backgroundColor: selected
                        ? (lvlTheme?.solidHex ?? "#16233B")
                        : "#FFFFFF",
                      borderColor: selected
                        ? "#16233B"
                        : (lvlTheme?.borderHex ?? "rgba(22,35,59,0.22)"),
                      color: selected && lvl === "ALL" ? "#FFFFFF" : "#16233B",
                      boxShadow: selected ? "0 4px 0 #16233B" : "none",
                    }}
                    className={`min-h-[44px] rounded-2xl border-2 px-4 py-2 text-sm font-extrabold transition-all ${
                      selected
                        ? "-translate-y-0.5"
                        : "hover:-translate-y-0.5 hover:bg-white hover:shadow-xs"
                    }`}
                  >
                    {lvl === "ALL" ? "Tất cả (N5–N1)" : lvl}
                    {selected && <span aria-hidden="true" className="ml-1.5">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step B: Skill Selection */}
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[var(--kotoba-navy)]">
              2. Chọn kỹ năng trọng tâm
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {GUIDED_SKILL_OPTIONS.map((opt) => {
                const selected = selectedSkill === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedSkill(opt.id)}
                    className={`rounded-2xl border-2 p-4 text-left transition-all ${
                      selected
                        ? "-translate-y-0.5 border-[var(--kotoba-navy)] bg-[var(--kotoba-sky)] shadow-[0_4px_0_#16233B]"
                        : "border-[#16233B]/15 bg-white hover:-translate-y-0.5 hover:border-[var(--kotoba-navy)] hover:bg-[var(--kotoba-sky)]/35"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span aria-hidden="true" className="text-xl">
                        {opt.icon}
                      </span>
                      {selected && (
                        <span className="rounded-full bg-[var(--kotoba-navy)] px-2 py-0.5 text-[10px] font-extrabold text-white">
                          Đang chọn
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-extrabold text-[var(--kotoba-navy)]">
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-xs text-[#223656]">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step C: Length + Start Primary Peach CTA */}
          <div className="flex flex-col gap-4 border-t-2 border-[#16233B]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--kotoba-navy)] mr-1">
                Số câu hỏi:
              </span>
              {([10, 15, 20] as const).map((len) => {
                const selected = sessionLength === len;
                return (
                  <button
                    key={len}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSessionLength(len)}
                    className={`min-h-[40px] rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                      selected
                        ? "border-[var(--kotoba-navy)] bg-[var(--kotoba-mint)] text-[var(--kotoba-navy)] shadow-[0_3px_0_#16233B]"
                        : "border-[#16233B]/20 bg-white text-[#223656] hover:border-[var(--kotoba-navy)]"
                    }`}
                  >
                    {len} câu
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={startGuidedSession}
              className="kotoba-btn-primary inline-flex min-h-[48px] items-center justify-center rounded-2xl px-6 py-3 text-sm sm:text-base"
            >
              Bắt đầu phiên luyện tập ({sessionLength} câu) →
            </button>
          </div>
        </section>
      )}

      {/* Free Practice Section (11 interactive modes moved cleanly below primary session flow) */}
      <section
        id="free-practice"
        aria-label="Luyện tập tự do với 11 chế độ"
        className="rounded-3xl border-2 border-[#16233B]/15 bg-white p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="rounded-full border border-[#16233B]/20 bg-[var(--kotoba-sky)] px-3 py-0.5 text-xs font-extrabold text-[var(--kotoba-navy)]">
              Luyện tập tự do (Free practice)
            </span>
            <h2 className="mt-2 text-lg sm:text-xl font-extrabold text-[var(--kotoba-navy)]">
              11 chế độ rèn kỹ năng riêng lẻ
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#223656]">
              Mở khi bạn muốn ôn tự do Flashcard 3D, Sắp xếp câu, Đọc tính giờ, Chính tả hoặc Shadowing.
            </p>
          </div>
          <button
            type="button"
            aria-expanded={freePracticeOpen}
            onClick={() => setFreePracticeOpen((prev) => !prev)}
            className="kotoba-btn-secondary min-h-[42px] self-start rounded-2xl px-4 py-2 text-xs sm:text-sm sm:self-auto"
          >
            {freePracticeOpen ? "Thu gọn 11 chế độ ▲" : "Mở 11 chế độ tự do ▼"}
          </button>
        </div>

        {freePracticeOpen && (
          <div className="space-y-5">
            <nav
              aria-label="11 chế độ luyện tập tự do"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4"
            >
              {PRACTICE_MODES_11.map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    aria-pressed={active}
                    className={`rounded-2xl border-2 p-3 text-left transition-all ${
                      active
                        ? "-translate-y-0.5 border-[var(--kotoba-navy)] bg-[var(--kotoba-sun)] shadow-[0_3px_0_#16233B]"
                        : "border-[#16233B]/15 bg-[var(--kotoba-cream)]/40 hover:-translate-y-0.5 hover:border-[var(--kotoba-navy)] hover:bg-[var(--kotoba-sky)]/45"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--kotoba-navy)]">
                        {item.label}
                      </span>
                      {active && (
                        <span className="text-[11px] font-extrabold text-[var(--kotoba-navy)]">
                          ✓
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#223656]">
                      {item.shortDesc}
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Active Free Practice Mode */}
            <div key={`${mode}-${selectedLevel}`} className="pt-1">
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
          </div>
        )}
      </section>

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
