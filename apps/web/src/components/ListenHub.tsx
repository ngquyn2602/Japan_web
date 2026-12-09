"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import type { ListeningTrack } from "@/data/listeningData";
import type { JlptLevel } from "@/types";
import { playJapaneseSpeech, stopSpeech } from "@/utils/speech";

interface ListenHubProps {
  tracks: ListeningTrack[];
  initialLevel: JlptLevel | "ALL";
  isAuthenticated: boolean;
  initialShowFurigana: boolean;
}

export function ListenHub({
  tracks,
  initialLevel,
  isAuthenticated,
  initialShowFurigana,
}: ListenHubProps) {
  const [levelFilter, setLevelFilter] = useState<JlptLevel | "ALL">(initialLevel);
  const filteredTracks = useMemo(
    () =>
      levelFilter === "ALL"
        ? tracks
        : tracks.filter((track) => track.level === levelFilter),
    [tracks, levelFilter],
  );

  const [selectedTrackId, setSelectedTrackId] = useState(
    filteredTracks[0]?.id ?? tracks[0]?.id ?? "",
  );
  const activeTrack =
    filteredTracks.find((t) => t.id === selectedTrackId) ?? filteredTracks[0];

  const [activeSegIndex, setActiveSegIndex] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [loopSegment, setLoopSegment] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showFurigana, setShowFurigana] = useState(initialShowFurigana);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const loopRef = useRef(false);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    loopRef.current = loopSegment;
  }, [loopSegment]);

  useEffect(() => {
    return () => {
      loopRef.current = false;
      stopSpeech();
    };
  }, []);

  const handleSelectTrack = (trackId: string) => {
    loopRef.current = false;
    stopSpeech();
    setIsPlaying(false);
    setSelectedTrackId(trackId);
    setActiveSegIndex(0);
    setAnswers({});
    setSubmitted(false);
    setNotice(null);
  };

  const playSegmentAt = (index: number) => {
    if (!activeTrack) return;
    const seg = activeTrack.segments[index];
    if (!seg) return;

    setActiveSegIndex(index);
    setIsPlaying(true);

    playJapaneseSpeech(seg.ja, speed, () => {
      if (loopRef.current) {
        playSegmentAt(index);
      } else {
        setIsPlaying(false);
      }
    });
  };

  const playAllSegments = (startIdx = 0) => {
    if (!activeTrack) return;
    const seg = activeTrack.segments[startIdx];
    if (!seg) {
      setIsPlaying(false);
      return;
    }
    setActiveSegIndex(startIdx);
    setIsPlaying(true);

    playJapaneseSpeech(seg.ja, speed, () => {
      if (loopRef.current) {
        playSegmentAt(startIdx);
      } else if (startIdx + 1 < activeTrack.segments.length) {
        playAllSegments(startIdx + 1);
      } else {
        setIsPlaying(false);
      }
    });
  };

  const handleStartTrack = (segIdx?: number) => {
    if (startedAtRef.current === null) {
      startedAtRef.current = new Date().getTime();
    }
    if (typeof segIdx === "number") {
      playSegmentAt(segIdx);
    } else {
      playAllSegments(0);
    }
  };

  const handleStop = () => {
    loopRef.current = false;
    setLoopSegment(false);
    stopSpeech();
    setIsPlaying(false);
  };

  const handleSubmitQuestions = async () => {
    if (!activeTrack) return;
    setSubmitted(true);
    const total = activeTrack.questions.length;
    const correct = activeTrack.questions.filter(
      (q) => answers[q.id] === q.answerIndex,
    ).length;

    if (!isAuthenticated) {
      setNotice("Bạn đã hoàn thành câu hỏi nghe! Đăng nhập để lưu tiến độ nghe và chuỗi ngày học.");
      return;
    }

    const wrongItems = activeTrack.questions
      .filter((q) => answers[q.id] !== q.answerIndex)
      .map((q) => ({
        mode: "listening-hub",
        skill: "listening" as const,
        level: activeTrack.level,
        prompt: q.question,
        userAnswer:
          typeof answers[q.id] === "number"
            ? q.options[answers[q.id]] ?? "Chưa chọn"
            : "Chưa chọn",
        correctAnswer: q.options[q.answerIndex] ?? "",
        explanation: q.explanation,
      }));

    const elapsedSec = startedAtRef.current
      ? Math.max(20, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 60;

    const response = await fetch("/api/progress/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skill: "listening",
        mode: "listening-hub",
        targetId: activeTrack.id,
        durationSeconds: elapsedSec,
        itemsCompleted: total,
        correctCount: correct,
        totalCount: total,
        wrongItems,
        level: activeTrack.level,
      }),
    });
    if (response.ok) {
      setNotice("Đã ghi nhận buổi luyện nghe vào tiến độ và chuỗi ngày học của bạn!");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            Luyện nghe chủ động N5–N1
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            Nghe hiểu theo cấp độ · Chỉnh tốc độ &amp; lặp đoạn
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Chọn bất kỳ bài nghe nào bạn thích hôm nay. Luyện lặp từng đoạn, ẩn/hiện lời thoại và xem lại lỗi chi tiết.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc bài nghe theo cấp độ">
          {(["ALL", ...JLPT_LEVELS] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setLevelFilter(lvl);
                const firstMatch =
                  lvl === "ALL" ? tracks[0] : tracks.find((t) => t.level === lvl);
                if (firstMatch) handleSelectTrack(firstMatch.id);
              }}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                levelFilter === lvl
                  ? "bg-[var(--color-sky)] text-white"
                  : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)] hover:bg-[var(--color-sky-soft)]"
              }`}
            >
              {lvl === "ALL" ? "Tất cả" : lvl}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--color-sky)] bg-[var(--color-sky-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-sky-dark)]"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Track list */}
        <aside className="lg:col-span-4 space-y-2.5" aria-label="Danh sách bài nghe">
          {filteredTracks.map((track) => {
            const active = activeTrack?.id === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => handleSelectTrack(track.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  active
                    ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)]/70 shadow-xs"
                    : "border-[var(--color-line)] bg-white hover:bg-[var(--color-canvas)]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[var(--color-sky-dark)]">{track.level}</span>
                  <span className="text-[var(--color-ink-muted)]">{track.durationLabel}</span>
                </div>
                <div className="mt-1 text-sm font-extrabold text-[var(--color-ink)]">
                  {track.title}
                </div>
                <div className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                  {track.topic} · {track.segments.length} đoạn thoại
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active player + transcript + questions */}
        {activeTrack && (
          <div className="lg:col-span-8 space-y-6">
            <section
              aria-label="Trình phát bài nghe"
              className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--color-sky-dark)]">
                    {activeTrack.level} · {activeTrack.topic}
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-[var(--color-ink)]">
                    {activeTrack.title}
                  </h2>
                </div>
              </div>

              {/* Player controls */}
              <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5">
                <button
                  type="button"
                  onClick={() => (isPlaying ? handleStop() : handleStartTrack())}
                  className="min-h-[42px] rounded-xl bg-[var(--color-brand)] px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
                >
                  {isPlaying ? "⏹ Dừng phát" : "▶ Nghe toàn bài"}
                </button>

                <button
                  type="button"
                  onClick={() => setLoopSegment((prev) => !prev)}
                  aria-pressed={loopSegment}
                  className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-xs font-bold ${
                    loopSegment
                      ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
                      : "border-[var(--color-line)] bg-white text-[var(--color-ink)]"
                  }`}
                >
                  🔁 Lặp đoạn: {loopSegment ? "Bật" : "Tắt"}
                </button>

                <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink-muted)]">
                  Tốc độ:
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(Number.parseFloat(e.target.value))}
                    className="min-h-[38px] rounded-lg border border-[var(--color-line)] bg-white px-2 text-xs font-bold text-[var(--color-ink)]"
                  >
                    <option value={0.7}>0.7x Chậm</option>
                    <option value={0.85}>0.85x Vừa</option>
                    <option value={1.0}>1.0x Chuẩn</option>
                    <option value={1.15}>1.15x Hơi nhanh</option>
                    <option value={1.3}>1.3x Nhanh</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setShowTranscript((prev) => !prev)}
                  aria-pressed={showTranscript}
                  className="min-h-[42px] rounded-xl border border-[var(--color-sky)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
                >
                  {showTranscript ? "🙈 Ẩn lời thoại" : "👁 Hiện lời thoại"}
                </button>

                {showTranscript && (
                  <button
                    type="button"
                    onClick={() => setShowFurigana((prev) => !prev)}
                    className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-ink-muted)]"
                  >
                    Furigana: {showFurigana ? "Bật" : "Tắt"}
                  </button>
                )}
              </div>

              {/* Segment selector & optional transcript */}
              <div className="space-y-2.5">
                {activeTrack.segments.map((seg, idx) => {
                  const isCurrent = idx === activeSegIndex;
                  return (
                    <div
                      key={seg.id}
                      className={`rounded-2xl border p-3.5 transition-colors ${
                        isCurrent
                          ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)]/40"
                          : "border-[var(--color-line)] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--color-sky-dark)]">
                          Đoạn {idx + 1} · {seg.speaker}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStartTrack(idx)}
                          className="min-h-[34px] rounded-lg border border-[var(--color-line)] bg-white px-3 py-1 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
                        >
                          🔊 Nghe đoạn {idx + 1}
                        </button>
                      </div>

                      {showTranscript ? (
                        <div className="mt-2 space-y-1">
                          <p className="font-ja text-base font-bold text-[var(--color-ink)]" lang="ja">
                            {seg.ja}
                          </p>
                          {showFurigana && (
                            <p className="text-xs text-[var(--color-sky-dark)]" lang="ja">
                              {seg.reading}
                            </p>
                          )}
                          <p className="text-xs text-[var(--color-ink-muted)]">{seg.vi}</p>
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs italic text-[var(--color-ink-muted)]">
                          Lời thoại đang ẩn để bạn rèn nghe tự nhiên. Bấm &ldquo;Hiện lời thoại&rdquo; nếu cần kiểm tra.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Comprehension Questions + Error Review */}
            <section
              aria-label="Câu hỏi nghe hiểu"
              className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-4"
            >
              <h3 className="text-lg font-extrabold text-[var(--color-ink)]">
                Câu hỏi kiểm tra nghe hiểu
              </h3>

              {activeTrack.questions.map((q, qIdx) => {
                const picked = answers[q.id];
                const isCorrect = picked === q.answerIndex;
                const citedSeg = activeTrack.segments.find(
                  (s) => s.id === q.relevantSegmentId,
                );
                return (
                  <fieldset
                    key={q.id}
                    className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4"
                  >
                    <legend className="px-1 text-sm font-bold text-[var(--color-ink)]">
                      Câu {qIdx + 1}: {q.question}
                    </legend>
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = picked === optIdx;
                        let style = "border-[var(--color-line)] bg-white";
                        if (submitted) {
                          if (optIdx === q.answerIndex) {
                            style = "border-emerald-600 bg-emerald-50 font-bold text-emerald-900";
                          } else if (selected) {
                            style = "border-rose-600 bg-rose-50 text-rose-900";
                          }
                        } else if (selected) {
                          style = "border-[var(--color-sky)] bg-[var(--color-sky-soft)] font-bold";
                        }

                        return (
                          <label
                            key={optIdx}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm ${style}`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={selected}
                              onChange={() => {
                                setSubmitted(false);
                                setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                              }}
                              className="accent-[var(--color-brand)]"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>

                    {submitted && (
                      <div
                        className={`mt-3 rounded-xl p-3 text-xs ${
                          isCorrect
                            ? "bg-emerald-50 text-emerald-900"
                            : "bg-rose-50 text-rose-900"
                        }`}
                      >
                        <p className="font-bold">
                          {isCorrect ? "✓ Chính xác! " : "✕ Xem lại lỗi: "}
                          {q.explanation}
                        </p>
                        {citedSeg && (
                          <p className="mt-1 font-ja" lang="ja">
                            Câu gốc: 「{citedSeg.ja}」 ({citedSeg.vi})
                          </p>
                        )}
                      </div>
                    )}
                  </fieldset>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void handleSubmitQuestions()}
                  className="min-h-[44px] rounded-xl bg-[var(--color-brand)] px-6 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
                >
                  Nộp bài &amp; Xem lại lỗi
                </button>

                {submitted && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...answers };
                      for (const q of activeTrack.questions) {
                        if (next[q.id] !== q.answerIndex) delete next[q.id];
                      }
                      setAnswers(next);
                      setSubmitted(false);
                    }}
                    className="min-h-[40px] rounded-xl border border-[var(--color-brand)] px-4 py-2 text-xs font-bold text-[var(--color-brand)]"
                  >
                    Làm lại câu sai
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
