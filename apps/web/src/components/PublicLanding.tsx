"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import {
  JLPT_LEVELS,
  LEVEL_OVERVIEWS,
} from "@/data/curriculum/overview";
import { getLevelTheme } from "@/lib/theme/levels";
import type { JlptLevel } from "@/types";
import { LoginGateBanner } from "./LoginGateBanner";
import { SakuraPetals } from "./SakuraPetals";
import { RedPandaMascot } from "./login/RedPandaMascot";
import { LevelChip } from "./ui/LevelChip";
import { FujiSticker, KanjiWatermark, ToriiSticker, WaveDivider } from "./ui/WaveDivider";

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
  const levelTheme = getLevelTheme(selectedLevel);

  return (
    <div className="relative overflow-x-clip bg-[var(--kotoba-sky)]">
      <SakuraPetals />
      {/* Hero Section (#DDF1FF Sky base + playful paint blobs + kanji watermark + stickers) */}
      <section className="relative overflow-hidden bg-[var(--kotoba-sky)] pb-12 pt-8 sm:pt-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-24 h-72 w-72 rounded-full bg-[var(--kotoba-sakura)]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 -left-16 h-64 w-64 rounded-full bg-[var(--kotoba-sun)]/25 blur-3xl"
        />
        <KanjiWatermark
          glyph="言"
          className="absolute right-6 top-6 text-[140px] text-[#16233B]/[0.06] sm:text-[210px]"
        />
        <KanjiWatermark
          glyph="歩"
          className="hidden lg:block absolute left-8 bottom-4 text-[130px] text-[#16233B]/[0.05]"
        />

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-8">
          <div className="relative z-10 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-cream)] px-3.5 py-1 text-xs font-extrabold text-[var(--kotoba-navy)] shadow-[0_3px_0_#16233B]">
                <span>Nền tảng học tiếng Nhật cho người Việt</span>
                <span aria-hidden="true">·</span>
                <span className="font-ja text-[#C9374E]" lang="ja">
                  N5〜N1
                </span>
              </span>
              <FujiSticker className="h-8 w-12 -rotate-3 drop-shadow-xs" />
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[var(--kotoba-navy)] sm:text-5xl leading-[1.15]">
              Học tiếng Nhật vững chắc,{" "}
              <span className="inline-block rounded-2xl border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-sun)] px-3 py-0.5 text-[var(--kotoba-navy)] shadow-[0_4px_0_#16233B]">
                N5 đến N1
              </span>
              .
            </h1>

            <p className="mt-5 max-w-2xl text-base font-medium leading-relaxed text-[#223656] sm:text-lg">
              Lộ trình rõ ràng từ cơ bản đến nâng cao — bài giảng dễ hiểu, từ vựng kèm Hán-Việt, đọc hiểu, luyện nghe và ôn tập thông minh.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                href={`/lessons/${overview.sampleLessonId}` as Route}
                className="kotoba-btn-primary inline-flex min-h-[48px] items-center justify-center rounded-2xl px-6 py-3 text-sm sm:text-base"
              >
                Học thử trọn bài mẫu {selectedLevel} miễn phí
              </Link>
              <Link
                href={"/login" as Route}
                className="kotoba-btn-secondary inline-flex min-h-[48px] items-center justify-center rounded-2xl px-5 py-3 text-sm sm:text-base"
              >
                Đăng nhập bằng OTP
              </Link>
            </div>
          </div>

          <div className="relative z-10 lg:col-span-5 pt-4 sm:pt-14 lg:pt-8">
            <div className="kotoba-card-playful relative overflow-visible bg-[var(--kotoba-cream)] p-6 sm:p-8">
              {/* Mascot Pon: centered at top on mobile, peeking cleanly at top-right on desktop */}
              <div
                className="pointer-events-auto mb-4 flex flex-col items-center self-center sm:mb-0 sm:absolute sm:-top-20 sm:-right-3 z-10"
                aria-hidden="true"
              >
                <span className="font-ja mb-1 -rotate-6 rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-mint)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--kotoba-navy)] shadow-[0_2px_0_#16233B]">
                  がんばろう！
                </span>
                <RedPandaMascot className="w-28 sm:w-[136px]" mood="happy" />
              </div>

              <div className="flex flex-col justify-center sm:pr-32">
                <p
                  className="font-ja text-lg sm:text-[21px] font-bold text-[var(--kotoba-navy)] leading-snug pt-2"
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
                <p className="mt-3 text-base font-medium text-[#223656]">
                  Từng bước vững chắc chinh phục tiếng Nhật cùng Pon.
                </p>
              </div>

              {/* Hero card CTAs above divider line */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href={`/lessons/${overview.sampleLessonId}` as Route}
                  className="kotoba-btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center whitespace-nowrap rounded-full px-5 py-2.5 text-sm"
                >
                  Bắt đầu học hôm nay
                </Link>
                <Link
                  href={"/practice" as Route}
                  className="kotoba-btn-secondary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center whitespace-nowrap rounded-full px-4 py-2.5 text-sm"
                >
                  Vào phòng luyện tập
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

      <WaveDivider topColor="#DDF1FF" bottomColor="#FFF6E9" variant="playful" />

      {/* Level selector & roadmap preview (#FFF6E9 Cream section + per-level JLPT chips) */}
      <section
        aria-labelledby="roadmap-preview-heading"
        className="relative z-10 overflow-hidden bg-[var(--kotoba-cream)] pt-8 pb-12"
      >
        <KanjiWatermark
          glyph="桜"
          className="absolute right-8 bottom-8 text-[150px] text-[#FF8FA3]/[0.14]"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 relative z-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2">
                <ToriiSticker className="h-8 w-8" />
                <span className="rounded-full border border-[#16233B]/20 bg-white px-3 py-0.5 text-xs font-extrabold text-[var(--kotoba-navy)]">
                  Màu riêng từng cấp N5–N1
                </span>
              </div>
              <h2
                id="roadmap-preview-heading"
                className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--kotoba-navy)]"
              >
                Chọn trình độ &amp; học thử miễn phí
              </h2>
              <p className="mt-2 text-sm leading-[1.6] text-[#223656]">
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
                  const chipTheme = getLevelTheme(lvl);
                  return (
                    <button
                      key={lvl}
                      id={`level-tab-${lvl}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="level-overview-panel"
                      onClick={() => setSelectedLevel(lvl)}
                      style={{
                        backgroundColor: active ? chipTheme.solidHex : "#FFFFFF",
                        borderColor: active ? "#16233B" : chipTheme.borderHex,
                        color: "#16233B",
                        boxShadow: active ? "0 4px 0 #16233B" : "none",
                      }}
                      className={`min-h-[44px] min-w-[54px] rounded-2xl border-2 px-4 py-2 text-sm font-extrabold transition-all active:scale-[0.97] ${
                        active ? "-translate-y-0.5" : "hover:-translate-y-0.5 hover:bg-white"
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
              <p
                aria-live="polite"
                className="inline-flex items-center gap-2 text-[13px] font-bold text-[var(--kotoba-navy)]"
              >
                <LevelChip level={selectedLevel} size="sm" />
                <span>{overview.shortTier}</span>
              </p>
            </div>
          </div>

          <div
            id="level-overview-panel"
            role="tabpanel"
            aria-labelledby={`level-tab-${selectedLevel}`}
            style={{ borderColor: "#16233B" }}
            className="kotoba-card-playful mt-6 border-2 bg-white p-6 sm:p-8"
          >
            <div className="grid grid-cols-1 gap-4 border-b-2 border-[#16233B]/10 pb-6 lg:grid-cols-12 lg:items-center">
              <div className="order-1 flex flex-wrap items-center gap-2.5 lg:col-span-7">
                <span
                  className="rounded-full border-2 border-[var(--kotoba-navy)] px-3.5 py-1 text-[13px] font-extrabold text-[var(--kotoba-navy)]"
                  style={{ backgroundColor: levelTheme.solidHex }}
                >
                  {overview.label}
                </span>
                <span className="text-sm font-bold text-[var(--kotoba-navy)]">
                  {overview.tagline}
                </span>
              </div>

              <p className="order-2 text-sm sm:text-[15px] leading-[1.6] text-[#223656] lg:order-3 lg:col-span-12">
                {overview.description}
              </p>

              <div className="order-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap lg:order-2 lg:col-span-5 lg:justify-end">
                <Link
                  href={`/lessons/${overview.sampleLessonId}` as Route}
                  className="kotoba-btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-2xl px-5 py-2.5 text-sm"
                >
                  Mở bài mẫu {selectedLevel}
                </Link>
                <Link
                  href={`/levels/${selectedLevel}` as Route}
                  className="kotoba-btn-secondary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-2xl px-4 py-2.5 text-sm"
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
                    className="kotoba-stamp-card group flex h-full flex-col justify-between bg-[var(--kotoba-cream)]/60 p-6 transition-all hover:-translate-y-1 hover:bg-white hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded-lg border border-[var(--kotoba-navy)] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[var(--kotoba-navy)]"
                          style={{ backgroundColor: levelTheme.softBgHex }}
                        >
                          Chặng {stage.stageIndex}
                        </span>
                        {isFreeStage ? (
                          <span className="inline-flex items-center rounded-full border border-[#16233B]/30 bg-[var(--kotoba-mint)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--kotoba-navy)]">
                            Miễn phí
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#16233B]/20 bg-[var(--kotoba-sky)] px-2.5 py-0.5 text-xs font-bold text-[var(--kotoba-navy)]">
                            <span aria-hidden="true">🔒</span>
                            <span>Cần đăng nhập</span>
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-base font-extrabold leading-[1.4] text-[var(--kotoba-navy)]">
                        {stage.title}
                      </h3>

                      <p className="mt-2 text-sm leading-[1.6] text-[#223656]">
                        {stage.description}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#223656]">
                          Trọng tâm:
                        </span>
                        <span
                          lang="ja"
                          className="font-ja inline-block rounded-lg border border-[#16233B]/20 bg-white px-2.5 py-1 text-[15px] font-bold text-[var(--kotoba-navy)]"
                        >
                          {stage.exampleJa}
                        </span>
                      </div>
                    </div>

                    <div className="mt-6 flex items-end justify-between gap-2 border-t border-[#16233B]/15 pt-4 text-[13px] font-extrabold text-[var(--kotoba-navy)]">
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

            <p className="mt-6 flex items-start gap-2 border-t border-[#16233B]/10 pt-4 text-[13px] leading-[1.6] text-[#223656]">
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--kotoba-sky)] text-xs font-extrabold text-[var(--kotoba-navy)]"
              >
                ⓘ
              </span>
              <span>
                Lưu ý minh bạch: Đây là nội dung tự biên soạn và bài học mẫu hoàn chỉnh của Kotoba cho từng cấp N5–N1, không sao chép và không tuyên bố thay thế toàn bộ giáo trình JLPT chính thức.
              </span>
            </p>
          </div>
        </div>
      </section>

      <WaveDivider topColor="#FFF6E9" bottomColor="#16233B" variant="gentle" />

      {/* Navy CTA Banner (#16233B contrast ground) */}
      <section className="relative z-10 bg-[var(--kotoba-navy)] pt-4 pb-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <LoginGateBanner
            noMargin
            title="Sẵn sàng lưu tiến độ và mở toàn bộ lộ trình?"
            description="Chỉ cần email của bạn và mã OTP 6 chữ số — không cần nhớ mật khẩu."
            nextPath="/home"
          />
        </div>
      </section>
    </div>
  );
}
