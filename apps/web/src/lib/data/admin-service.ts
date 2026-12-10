import crypto from "node:crypto";
import {
  withAppStoreLock,
  type AdminArticleRecord,
  type AdminArticleStatus,
  type LicensedImportRecord,
} from "./app-store";
import { countRegisteredUsersTemp } from "@/lib/auth/profile-temp";
import type { JlptLevel } from "@/types";

const VALID_LEVELS = new Set<JlptLevel>(["N5", "N4", "N3", "N2", "N1"]);
const VALID_STATUSES = new Set<AdminArticleStatus>(["draft", "approved", "published"]);

export async function getAdminOverviewStats() {
  const [userCount, storeStats] = await Promise.all([
    countRegisteredUsersTemp(),
    withAppStoreLock((store) => {
      let totalSessions = 0;
      let totalSeconds = 0;
      let totalSavedWords = 0;
      for (const prog of Object.values(store.userProgress)) {
        totalSessions += prog.activityLogs.length;
        totalSavedWords += prog.notebook.length;
        for (const log of prog.activityLogs) {
          totalSeconds += log.durationSeconds;
        }
      }

      const byStatus = {
        draft: store.adminArticles.filter((a) => a.status === "draft").length,
        approved: store.adminArticles.filter((a) => a.status === "approved").length,
        published: store.adminArticles.filter((a) => a.status === "published").length,
      };

      return {
        result: {
          totalSessions,
          totalMinutes: Math.round(totalSeconds / 60),
          totalSavedWords,
          articlesByStatus: byStatus,
          licensedImportsCount: store.licensedImports.length,
        },
      };
    }),
  ]);

  return {
    userCount,
    ...storeStats,
  };
}

export async function listAdminArticles(): Promise<AdminArticleRecord[]> {
  return withAppStoreLock((store) => ({
    result: [...store.adminArticles].sort((a, b) => b.updatedAt - a.updatedAt),
  }));
}

export async function createAdminArticleDraft(input: {
  title: string;
  titleReading?: string;
  category?: string;
  topic?: string;
  level?: string;
  readMinutes?: number;
  summary: string;
  bodyText: string;
  translationText?: string;
  sourceName?: string;
  sourceUrl?: string;
  license?: string;
  question?: string;
  options?: string[];
  answerIndex?: number;
  explanation?: string;
  createdBy: string;
}): Promise<{ ok: true; article: AdminArticleRecord } | { ok: false; error: string }> {
  const title = input.title.trim();
  const summary = input.summary.trim();
  const bodyText = input.bodyText.trim();
  if (!title || !bodyText) {
    return { ok: false, error: "Cần có tiêu đề và nội dung tiếng Nhật cho bản nháp." };
  }

  const level: JlptLevel =
    input.level && VALID_LEVELS.has(input.level as JlptLevel)
      ? (input.level as JlptLevel)
      : "N3";
  const now = Date.now();
  const paragraphs = bodyText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => ({
      tokens: [{ text: line }],
      romaji: "",
      translation:
        input.translationText
          ?.split(/\r?\n+/)
          [idx]?.trim() || "(Chưa bổ sung bản dịch tiếng Việt)",
    }));

  const article: AdminArticleRecord = {
    id: `admin-${crypto.randomUUID().slice(0, 8)}`,
    title,
    titleReading: input.titleReading?.trim() || title,
    category: input.category?.trim() || "Biên tập",
    topic: input.topic?.trim() || input.category?.trim() || "Biên tập",
    level,
    readMinutes: Math.max(1, Math.min(30, Math.round(input.readMinutes ?? 3))),
    summary: summary || title,
    sourceName: input.sourceName?.trim() || "Kotoba Editorial",
    sourceUrl: input.sourceUrl?.trim() || "",
    license: input.license?.trim() || "Kotoba Internal Draft",
    status: "draft",
    paragraphs,
    vocabulary: [],
    questions: input.question?.trim()
      ? [
          {
            question: input.question.trim(),
            options:
              input.options && input.options.length >= 2
                ? input.options
                : ["Đúng", "Sai"],
            answerIndex: input.answerIndex ?? 0,
            explanation: input.explanation?.trim() || "Kiểm tra lại nội dung bài đọc.",
          },
        ]
      : [],
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };

  await withAppStoreLock((store) => {
    store.adminArticles.unshift(article);
    return { result: null, mutate: true };
  });

  return { ok: true, article };
}

export async function updateAdminArticle(
  id: string,
  patch: {
    title?: string;
    summary?: string;
    level?: string;
    status?: string;
    sourceName?: string;
    license?: string;
  },
): Promise<{ ok: true; article: AdminArticleRecord } | { ok: false; status: number; error: string }> {
  return withAppStoreLock<
    { ok: true; article: AdminArticleRecord } | { ok: false; status: number; error: string }
  >((store) => {
    const article = store.adminArticles.find((a) => a.id === id);
    if (!article) {
      return {
        result: { ok: false, status: 404, error: "Không tìm thấy bài đọc quản trị." },
      };
    }

    if (typeof patch.title === "string" && patch.title.trim()) {
      article.title = patch.title.trim();
    }
    if (typeof patch.summary === "string" && patch.summary.trim()) {
      article.summary = patch.summary.trim();
    }
    if (typeof patch.level === "string" && VALID_LEVELS.has(patch.level as JlptLevel)) {
      article.level = patch.level as JlptLevel;
    }
    if (typeof patch.sourceName === "string" && patch.sourceName.trim()) {
      article.sourceName = patch.sourceName.trim();
    }
    if (typeof patch.license === "string" && patch.license.trim()) {
      article.license = patch.license.trim();
    }
    if (typeof patch.status === "string") {
      if (!VALID_STATUSES.has(patch.status as AdminArticleStatus)) {
        return {
          result: {
            ok: false,
            status: 400,
            error: "Trạng thái không hợp lệ (chỉ nhận draft, approved, published).",
          },
        };
      }
      article.status = patch.status as AdminArticleStatus;
    }

    article.updatedAt = Date.now();
    return { result: { ok: true, article }, mutate: true };
  });
}

export async function deleteAdminArticle(
  id: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  return withAppStoreLock<{ ok: true } | { ok: false; status: number; error: string }>(
    (store) => {
      const before = store.adminArticles.length;
    store.adminArticles = store.adminArticles.filter((a) => a.id !== id);
    if (store.adminArticles.length === before) {
      return {
        result: { ok: false, status: 404, error: "Không tìm thấy bài đọc để xóa." },
      };
    }
    return { result: { ok: true }, mutate: true };
  });
}

export async function listLicensedImports(): Promise<LicensedImportRecord[]> {
  return withAppStoreLock((store) => ({
    result: [...store.licensedImports].sort((a, b) => b.importedAt - a.importedAt),
  }));
}

export async function createLicensedImport(input: {
  title: string;
  kind: "vocab" | "kanji" | "article";
  level: JlptLevel;
  sourceName: string;
  sourceUrl?: string;
  license: string;
  attributionText?: string;
  items: unknown[];
  importedBy: string;
}): Promise<{ ok: true; record: LicensedImportRecord } | { ok: false; error: string }> {
  if (!input.title.trim()) {
    return { ok: false, error: "Vui lòng nhập tên gói dữ liệu." };
  }
  if (!input.sourceName.trim() || !input.license.trim()) {
    return {
      ok: false,
      error:
        "Bắt buộc phải ghi rõ tên nguồn (sourceName) và giấy phép sử dụng (license) trước khi nhập dữ liệu.",
    };
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      ok: false,
      error: "Danh sách mục dữ liệu JSON không được rỗng.",
    };
  }

  const record: LicensedImportRecord = {
    id: `imp-${crypto.randomUUID().slice(0, 8)}`,
    title: input.title.trim(),
    kind: input.kind,
    level: input.level,
    sourceName: input.sourceName.trim(),
    sourceUrl: input.sourceUrl?.trim() || "",
    license: input.license.trim(),
    attributionText:
      input.attributionText?.trim() ||
      `Nguồn: ${input.sourceName.trim()} · Giấy phép: ${input.license.trim()}`,
    itemCount: input.items.length,
    items: input.items.slice(0, 200),
    importedBy: input.importedBy,
    importedAt: Date.now(),
  };

  await withAppStoreLock((store) => {
    store.licensedImports.unshift(record);
    return { result: null, mutate: true };
  });

  return { ok: true, record };
}
