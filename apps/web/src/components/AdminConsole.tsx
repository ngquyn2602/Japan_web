"use client";

import { useState } from "react";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import type { AiConfigStatus } from "@/lib/ai/client";
import type {
  AdminArticleRecord,
  LicensedImportRecord,
} from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";

interface AdminOverviewStats {
  userCount: number;
  totalSessions: number;
  totalMinutes: number;
  totalSavedWords: number;
  articlesByStatus: { draft: number; approved: number; published: number };
  licensedImportsCount: number;
}

interface AdminConsoleProps {
  aiStatus: AiConfigStatus;
  initialStats: AdminOverviewStats;
  initialArticles: AdminArticleRecord[];
  initialImports: LicensedImportRecord[];
}

export function AdminConsole({
  aiStatus,
  initialStats,
  initialArticles,
  initialImports,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<"articles" | "ai-draft" | "imports" | "stats">(
    "articles",
  );
  const [articles, setArticles] = useState<AdminArticleRecord[]>(initialArticles);
  const [imports, setImports] = useState<LicensedImportRecord[]>(initialImports);
  const [stats, setStats] = useState<AdminOverviewStats>(initialStats);
  const [notice, setNotice] = useState<{ type: "ok" | "error"; text: string } | null>(
    null,
  );

  // AI Draft generation form
  const [aiLevel, setAiLevel] = useState<JlptLevel>("N4");
  const [aiTopic, setAiTopic] = useState("Đời sống tại Nhật");
  const [generating, setGenerating] = useState(false);

  // Manual Draft form
  const [draftTitle, setDraftTitle] = useState("");
  const [draftLevel, setDraftLevel] = useState<JlptLevel>("N5");
  const [draftSummary, setDraftSummary] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftTranslation, setDraftTranslation] = useState("");
  const [draftSource, setDraftSource] = useState("Kotoba Editorial");
  const [draftLicense, setDraftLicense] = useState("CC BY 4.0 Kotoba");

  // Edit article inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");

  // Licensed Import form
  const [impTitle, setImpTitle] = useState("");
  const [impKind, setImpKind] = useState<"vocab" | "kanji" | "article">("vocab");
  const [impLevel, setImpLevel] = useState<JlptLevel>("N5");
  const [impSourceName, setImpSourceName] = useState("");
  const [impSourceUrl, setImpSourceUrl] = useState("");
  const [impLicense, setImpLicense] = useState("");
  const [impJsonText, setImpJsonText] = useState(
    '[\n  { "word": "図書館", "reading": "としょかん", "meaning": "thư viện" }\n]',
  );

  const refreshOverview = async () => {
    const res = await fetch("/api/admin/overview");
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      stats?: AdminOverviewStats;
    };
    if (res.ok && data.ok && data.stats) {
      setStats(data.stats);
    }
  };

  const handleGenerateAiDraft = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNotice(null);
    setGenerating(true);
    try {
      const response = await fetch("/api/admin/articles/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: aiLevel, topic: aiTopic }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        article?: AdminArticleRecord;
        error?: string;
      };
      if (!response.ok || !data.ok || !data.article) {
        setNotice({
          type: "error",
          text: data.error ?? "Không thể tạo bản nháp AI lúc này.",
        });
        return;
      }
      setArticles((prev) => [data.article!, ...prev]);
      setNotice({
        type: "ok",
        text: `Đã tạo bản nháp "${data.article.title}" ở trạng thái Chờ duyệt (draft).`,
      });
      setTab("articles");
      void refreshOverview();
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateManualDraft = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNotice(null);
    const response = await fetch("/api/admin/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: draftTitle,
        level: draftLevel,
        summary: draftSummary,
        bodyText: draftBody,
        translationText: draftTranslation,
        sourceName: draftSource,
        license: draftLicense,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      article?: AdminArticleRecord;
      error?: string;
    };
    if (!response.ok || !data.ok || !data.article) {
      setNotice({ type: "error", text: data.error ?? "Không thể tạo bản nháp." });
      return;
    }
    setArticles((prev) => [data.article!, ...prev]);
    setDraftTitle("");
    setDraftSummary("");
    setDraftBody("");
    setDraftTranslation("");
    setNotice({ type: "ok", text: "Đã lưu bản nháp bài đọc mới." });
    void refreshOverview();
  };

  const handleArticlePatch = async (
    id: string,
    patch: { status?: string; title?: string; summary?: string },
  ) => {
    setNotice(null);
    const response = await fetch(`/api/admin/articles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      article?: AdminArticleRecord;
      error?: string;
    };
    if (!response.ok || !data.ok || !data.article) {
      setNotice({ type: "error", text: data.error ?? "Không thể cập nhật bài đọc." });
      return;
    }
    setArticles((prev) =>
      prev.map((a) => (a.id === id ? data.article! : a)),
    );
    setEditingId(null);
    setNotice({
      type: "ok",
      text: `Đã cập nhật bài "${data.article.title}" (${data.article.status}).`,
    });
    void refreshOverview();
  };

  const handleDeleteArticle = async (id: string) => {
    const response = await fetch(`/api/admin/articles/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) {
      setArticles((prev) => prev.filter((a) => a.id !== id));
      setNotice({ type: "ok", text: "Đã xóa bài đọc." });
      void refreshOverview();
    }
  };

  const handleLicensedImport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNotice(null);
    let parsedItems: unknown;
    try {
      parsedItems = JSON.parse(impJsonText);
    } catch {
      setNotice({
        type: "error",
        text: "Nội dung JSON không hợp lệ. Vui lòng kiểm tra cú pháp mảng JSON.",
      });
      return;
    }

    const response = await fetch("/api/admin/imports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: impTitle,
        kind: impKind,
        level: impLevel,
        sourceName: impSourceName,
        sourceUrl: impSourceUrl,
        license: impLicense,
        items: parsedItems,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      record?: LicensedImportRecord;
      error?: string;
    };
    if (!response.ok || !data.ok || !data.record) {
      setNotice({ type: "error", text: data.error ?? "Không thể nhập dữ liệu." });
      return;
    }

    setImports((prev) => [data.record!, ...prev]);
    setImpTitle("");
    setNotice({
      type: "ok",
      text: `Đã nhập ${data.record.itemCount} mục từ nguồn "${data.record.sourceName}" (${data.record.license}).`,
    });
    void refreshOverview();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            Khu vực Quản trị Kotoba
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            Biên tập bài đọc, Nhập dữ liệu có giấy phép &amp; Thống kê
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Bài đọc tạo bằng AI luôn lưu ở trạng thái Bản nháp (draft) để quản trị viên sửa, duyệt và xuất bản.
          </p>
        </div>

        <div role="tablist" aria-label="Khu vực quản trị" className="flex flex-wrap gap-2">
          {(
            [
              { id: "articles", label: `Bài đọc (${articles.length})` },
              { id: "ai-draft", label: "Tạo bản nháp AI / Thủ công" },
              { id: "imports", label: `Nhập có giấy phép (${imports.length})` },
              { id: "stats", label: "Thống kê cơ bản" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold ${
                tab === item.id
                  ? "bg-[var(--color-brand)] text-white"
                  : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            notice.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-emerald-300 bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Articles Management */}
      {tab === "articles" && (
        <section className="space-y-4">
          {articles.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
              Chưa có bài đọc biên tập nào. Chuyển sang tab &ldquo;Tạo bản nháp AI / Thủ công&rdquo; để bắt đầu.
            </div>
          ) : (
            articles.map((article) => (
              <div
                key={article.id}
                className="rounded-2xl border border-[var(--color-line)] bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-sky-dark)]">
                      {article.level}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        article.status === "published"
                          ? "bg-emerald-100 text-emerald-800"
                          : article.status === "approved"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {article.status === "published"
                        ? "Đã đăng (Published)"
                        : article.status === "approved"
                          ? "Đã duyệt (Approved)"
                          : "Bản nháp (Draft)"}
                    </span>
                    <span className="text-xs text-[var(--color-ink-muted)]">
                      Nguồn: {article.sourceName} · {article.license}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(article.id);
                        setEditTitle(article.title);
                        setEditSummary(article.summary);
                      }}
                      className="rounded-lg border border-[var(--color-line)] px-3 py-1 text-xs font-bold"
                    >
                      Sửa
                    </button>
                    {article.status === "draft" && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleArticlePatch(article.id, { status: "approved" })
                        }
                        className="rounded-lg bg-[var(--color-sky)] px-3 py-1 text-xs font-bold text-white"
                      >
                        Duyệt
                      </button>
                    )}
                    {article.status !== "published" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleArticlePatch(article.id, { status: "published" })
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                      >
                        Đăng lên /read
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void handleArticlePatch(article.id, { status: "draft" })
                        }
                        className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900"
                      >
                        Gỡ về nháp
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteArticle(article.id)}
                      className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800"
                    >
                      Xóa
                    </button>
                  </div>
                </div>

                {editingId === article.id ? (
                  <div className="space-y-2 rounded-xl bg-[var(--color-canvas)] p-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="font-ja w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm font-bold"
                    />
                    <textarea
                      rows={2}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleArticlePatch(article.id, {
                            title: editTitle,
                            summary: editSummary,
                          })
                        }
                        className="rounded-lg bg-[var(--color-brand)] px-3 py-1 text-xs font-bold text-white"
                      >
                        Lưu sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-1 text-xs font-bold"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h2 className="font-ja text-lg font-bold text-[var(--color-ink)]" lang="ja">
                      {article.title}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                      {article.summary}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {/* AI Draft + Manual Draft */}
      {tab === "ai-draft" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={(e) => void handleGenerateAiDraft(e)}
            className="rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-4"
          >
            <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
              Tạo bản nháp bài đọc bằng AI
            </h2>
            {!aiStatus.configured && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <strong>AI chưa cấu hình:</strong>{" "}
                {aiStatus.reason ?? "Chưa có GEMINI_API_KEY hoặc OPENAI_API_KEY."}{" "}
                Bấm tạo sẽ báo lỗi 503 trung thực (không giả lập).
              </div>
            )}

            <label className="block text-xs font-bold text-[var(--color-ink-muted)]">
              Cấp độ JLPT
              <select
                value={aiLevel}
                onChange={(e) => setAiLevel(e.target.value as JlptLevel)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold"
              >
                {JLPT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-bold text-[var(--color-ink-muted)]">
              Chủ đề bài đọc
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                required
              />
            </label>

            <button
              type="submit"
              disabled={generating}
              className="min-h-[44px] rounded-xl bg-[var(--color-brand)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
            >
              {generating ? "Đang tạo bản nháp..." : "Tạo bản nháp bằng AI"}
            </button>
          </form>

          <form
            onSubmit={(e) => void handleCreateManualDraft(e)}
            className="rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-3"
          >
            <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
              Soạn bản nháp thủ công
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Tiêu đề tiếng Nhật *"
                className="font-ja min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                required
              />
              <select
                value={draftLevel}
                onChange={(e) => setDraftLevel(e.target.value as JlptLevel)}
                aria-label="Cấp độ bài đọc"
                className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold"
              >
                {JLPT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              placeholder="Tóm tắt tiếng Việt"
              className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
            />
            <textarea
              rows={3}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder="Nội dung tiếng Nhật (mỗi đoạn một dòng) *"
              className="font-ja w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-sm"
              required
            />
            <textarea
              rows={2}
              value={draftTranslation}
              onChange={(e) => setDraftTranslation(e.target.value)}
              placeholder="Bản dịch tiếng Việt tương ứng"
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={draftSource}
                onChange={(e) => setDraftSource(e.target.value)}
                placeholder="Tên nguồn *"
                className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs"
              />
              <input
                type="text"
                value={draftLicense}
                onChange={(e) => setDraftLicense(e.target.value)}
                placeholder="Giấy phép *"
                className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[var(--color-sky)] px-5 py-2.5 text-sm font-bold text-white"
            >
              Lưu bản nháp thủ công
            </button>
          </form>
        </div>
      )}

      {/* Licensed Imports */}
      {tab === "imports" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleLicensedImport(e)}
            className="lg:col-span-6 rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-3"
          >
            <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
              Nhập dữ liệu từ nguồn có giấy phép
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Hệ thống bắt buộc ghi rõ tên nguồn và giấy phép (ví dụ: JMdict CC BY-SA 4.0, Tatoeba CC0) trước khi lưu.
            </p>

            <input
              type="text"
              value={impTitle}
              onChange={(e) => setImpTitle(e.target.value)}
              placeholder="Tên gói dữ liệu (VD: Từ vựng N4 đời sống) *"
              className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={impKind}
                onChange={(e) =>
                  setImpKind(e.target.value as "vocab" | "kanji" | "article")
                }
                aria-label="Loại dữ liệu"
                className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold"
              >
                <option value="vocab">Từ vựng</option>
                <option value="kanji">Hán tự</option>
                <option value="article">Bài đọc</option>
              </select>
              <select
                value={impLevel}
                onChange={(e) => setImpLevel(e.target.value as JlptLevel)}
                aria-label="Cấp độ dữ liệu"
                className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold"
              >
                {JLPT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={impSourceName}
                onChange={(e) => setImpSourceName(e.target.value)}
                placeholder="Nguồn dữ liệu * (VD: JMdict)"
                className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                required
              />
              <input
                type="text"
                value={impLicense}
                onChange={(e) => setImpLicense(e.target.value)}
                placeholder="Giấy phép * (VD: CC BY-SA 4.0)"
                className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                required
              />
            </div>

            <input
              type="url"
              value={impSourceUrl}
              onChange={(e) => setImpSourceUrl(e.target.value)}
              placeholder="URL nguồn tham chiếu (nếu có)"
              className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
            />

            <textarea
              rows={5}
              value={impJsonText}
              onChange={(e) => setImpJsonText(e.target.value)}
              aria-label="Dữ liệu JSON cần nhập"
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 font-mono text-xs"
            />

            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[var(--color-brand)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
            >
              Kiểm tra giấy phép &amp; Nhập dữ liệu
            </button>
          </form>

          <div className="lg:col-span-6 rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
              Lịch sử nhập dữ liệu &amp; Ghi nguồn ({imports.length})
            </h2>
            {imports.length === 0 ? (
              <p className="text-sm text-[var(--color-ink-muted)]">
                Chưa có gói dữ liệu nào được nhập.
              </p>
            ) : (
              <div className="space-y-2.5">
                {imports.map((imp) => (
                  <div
                    key={imp.id}
                    className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold text-[var(--color-sky-dark)]">
                      <span>
                        {imp.title} ({imp.level} · {imp.kind})
                      </span>
                      <span>{imp.itemCount} mục</span>
                    </div>
                    <p className="text-[var(--color-ink)]">{imp.attributionText}</p>
                    <p className="text-[var(--color-ink-muted)]">
                      Nhập bởi: {imp.importedBy}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Basic Stats */}
      {tab === "stats" && (
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
            <p className="text-xs font-bold text-[var(--color-ink-muted)]">Tài khoản đăng ký</p>
            <p className="mt-1 text-3xl font-extrabold text-[var(--color-sky-dark)]">
              {stats.userCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
            <p className="text-xs font-bold text-[var(--color-ink-muted)]">Buổi học đã ghi nhận</p>
            <p className="mt-1 text-3xl font-extrabold text-[var(--color-brand)]">
              {stats.totalSessions}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
            <p className="text-xs font-bold text-[var(--color-ink-muted)]">Tổng phút học</p>
            <p className="mt-1 text-3xl font-extrabold text-[var(--color-ink)]">
              {stats.totalMinutes}p
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
            <p className="text-xs font-bold text-[var(--color-ink-muted)]">
              Bài đọc quản trị (Nháp / Duyệt / Đăng)
            </p>
            <p className="mt-1 text-xl font-extrabold text-[var(--color-ink)]">
              {stats.articlesByStatus.draft} / {stats.articlesByStatus.approved} /{" "}
              {stats.articlesByStatus.published}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
