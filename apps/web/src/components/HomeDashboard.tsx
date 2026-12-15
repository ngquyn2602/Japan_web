"use client";

import Link from "next/link";
import type { Route } from "next";
import {
  JLPT_LEVELS,
  LEVEL_OVERVIEWS,
  normalizeTargetLevel,
} from "@/data/curriculum/overview";
import type { SurveyGoal, SurveyLevel } from "@/lib/auth/types";
import type { ProgressSummary } from "@/lib/data/app-store";
import { Pon, type PonEquippedAccessory, type PonState } from "./Pon";
import { LevelChip } from "./ui/LevelChip";

interface HomeDashboardProps {
  user: {
    displayName: string;
    email: string;
    level: SurveyLevel | null;
    goals: SurveyGoal[];
    dailyGoalMinutes: number;
  };
  summary: ProgressSummary;
  streakMeta?: {
    current: number;
    longest: number;
    freezes: number;
    xp: number;
    checkedInToday: boolean;
    cardsToday: number;
  } | null;
  ponData?: {
    mood: PonState;
    dialog: { ja: string; vi: string };
    unlockedCount: number;
    totalCount: number;
    equippedItems: PonEquippedAccessory[];
  } | null;
  nextLesson: {
    id: string;
    title: string;
    stageTitle: string;
    level: string;
    durationMinutes: number;
  };
  levelCompletionPercent: number;
}

export function HomeDashboard({
  user,
  summary,
  streakMeta,
  ponData,
  nextLesson,
  levelCompletionPercent,
}: HomeDashboardProps) {
  const targetLevel = normalizeTargetLevel(user.level);
  const goalPercent = Math.min(
    100,
    Math.round((summary.todayMinutes / Math.max(5, user.dailyGoalMinutes)) * 100),
  );
  const prioritizesSpeaking = user.goals.some(
    (g) => g === "Đi làm tại Nhật" || g === "Luyện nói/giao tiếp",
  );

  const skillCards: Array<{
    title: string;
    subtitle: string;
    href: string;
    badge?: string;
    icon: string;
  }> = [
    {
      title: "Từ vựng",
      subtitle: "Flashcard 3D, Hán-Việt & nhớ nghĩa",
      href: `/practice?mode=vocab-flashcard&level=${targetLevel}`,
      icon: "🃏",
    },
    {
      title: "Hán tự",
      subtitle: "Nhận diện bộ thủ, On/Kun & cách đọc",
      href: `/practice?mode=kanji-recognition&level=${targetLevel}`,
      icon: "漢",
    },
    {
      title: "Ngữ pháp",
      subtitle: "Trắc nghiệm, điền khuyết & sắp xếp câu",
      href: `/practice?mode=grammar-quiz&level=${targetLevel}`,
      icon: "📖",
    },
    {
      title: "Đọc",
      subtitle: "Kho bài đọc & rèn đọc N3 tính giờ",
      href: "/read",
      icon: "📰",
    },
    {
      title: "Nghe",
      subtitle: "Bài nghe theo cấp, chỉnh tốc độ & lặp đoạn",
      href: "/listen",
      icon: "🎧",
    },
    {
      title: "Luyện nói",
      subtitle: "AI chat tình huống & Shadowing theo câu",
      href: "/speak",
      badge: prioritizesSpeaking ? "Phù hợp mục tiêu" : undefined,
      icon: "🎙️",
    },
    {
      title: "Sổ từ",
      subtitle: `${summary.notebookCount} từ đã lưu, từ điển & ôn SRS`,
      href: "/notebook",
      icon: "🔖",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Welcome + Continue Curriculum */}
      <section
        aria-label="Tổng quan hôm nay"
        className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 sm:p-8 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <LevelChip level={targetLevel} size="sm" />
              <span className="rounded-full bg-[var(--kotoba-sky)] px-3 py-1 text-xs font-extrabold text-[var(--kotoba-navy)]">
                Mục tiêu: {user.level ?? "Mới bắt đầu"}
              </span>
              {user.goals.map((goal) => (
                <span
                  key={goal}
                  className="rounded-full border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink-muted)]"
                >
                  {goal}
                </span>
              ))}
            </div>

            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
              Chào {user.displayName}, hôm nay bạn muốn học gì?
            </h1>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Giáo trình {targetLevel} là lộ trình gợi ý dành cho bạn, nhưng bạn luôn tự do chọn bất kỳ kỹ năng nào bên dưới mà không bị khóa.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href={`/lessons/${nextLesson.id}` as Route}
                className="kotoba-btn-primary inline-flex min-h-[48px] items-center justify-center rounded-2xl px-6 py-3 text-sm sm:text-base"
              >
                Tiếp tục giáo trình
              </Link>
              <Link
                href={`/levels/${targetLevel}` as Route}
                className="kotoba-btn-secondary inline-flex min-h-[48px] items-center justify-center rounded-2xl px-5 py-3 text-sm"
              >
                Xem toàn bộ lộ trình {targetLevel}
              </Link>
            </div>

            <p className="mt-2.5 text-xs text-[var(--color-ink-muted)]">
              Bài gợi ý tiếp theo: <strong className="text-[var(--color-ink)]">{nextLesson.title}</strong> ({nextLesson.stageTitle} · ~{nextLesson.durationMinutes} phút)
            </p>
          </div>

          <div className="lg:col-span-5 relative overflow-visible mt-8 lg:mt-0 rounded-2xl border-2 border-[#16233B]/15 bg-[var(--kotoba-cream)] p-5">
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="shrink-0 sm:-mt-12 sm:-ml-2">
                <Pon
                  state={
                    ponData?.mood ??
                    (summary.mascotMessage.mood === "happy" ? "happy" : "idle")
                  }
                  streakDays={streakMeta?.current ?? summary.streakDays}
                  isAuthenticated
                  equippedItems={ponData?.equippedItems}
                  dialogOverride={ponData?.dialog}
                  showSpeechBubble={false}
                  sizeClassName="w-24 sm:w-28"
                />
              </div>
              <div>
                <p className="text-sm font-extrabold text-[var(--kotoba-navy)]">
                  {ponData?.dialog.vi ?? summary.mascotMessage.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#223656]">
                  {streakMeta?.checkedInToday
                    ? "Đã điểm danh hôm nay! Chuỗi ngày của bạn đã được ghi nhận."
                    : `Hôm nay đã ôn ${streakMeta?.cardsToday ?? 0}/5 thẻ · Ôn 5 thẻ hoặc hoàn thành 1 bài học để điểm danh.`}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="rounded-full border border-[var(--kotoba-navy)]/25 bg-white px-2.5 py-0.5 text-[var(--kotoba-navy)]">
                    🧊 {streakMeta?.freezes ?? 0} thẻ đóng băng
                  </span>
                  <Link
                    href={"/pon" as Route}
                    className="rounded-full border border-[var(--kotoba-navy)] bg-[var(--kotoba-sun)] px-3 py-0.5 font-extrabold text-[var(--kotoba-navy)] hover:brightness-95"
                  >
                    Tủ đồ Pon ({ponData?.unlockedCount ?? 0}/{ponData?.totalCount ?? 4}) →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Today goal, progress, streak */}
      <section aria-label="Chỉ số học tập" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky-dark)]">
            <span>Mục tiêu hôm nay</span>
            <span>
              {summary.todayMinutes} / {user.dailyGoalMinutes} phút
            </span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--color-sky-soft)]">
            <div
              className="h-full rounded-full bg-[var(--color-brand)] transition-all"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
            {goalPercent >= 100
              ? "Đã hoàn thành mục tiêu hôm nay!"
              : "Chỉ tính thời lượng học tập thực sự khi bạn làm bài."}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky-dark)]">
            <span>Tiến độ giáo trình {targetLevel}</span>
            <span>{levelCompletionPercent}%</span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--color-sky-soft)]">
            <div
              className="h-full rounded-full bg-[var(--color-sky)] transition-all"
              style={{ width: `${levelCompletionPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
            Đã hoàn thành {summary.completedLessonsCount} bài học &amp; {summary.completedArticlesCount} bài đọc.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky-dark)]">
            <span>Chuỗi ngày học</span>
            <Link
              href={"/progress" as Route}
              className="text-[var(--color-sky)] underline hover:text-[var(--color-sky-hover)]"
            >
              Chi tiết
            </Link>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[var(--color-brand)]">
            {summary.streakDays} ngày
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Tổng thời gian đã học: {summary.totalMinutes} phút.
          </p>
        </div>
      </section>

      {/* 7 clear skill entry points */}
      <section aria-labelledby="skills-heading">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="skills-heading" className="text-xl font-extrabold text-[var(--color-ink)]">
              Chọn kỹ năng bạn muốn luyện ngay
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Mọi kỹ năng đều mở sẵn — bạn có thể nghe, đọc hoặc luyện nói bất cứ lúc nào.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skillCards.map((card) => (
            <Link
              key={card.title}
              href={card.href as Route}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs transition-colors hover:border-[var(--color-sky)] hover:bg-[var(--color-sky-soft)]/30"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-sky-soft)] text-xl font-bold text-[var(--color-sky-dark)]"
                    aria-hidden="true"
                  >
                    {card.icon}
                  </span>
                  {card.badge && (
                    <span className="rounded-full bg-[var(--color-brand-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-brand)]">
                      {card.badge}
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-base font-extrabold text-[var(--color-ink)] group-hover:text-[var(--color-sky-dark)]">
                  {card.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  {card.subtitle}
                </p>
              </div>
              <span className="mt-4 text-xs font-bold text-[var(--color-sky)]">
                Mở ngay →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Level quick jump */}
      <section aria-labelledby="levels-quick-heading" className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
        <h2 id="levels-quick-heading" className="text-base font-extrabold text-[var(--color-ink)]">
          Khám phá nhanh các cấp độ JLPT N5–N1
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {JLPT_LEVELS.map((lvl) => {
            const info = LEVEL_OVERVIEWS[lvl];
            const isTarget = lvl === targetLevel;
            return (
              <Link
                key={lvl}
                href={`/levels/${lvl}` as Route}
                className={`rounded-xl border p-3 transition-colors ${
                  isTarget
                    ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)]"
                    : "border-[var(--color-line)] bg-[var(--color-canvas)] hover:bg-[var(--color-sky-soft)]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-ja text-base font-bold text-[var(--color-sky-dark)]" lang="ja">
                    {lvl}
                  </span>
                  {isTarget && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[var(--color-brand)]">
                      Mục tiêu
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-medium text-[var(--color-ink-muted)] line-clamp-2">
                  {info.tagline}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
