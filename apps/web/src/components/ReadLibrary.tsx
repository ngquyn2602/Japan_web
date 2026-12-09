"use client";

import Link from "next/link";
import type { Route } from "next";
import { useCallback, useMemo, useState } from "react";
import type { ReadingArticle } from "@/data/articles";
import type { ReadingProgressItem } from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";

interface ReadLibraryProps {
  articles: ReadingArticle[];
  isAuthenticated: boolean;
  initialLevel?: JlptLevel | "ALL";
  initialSavedIds: string[];
  completedIds: string[];
  readingProgress: Record<string, ReadingProgressItem>;
}

export function ReadLibrary({
  articles,
  isAuthenticated,
  initialLevel = "ALL",
  initialSavedIds,
  completedIds,
  readingProgress,
}: ReadLibraryProps) {
  const [levelFilter, setLevelFilter] = useState<JlptLevel | "ALL">(initialLevel);
  const [topicFilter, setTopicFilter] = useState<string>("ALL");
  const [durationFilter, setDurationFilter] = useState<"ALL" | "short" | "medium" | "long">("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "unread" | "reading" | "completed" | "saved"
  >("ALL");
  const [savedIds, setSavedIds] = useState<string[]>(initialSavedIds);
  const [notice, setNotice] = useState<string | null>(null);

  const topics = useMemo(
    () => ["ALL", ...Array.from(new Set(articles.map((a) => a.topic)))],
    [articles],
  );

  const getArticleStatus = useCallback(
    (articleId: string): "unread" | "reading" | "completed" => {
      if (completedIds.includes(articleId)) return "completed";
      if (readingProgress[articleId]?.status === "reading") return "reading";
      return "unread";
    },
    [completedIds, readingProgress],
  );

  const continueArticles = useMemo(() => {
    const inProgress = articles.filter((a) => getArticleStatus(a.id) === "reading");
    if (inProgress.length > 0) return inProgress;
    return articles.filter((a) => savedIds.includes(a.id)).slice(0, 3);
  }, [articles, savedIds, getArticleStatus]);

  const n3TimedArticles = useMemo(
    () =>
      articles
        .filter((a) => a.level === "N3" && a.timedLimitSeconds)
        .sort((a, b) => (a.n3DifficultyOrder ?? 99) - (b.n3DifficultyOrder ?? 99)),
    [articles],
  );

  const filteredArticles = useMemo(() => {
    return articles.filter((article) => {
      if (levelFilter !== "ALL" && article.level !== levelFilter) return false;
      if (topicFilter !== "ALL" && article.topic !== topicFilter) return false;
      if (durationFilter === "short" && article.readMinutes > 3) return false;
      if (durationFilter === "medium" && (article.readMinutes < 4 || article.readMinutes > 5)) {
        return false;
      }
      if (durationFilter === "long" && article.readMinutes < 6) return false;

      const status = getArticleStatus(article.id);
      if (statusFilter === "saved" && !savedIds.includes(article.id)) return false;
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "saved" &&
        status !== statusFilter
      ) {
        return false;
      }
      return true;
    });
  }, [articles, levelFilter, topicFilter, durationFilter, statusFilter, savedIds, getArticleStatus]);

  const handleToggleSave = async (articleId: string) => {
    if (!isAuthenticated) {
      setNotice("Vui lòng đăng nhập để lưu bài đọc yêu thích vào tài khoản.");
      return;
    }

    try {
      const response = await fetch("/api/read/bookmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId, action: "toggle-save" }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        savedArticleIds?: string[];
      };
      if (response.ok && data.ok && Array.isArray(data.savedArticleIds)) {
        setSavedIds(data.savedArticleIds);
      }
    } catch {
      setNotice("Không thể kết nối máy chủ khi lưu bài.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
          Kho bài đọc Kotoba N5–N1
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
          Đọc tiếng Nhật theo ngữ cảnh &amp; rèn đọc lên N3
        </h1>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          Chạm vào từng từ để tra nghĩa, phân tích Hán tự, lưu vào Sổ từ và làm câu hỏi kiểm tra đọc hiểu.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--color-sky)] bg-[var(--color-sky-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-sky-dark)]"
        >
          {notice}
        </div>
      )}

      {/* Continue reading */}
      {continueArticles.length > 0 && (
        <section aria-labelledby="continue-read-heading" className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <h2 id="continue-read-heading" className="text-base font-extrabold text-[var(--color-ink)]">
            Tiếp tục đọc
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            {continueArticles.map((article) => (
              <Link
                key={article.id}
                href={`/read/${article.id}` as Route}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 hover:border-[var(--color-sky)]"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[var(--color-sky)]">
                  <span>{article.level}</span>
                  <span>{article.readMinutes} phút</span>
                </div>
                <p className="font-ja mt-1 text-sm font-bold text-[var(--color-ink)]" lang="ja">
                  {article.title}
                </p>
                <span className="mt-2 inline-block text-xs font-semibold text-[var(--color-brand)]">
                  Đọc tiếp →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* N3 Timed Reading Ladder */}
      {n3TimedArticles.length > 0 && (
        <section
          aria-labelledby="n3-ladder-heading"
          className="rounded-2xl border-2 border-[var(--color-sky)] bg-gradient-to-r from-[#e0f2fe]/70 to-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="n3-ladder-heading" className="text-lg font-extrabold text-[var(--color-sky-dark)]">
                Lộ trình rèn đọc lên N3 có giới hạn thời gian
              </h2>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Tăng dần độ khó từ Đoản văn (3p) → Trung văn (5p) → Trường văn (7p) → Tìm kiếm thông tin (4p).
              </p>
            </div>
            <Link
              href={"/practice?mode=timed-reading&level=N3" as Route}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[var(--color-brand)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)] shrink-0"
            >
              Mở chế độ thi thử N3
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {n3TimedArticles.map((article, idx) => {
              const done = completedIds.includes(article.id);
              return (
                <Link
                  key={article.id}
                  href={`/read/${article.id}` as Route}
                  className="flex flex-col justify-between rounded-xl border border-[var(--color-line)] bg-white p-4 hover:border-[var(--color-sky)] shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[var(--color-sky-dark)]">
                        Mức {idx + 1}/4 · {Math.round((article.timedLimitSeconds ?? 180) / 60)} phút
                      </span>
                      {done && <span className="text-emerald-700">✓ Xong</span>}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[var(--color-ink)]">
                      {article.title}
                    </h3>
                  </div>
                  <span className="mt-3 text-xs font-bold text-[var(--color-brand)]">
                    Bắt đầu bấm giờ →
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Filters */}
      <section
        aria-label="Bộ lọc bài đọc"
        className="rounded-2xl border border-[var(--color-line)] bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--color-ink-muted)]">
            Cấp độ JLPT
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as JlptLevel | "ALL")}
              className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
            >
              <option value="ALL">Tất cả cấp độ</option>
              <option value="N5">N5</option>
              <option value="N4">N4</option>
              <option value="N3">N3</option>
              <option value="N2">N2</option>
              <option value="N1">N1</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--color-ink-muted)]">
            Chủ đề
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
            >
              {topics.map((topic) => (
                <option key={topic} value={topic}>
                  {topic === "ALL" ? "Tất cả chủ đề" : topic}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--color-ink-muted)]">
            Thời lượng đọc
            <select
              value={durationFilter}
              onChange={(e) =>
                setDurationFilter(e.target.value as "ALL" | "short" | "medium" | "long")
              }
              className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
            >
              <option value="ALL">Mọi thời lượng</option>
              <option value="short">Ngắn (≤ 3 phút)</option>
              <option value="medium">Vừa (4 – 5 phút)</option>
              <option value="long">Dài (≥ 6 phút)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold text-[var(--color-ink-muted)]">
            Trạng thái
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "ALL" | "unread" | "reading" | "completed" | "saved",
                )
              }
              className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="unread">Chưa đọc</option>
              <option value="reading">Đang đọc</option>
              <option value="completed">Đã hoàn thành</option>
              <option value="saved">Đã lưu</option>
            </select>
          </label>
        </div>
      </section>

      {/* Articles Grid */}
      {filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-10 text-center">
          <p className="text-base font-bold text-[var(--color-ink)]">
            Không có bài đọc nào khớp bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setLevelFilter("ALL");
              setTopicFilter("ALL");
              setDurationFilter("ALL");
              setStatusFilter("ALL");
            }}
            className="mt-3 min-h-[40px] rounded-xl bg-[var(--color-sky)] px-4 py-2 text-xs font-bold text-white"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredArticles.map((article) => {
            const status = getArticleStatus(article.id);
            const isSaved = savedIds.includes(article.id);
            return (
              <article
                key={article.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--color-sky-dark)]">
                        {article.level}
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-ink-muted)]">
                        {article.topic} · {article.readMinutes}p
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleToggleSave(article.id)}
                      aria-pressed={isSaved}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold border ${
                        isSaved
                          ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
                          : "border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)]"
                      }`}
                    >
                      {isSaved ? "★ Đã lưu" : "☆ Lưu"}
                    </button>
                  </div>

                  <h3 className="font-ja mt-3 text-lg font-bold text-[var(--color-ink)]" lang="ja">
                    {article.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    {article.summary}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--color-line)] pt-3">
                  <span className="text-[11px] font-semibold text-[var(--color-ink-muted)]">
                    {status === "completed"
                      ? "✓ Đã hoàn thành"
                      : status === "reading"
                        ? "⏳ Đang đọc"
                        : "Chưa đọc"}
                    {article.timedLimitSeconds ? " · Có tính giờ" : ""}
                  </span>
                  <Link
                    href={`/read/${article.id}` as Route}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[var(--color-brand)] px-4 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)]"
                  >
                    Đọc bài
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
