import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PRACTICE_MODES_11 } from "../components/practice/modes-config";
import { STATIC_READING_ARTICLES } from "../data/articles";
import { KANJI_LIST } from "../data/curriculum/kanjiData";
import {
  CURRICULUM_LESSONS,
  getSampleLessonByLevel,
} from "../data/curriculum/lessons";
import { JLPT_LEVELS } from "../data/curriculum/overview";
import { GRAMMAR_LIST, VOCABULARY_LIST } from "../data/learningData";
import { LISTENING_TRACKS } from "../data/listeningData";
import {
  AiNotConfiguredError,
  generateAiText,
  getAiConfigStatus,
} from "../lib/ai/client";
import {
  createAdminArticleDraft,
  createLicensedImport,
  deleteAdminArticle,
  updateAdminArticle,
} from "../lib/data/admin-service";
import {
  createEmptyUserProgress,
  getUserProgress,
  recordUserActivity,
  summarizeUserProgress,
} from "../lib/data/app-store";
import { getAllPublishedArticles } from "../lib/data/articles-server";
import { parseYouTubeUrl } from "../lib/youtube";

describe("Kotoba platform curriculum, reading, practice, AI, YouTube, and admin", () => {
  let tempDir = "";

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "kotoba-app-"));
    process.env.KOTOBA_APP_STORE_PATH = path.join(tempDir, "app-data.json");
    process.env.KOTOBA_AUTH_STORE_PATH = path.join(tempDir, "auth-data.json");
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(async () => {
    delete process.env.KOTOBA_APP_STORE_PATH;
    delete process.env.KOTOBA_AUTH_STORE_PATH;
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("provides complete sample lessons and core content for all N5-N1 levels", () => {
    for (const level of JLPT_LEVELS) {
      const sample = getSampleLessonByLevel(level);
      expect(sample, `Missing sample lesson for ${level}`).toBeDefined();
      expect(sample?.isSample).toBe(true);
      expect(sample?.grammarLectures.length).toBeGreaterThan(0);
      expect(sample?.vocabulary.length).toBeGreaterThan(0);
      expect(sample?.exercises.length).toBeGreaterThan(0);

      expect(VOCABULARY_LIST.some((v) => v.level === level)).toBe(true);
      expect(GRAMMAR_LIST.some((g) => g.level === level)).toBe(true);
      expect(KANJI_LIST.some((k) => k.level === level)).toBe(true);
      expect(LISTENING_TRACKS.some((t) => t.level === level)).toBe(true);
      expect(STATIC_READING_ARTICLES.some((a) => a.level === level)).toBe(true);
    }

    const n5Sample = CURRICULUM_LESSONS.find((l) => l.id === "n5-1-1");
    expect(n5Sample?.beginnerGuide?.points.length).toBeGreaterThanOrEqual(4);
    expect(PRACTICE_MODES_11).toHaveLength(11);
  });

  it("provides timed N3 reading articles ordered by increasing difficulty", () => {
    const n3Timed = STATIC_READING_ARTICLES.filter(
      (a) => a.level === "N3" && typeof a.timedLimitSeconds === "number",
    ).sort((a, b) => (a.n3DifficultyOrder ?? 99) - (b.n3DifficultyOrder ?? 99));

    expect(n3Timed.length).toBeGreaterThanOrEqual(4);
    expect(n3Timed.map((a) => a.n3Stage)).toEqual(["short", "medium", "long", "info"]);
  });

  it("tracks only real learning activities, computes accuracy/weakness, and keeps mascot non-shaming", async () => {
    const empty = createEmptyUserProgress();
    const emptySummary = summarizeUserProgress(empty, 20);
    expect(emptySummary.todayMinutes).toBe(0);
    expect(emptySummary.streakDays).toBe(0);

    // Record a real listening session and a reading session with a mistake
    await recordUserActivity("user-1", {
      skill: "listening",
      mode: "listening-hub",
      targetId: "listen-n5-1",
      durationSeconds: 180,
      itemsCompleted: 2,
      correctCount: 2,
      totalCount: 2,
      level: "N5",
    });

    await recordUserActivity("user-1", {
      skill: "reading",
      mode: "timed-reading",
      targetId: "n3-timed-1-email",
      durationSeconds: 120,
      itemsCompleted: 1,
      correctCount: 0,
      totalCount: 1,
      completedArticleId: "n3-timed-1-email",
      level: "N3",
      wrongItems: [
        {
          mode: "timed-reading",
          skill: "reading",
          level: "N3",
          prompt: "Ai cần liên hệ trước 17h?",
          userAnswer: "Đi phòng 2",
          correctAnswer: "Liên hệ Takahashi",
          explanation: "Email nêu rõ liên hệ Takahashi trước 17h.",
        },
      ],
    });

    const progress = await getUserProgress("user-1");
    const summary = summarizeUserProgress(progress, 20);

    expect(summary.todayMinutes).toBe(5);
    expect(summary.streakDays).toBe(1);
    expect(summary.skillStats.listening.accuracy).toBe(100);
    expect(summary.skillStats.reading.accuracy).toBe(0);
    expect(summary.weakestSkill).toBe("reading");
    expect(progress.wrongBank).toHaveLength(1);
    expect(progress.completedArticleIds).toContain("n3-timed-1-email");

    // Non-shaming message when streak is 0 (missed yesterday)
    const missedDaySummary = summarizeUserProgress(
      {
        ...progress,
        activityLogs: [
          {
            id: "old",
            date: "2020-01-01",
            timestamp: 1,
            skill: "vocab",
            mode: "vocab-flashcard",
            targetId: "v1",
            durationSeconds: 60,
            itemsCompleted: 1,
            correctCount: 1,
            totalCount: 1,
          },
        ],
      },
      20,
    );
    expect(missedDaySummary.streakDays).toBe(0);
    expect(missedDaySummary.mascotMessage.body).toContain("bình thường");
  });

  it("reports AI unavailable when server API keys are missing and never fakes responses", async () => {
    const status = getAiConfigStatus();
    expect(status.configured).toBe(false);
    await expect(
      generateAiText({
        systemPrompt: "test",
        messages: [{ role: "user", content: "こんにちは" }],
      }),
    ).rejects.toBeInstanceOf(AiNotConfiguredError);
  });

  it("sends Gemini API key in x-goog-api-key header instead of URL query string", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "test_gemini_header_key_only");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "こんにちは！" }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const prevFetch = globalThis.fetch;
    globalThis.fetch = fetchMock;
    try {
      const result = await generateAiText({
        systemPrompt: "sys",
        messages: [{ role: "user", content: "hi" }],
      });
      expect(result.text).toBe("こんにちは！");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).not.toContain("?key=");
      expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
        "test_gemini_header_key_only",
      );
    } finally {
      globalThis.fetch = prevFetch;
      vi.unstubAllEnvs();
    }
  });

  it("parses valid YouTube URLs to official embed URLs and rejects invalid ones", () => {
    const okWatch = parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(okWatch.ok).toBe(true);
    if (okWatch.ok) {
      expect(okWatch.embedUrl).toBe(
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
      );
      expect(okWatch.watchUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    }

    const okShort = parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ");
    expect(okShort.ok).toBe(true);

    const bad = parseYouTubeUrl("https://example.com/video.mp4");
    expect(bad.ok).toBe(false);
  });

  it("enforces admin draft->approved->published->delete lifecycle and license attribution on imports", async () => {
    const created = await createAdminArticleDraft({
      title: "テスト記事",
      summary: "Bản nháp thử nghiệm",
      bodyText: "これはテストの文章です。",
      level: "N4",
      sourceName: "Kotoba Editorial",
      license: "CC BY 4.0",
      createdBy: "admin@kotoba.vn",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("Expected draft creation");

    // Draft must not appear in public reading list yet
    let publicArticles = await getAllPublishedArticles();
    expect(publicArticles.some((a) => a.id === created.article.id)).toBe(false);

    const approved = await updateAdminArticle(created.article.id, {
      status: "approved",
    });
    expect(approved.ok).toBe(true);

    const published = await updateAdminArticle(created.article.id, {
      status: "published",
    });
    expect(published.ok).toBe(true);

    publicArticles = await getAllPublishedArticles();
    expect(publicArticles.some((a) => a.id === created.article.id)).toBe(true);

    const deleted = await deleteAdminArticle(created.article.id);
    expect(deleted.ok).toBe(true);

    publicArticles = await getAllPublishedArticles();
    expect(publicArticles.some((a) => a.id === created.article.id)).toBe(false);

    // Licensed import must reject missing sourceName or license
    const missingLicense = await createLicensedImport({
      title: "Gói thiếu bản quyền",
      kind: "vocab",
      level: "N5",
      sourceName: "JMdict",
      license: "",
      items: [{ word: "水" }],
      importedBy: "admin@kotoba.vn",
    });
    expect(missingLicense.ok).toBe(false);

    const validImport = await createLicensedImport({
      title: "JMdict sample",
      kind: "vocab",
      level: "N5",
      sourceName: "JMdict (EDRDG)",
      license: "CC BY-SA 4.0",
      items: [{ word: "水" }],
      importedBy: "admin@kotoba.vn",
    });
    expect(validImport.ok).toBe(true);
    if (validImport.ok) {
      expect(validImport.record.attributionText).toContain("CC BY-SA 4.0");
    }
  });
});
