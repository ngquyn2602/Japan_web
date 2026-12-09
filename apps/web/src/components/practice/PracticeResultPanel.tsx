"use client";

import type { WrongItemRecord } from "@/lib/data/app-store";

export interface PracticeMistake {
  id: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
}

interface PracticeResultPanelProps {
  title: string;
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
  mistakes: PracticeMistake[];
  savedToServer: boolean;
  isAuthenticated: boolean;
  onRetryMistakes?: () => void;
  onRestartAll: () => void;
}

export function PracticeResultPanel({
  title,
  correctCount,
  totalCount,
  durationSeconds,
  mistakes,
  savedToServer,
  isAuthenticated,
  onRetryMistakes,
  onRestartAll,
}: PracticeResultPanelProps) {
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;

  return (
    <section
      aria-label="Kết quả bài luyện tập"
      className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-line)] pb-4">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)]">
            Hoàn thành · {title}
          </span>
          <h3 className="mt-2 text-2xl font-extrabold text-[var(--color-ink)]">
            Đúng {correctCount}/{totalCount} câu ({accuracy}%)
          </h3>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Thời gian thực hiện: {durationSeconds} giây ·{" "}
            {savedToServer
              ? "Đã lưu vào lịch sử luyện tập của bạn."
              : isAuthenticated
                ? "Đang đồng bộ..."
                : "Đăng nhập để lưu lịch sử và phân tích điểm yếu."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {mistakes.length > 0 && onRetryMistakes && (
            <button
              type="button"
              onClick={onRetryMistakes}
              className="min-h-[42px] rounded-xl bg-[var(--color-brand)] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
            >
              Làm lại {mistakes.length} câu sai
            </button>
          )}
          <button
            type="button"
            onClick={onRestartAll}
            className="min-h-[42px] rounded-xl border border-[var(--color-sky)] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
          >
            Luyện lại từ đầu
          </button>
        </div>
      </div>

      {mistakes.length > 0 ? (
        <div className="space-y-3">
          <h4 className="text-sm font-extrabold text-rose-800">
            Giải thích các câu sai ({mistakes.length})
          </h4>
          {mistakes.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs sm:text-sm space-y-1"
            >
              <p className="font-bold text-[var(--color-ink)]">{m.prompt}</p>
              <p className="text-rose-800">
                Bạn chọn: <strong>{m.userAnswer || "(Bỏ trống)"}</strong>
              </p>
              <p className="text-emerald-800">
                Đáp án đúng: <strong>{m.correctAnswer}</strong>
              </p>
              <p className="text-[var(--color-ink-muted)]">{m.explanation}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
          Tuyệt vời! Bạn trả lời chính xác toàn bộ các câu trong lượt luyện này.
        </div>
      )}
    </section>
  );
}

export async function logPracticeActivity(payload: {
  skill: "vocab" | "kanji" | "grammar" | "reading" | "listening" | "speaking";
  mode: string;
  targetId: string;
  durationSeconds: number;
  itemsCompleted: number;
  correctCount: number;
  totalCount: number;
  level: string;
  completedArticleId?: string;
  wrongItems: Array<Omit<WrongItemRecord, "id" | "timestamp">>;
}): Promise<boolean> {
  try {
    const response = await fetch("/api/progress/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}
