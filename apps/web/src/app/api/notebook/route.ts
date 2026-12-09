import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/server";
import {
  createEmptyUserProgress,
  recordUserActivity,
  withAppStoreLock,
  type NotebookEntry,
  type NotebookSource,
} from "@/lib/data/app-store";
import type { JlptLevel, SrsProgress } from "@/types";
import { calculateNextReview, type SrsRating } from "@/utils/srs";

const ALLOWED_SOURCES = new Set<NotebookSource>([
  "Bài đọc",
  "Bài học",
  "Từ điển",
  "Tự thêm",
]);

const ALLOWED_LEVELS = new Set<JlptLevel>(["N5", "N4", "N3", "N2", "N1"]);

export async function GET() {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để mở Sổ từ cá nhân." },
      { status: 401 },
    );
  }

  const entries = await withAppStoreLock((store) => ({
    result: (store.userProgress[user.id] ?? createEmptyUserProgress()).notebook,
  }));

  return NextResponse.json({ ok: true, entries });
}

export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      {
        ok: false,
        error: "Vui lòng đăng nhập để lưu từ vào Sổ từ và ôn tập lặp lại ngắt quãng.",
      },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu lưu từ không hợp lệ." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Thiếu thông tin từ vựng." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const word = typeof data.word === "string" ? data.word.trim() : "";
  const meaning = typeof data.meaning === "string" ? data.meaning.trim() : "";
  if (!word || !meaning) {
    return NextResponse.json(
      { ok: false, error: "Cần có từ tiếng Nhật và nghĩa tiếng Việt để lưu vào Sổ từ." },
      { status: 400 },
    );
  }

  const reading = typeof data.reading === "string" ? data.reading.trim() : word;
  const romaji = typeof data.romaji === "string" ? data.romaji.trim() : "";
  const hanViet = typeof data.hanViet === "string" ? data.hanViet.trim() : undefined;
  const level: JlptLevel =
    typeof data.level === "string" && ALLOWED_LEVELS.has(data.level as JlptLevel)
      ? (data.level as JlptLevel)
      : "N5";
  const source: NotebookSource =
    typeof data.source === "string" && ALLOWED_SOURCES.has(data.source as NotebookSource)
      ? (data.source as NotebookSource)
      : "Từ điển";

  const now = Date.now();

  const saved = await withAppStoreLock<{ entry: NotebookEntry; created: boolean }>(
    (store) => {
      const progress = store.userProgress[user.id] ?? createEmptyUserProgress();
      const existing = progress.notebook.find(
        (item) => item.word === word && item.reading === reading,
      );
      if (existing) {
        return { result: { entry: existing, created: false } };
      }

      const id = crypto.randomUUID();
      const srs: SrsProgress = {
        itemId: id,
        itemType: "vocab",
        repetitionCount: 0,
        easeFactor: 2.5,
        intervalDays: 0,
        nextReviewDate: new Date(now).toISOString(),
        state: "new",
        mistakeCount: 0,
      };

      const entry: NotebookEntry = {
        id,
        word,
        reading,
        romaji,
        hanViet,
        meaning,
        level,
        source,
        sourceRef: typeof data.sourceRef === "string" ? data.sourceRef : undefined,
        example: typeof data.example === "string" ? data.example : undefined,
        exampleTranslation:
          typeof data.exampleTranslation === "string" ? data.exampleTranslation : undefined,
        notes: typeof data.notes === "string" ? data.notes : undefined,
        savedAt: now,
        srs,
      };

      progress.notebook.unshift(entry);
      store.userProgress[user.id] = progress;
      return { result: { entry, created: true }, mutate: true };
    },
  );

  return NextResponse.json({
    ok: true,
    created: saved.created,
    entry: saved.entry,
  });
}

export async function PATCH(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để cập nhật ôn tập SRS." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu đánh giá SRS không hợp lệ." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const id = typeof data.id === "string" ? data.id : "";
  const rating = data.rating as SrsRating;
  if (!id || !["again", "hard", "good", "easy"].includes(rating)) {
    return NextResponse.json(
      { ok: false, error: "Thiếu mã thẻ hoặc mức đánh giá SRS hợp lệ." },
      { status: 400 },
    );
  }

  const updatedEntry = await withAppStoreLock<NotebookEntry | null>((store) => {
    const progress = store.userProgress[user.id] ?? createEmptyUserProgress();
    const entry = progress.notebook.find((item) => item.id === id);
    if (!entry) return { result: null };

    entry.srs = calculateNextReview(entry.srs, rating, entry.id, "vocab");
    store.userProgress[user.id] = progress;
    return { result: entry, mutate: true };
  });

  if (!updatedEntry) {
    return NextResponse.json({ ok: false, error: "Không tìm thấy từ trong Sổ từ." }, { status: 404 });
  }

  await recordUserActivity(user.id, {
    skill: "vocab",
    mode: "notebook-srs",
    targetId: updatedEntry.id,
    durationSeconds: 20,
    itemsCompleted: 1,
    correctCount: rating === "again" ? 0 : 1,
    totalCount: 1,
    level: updatedEntry.level,
  });

  return NextResponse.json({ ok: true, entry: updatedEntry });
}

export async function DELETE(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Thiếu mã từ cần xóa." }, { status: 400 });
  }

  await withAppStoreLock((store) => {
    const progress = store.userProgress[user.id];
    if (!progress) return { result: null };
    const before = progress.notebook.length;
    progress.notebook = progress.notebook.filter((item) => item.id !== id);
    if (progress.notebook.length !== before) {
      store.userProgress[user.id] = progress;
      return { result: null, mutate: true };
    }
    return { result: null };
  });

  return NextResponse.json({ ok: true });
}
