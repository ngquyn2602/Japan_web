"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import {
  JLPT_LEVELS,
  LEVEL_OVERVIEWS,
} from "@/data/curriculum/overview";
import type { JlptLevel } from "@/types";
import { LoginGateBanner } from "./LoginGateBanner";
import { SakuraPetals } from "./SakuraPetals";
import { RedPandaMascot } from "./login/RedPandaMascot";

const FOUNDATION_SKILLS: Array<{ label: string; icon: string; href: Route }> = [
  { label: "Từ vựng", icon: "📖", href: "/practice?mode=vocab-flashcard" as Route },
  { label: "Hán tự", icon: "漢", href: "/practice?mode=kanji-recognition" as Route },
  { label: "Ngữ pháp", icon: "✍️", href: "/practice?mode=grammar-quiz" as Route },
];

const APPLIED_SKILLS: Array<{ label: string; icon: string; href: Route }> = [
  { label: "Đọc hiểu", icon: "📰", href: "/read" as Route },
  { label: "Nghe", icon: "🎧", href: "/listen" as Route },
  { label: "Luyện nói", icon: "🎤", href: "/speak" as Route },
];

export function PublicLanding() {
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel>("N5");
  const overview = LEVEL_OVERVIEWS[selectedLevel];

  return (
    <div className="relative bg-[var(--color-canvas)]">
      <SakuraPetals />
      {/* Hero */}
      <section className="border-b border-[var(--color-line)] bg-gradient-to-b from-[#e0f2fe] via-[#f4faff] to-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-16">
          <div className="relative z-10 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-white px-3.5 py-1 text-xs font-bold text-[var(--color-sky-dark)] shadow-xs">
              <span>Nền tảng học tiếng Nhật cho người Việt</span>
              <span aria-hidden="true">·</span>
              <span className="font-ja text-[var(--color-brand)]" lang="ja">
                N5〜N1
              </span>
            </span>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--color-ink)] sm:text-5xl leading-tight">
              Học tiếng Nhật vững chắc,{" "}
              <span className="text-[var(--color-sky)]">N5 đến N1</span>.
            </h1>

            <p className="mt-4 max-w-2xl text-base text-[var(--color-ink-muted)] sm:text-lg">
              Lộ trình rõ ràng từ cơ bản đến nâng cao — bài giảng dễ hiểu, từ vựng kèm Hán-Việt, đọc hiểu, luyện nghe và ôn tập thông minh.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={`/lessons/${overview.sampleLessonId}` as Route}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm sm:text-base font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-brand-hover)]"
              >
                Học thử trọn bài mẫu {selectedLevel} miễn phí
              </Link>
              <Link
                href={"/login" as Route}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-[var(--color-sky)] bg-white px-5 py-3 text-sm sm:text-base font-bold text-[var(--color-sky-dark)] transition-colors hover:bg-[var(--color-sky-soft)]"
              >
                Đăng nhập bằng OTP
              </Link>
            </div>
          </div>

          <div className="relative z-10 lg:col-span-5 pt-4 sm:pt-14 lg:pt-8">
            <div className="relative overflow-visible rounded-3xl border-2 border-[var(--color-line)] bg-white p-6 sm:p-8 shadow-sm">
              {/* Mascot Pon: centered at top on mobile, scaled -15% & perched cleanly at top-right on desktop */}
              <div
                className="pointer-events-auto mb-4 flex flex-col items-center self-center sm:mb-0 sm:absolute sm:-top-20 sm:-right-3 z-10"
                aria-hidden="true"
              >
                <span className="font-ja mb-1 -rotate-6 rounded-full border border-[var(--color-line)] bg-[var(--color-brand)] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                  がんばろう！
                </span>
                <RedPandaMascot className="w-28 sm:w-[136px]" mood="happy" />
              </div>

              <div className="flex flex-col justify-center sm:pr-32">
                <p
                  className="font-ja text-lg sm:text-[21px] font-bold text-[var(--color-sky-dark)] leading-snug pt-2"
                  lang="ja"
                >
                  <ruby>
                    一歩<rt>いっぽ</rt>
                  </ruby>
                  ずつ、
                  <ruby>
                    日本語<rt>にほんご</rt>
                  </ruby>
                  へ。
                </p>
                <p className="mt-4 text-base text-[var(--color-ink-muted)]">
                  Từng bước vững chắc chinh phục tiếng Nhật cùng Pon.
                </p>
              </div>

              {/* Hero card CTAs above divider line */}
              <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap">
                <Link
                  href={`/lessons/${overview.sampleLessonId}` as Route}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center whitespace-nowrap rounded-full bg-[var(--color-sky-dark)] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[var(--color-ink)]"
                >
                  Bắt đầu học hôm nay
                </Link>
                <Link
                  href={"/practice?mode=grammar-quiz" as Route}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center whitespace-nowrap rounded-full border-2 border-[var(--color-sky-dark)] bg-white px-4 py-2.5 text-sm font-bold text-[var(--color-sky-dark)] transition-colors hover:bg-[var(--color-sky-soft)]"
                >
                  Làm bài kiểm tra trình độ
                </Link>
              </div>

              <div className="mt-6 border-t border-[var(--color-line)] pt-6 space-y-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-sky-dark)]">
                    6 kỹ năng học toàn diện
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[var(--color-ink-muted)] mr-1">
                        Nền tảng:
                      </span>
                      {FOUNDATION_SKILLS.map((skill) => (
                        <Link
                          key={skill.label}
                          href={skill.href}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--kotoba-chip-foundation-border)] bg-[var(--kotoba-chip-foundation-bg)] px-3 py-1.5 text-xs font-bold text-[var(--kotoba-chip-foundation-ink)] transition-all hover:-translate-y-0.5 hover:bg-[var(--kotoba-chip-foundation-hover-bg)] hover:shadow-xs"
                        >
                          <span aria-hidden="true" className="text-sm leading-none">
                            {skill.icon}
                          </span>
                          <span>{skill.label}</span>
                        </Link>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[var(--color-ink-muted)] mr-1">
                        Kỹ năng:
                      </span>
                      {APPLIED_SKILLS.map((skill) => (
                        <Link
                          key={skill.label}
                          href={skill.href}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--kotoba-chip-skill-border)] bg-[var(--kotoba-chip-skill-bg)] px-3 py-1.5 text-xs font-bold text-[var(--kotoba-chip-skill-ink)] transition-all hover:-translate-y-0.5 hover:bg-[var(--kotoba-chip-skill-hover-bg)] hover:shadow-xs"
                        >
                          <span aria-hidden="true" className="text-sm leading-none">
                            {skill.icon}
                          </span>
                          <span>{skill.label}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                <Link
                  href={"/practice" as Route}
                  className="group block rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4 transition-all hover:border-[var(--color-sky)] hover:bg-[var(--color-sky-soft)] hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[var(--color-sky-dark)]">
                      11 chế độ luyện tập
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-[var(--color-sky-dark)] group-hover:text-[var(--color-sky-hover)] transition-colors">
                      Xem tất cả
                      <span
                        aria-hidden="true"
                        className="inline-block transition-transform group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-ink)]">
                      Flashcard · Đọc hiểu theo cấp độ · Chính tả · Shadowing
                    </span>
                    <span className="rounded-full border border-[var(--color-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--color-sky-dark)]">
                      +7 chế độ khác
                    </span>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Level selector & roadmap preview */}
      <section
        aria-labelledby="roadmap-preview-heading"
        className="relative z-10 mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="roadmap-preview-heading"
              className="text-2xl font-extrabold text-[var(--color-ink)]"
            >
              Chọn trình độ &amp; học thử miễn phí
            </h2>
            <p className="mt-2 text-sm leading-[1.6] text-[var(--kotoba-text-body)]">
              Xem lộ trình từng bước từ N5 đến N1 và học ngay một bài mẫu trọn vẹn.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <div
              role="tablist"
              aria-label="Chọn cấp độ JLPT để xem trước"
              className="flex flex-wrap gap-2"
            >
              {JLPT_LEVELS.map((lvl) => {
                const active = selectedLevel === lvl;
                return (
                  <button
                    key={lvl}
                    id={`level-tab-${lvl}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="level-overview-panel"
                    onClick={() => setSelectedLevel(lvl)}
                    className={`min-h-[44px] min-w-[48px] rounded-xl px-4 py-2 text-sm font-bold transition-all active:scale-[0.97] ${
                      active
                        ? "bg-[var(--color-sky-dark)] text-white shadow-xs"
                        : "border border-[var(--color-line)] bg-white text-[var(--kotoba-text-body)] hover:border-[var(--color-sky)] hover:bg-[var(--color-sky-soft)] hover:text-[var(--color-ink)]"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
            <p
              aria-live="polite"
              className="text-[13px] font-semibold text-[var(--color-sky-dark)]"
            >
              {overview.level} · {overview.shortTier}
            </p>
          </div>
        </div>

        <div
          id="level-overview-panel"
          role="tabpanel"
          aria-labelledby={`level-tab-${selectedLevel}`}
          className="mt-6 rounded-2xl border-2 border-[var(--color-line)] bg-white p-6 sm:p-8 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-4 border-b border-[var(--color-line)] pb-6 lg:grid-cols-12 lg:items-center">
            <div className="order-1 flex flex-wrap items-center gap-2 lg:col-span-7">
              <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-[13px] font-extrabold text-[var(--color-sky-dark)]">
                {overview.label}
              </span>
              <span className="text-sm font-semibold text-[var(--kotoba-text-body)]">
                {overview.tagline}
              </span>
            </div>

            <p className="order-2 text-sm sm:text-[15px] leading-[1.6] text-[var(--kotoba-text-body)] lg:order-3 lg:col-span-12">
              {overview.description}
            </p>

            <div className="order-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:order-2 lg:col-span-5 lg:justify-end">
              <Link
                href={`/lessons/${overview.sampleLessonId}` as Route}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl bg-[var(--kotoba-coral-cta)] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-[var(--kotoba-coral-cta-hover)] active:scale-[0.98] active:bg-[var(--kotoba-coral-cta-active)]"
              >
                Mở bài mẫu {selectedLevel}
              </Link>
              <Link
                href={`/levels/${selectedLevel}` as Route}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl border-2 border-[var(--color-sky-dark)] bg-white px-4 py-2.5 text-sm font-bold text-[var(--color-sky-dark)] transition-all hover:bg-[var(--color-sky-soft)] active:scale-[0.98]"
              >
                Xem trang {selectedLevel}
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {overview.stages.map((stage) => {
              const isFreeStage = stage.stageIndex === 1;
              const stageHref = (
                isFreeStage
                  ? `/lessons/${overview.sampleLessonId}`
                  : `/levels/${selectedLevel}`
              ) as Route;

              return (
                <Link
                  key={stage.stageIndex}
                  href={stageHref}
                  className="group flex h-full flex-col justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-6 transition-all hover:-translate-y-1 hover:border-[var(--color-sky)] hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-extrabold uppercase tracking-wider text-[var(--color-sky-dark)]">
                        Chặng {stage.stageIndex}
                      </span>
                      {isFreeStage ? (
                        <span className="inline-flex items-center rounded-full border border-[#86efac] bg-[#dcfce7] px-2.5 py-0.5 text-xs font-bold text-[#14532d]">
                          Miễn phí
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-sky-dark)]">
                          <span aria-hidden="true">🔒</span>
                          <span>Cần đăng nhập</span>
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-base font-extrabold leading-[1.4] text-[var(--color-ink)]">
                      {stage.title}
                    </h3>

                    <p className="mt-2 text-sm leading-[1.6] text-[var(--kotoba-text-body)]">
                      {stage.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--kotoba-text-body)]">
                        Trọng tâm:
                      </span>
                      <span
                        lang="ja"
                        className="font-ja inline-block rounded-lg border border-[var(--color-line)] bg-white px-2.5 py-1 text-[15px] font-bold text-[var(--color-sky-dark)]"
                      >
                        {stage.exampleJa}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex items-end justify-between gap-2 border-t border-[var(--color-line)] pt-4 text-[13px] font-bold text-[var(--color-sky-dark)]">
                    <span>
                      {isFreeStage
                        ? `Gồm bài mẫu mở miễn phí: ${overview.sampleLessonTitle}`
                        : `${stage.lessonIds.length} bài học chuyên sâu (mở khi đăng nhập)`}
                    </span>
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-base transition-transform group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <p className="mt-6 flex items-start gap-2 border-t border-[var(--color-line)] pt-4 text-[13px] leading-[1.6] text-[var(--kotoba-text-body)]">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-sky-soft)] text-xs font-extrabold text-[var(--color-sky-dark)]"
            >
              ⓘ
            </span>
            <span>
              Lưu ý minh bạch: Đây là nội dung tự biên soạn và bài học mẫu hoàn chỉnh của Kotoba cho từng cấp N5–N1, không sao chép và không tuyên bố thay thế toàn bộ giáo trình JLPT chính thức.
            </span>
          </p>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <LoginGateBanner
          noMargin
          title="Sẵn sàng lưu tiến độ và mở toàn bộ lộ trình?"
          description="Chỉ cần email của bạn và mã OTP 6 chữ số — không cần nhớ mật khẩu."
          nextPath="/home"
        />
      </section>
    </div>
  );
}
