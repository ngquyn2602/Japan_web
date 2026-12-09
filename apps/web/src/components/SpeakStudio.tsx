"use client";

import { useEffect, useRef, useState } from "react";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import { SHADOWING_LIST } from "@/data/learningData";
import type { AiConfigStatus } from "@/lib/ai/client";
import { parseYouTubeUrl } from "@/lib/youtube";
import type { JlptLevel } from "@/types";
import { playJapaneseSpeech, stopSpeech } from "@/utils/speech";

interface SpeakStudioProps {
  isAuthenticated: boolean;
  prioritizesSpeaking: boolean;
  initialLevel: JlptLevel;
  aiStatus: AiConfigStatus;
}

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  reading?: string;
  vi?: string;
  feedback?: string;
}

const SCENARIOS = [
  "Phỏng vấn & Giới thiệu tại công ty Nhật",
  "Báo cáo tiến độ công việc với cấp trên",
  "Giao tiếp hằng ngày tại cửa hàng / nhà hàng",
  "Đặt lịch hẹn & xin lỗi lịch sự khi trễ giờ",
];

export function SpeakStudio({
  isAuthenticated,
  prioritizesSpeaking,
  initialLevel,
  aiStatus,
}: SpeakStudioProps) {
  const [tab, setTab] = useState<"ai-chat" | "shadowing">(
    aiStatus.configured ? "ai-chat" : "shadowing",
  );
  const [level, setLevel] = useState<JlptLevel>(initialLevel);

  // AI Chat state
  const [scenario, setScenario] = useState(SCENARIOS[0]);
  const [chatInput, setChatInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Kotoba Shadowing lessons
  const [topicId, setTopicId] = useState(SHADOWING_LIST[0]?.id ?? "");
  const activeTopic =
    SHADOWING_LIST.find((s) => s.id === topicId) ?? SHADOWING_LIST[0];
  const [lineIndex, setLineIndex] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [shadowNotice, setShadowNotice] = useState<string | null>(null);
  const loopRef = useRef(false);

  // Official YouTube embed state
  const [ytInput, setYtInput] = useState("");
  const [ytError, setYtError] = useState<string | null>(null);
  const [ytVideo, setYtVideo] = useState<{
    videoId: string;
    embedUrl: string;
    watchUrl: string;
  } | null>(null);
  const [ytEmbedIssue, setYtEmbedIssue] = useState(false);
  const [userHasRights, setUserHasRights] = useState(false);
  const [userTranscriptText, setUserTranscriptText] = useState("");

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  useEffect(() => {
    return () => {
      loopRef.current = false;
      stopSpeech();
    };
  }, []);

  const handleSendChat = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const message = chatInput.trim();
    setChatError(null);

    if (!isAuthenticated) {
      setChatError("Vui lòng đăng nhập để trò chuyện luyện nói cùng AI.");
      return;
    }

    const nextTurns: ChatTurn[] = [...turns, { role: "user", content: message }];
    setTurns(nextTurns);
    setChatInput("");
    setChatLoading(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario,
          level,
          message,
          history: nextTurns.map((t) => ({ role: t.role, content: t.content })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        reply?: {
          replyJa: string;
          replyReading?: string;
          replyVi?: string;
          feedbackVi?: string;
        };
      };

      if (!response.ok || !data.ok || !data.reply) {
        setChatError(
          data.error ?? "Dịch vụ AI chưa sẵn sàng hoặc gặp sự cố kết nối.",
        );
        return;
      }

      setTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply!.replyJa,
          reading: data.reply!.replyReading,
          vi: data.reply!.replyVi,
          feedback: data.reply!.feedbackVi,
        },
      ]);
    } catch {
      setChatError("Không thể kết nối tới máy chủ luyện nói AI.");
    } finally {
      setChatLoading(false);
    }
  };

  const handleLoadYouTube = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setYtError(null);
    setYtEmbedIssue(false);
    const parsed = parseYouTubeUrl(ytInput);
    if (!parsed.ok) {
      setYtVideo(null);
      setYtError(parsed.error);
      return;
    }
    setYtVideo({
      videoId: parsed.videoId,
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
    });
  };

  const currentLine = activeTopic?.lines[lineIndex] ?? activeTopic?.lines[0];

  const handlePlayShadowingLine = () => {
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

  const handleCompleteShadowingLine = async () => {
    if (!currentLine || !activeTopic) return;
    if (!isAuthenticated) {
      setShadowNotice("Bạn đã luyện xong câu này! Đăng nhập để lưu tiến độ luyện nói.");
      return;
    }
    const response = await fetch("/api/progress/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skill: "speaking",
        mode: "speak-shadowing",
        targetId: `${activeTopic.id}-${currentLine.id}`,
        durationSeconds: Math.max(15, Math.round(currentLine.targetDurationSec * 3)),
        itemsCompleted: 1,
        correctCount: 1,
        totalCount: 1,
        level: activeTopic.level,
      }),
    });
    if (response.ok) {
      setShadowNotice("Đã ghi nhận buổi luyện nói Shadowing!");
    }
  };

  const userTranscriptLines = userTranscriptText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
              Khu vực Luyện nói &amp; Giao tiếp
            </span>
            {prioritizesSpeaking && (
              <span className="rounded-full bg-[var(--color-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--color-brand)]">
                Ưu tiên theo mục tiêu của bạn
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            AI Chat theo tình huống &amp; Shadowing từng câu
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Thực hành phản xạ giao tiếp công việc/đời sống và luyện ngữ điệu theo từng câu kèm bản dịch tiếng Việt.
          </p>
        </div>

        <div role="tablist" aria-label="Chế độ luyện nói" className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ai-chat"}
            onClick={() => setTab("ai-chat")}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-bold ${
              tab === "ai-chat"
                ? "bg-[var(--color-brand)] text-white"
                : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]"
            }`}
          >
            AI Chat tình huống
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "shadowing"}
            onClick={() => setTab("shadowing")}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-bold ${
              tab === "shadowing"
                ? "bg-[var(--color-brand)] text-white"
                : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]"
            }`}
          >
            Video &amp; Shadowing từng câu
          </button>
        </div>
      </div>

      {/* Tab 1: AI Chat */}
      {tab === "ai-chat" && (
        <section
          aria-label="AI Chat theo tình huống"
          className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-[var(--color-ink-muted)]">
              Tình huống giao tiếp
              <select
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
              >
                {SCENARIOS.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-bold text-[var(--color-ink-muted)]">
              Cấp độ phản hồi
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as JlptLevel)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
              >
                {JLPT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!aiStatus.configured ? (
            <div
              role="status"
              className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 space-y-2"
            >
              <p className="font-extrabold">Trợ lý AI chưa sẵn sàng</p>
              <p>
                {aiStatus.reason ??
                  "Máy chủ chưa cấu hình khóa API AI (GEMINI_API_KEY hoặc OPENAI_API_KEY)."}
              </p>
              <p className="text-xs">
                Kotoba không giả lập câu trả lời AI. Khi người quản trị thêm biến môi trường AI phía server, tính năng đối thoại AI sẽ tự động mở. Hiện tại bạn có thể chuyển sang tab{" "}
                <button
                  type="button"
                  onClick={() => setTab("shadowing")}
                  className="font-bold underline text-[var(--color-brand)]"
                >
                  Video &amp; Shadowing từng câu
                </button>{" "}
                để luyện nói ngay.
              </p>
            </div>
          ) : (
            <>
              <div className="min-h-[220px] max-h-[420px] overflow-y-auto space-y-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
                {turns.length === 0 ? (
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    AI đã sẵn sàng ({aiStatus.provider} · {aiStatus.model}). Hãy gõ câu mở đầu bằng tiếng Nhật (ví dụ:{" "}
                    <span className="font-ja font-bold" lang="ja">
                      初めまして、よろしくお願いいたします。
                    </span>
                    ).
                  </p>
                ) : (
                  turns.map((turn, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl p-3.5 text-sm ${
                        turn.role === "user"
                          ? "ml-auto max-w-[85%] bg-[var(--color-sky)] text-white"
                          : "mr-auto max-w-[90%] border border-[var(--color-line)] bg-white text-[var(--color-ink)]"
                      }`}
                    >
                      <p className="font-ja font-bold" lang="ja">
                        {turn.content}
                      </p>
                      {turn.reading && (
                        <p className="mt-0.5 text-xs text-[var(--color-sky)]" lang="ja">
                          {turn.reading}
                        </p>
                      )}
                      {turn.vi && (
                        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                          Dịch: {turn.vi}
                        </p>
                      )}
                      {turn.feedback && (
                        <p className="mt-1 text-xs font-semibold text-emerald-800">
                          Gợi ý: {turn.feedback}
                        </p>
                      )}
                      {turn.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() => playJapaneseSpeech(turn.content, 1.0)}
                          className="mt-2 rounded-lg border border-[var(--color-line)] px-2.5 py-1 text-xs font-bold text-[var(--color-sky-dark)]"
                        >
                          🔊 Nghe câu AI
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {chatError && (
                <div role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
                  {chatError}
                </div>
              )}

              <form onSubmit={(e) => void handleSendChat(e)} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Nhập câu tiếng Nhật của bạn..."
                  aria-label="Nhập câu tiếng Nhật gửi AI"
                  className="font-ja min-h-[44px] flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 text-sm text-[var(--color-ink)]"
                />
                <button
                  type="submit"
                  disabled={chatLoading}
                  className="min-h-[44px] rounded-xl bg-[var(--color-brand)] px-5 py-2 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
                >
                  {chatLoading ? "Đang phản hồi..." : "Gửi"}
                </button>
              </form>
            </>
          )}
        </section>
      )}

      {/* Tab 2: Kotoba Shadowing + Official YouTube Embed */}
      {tab === "shadowing" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Kotoba Owned Shadowing Lessons */}
          <section
            aria-label="Bài luyện Shadowing thuộc Kotoba"
            className="lg:col-span-6 rounded-3xl border-2 border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase text-[var(--color-sky)]">
                  Bài học gốc · Bản quyền Kotoba
                </span>
                <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                  Shadowing từng câu (Nhật + Dịch Việt)
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowFurigana((prev) => !prev)}
                className="min-h-[36px] rounded-lg border border-[var(--color-line)] px-3 text-xs font-bold"
              >
                Furigana: {showFurigana ? "Bật" : "Tắt"}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={activeTopic?.id ?? ""}
                onChange={(e) => {
                  stopSpeech();
                  setPlaying(false);
                  setTopicId(e.target.value);
                  setLineIndex(0);
                }}
                aria-label="Chọn chủ đề Shadowing"
                className="min-h-[40px] flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold"
              >
                {SHADOWING_LIST.map((item) => (
                  <option key={item.id} value={item.id}>
                    [{item.level}] {item.title}
                  </option>
                ))}
              </select>

              <select
                value={speed}
                onChange={(e) => setSpeed(Number.parseFloat(e.target.value))}
                aria-label="Tốc độ đọc Shadowing"
                className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-white px-2.5 text-xs font-bold"
              >
                <option value={0.75}>0.75x</option>
                <option value={1.0}>1.0x</option>
                <option value={1.15}>1.15x</option>
              </select>
            </div>

            {currentLine ? (
              <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky-dark)]">
                  <span>
                    Câu {lineIndex + 1} / {activeTopic.lines.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoop((prev) => !prev)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      loop
                        ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
                        : "border-[var(--color-line)] bg-white"
                    }`}
                  >
                    🔁 Lặp câu: {loop ? "Bật" : "Tắt"}
                  </button>
                </div>

                <p className="font-ja text-xl sm:text-2xl font-bold text-[var(--color-ink)]" lang="ja">
                  {currentLine.ja}
                </p>
                {showFurigana && (
                  <p className="text-xs text-[var(--color-sky-dark)]">
                    Nhịp mora: {currentLine.moraBreakdown.join(" · ")}
                  </p>
                )}
                <p className="border-t border-[var(--color-line)] pt-2 text-sm text-[var(--color-ink-muted)]">
                  {currentLine.vi}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handlePlayShadowingLine}
                    className="min-h-[42px] rounded-xl bg-[var(--color-sky)] px-4 py-2 text-xs font-bold text-white"
                  >
                    {playing ? "⏹ Dừng" : "▶ Nghe mẫu"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCompleteShadowingLine()}
                    className="min-h-[42px] rounded-xl bg-[var(--color-brand)] px-4 py-2 text-xs font-bold text-white"
                  >
                    ✓ Hoàn thành câu
                  </button>
                  {activeTopic.lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeech();
                        setPlaying(false);
                        setLineIndex((prev) => (prev + 1) % activeTopic.lines.length);
                      }}
                      className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 text-xs font-bold"
                    >
                      Câu tiếp →
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-[var(--color-ink-muted)]">
                Chưa có câu thoại khả dụng cho bài này.
              </p>
            )}

            {shadowNotice && (
              <p role="status" className="text-xs font-bold text-[var(--color-sky-dark)]">
                {shadowNotice}
              </p>
            )}
          </section>

          {/* Right: Official YouTube Embed (no downloading/scraping/caption extraction) */}
          <section
            aria-label="Trình nhúng YouTube chính thức"
            className="lg:col-span-6 rounded-3xl border-2 border-[var(--color-line)] bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div>
              <span className="text-[11px] font-bold uppercase text-[var(--color-sky)]">
                Trình phát nhúng chính thức của YouTube
              </span>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                Luyện nghe theo video YouTube của bạn
              </h2>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Kotoba phát video trực tiếp qua trình nhúng chính thức của YouTube, không tải, tách âm thanh hay tự ý trích xuất phụ đề.
              </p>
            </div>

            <form onSubmit={handleLoadYouTube} className="flex gap-2">
              <input
                type="url"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder="Dán link YouTube (youtube.com/watch?v=... hoặc youtu.be/...)"
                aria-label="Đường dẫn video YouTube"
                className="min-h-[42px] flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
              />
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[var(--color-sky)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-sky-hover)]"
              >
                Mở video
              </button>
            </form>

            {ytError && (
              <div role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                {ytError}
              </div>
            )}

            {ytVideo && (
              <div className="space-y-3">
                {!ytEmbedIssue ? (
                  <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[var(--color-line)] bg-black">
                    <iframe
                      title="Trình phát YouTube chính thức"
                      src={ytVideo.embedUrl}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      onError={() => setYtEmbedIssue(true)}
                    />
                  </div>
                ) : (
                  <div
                    role="alert"
                    className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2"
                  >
                    <p className="font-bold">
                      Video này không cho phép phát nhúng bên ngoài YouTube hoặc tạm thời không khả dụng.
                    </p>
                    <a
                      href={ytVideo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center rounded-xl bg-[var(--color-brand)] px-4 py-2 text-xs font-bold text-white"
                    >
                      Mở xem trực tiếp trên YouTube ↗
                    </a>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <a
                    href={ytVideo.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[var(--color-sky)] underline"
                  >
                    Xem trên YouTube ↗
                  </a>
                  {!ytEmbedIssue && (
                    <button
                      type="button"
                      onClick={() => setYtEmbedIssue(true)}
                      className="font-semibold text-[var(--color-ink-muted)] underline"
                    >
                      Video báo không cho nhúng?
                    </button>
                  )}
                </div>

                {/* User-provided authorized notes/transcript ONLY */}
                <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 space-y-2">
                  <label className="flex items-start gap-2 text-xs font-semibold text-[var(--color-ink)]">
                    <input
                      type="checkbox"
                      checked={userHasRights}
                      onChange={(e) => setUserHasRights(e.target.checked)}
                      className="mt-0.5 accent-[var(--color-brand)]"
                    />
                    <span>
                      Tôi tự cung cấp kịch bản/ghi chú câu thoại mà tôi có quyền sử dụng để luyện đọc bên ngoài trình phát.
                    </span>
                  </label>

                  {userHasRights ? (
                    <>
                      <textarea
                        rows={3}
                        value={userTranscriptText}
                        onChange={(e) => setUserTranscriptText(e.target.value)}
                        placeholder="Dán từng câu tiếng Nhật của riêng bạn (mỗi câu một dòng)..."
                        aria-label="Kịch bản tự học của người dùng"
                        className="font-ja w-full rounded-xl border border-[var(--color-line)] bg-white p-2.5 text-xs"
                      />
                      {userTranscriptLines.length > 0 && (
                        <ul className="space-y-1.5">
                          {userTranscriptLines.map((line, i) => (
                            <li
                              key={i}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs"
                            >
                              <span className="font-ja" lang="ja">{line}</span>
                              <button
                                type="button"
                                onClick={() => playJapaneseSpeech(line, speed)}
                                className="shrink-0 font-bold text-[var(--color-sky)]"
                              >
                                🔊
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : (
                    <p className="text-[11px] text-[var(--color-ink-muted)]">
                      Phụ đề bên ngoài trình phát đang tắt để tôn trọng bản quyền nội dung YouTube.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
