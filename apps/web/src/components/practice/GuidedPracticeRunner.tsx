"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pon, type PonState } from "@/components/Pon";
import { LevelChip } from "@/components/ui/LevelChip";
import { getLevelTheme } from "@/lib/theme/levels";
import type { JlptLevel } from "@/types";
import { logPracticeActivity } from "./PracticeResultPanel";
import {
  computeWeakAreasSummary,
  type PracticeSkillFilter,
  type SessionAnswerRecord,
  type SessionQuestion,
} from "./session-builder";

interface GuidedPracticeRunnerProps {
  questions: SessionQuestion[];
  selectedLevel: JlptLevel | "ALL";
  selectedSkill: PracticeSkillFilter;
  isAuthenticated: boolean;
  onExit: () => void;
  onStartNewSession: () => void;
  onSessionSaved: () => void;
}

export function GuidedPracticeRunner({
  questions,
  selectedLevel,
  selectedSkill,
  isAuthenticated,
  onExit,
  onStartNewSession,
  onSessionSaved,
}: GuidedPracticeRunnerProps) {
  const [activeQuestions, setActiveQuestions] = useState<SessionQuestion[]>(questions);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answers, setAnswers] = useState<SessionAnswerRecord[]>([]);
  const [completed, setCompleted] = useState(false);
  const [savedToServer, setSavedToServer] = useState(false);
  const startedAtRef = useRef<number>(0);
  const [durationSeconds, setDurationSeconds] = useState(0);

  const currentQuestion = activeQuestions[currentIndex];
  const progressPercent =
    activeQuestions.length > 0
      ? Math.round(
          ((currentIndex + (selectedOption !== null ? 1 : 0)) / activeQuestions.length) *
            100,
        )
      : 0;

  const currentLevelTheme = getLevelTheme(
    currentQuestion?.level ?? (selectedLevel === "ALL" ? "N3" : selectedLevel),
  );

  const ponMood: PonState = useMemo(() => {
    if (completed) return "celebrate";
    if (selectedOption === null || !currentQuestion) return "sit";
    return selectedOption === currentQuestion.correctAnswer ? "happy" : "sad";
  }, [completed, currentQuestion, selectedOption]);

  const speakAudio = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "ja-JP";
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech failure in headless browsers
    }
  }, []);

  const handleChooseOption = (option: string) => {
    if (!currentQuestion || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === currentQuestion.correctAnswer;
    const record: SessionAnswerRecord = {
      questionId: currentQuestion.id,
      level: currentQuestion.level,
      skill: currentQuestion.skill,
      skillLabel: currentQuestion.skillLabel,
      prompt: currentQuestion.prompt,
      userAnswer: option,
      correctAnswer: currentQuestion.correctAnswer,
      isCorrect,
      explanation: currentQuestion.explanation,
    };
    setAnswers((prev) => [...prev, record]);
  };

  const finishSession = useCallback(
    async (finalAnswers: SessionAnswerRecord[]) => {
      const elapsed = Math.max(
        5,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      );
      setDurationSeconds(elapsed);
      setCompleted(true);

      if (!isAuthenticated) return;
      const correctCount = finalAnswers.filter((a) => a.isCorrect).length;
      const mistakes = finalAnswers.filter((a) => !a.isCorrect);
      const ok = await logPracticeActivity({
        skill: selectedSkill === "all" ? "vocab" : selectedSkill,
        mode: `guided-${selectedSkill}-${activeQuestions.length}`,
        targetId: `guided-${selectedLevel}-${selectedSkill}`,
        durationSeconds: elapsed,
        itemsCompleted: finalAnswers.length,
        correctCount,
        totalCount: finalAnswers.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          itemId: m.questionId,
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
          mode: "guided-session",
          skill: m.skill,
          level: m.level,
        })),
      });
      if (ok) {
        setSavedToServer(true);
        onSessionSaved();
      }
    },
    [activeQuestions.length, isAuthenticated, onSessionSaved, selectedLevel, selectedSkill],
  );

  const handleNext = () => {
    if (currentIndex + 1 < activeQuestions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      void finishSession(answers);
    }
  };

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, [activeQuestions]);

  const wrongQuestions = useMemo(() => {
    const wrongIds = new Set(answers.filter((a) => !a.isCorrect).map((a) => a.questionId));
    return activeQuestions.filter((q) => wrongIds.has(q.id));
  }, [activeQuestions, answers]);

  const weakAreas = useMemo(() => computeWeakAreasSummary(answers), [answers]);
  const correctTotal = answers.filter((a) => a.isCorrect).length;
  const accuracy =
    answers.length > 0 ? Math.round((correctTotal / answers.length) * 100) : 0;

  const handleRetryWrong = () => {
    if (wrongQuestions.length === 0) return;
    setActiveQuestions(wrongQuestions);
    setCurrentIndex(0);
    setSelectedOption(null);
    setAnswers([]);
    setCompleted(false);
    setSavedToServer(false);
  };

  if (!currentQuestion && !completed) {
    return (
      <div className="kotoba-card-playful bg-white p-6 text-center space-y-4">
        <p className="text-base font-bold text-[var(--kotoba-navy)]">
          Chưa đủ câu hỏi cho bộ lọc hiện tại.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="kotoba-btn-secondary rounded-2xl px-5 py-2.5 text-sm"
        >
          Quay lại chọn cấp độ &amp; kỹ năng
        </button>
      </div>
    );
  }

  if (completed) {
    return (
      <section
        aria-label="Tổng kết phiên luyện tập"
        className="kotoba-card-playful bg-white p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col gap-6 border-b-2 border-[#16233B]/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <Pon
              state="celebrate"
              isAuthenticated={isAuthenticated}
              sizeClassName="w-24 sm:w-28"
              message={
                accuracy >= 80
                  ? `Quá đỉnh! Bạn đạt ${accuracy}%!`
                  : `Hoàn thành ${answers.length} câu rồi, cùng xem điểm cần ôn nhé!`
              }
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-mint)] px-3 py-0.5 text-xs font-extrabold text-[var(--kotoba-navy)]">
                  Hoàn thành phiên luyện tập
                </span>
                {selectedLevel !== "ALL" && (
                  <LevelChip level={selectedLevel} size="sm" />
                )}
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--kotoba-navy)]">
                Đúng {correctTotal}/{answers.length} câu ({accuracy}%)
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#223656]">
                Thời gian: {durationSeconds} giây ·{" "}
                {savedToServer
                  ? "Đã lưu vào lịch sử học tập."
                  : isAuthenticated
                    ? "Đang đồng bộ tiến độ..."
                    : "Đăng nhập để lưu lịch sử dài hạn."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={handleRetryWrong}
                className="kotoba-btn-primary rounded-2xl px-5 py-2.5 text-sm"
              >
                Làm lại {wrongQuestions.length} câu sai
              </button>
            )}
            <button
              type="button"
              onClick={onStartNewSession}
              className="kotoba-btn-secondary rounded-2xl px-5 py-2.5 text-sm"
            >
              Luyện phiên mới
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-2xl border-2 border-[#16233B]/20 bg-[var(--kotoba-cream)] px-4 py-2.5 text-sm font-bold text-[var(--kotoba-navy)] hover:border-[var(--kotoba-navy)]"
            >
              Đổi cấp độ / kỹ năng
            </button>
          </div>
        </div>

        {/* Weak areas breakdown */}
        <div className="space-y-3">
          <h3 className="text-base font-extrabold text-[var(--kotoba-navy)]">
            Phân tích theo kỹ năng (điểm yếu xếp trước)
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {weakAreas.map((area) => {
              const needsWork = area.accuracyPercent < 70;
              return (
                <div
                  key={area.skill}
                  className={`rounded-2xl border-2 p-4 ${
                    needsWork
                      ? "border-[#C9374E] bg-[#FFE9ED]"
                      : "border-[#249F72] bg-[#E7FBF3]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-[var(--kotoba-navy)]">
                    <span>{area.skillLabel}</span>
                    <span>{area.accuracyPercent}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/80 border border-[#16233B]/15">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${area.accuracyPercent}%`,
                        backgroundColor: needsWork ? "#FF6B81" : "#5ED4A5",
                      }}
                    />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#223656]">
                    {area.correct}/{area.total} câu đúng ·{" "}
                    {needsWork ? "Nên ôn thêm" : "Vững vàng"}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed review of wrong items */}
        {wrongQuestions.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-[#C9374E]">
              Xem lại các câu chưa đúng ({wrongQuestions.length})
            </h3>
            <div className="space-y-2.5">
              {answers
                .filter((a) => !a.isCorrect)
                .map((m) => (
                  <div
                    key={m.questionId}
                    className="rounded-2xl border-2 border-[#FF6B81]/50 bg-[#FFF6E9] p-4 text-sm space-y-1"
                  >
                    <p className="font-bold text-[var(--kotoba-navy)]">{m.prompt}</p>
                    <p className="text-xs text-[#C9374E]">
                      Bạn chọn: <strong>{m.userAnswer}</strong>
                    </p>
                    <p className="text-xs text-[#14532D]">
                      Đáp án đúng: <strong>{m.correctAnswer}</strong>
                    </p>
                    <p className="text-xs text-[#223656]">{m.explanation}</p>
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  const isAnswered = selectedOption !== null;
  const isCurrentCorrect =
    isAnswered && selectedOption === currentQuestion.correctAnswer;

  return (
    <section
      aria-label="Phiên luyện tập đang diễn ra"
      className="kotoba-card-playful bg-white p-5 sm:p-8 space-y-6"
    >
      {/* Top Progress Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <LevelChip level={currentQuestion.level} size="sm" />
            <span className="rounded-full border border-[#16233B]/20 bg-[var(--kotoba-cream)] px-3 py-0.5 text-xs font-extrabold text-[var(--kotoba-navy)]">
              {currentQuestion.skillLabel}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm font-extrabold text-[var(--kotoba-navy)]">
              Câu {currentIndex + 1} / {activeQuestions.length}
            </span>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl border border-[#16233B]/20 px-3 py-1 text-xs font-bold text-[#223656] hover:border-[var(--kotoba-navy)] hover:text-[var(--kotoba-navy)]"
            >
              Thoát phiên
            </button>
          </div>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ phiên luyện tập"
          className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-sky)]"
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${progressPercent}%`,
              backgroundColor: currentLevelTheme.solidHex,
            }}
          />
        </div>
      </div>

      {/* Question Card + Live Pon Companion */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-2xl border-2 border-[#16233B]/15 bg-[var(--kotoba-cream)]/60 p-5 sm:p-6">
            <h2 className="text-lg sm:text-xl font-extrabold text-[var(--kotoba-navy)] leading-snug">
              {currentQuestion.prompt}
            </h2>
            {currentQuestion.promptSub && (
              <p className="mt-2 text-sm font-semibold text-[#223656]">
                {currentQuestion.promptSub}
              </p>
            )}
            {currentQuestion.audioText && (
              <button
                type="button"
                onClick={() => speakAudio(currentQuestion.audioText!)}
                className="kotoba-btn-secondary mt-3 inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs"
              >
                <span aria-hidden="true">🔊</span>
                <span>Nghe phát âm tiếng Nhật</span>
              </button>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Các phương án trả lời"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {currentQuestion.options.map((opt, idx) => {
              const chosen = selectedOption === opt;
              const isAnswer = opt === currentQuestion.correctAnswer;

              let cardClasses =
                "border-2 border-[#16233B]/20 bg-white text-[var(--kotoba-navy)] hover:-translate-y-0.5 hover:border-[var(--kotoba-navy)] hover:bg-[var(--kotoba-sky)]/50";
              if (isAnswered) {
                if (isAnswer) {
                  cardClasses =
                    "border-2 border-[var(--kotoba-navy)] bg-[#5ED4A5] text-[var(--kotoba-navy)] shadow-[0_4px_0_#16233B]";
                } else if (chosen) {
                  cardClasses =
                    "border-2 border-[#C9374E] bg-[#FFE9ED] text-[var(--kotoba-navy)] shadow-[0_3px_0_#C9374E]";
                } else {
                  cardClasses =
                    "border-2 border-[#16233B]/10 bg-slate-50 text-slate-500 opacity-75";
                }
              }

              return (
                <button
                  key={`${currentQuestion.id}-${idx}`}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleChooseOption(opt)}
                  aria-pressed={chosen}
                  className={`flex min-h-[56px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm sm:text-base font-bold transition-all ${cardClasses}`}
                >
                  <span>
                    <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[#16233B]/25 bg-white/80 text-xs font-extrabold text-[var(--kotoba-navy)]">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    {opt}
                  </span>
                  {isAnswered && isAnswer && <span aria-hidden="true">✓</span>}
                  {isAnswered && chosen && !isAnswer && <span aria-hidden="true">✕</span>}
                </button>
              );
            })}
          </div>

          {/* Instant Per-Question Feedback */}
          {isAnswered && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3 ${
                isCurrentCorrect
                  ? "border-[#249F72] bg-[#E7FBF3]"
                  : "border-[#C9374E] bg-[#FFE9ED]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm sm:text-base font-extrabold text-[var(--kotoba-navy)]">
                  {isCurrentCorrect
                    ? "Chính xác! 🎉"
                    : `Chưa đúng rồi — đáp án là "${currentQuestion.correctAnswer}"`}
                </p>
                <button
                  type="button"
                  onClick={handleNext}
                  className="kotoba-btn-primary rounded-xl px-5 py-2 text-sm"
                >
                  {currentIndex + 1 < activeQuestions.length
                    ? "Câu tiếp theo →"
                    : "Xem tổng kết →"}
                </button>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[#223656]">
                {currentQuestion.explanation}
              </p>
            </div>
          )}
        </div>

        {/* Live Pon Companion */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-2xl border-2 border-[#16233B]/15 bg-[var(--kotoba-sky)]/55 p-5">
          <Pon
            state={ponMood}
            isAuthenticated={isAuthenticated}
            sizeClassName="w-28 sm:w-32"
            message={
              !isAnswered
                ? "Chọn một phương án bên trái nhé!"
                : isCurrentCorrect
                  ? "Chuẩn không cần chỉnh! Tiếp nào!"
                  : "Đừng nản, đọc giải thích rồi qua câu mới nha!"
            }
          />
        </div>
      </div>
    </section>
  );
}
