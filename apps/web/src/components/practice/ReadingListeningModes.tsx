"use client";

import { useEffect, useRef, useState } from "react";
import type { ReadingArticle } from "@/data/articles";
import type {
  DictationItem,
  JlptLevel,
  ListeningQuizItem,
  ShadowingItem,
} from "@/types";
import { normalizeJapanese, playJapaneseSpeech, stopSpeech } from "@/utils/speech";
import {
  logPracticeActivity,
  PracticeResultPanel,
  type PracticeMistake,
} from "./PracticeResultPanel";

export function TimedReadingPractice({
  articles,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  articles: ReadingArticle[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [selectedId, setSelectedId] = useState(articles[0]?.id ?? "");
  const active = articles.find((a) => a.id === selectedId) ?? articles[0];
  const [secondsLeft, setSecondsLeft] = useState(
    active?.timedLimitSeconds ?? (active?.readMinutes ?? 3) * 60,
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(45);
  const [savedToServer, setSavedToServer] = useState(false);
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (submitted || secondsLeft <= 0 || !active) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submitted, secondsLeft, active]);

  if (!active) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có bài đọc hiểu cho cấp độ này.
      </div>
    );
  }

  const questions = retryIds
    ? active.questions.filter((q) => retryIds.includes(q.id))
    : active.questions;

  const mistakes: PracticeMistake[] = questions
    .filter((q) => answers[q.id] !== q.answerIndex)
    .map((q) => ({
      id: q.id,
      prompt: q.question,
      userAnswer:
        typeof answers[q.id] === "number"
          ? q.options[answers[q.id]] ?? "Chưa chọn"
          : "Chưa chọn",
      correctAnswer: q.options[q.answerIndex] ?? "",
      explanation: q.explanation,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(15, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 60;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = questions.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "reading",
        mode: "timed-reading",
        targetId: active.id,
        durationSeconds: dur,
        itemsCompleted: questions.length,
        correctCount,
        totalCount: questions.length,
        completedArticleId: active.id,
        level: active.level,
        wrongItems: mistakes.map((m) => ({
          mode: "timed-reading",
          skill: "reading",
          level: active.level,
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
        })),
      });
      setSavedToServer(ok);
      if (ok) onRecorded();
    }
  };

  const selectArticle = (article: ReadingArticle) => {
    setSelectedId(article.id);
    setSecondsLeft(article.timedLimitSeconds ?? article.readMinutes * 60);
    setAnswers({});
    setSubmitted(false);
    setRetryIds(null);
    setSavedToServer(false);
    startedAtRef.current = Date.now();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-white p-4">
        <label className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs font-bold text-[var(--color-ink-muted)]">
          Chọn bài đọc ({selectedLevel}):
          <select
            value={active.id}
            onChange={(e) => {
              const found = articles.find((a) => a.id === e.target.value);
              if (found) selectArticle(found);
            }}
            className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
          >
            {articles.map((a) => (
              <option key={a.id} value={a.id}>
                [{a.level}] {a.title}
              </option>
            ))}
          </select>
        </label>

        <span
          className={`rounded-xl px-3.5 py-1.5 text-sm font-extrabold ${
            secondsLeft <= 30
              ? "bg-rose-100 text-rose-800"
              : "bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
          }`}
        >
          ⏱ Còn lại: {Math.floor(secondsLeft / 60)}:
          {String(secondsLeft % 60).padStart(2, "0")}
        </span>
      </div>

      <article className="rounded-2xl border border-[var(--color-line)] bg-white p-6 space-y-4">
        <h3 className="font-ja text-xl font-bold text-[var(--color-ink)]" lang="ja">
          {active.title}
        </h3>
        {active.paragraphs.map((p, idx) => (
          <p
            key={idx}
            className="font-ja text-base sm:text-lg leading-loose text-[var(--color-ink)]"
            lang="ja"
          >
            {p.tokens.map((t) => t.text).join("")}
          </p>
        ))}
      </article>

      {submitted ? (
        <PracticeResultPanel
          title="Đọc hiểu có giới hạn thời gian"
          correctCount={questions.length - mistakes.length}
          totalCount={questions.length}
          durationSeconds={elapsedSeconds}
          mistakes={mistakes}
          savedToServer={savedToServer}
          isAuthenticated={isAuthenticated}
          onRetryMistakes={
            mistakes.length > 0
              ? () => {
                  setRetryIds(mistakes.map((m) => m.id));
                  setAnswers({});
                  setSubmitted(false);
                  setSavedToServer(false);
                }
              : undefined
          }
          onRestartAll={() => selectArticle(active)}
        />
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <fieldset
              key={q.id}
              className="rounded-2xl border border-[var(--color-line)] bg-white p-5"
            >
              <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
                Câu {idx + 1}: {q.question}
              </legend>
              <div className="mt-3 space-y-2">
                {q.options.map((opt, optIdx) => {
                  const selected = answers[q.id] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm ${
                        selected
                          ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold"
                          : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`tr-${q.id}`}
                        checked={selected}
                        onChange={() => {
                          if (startedAtRef.current === null) startedAtRef.current = Date.now();
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                        }}
                        className="accent-[var(--color-brand)]"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            onClick={() => void handleSubmit()}
            className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
          >
            Nộp bài đọc hiểu
          </button>
        </div>
      )}
    </div>
  );
}

export function ListeningQuizPractice({
  items,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  items: ListeningQuizItem[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(25);
  const [savedToServer, setSavedToServer] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const startedAtRef = useRef<number | null>(null);

  const pool = retryIds ? items.filter((i) => retryIds.includes(i.id)) : items;
  if (pool.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có câu hỏi nghe hiểu cho cấp độ này.
      </div>
    );
  }

  const mistakes: PracticeMistake[] = pool
    .filter((q) => {
      const correctOpt = q.options.find((o) => o.isCorrect);
      return answers[q.id] !== correctOpt?.id;
    })
    .map((q) => {
      const correctOpt = q.options.find((o) => o.isCorrect);
      const userOpt = q.options.find((o) => o.id === answers[q.id]);
      return {
        id: q.id,
        prompt: `${q.questionVi} (${q.audioPrompt})`,
        userAnswer: userOpt?.text ?? "Chưa chọn",
        correctAnswer: correctOpt?.text ?? "",
        explanation: q.explanation,
      };
    });

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 30;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = pool.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "listening",
        mode: "listening-quiz",
        targetId: `listening-quiz-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: pool.length,
        correctCount,
        totalCount: pool.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: "listening-quiz",
          skill: "listening",
          level: selectedLevel === "ALL" ? "N5" : selectedLevel,
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
        })),
      });
      setSavedToServer(ok);
      if (ok) onRecorded();
    }
  };

  if (submitted) {
    return (
      <PracticeResultPanel
        title="Nghe hiểu"
        correctCount={pool.length - mistakes.length}
        totalCount={pool.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          mistakes.length > 0
            ? () => {
                setRetryIds(mistakes.map((m) => m.id));
                setAnswers({});
                setSubmitted(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryIds(null);
          setAnswers({});
          setSubmitted(false);
          setSavedToServer(false);
          startedAtRef.current = null;
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex justify-end">
        <label className="flex items-center gap-2 text-xs font-bold text-[var(--color-ink-muted)]">
          Tốc độ đọc:
          <select
            value={speed}
            onChange={(e) => setSpeed(Number.parseFloat(e.target.value))}
            className="rounded-lg border border-[var(--color-line)] bg-white px-2.5 py-1.5 text-xs font-bold text-[var(--color-ink)]"
          >
            <option value={0.75}>0.75x</option>
            <option value={1.0}>1.0x</option>
            <option value={1.2}>1.2x</option>
          </select>
        </label>
      </div>

      {pool.map((q, idx) => (
        <fieldset
          key={q.id}
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs space-y-3"
        >
          <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
            Câu {idx + 1} ({q.level}): {q.questionVi}
          </legend>
          <div className="flex items-center justify-between gap-2">
            <span className="font-ja text-sm text-[var(--color-sky-dark)]" lang="ja">
              {q.questionJa}
            </span>
            <button
              type="button"
              onClick={() => {
                if (startedAtRef.current === null) startedAtRef.current = Date.now();
                playJapaneseSpeech(q.audioPrompt, speed);
              }}
              className="min-h-[38px] rounded-xl bg-[var(--color-sky)] px-4 py-1.5 text-xs font-bold text-white"
            >
              🔊 Nghe đoạn hội thoại
            </button>
          </div>
          <div className="space-y-2">
            {q.options.map((opt) => {
              const selected = answers[q.id] === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm ${
                    selected
                      ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold"
                      : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`lq-${q.id}`}
                    checked={selected}
                    onChange={() => {
                      if (startedAtRef.current === null) startedAtRef.current = Date.now();
                      setAnswers((prev) => ({ ...prev, [q.id]: opt.id }));
                    }}
                    className="accent-[var(--color-brand)]"
                  />
                  <span>{opt.text}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => void handleSubmit()}
        className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
      >
        Nộp bài nghe hiểu
      </button>
    </div>
  );
}

export function DictationPractice({
  items,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  items: DictationItem[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [retryIds, setRetryIds] = useState<string[] | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(35);
  const [savedToServer, setSavedToServer] = useState(false);
  const [speed, setSpeed] = useState(0.85);
  const startedAtRef = useRef<number | null>(null);

  const pool = retryIds ? items.filter((i) => retryIds.includes(i.id)) : items;
  if (pool.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có bài nghe chép chính tả cho cấp độ này.
      </div>
    );
  }

  const isAnswerMatch = (item: DictationItem, rawInput: string) => {
    const clean = normalizeJapanese(rawInput);
    if (!clean) return false;
    return (
      clean === normalizeJapanese(item.expectedJa) ||
      clean === normalizeJapanese(item.expectedHiragana)
    );
  };

  const mistakes: PracticeMistake[] = pool
    .filter((item) => !isAnswerMatch(item, inputs[item.id] ?? ""))
    .map((item) => ({
      id: item.id,
      prompt: `Nghe chép (${item.level}): ${item.translationVi}`,
      userAnswer: inputs[item.id] ?? "(Bỏ trống)",
      correctAnswer: `${item.expectedJa} (${item.expectedHiragana})`,
      explanation: `Gợi ý: ${item.hint}`,
    }));

  const handleSubmit = async () => {
    const dur = startedAtRef.current
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 40;
    setElapsedSeconds(dur);
    setSubmitted(true);
    const correctCount = pool.length - mistakes.length;
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "listening",
        mode: "dictation",
        targetId: `dictation-${selectedLevel}`,
        durationSeconds: dur,
        itemsCompleted: pool.length,
        correctCount,
        totalCount: pool.length,
        level: selectedLevel,
        wrongItems: mistakes.map((m) => ({
          mode: "dictation",
          skill: "listening",
          level: selectedLevel === "ALL" ? "N5" : selectedLevel,
          prompt: m.prompt,
          userAnswer: m.userAnswer,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
        })),
      });
      setSavedToServer(ok);
      if (ok) onRecorded();
    }
  };

  if (submitted) {
    return (
      <PracticeResultPanel
        title="Nghe chép chính tả"
        correctCount={pool.length - mistakes.length}
        totalCount={pool.length}
        durationSeconds={elapsedSeconds}
        mistakes={mistakes}
        savedToServer={savedToServer}
        isAuthenticated={isAuthenticated}
        onRetryMistakes={
          mistakes.length > 0
            ? () => {
                setRetryIds(mistakes.map((m) => m.id));
                setInputs({});
                setSubmitted(false);
                setSavedToServer(false);
                startedAtRef.current = Date.now();
              }
            : undefined
        }
        onRestartAll={() => {
          setRetryIds(null);
          setInputs({});
          setSubmitted(false);
          setSavedToServer(false);
          startedAtRef.current = null;
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-[var(--color-line)] bg-white p-4">
        <p className="text-xs text-[var(--color-ink-muted)]">
          Bạn có thể gõ bằng Kanji hoặc Hiragana đều được chấm đúng.
        </p>
        <label className="flex items-center gap-2 text-xs font-bold text-[var(--color-ink-muted)]">
          Tốc độ:
          <select
            value={speed}
            onChange={(e) => setSpeed(Number.parseFloat(e.target.value))}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-1 text-xs font-bold text-[var(--color-ink)]"
          >
            <option value={0.7}>0.7x</option>
            <option value={0.85}>0.85x</option>
            <option value={1.0}>1.0x</option>
          </select>
        </label>
      </div>

      {pool.map((item, idx) => (
        <div
          key={item.id}
          className="rounded-2xl border border-[var(--color-line)] bg-white p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[var(--color-ink)]">
              Câu {idx + 1} ({item.level}) · Nghĩa: {item.translationVi}
            </span>
            <button
              type="button"
              onClick={() => {
                if (startedAtRef.current === null) startedAtRef.current = Date.now();
                playJapaneseSpeech(item.audioText, speed);
              }}
              className="min-h-[38px] rounded-xl bg-[var(--color-sky)] px-4 py-1.5 text-xs font-bold text-white"
            >
              🔊 Nghe câu
            </button>
          </div>

          <input
            type="text"
            value={inputs[item.id] ?? ""}
            onChange={(e) => {
              if (startedAtRef.current === null) startedAtRef.current = Date.now();
              setInputs((prev) => ({ ...prev, [item.id]: e.target.value }));
            }}
            placeholder="Nhập câu tiếng Nhật bạn nghe được..."
            aria-label={`Nhập câu nghe chép số ${idx + 1}`}
            className="font-ja min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-2 text-base text-[var(--color-ink)]"
            lang="ja"
          />
          <p className="text-xs text-[var(--color-ink-muted)]">{item.hint}</p>
        </div>
      ))}

      <button
        type="button"
        onClick={() => void handleSubmit()}
        className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
      >
        Chấm bài chính tả
      </button>
    </div>
  );
}

export function ShadowingPractice({
  items,
  selectedLevel,
  isAuthenticated,
  onRecorded,
}: {
  items: ShadowingItem[];
  selectedLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  onRecorded: () => void;
}) {
  const [topicId, setTopicId] = useState(items[0]?.id ?? "");
  const topic = items.find((i) => i.id === topicId) ?? items[0];
  const [lineIndex, setLineIndex] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [completedLines, setCompletedLines] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const loopRef = useRef(false);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  useEffect(() => {
    return () => {
      loopRef.current = false;
      stopSpeech();
    };
  }, []);

  if (!topic) {
    return (
      <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Chưa có bài Shadowing cho cấp độ này.
      </div>
    );
  }

  const currentLine = topic.lines[lineIndex] ?? topic.lines[0];

  const handlePlay = () => {
    if (!currentLine) return;
    if (playing) {
      loopRef.current = false;
      setLoop(false);
      stopSpeech();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    playJapaneseSpeech(currentLine.ja, speed, () => {
      if (loopRef.current) {
        playJapaneseSpeech(currentLine.ja, speed);
      } else {
        setPlaying(false);
      }
    });
  };

  const handleCompleteLine = async () => {
    if (!currentLine) return;
    if (!completedLines.includes(currentLine.id)) {
      setCompletedLines((prev) => [...prev, currentLine.id]);
    }
    if (isAuthenticated) {
      const ok = await logPracticeActivity({
        skill: "speaking",
        mode: "shadowing",
        targetId: `${topic.id}-${currentLine.id}`,
        durationSeconds: Math.max(15, Math.round(currentLine.targetDurationSec * 3)),
        itemsCompleted: 1,
        correctCount: 1,
        totalCount: 1,
        level: selectedLevel,
        wrongItems: [],
      });
      if (ok) {
        setSavedNotice("Đã ghi nhận câu shadowing vào lịch sử luyện nói!");
        onRecorded();
      }
    } else {
      setSavedNotice("Đã hoàn thành câu mẫu! Đăng nhập để lưu tiến độ luyện nói.");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-white p-4">
        <select
          value={topic.id}
          onChange={(e) => {
            stopSpeech();
            setPlaying(false);
            setTopicId(e.target.value);
            setLineIndex(0);
          }}
          aria-label="Chọn bài Shadowing"
          className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold text-[var(--color-ink)]"
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              [{item.level}] {item.title}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLoop((prev) => !prev)}
            className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold ${
              loop
                ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
                : "border-[var(--color-line)] bg-white text-[var(--color-ink)]"
            }`}
          >
            🔁 Lặp câu
          </button>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number.parseFloat(e.target.value))}
            aria-label="Tốc độ Shadowing"
            className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-white px-2.5 text-xs font-bold"
          >
            <option value={0.75}>0.75x</option>
            <option value={1.0}>1.0x</option>
            <option value={1.15}>1.15x</option>
          </select>
        </div>
      </div>

      {currentLine && (
        <div className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky-dark)]">
            <span>
              Câu {lineIndex + 1} / {topic.lines.length} · {topic.topic}
            </span>
            <span>Thời lượng mục tiêu: {currentLine.targetDurationSec}s</span>
          </div>

          <p className="font-ja text-2xl font-bold text-[var(--color-ink)]" lang="ja">
            {currentLine.ja}
          </p>
          <p className="text-sm text-[var(--color-ink-muted)]">{currentLine.vi}</p>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={handlePlay}
              className="min-h-[44px] rounded-xl bg-[var(--color-sky)] px-5 py-2 text-sm font-bold text-white hover:bg-[var(--color-sky-hover)]"
            >
              {playing ? "⏹ Dừng" : "▶ Nghe & Đuổi theo"}
            </button>

            <button
              type="button"
              onClick={() => void handleCompleteLine()}
              className="min-h-[44px] rounded-xl bg-[var(--color-brand)] px-5 py-2 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
            >
              ✓ Đã đọc xong câu này
            </button>

            {topic.lines.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setPlaying(false);
                  setLineIndex((prev) => (prev + 1) % topic.lines.length);
                }}
                className="min-h-[44px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-bold text-[var(--color-ink)]"
              >
                Câu tiếp →
              </button>
            )}
          </div>
        </div>
      )}

      {savedNotice && (
        <p role="status" className="text-xs font-bold text-[var(--color-sky-dark)]">
          {savedNotice}
        </p>
      )}
    </div>
  );
}
