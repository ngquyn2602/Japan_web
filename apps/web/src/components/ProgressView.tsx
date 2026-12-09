import Link from "next/link";
import type { Route } from "next";
import type {
  ActivityLogRecord,
  ProgressSummary,
  SkillCategory,
  WrongItemRecord,
} from "@/lib/data/app-store";
import { RedPandaMascot } from "./login/RedPandaMascot";

interface ProgressViewProps {
  dailyGoalMinutes: number;
  summary: ProgressSummary;
  wrongBank: WrongItemRecord[];
  recentLogs: ActivityLogRecord[];
}

const SKILL_LABELS: Record<
  SkillCategory,
  { label: string; practiceHref: string }
> = {
  vocab: { label: "Từ vựng", practiceHref: "/practice?mode=vocab-meaning" },
  kanji: { label: "Hán tự", practiceHref: "/practice?mode=kanji-recognition" },
  grammar: { label: "Ngữ pháp", practiceHref: "/practice?mode=grammar-quiz" },
  reading: { label: "Đọc hiểu", practiceHref: "/read" },
  listening: { label: "Nghe hiểu", practiceHref: "/listen" },
  speaking: { label: "Luyện nói", practiceHref: "/speak" },
};

export function ProgressView({
  dailyGoalMinutes,
  summary,
  wrongBank,
  recentLogs,
}: ProgressViewProps) {
  const goalPct = Math.min(
    100,
    Math.round((summary.todayMinutes / Math.max(5, dailyGoalMinutes)) * 100),
  );
  const maxDayMinutes = Math.max(
    dailyGoalMinutes,
    ...summary.recentDays.map((d) => d.minutes),
    10,
  );

  const weakestInfo = summary.weakestSkill
    ? SKILL_LABELS[summary.weakestSkill]
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            Thống kê học tập thực chất
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            Tiến độ, Chuỗi ngày &amp; Gợi ý cải thiện
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Theo dõi thời lượng học thực tế, độ chính xác từng kỹ năng và các điểm cần ôn lại.
          </p>
        </div>

        <Link
          href={"/settings" as Route}
          className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[var(--color-line)] bg-white px-4 py-2 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
        >
          Điều chỉnh mục tiêu ngày
        </Link>
      </div>

      {/* Encouraging Red Panda Mascot Card (never shames missed days) */}
      <section
        aria-label="Phản hồi từ linh vật gấu trúc đỏ"
        className="relative overflow-visible mt-6 rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="shrink-0 -mt-14 sm:-mt-16 sm:-ml-2">
            <RedPandaMascot className="w-24 sm:w-28" mood={summary.mascotMessage.mood} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-sky)]">
              Gấu trúc đỏ Pon nhắn bạn
            </p>
            <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[var(--color-ink)]">
              {summary.mascotMessage.title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {summary.mascotMessage.body}
            </p>
          </div>
        </div>
      </section>

      {/* Top KPI Cards */}
      <section aria-label="Tổng hợp thời lượng và mục tiêu" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <p className="text-xs font-bold text-[var(--color-ink-muted)]">Hôm nay</p>
          <p className="mt-1 text-2xl font-extrabold text-[var(--color-brand)]">
            {summary.todayMinutes} / {dailyGoalMinutes} phút
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--color-sky-soft)]">
            <div
              className="h-full rounded-full bg-[var(--color-brand)]"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <p className="text-xs font-bold text-[var(--color-ink-muted)]">Chuỗi ngày học</p>
          <p className="mt-1 text-2xl font-extrabold text-[var(--color-sky-dark)]">
            {summary.streakDays} ngày
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Tính trên hoạt động nộp bài thực sự
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <p className="text-xs font-bold text-[var(--color-ink-muted)]">Tổng thời lượng</p>
          <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">
            {summary.totalMinutes} phút
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {summary.completedLessonsCount} bài học · {summary.completedArticlesCount} bài đọc
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <p className="text-xs font-bold text-[var(--color-ink-muted)]">Sổ từ cá nhân</p>
          <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">
            {summary.notebookCount} từ
          </p>
          <Link
            href={"/notebook" as Route}
            className="mt-1 inline-block text-xs font-bold text-[var(--color-sky)] underline"
          >
            Ôn SRS ngay →
          </Link>
        </div>
      </section>

      {/* 7-day chart & Skill Accuracy */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-label="Thời lượng học 7 ngày gần nhất"
          className="lg:col-span-5 rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-4"
        >
          <h2 className="text-base font-extrabold text-[var(--color-ink)]">
            7 ngày gần nhất (phút)
          </h2>
          <div className="grid grid-cols-7 items-end gap-2 h-44 pt-4">
            {summary.recentDays.map((day) => {
              const heightPct = Math.max(
                6,
                Math.round((day.minutes / maxDayMinutes) * 100),
              );
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] font-bold text-[var(--color-sky-dark)]">
                    {day.minutes}p
                  </span>
                  <div
                    className="w-full max-w-[32px] rounded-t-lg bg-[var(--color-sky)]"
                    style={{ height: `${heightPct}%` }}
                    title={`${day.date}: ${day.minutes} phút`}
                  />
                  <span className="text-[10px] font-semibold text-[var(--color-ink-muted)]">
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Độ chính xác theo kỹ năng"
          className="lg:col-span-7 rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[var(--color-ink)]">
              Độ chính xác theo 6 kỹ năng
            </h2>
            {weakestInfo && (
              <Link
                href={weakestInfo.practiceHref as Route}
                className="rounded-full bg-[var(--color-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--color-brand)]"
              >
                Gợi ý ôn thêm: {weakestInfo.label} →
              </Link>
            )}
          </div>

          <div className="space-y-3">
            {(Object.keys(SKILL_LABELS) as SkillCategory[]).map((skill) => {
              const meta = SKILL_LABELS[skill];
              const stat = summary.skillStats[skill];
              const pct = stat.accuracy ?? 0;
              return (
                <div key={skill} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <Link
                      href={meta.practiceHref as Route}
                      className="text-[var(--color-ink)] hover:text-[var(--color-sky)]"
                    >
                      {meta.label}
                    </Link>
                    <span className="text-[var(--color-ink-muted)]">
                      {stat.accuracy !== null ? `${stat.accuracy}% đúng` : "Chưa có dữ liệu"} ·{" "}
                      {stat.attempts} lượt · {stat.minutes}p
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-sky-soft)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-sky)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Weaknesses & Recent Activity History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-label="Điểm yếu cần ôn lại"
          className="rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-3"
        >
          <h2 className="text-base font-extrabold text-[var(--color-ink)]">
            Điểm yếu &amp; Lỗi gần đây ({wrongBank.length})
          </h2>
          {wrongBank.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)]">
              Chưa ghi nhận câu sai nào. Khi bạn làm bài đọc hoặc luyện tập có câu sai, hệ thống sẽ tổng hợp tại đây để bạn ôn lại.
            </p>
          ) : (
            <div className="space-y-2.5">
              {wrongBank.slice(0, 6).map((w) => (
                <div
                  key={w.id}
                  className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-[var(--color-sky-dark)]">
                    <span>
                      {SKILL_LABELS[w.skill]?.label ?? w.skill} · {w.level}
                    </span>
                    <Link
                      href={(SKILL_LABELS[w.skill]?.practiceHref ?? "/practice") as Route}
                      className="text-[var(--color-brand)] underline"
                    >
                      Luyện lại
                    </Link>
                  </div>
                  <p className="font-bold text-[var(--color-ink)]">{w.prompt}</p>
                  <p className="text-emerald-800">
                    Đáp án đúng: <strong>{w.correctAnswer}</strong>
                  </p>
                  <p className="text-[var(--color-ink-muted)]">{w.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          aria-label="Lịch sử hoạt động thực tế"
          className="rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-3"
        >
          <h2 className="text-base font-extrabold text-[var(--color-ink)]">
            Lịch sử buổi học gần đây
          </h2>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)]">
              Chưa có hoạt động nào được ghi nhận. Hoàn thành 1 bài học, bài đọc hoặc bài nghe để thấy lịch sử tại đây.
            </p>
          ) : (
            <div className="space-y-2">
              {recentLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">
                      {SKILL_LABELS[log.skill]?.label ?? log.skill} · {log.mode}
                    </p>
                    <p className="text-[var(--color-ink-muted)]">
                      {log.date} · {Math.round(log.durationSeconds / 60) || 1} phút
                    </p>
                  </div>
                  {log.totalCount > 0 && (
                    <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-1 font-bold text-[var(--color-sky-dark)]">
                      {log.correctCount}/{log.totalCount} đúng
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
