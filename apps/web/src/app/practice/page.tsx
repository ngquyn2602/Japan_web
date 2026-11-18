"use client";

import React, { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { ClozeMode } from "@/components/modes/ClozeMode";
import { DashboardMode } from "@/components/modes/DashboardMode";
import { FlashcardMode } from "@/components/modes/FlashcardMode";
import { GrammarMode } from "@/components/modes/GrammarMode";
import { ListeningQuizMode } from "@/components/modes/ListeningQuizMode";
import { ReadAloudMode } from "@/components/modes/ReadAloudMode";
import { RoleplayMode } from "@/components/modes/RoleplayMode";
import { SentenceBuilderMode } from "@/components/modes/SentenceBuilderMode";
import { ShadowingMode } from "@/components/modes/ShadowingMode";
import { SrsReviewMode } from "@/components/modes/SrsReviewMode";
import { TranscriptMode } from "@/components/modes/TranscriptMode";
import {
  CLOZE_LIST,
  DIALOGUE_LIST,
  GRAMMAR_LIST,
  LISTENING_QUIZ_LIST,
  ROLEPLAY_LIST,
  SENTENCE_BUILDER_LIST,
  SHADOWING_LIST,
  VOCABULARY_LIST,
} from "@/data/learningData";
import type { JlptLevel, LearningMode, UserStats } from "@/types";
import { addXpAndStreak, loadUserStats } from "@/utils/srs";

export default function PracticePage() {
  const [currentMode, setCurrentMode] = useState<LearningMode>("flashcard");
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel | "ALL">("ALL");
  const [showFurigana, setShowFurigana] = useState(true);
  const [audioRate, setAudioRate] = useState(1.0);
  const [userStats, setUserStats] = useState<UserStats>({
    xp: 120,
    streakDays: 3,
    todayReviewsCount: 15,
    totalMasteredWords: 42,
    pronunciationAverageScore: 88,
    studiedDates: [],
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setUserStats(loadUserStats());
  }, []);

  const handleAwardXp = (amount: number) => {
    const updated = addXpAndStreak(amount);
    setUserStats(updated);
    setToastMessage(`+${amount} XP! Cố lên nhé!`);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  const filteredVocab =
    selectedLevel === "ALL"
      ? VOCABULARY_LIST
      : VOCABULARY_LIST.filter((v) => v.level === selectedLevel);
  const filteredGrammar =
    selectedLevel === "ALL"
      ? GRAMMAR_LIST
      : GRAMMAR_LIST.filter((g) => g.level === selectedLevel);
  const filteredQuizzes =
    selectedLevel === "ALL"
      ? LISTENING_QUIZ_LIST
      : LISTENING_QUIZ_LIST.filter((q) => q.level === selectedLevel);
  const filteredCloze =
    selectedLevel === "ALL" ? CLOZE_LIST : CLOZE_LIST.filter((c) => c.level === selectedLevel);
  const filteredBuilders =
    selectedLevel === "ALL"
      ? SENTENCE_BUILDER_LIST
      : SENTENCE_BUILDER_LIST.filter((b) => b.level === selectedLevel);
  const filteredDialogues =
    selectedLevel === "ALL"
      ? DIALOGUE_LIST
      : DIALOGUE_LIST.filter((d) => d.level === selectedLevel);
  const filteredShadowing =
    selectedLevel === "ALL"
      ? SHADOWING_LIST
      : SHADOWING_LIST.filter((s) => s.level === selectedLevel);
  const filteredRoleplays =
    selectedLevel === "ALL"
      ? ROLEPLAY_LIST
      : ROLEPLAY_LIST.filter((r) => r.level === selectedLevel);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <Header
        currentMode={currentMode}
        onSelectMode={setCurrentMode}
        selectedLevel={selectedLevel}
        onSelectLevel={setSelectedLevel}
        showFurigana={showFurigana}
        onToggleFurigana={() => setShowFurigana(!showFurigana)}
        audioRate={audioRate}
        onChangeAudioRate={setAudioRate}
        userStats={userStats}
      />

      <main className="flex-1 px-4 py-6 sm:px-6 max-w-7xl mx-auto w-full">
        {currentMode === "flashcard" && (
          <FlashcardMode
            items={filteredVocab}
            showFurigana={showFurigana}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "listening-quiz" && (
          <ListeningQuizMode
            items={filteredQuizzes}
            showFurigana={showFurigana}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "grammar" && (
          <GrammarMode
            items={filteredGrammar}
            showFurigana={showFurigana}
            audioRate={audioRate}
          />
        )}
        {currentMode === "cloze" && (
          <ClozeMode
            items={filteredCloze}
            showFurigana={showFurigana}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "sentence-builder" && (
          <SentenceBuilderMode
            items={filteredBuilders}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "transcript" && (
          <TranscriptMode
            dialogues={filteredDialogues}
            showFurigana={showFurigana}
            audioRate={audioRate}
          />
        )}
        {currentMode === "read-aloud" && (
          <ReadAloudMode
            items={filteredVocab}
            showFurigana={showFurigana}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "shadowing" && (
          <ShadowingMode
            items={filteredShadowing}
            showFurigana={showFurigana}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "roleplay" && (
          <RoleplayMode
            items={filteredRoleplays}
            showFurigana={showFurigana}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "srs" && (
          <SrsReviewMode
            vocabList={VOCABULARY_LIST}
            showFurigana={showFurigana}
            audioRate={audioRate}
            onAwardXp={handleAwardXp}
          />
        )}
        {currentMode === "dashboard" && (
          <DashboardMode
            stats={userStats}
            weakVocabList={VOCABULARY_LIST.slice(3, 7)}
            onNavigateMode={setCurrentMode}
          />
        )}
      </main>

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-card bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-lg">
          <span>✨</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
