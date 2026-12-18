"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createBrowserApiClient,
  extractApiErrorMessage,
  type SrsQueueDto,
  type VocabEntryDto,
} from "@jpan/api-client";
import { KANJI_LIST } from "@/data/curriculum/kanjiData";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import { VOCABULARY_LIST } from "@/data/learningData";
import type { JlptLevel } from "@/types";
import { playJapaneseSpeech } from "@/utils/speech";
import { LoginGateBanner } from "./LoginGateBanner";

interface NotebookStudioProps {
  isAuthenticated: boolean;
  initialEntries: VocabEntryDto[];
  initialQueue: SrsQueueDto | null;
}

type NotebookTab = "saved" | "dictionary" | "srs";
type SrsGrade = "again" | "hard" | "good" | "easy";
type SrsReviewMode = "flashcard" | "type_reading" | "mcq_4";

const SOURCE_LABELS: Record<string, string> = {
  ALL: "Tất cả nguồn",
  article: "Bài đọc",
  lesson: "Bài học",
  dictionary: "Từ điển",
  manual: "Tự thêm",
  csv: "CSV",
  anki: "Anki",
  legacy_notebook: "Sổ từ cũ",
  legacy_srs: "Thẻ SRS cũ",
};

const STATE_LABELS: Record<string, string> = {
  new: "Mới",
  learning: "Đang học",
  review: "Đã ôn",
};

function formatSourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

function formatStateLabel(state: string): string {
  return STATE_LABELS[state] ?? state;
}

function createClientEventId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}:${crypto.randomUUID()}`;
  }
  return `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
}

export function NotebookStudio({
  isAuthenticated,
  initialEntries,
  initialQueue,
}: NotebookStudioProps) {
  const api = useMemo(() => createBrowserApiClient(), []);

  const [tab, setTab] = useState<NotebookTab>(isAuthenticated ? "saved" : "dictionary");
  const [entries, setEntries] = useState<VocabEntryDto[]>(initialEntries);
  const [srsQueue, setSrsQueue] = useState<SrsQueueDto | null>(initialQueue);
  const [levelFilter, setLevelFilter] = useState<JlptLevel | "ALL">("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [savedSearch, setSavedSearch] = useState("");
  const [dictQuery, setDictQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add custom word form
  const [customWord, setCustomWord] = useState("");
  const [customReading, setCustomReading] = useState("");
  const [customMeaning, setCustomMeaning] = useState("");
  const [customHanViet, setCustomHanViet] = useState("");
  const [customLevel, setCustomLevel] = useState<JlptLevel>("N5");

  // CSV / Anki import panel
  const [showImport, setShowImport] = useState(false);
  const [importFormat, setImportFormat] = useState<"auto" | "csv" | "anki">("auto");
  const [importLevel, setImportLevel] = useState<JlptLevel>("N5");
  const [importContent, setImportContent] = useState("");

  // SRS state
  const [reviewMode, setReviewMode] = useState<SrsReviewMode>("flashcard");
  const [srsFlipped, setSrsFlipped] = useState(false);
  const [typedReading, setTypedReading] = useState("");
  const [typingFeedback, setTypingFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [newLimitInput, setNewLimitInput] = useState(
    String(initialQueue?.limits.newLimit ?? 10),
  );
  const [reviewLimitInput, setReviewLimitInput] = useState(
    String(initialQueue?.limits.reviewLimit ?? 100),
  );
  const cardStartedAtRef = useRef<number | null>(null);

  const refreshF3Data = useCallback(async () => {
    if (!isAuthenticated) return;
    const [vocabRes, queueRes] = await Promise.all([
      api.GET("/api/v1/vocab"),
      api.GET("/api/v1/srs/queue"),
    ]);
    if (vocabRes.response.ok && vocabRes.data?.ok && vocabRes.data.data) {
      setEntries(vocabRes.data.data);
    }
    if (queueRes.response.ok && queueRes.data?.ok && queueRes.data.data) {
      setSrsQueue(queueRes.data.data);
      setNewLimitInput(String(queueRes.data.data.limits.newLimit));
      setReviewLimitInput(String(queueRes.data.data.limits.reviewLimit));
    }
  }, [api, isAuthenticated]);

  const availableSources = useMemo(() => {
    const uniq = new Set<string>(["article", "lesson", "dictionary", "manual", "csv", "anki"]);
    for (const entry of entries) {
      if (entry.source) uniq.add(entry.source);
    }
    return ["ALL", ...Array.from(uniq)];
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = savedSearch.trim().toLowerCase();
    return entries.filter((entry) => {
      if (levelFilter !== "ALL" && entry.jlptLevel !== levelFilter) return false;
      if (sourceFilter !== "ALL" && entry.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        entry.word.toLowerCase().includes(q) ||
        entry.reading.toLowerCase().includes(q) ||
        entry.meaningVi.toLowerCase().includes(q) ||
        (entry.hanViet ?? "").toLowerCase().includes(q) ||
        entry.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, levelFilter, sourceFilter, savedSearch]);

  const dictionaryMatches = useMemo(() => {
    const q = dictQuery.trim().toLowerCase();
    const vocabHits = VOCABULARY_LIST.filter((v) => {
      if (levelFilter !== "ALL" && v.level !== levelFilter) return false;
      if (!q) return true;
      return (
        v.kanji.toLowerCase().includes(q) ||
        v.hiragana.toLowerCase().includes(q) ||
        v.romaji.toLowerCase().includes(q) ||
        v.hanViet.toLowerCase().includes(q) ||
        v.vietnameseMeaning.toLowerCase().includes(q)
      );
    }).slice(0, 18);

    const kanjiHits = KANJI_LIST.filter((k) => {
      if (levelFilter !== "ALL" && k.level !== levelFilter) return false;
      if (!q) return true;
      return (
        k.literal.includes(q) ||
        k.hanViet.toLowerCase().includes(q) ||
        k.meaning.toLowerCase().includes(q) ||
        k.onyomi.some((o) => o.toLowerCase().includes(q)) ||
        k.kunyomi.some((ku) => ku.toLowerCase().includes(q))
      );
    }).slice(0, 12);

    return { vocabHits, kanjiHits };
  }, [dictQuery, levelFilter]);

  const queueCards = srsQueue?.queue ?? [];
  const currentSrsCard = queueCards[0] ?? null;
  const dueCount = srsQueue?.dueCount ?? 0;
  const newCount = srsQueue?.newCount ?? 0;

  useEffect(() => {
    cardStartedAtRef.current = Date.now();
  }, [currentSrsCard?.id, tab]);

  const resetCardInteraction = () => {
    setSrsFlipped(false);
    setTypedReading("");
    setTypingFeedback(null);
    setSelectedChoice(null);
    cardStartedAtRef.current = Date.now();
  };

  const handleSaveEntry = async (payload: {
    word: string;
    reading: string;
    meaningVi: string;
    hanViet?: string | null;
    level: JlptLevel;
    source: string;
    exampleJa?: string;
    exampleVi?: string;
    notes?: string;
    tags?: string[];
  }) => {
    setErrorMsg(null);
    if (!isAuthenticated) {
      setNotice("Vui lòng đăng nhập để lưu từ vào Sổ từ cá nhân.");
      return;
    }

    setBusy(true);
    try {
      const res = await api.POST("/api/v1/vocab", {
        body: {
          word: payload.word.trim(),
          reading: payload.reading.trim(),
          meaningVi: payload.meaningVi.trim(),
          hanViet: payload.hanViet?.trim() || null,
          level: payload.level,
          partOfSpeech: "noun",
          exampleJa: payload.exampleJa ?? "",
          exampleVi: payload.exampleVi ?? "",
          source: payload.source,
          tags: payload.tags ?? [],
          notes: payload.notes ?? "",
          mnemonicVi: "",
        },
      });

      if (!res.response.ok || !res.data?.ok || !res.data.data) {
        setErrorMsg(extractApiErrorMessage(res.error, "Không thể lưu từ vào Sổ từ."));
        return;
      }

      const saved = res.data.data;
      const alreadyExists = entries.some((e) => e.id === saved.id);
      await refreshF3Data();
      setNotice(
        alreadyExists
          ? `Từ "${saved.word}" đã có sẵn trong Sổ từ.`
          : `Đã thêm "${saved.word}" vào Sổ từ và hàng đợi SRS.`,
      );
    } catch {
      setErrorMsg("Không thể kết nối máy chủ khi lưu vào Sổ từ.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEntry = async (userVocabId: string) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await api.DELETE("/api/v1/vocab/{user_vocab_id}", {
        params: { path: { user_vocab_id: userVocabId } },
      });
      if (!res.response.ok || !res.data?.ok) {
        setErrorMsg(extractApiErrorMessage(res.error, "Không thể xóa từ vựng."));
        return;
      }
      await refreshF3Data();
      setNotice("Đã xóa từ khỏi Sổ từ của bạn.");
    } catch {
      setErrorMsg("Lỗi kết nối khi xóa từ.");
    } finally {
      setBusy(false);
    }
  };

  const handleImportVocab = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!importContent.trim()) {
      setErrorMsg("Vui lòng dán nội dung CSV hoặc Anki TSV để import.");
      return;
    }

    setBusy(true);
    try {
      const res = await api.POST("/api/v1/vocab/import", {
        body: {
          format: importFormat,
          content: importContent,
          defaultLevel: importLevel,
          defaultTags: [],
        },
      });
      if (!res.response.ok || !res.data?.ok || !res.data.data) {
        setErrorMsg(extractApiErrorMessage(res.error, "Không thể import danh sách từ."));
        return;
      }
      await refreshF3Data();
      setImportContent("");
      setShowImport(false);
      setNotice(
        `Đã import ${res.data.data.importedCount} từ vào Sổ từ (bỏ qua ${res.data.data.skippedCount} dòng).`,
      );
    } catch {
      setErrorMsg("Không thể kết nối máy chủ khi import CSV/Anki.");
    } finally {
      setBusy(false);
    }
  };

  const handleRateSrs = useCallback(
    async (grade: SrsGrade) => {
      if (!currentSrsCard || busy) return;
      setErrorMsg(null);
      setBusy(true);
      const durationMs =
        cardStartedAtRef.current !== null
          ? Math.max(300, Math.min(600_000, Date.now() - cardStartedAtRef.current))
          : 3000;

      try {
        const res = await api.POST("/api/v1/srs/reviews", {
          body: {
            inSession: true,
            items: [
              {
                userVocabId: currentSrsCard.id,
                grade,
                durationMs,
                mode: reviewMode,
                clientEventId: createClientEventId(`web-srs-${currentSrsCard.id}`),
              },
            ],
          },
        });

        if (!res.response.ok || !res.data?.ok || !res.data.data) {
          setErrorMsg(extractApiErrorMessage(res.error, "Không thể chấm thẻ lúc này."));
          return;
        }

        const result = res.data.data;
        const firstResult = result.results[0];
        setReviewedInSession((n) => n + result.processed);
        setCanUndo(true);
        resetCardInteraction();
        await refreshF3Data();

        const streakInfo = result.streak;
        const daysLabel = `${streakInfo.current} ngày`;
        const nextInterval = firstResult ? `${firstResult.intervalDays} ngày` : "sớm";
        setNotice(
          `Đã chấm "${currentSrsCard.word}" (ôn lại sau ${nextInterval}) · Chuỗi hiện tại: ${daysLabel} · ${streakInfo.xp} XP.`,
        );
      } catch {
        setErrorMsg("Lỗi kết nối máy chủ khi gửi lượt ôn thẻ.");
      } finally {
        setBusy(false);
      }
    },
    [api, busy, currentSrsCard, refreshF3Data, reviewMode],
  );

  const handleUndoLastReview = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await api.POST("/api/v1/srs/reviews/undo");
      if (!res.response.ok || !res.data?.ok || !res.data.data) {
        setErrorMsg(extractApiErrorMessage(res.error, "Không có lượt ôn gần đây để hoàn tác."));
        return;
      }
      resetCardInteraction();
      setCanUndo(false);
      await refreshF3Data();
      setNotice(`Đã hoàn tác lượt chấm vừa rồi cho từ "${res.data.data.word}".`);
    } catch {
      setErrorMsg("Không thể hoàn tác lúc này.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    const dailyNewLimit = Number.parseInt(newLimitInput, 10);
    const dailyReviewLimit = Number.parseInt(reviewLimitInput, 10);
    if (
      Number.isNaN(dailyNewLimit) ||
      dailyNewLimit < 0 ||
      dailyNewLimit > 200 ||
      Number.isNaN(dailyReviewLimit) ||
      dailyReviewLimit < 1 ||
      dailyReviewLimit > 500
    ) {
      setErrorMsg("Giới hạn thẻ mới (0–200) và thẻ ôn (1–500) phải là số hợp lệ.");
      return;
    }

    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await api.PATCH("/api/v1/srs/limits", {
        body: { dailyNewLimit, dailyReviewLimit },
      });
      if (!res.response.ok || !res.data?.ok) {
        setErrorMsg(extractApiErrorMessage(res.error, "Không thể cập nhật giới hạn hằng ngày."));
        return;
      }
      await refreshF3Data();
      setNotice("Đã cập nhật giới hạn thẻ mới & thẻ ôn mỗi ngày.");
    } catch {
      setErrorMsg("Lỗi kết nối khi cập nhật giới hạn SRS.");
    } finally {
      setBusy(false);
    }
  };

  const handleCheckTyping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSrsCard) return;
    const expected = (currentSrsCard.reading || currentSrsCard.word).trim();
    const actual = typedReading.trim();
    const isCorrect = actual === expected || actual === currentSrsCard.word.trim();
    setTypingFeedback({
      correct: isCorrect,
      message: isCorrect
        ? `Chính xác! (${expected})`
        : `Đáp án đúng là: ${expected}. Hãy tự chọn mức độ nhớ ở dưới.`,
    });
    setSrsFlipped(true);
  };

  const handleSelectChoice = (choice: string) => {
    if (!currentSrsCard) return;
    setSelectedChoice(choice);
    setSrsFlipped(true);
  };

  useEffect(() => {
    if (tab !== "srs" || !isAuthenticated || !currentSrsCard) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      if (event.code === "Space") {
        event.preventDefault();
        setSrsFlipped((prev) => !prev);
      } else if (event.key === "1") {
        event.preventDefault();
        void handleRateSrs("again");
      } else if (event.key === "2") {
        event.preventDefault();
        void handleRateSrs("hard");
      } else if (event.key === "3") {
        event.preventDefault();
        void handleRateSrs("good");
      } else if (event.key === "4") {
        event.preventDefault();
        void handleRateSrs("easy");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentSrsCard, handleRateSrs, isAuthenticated, tab]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            Sổ từ &amp; Từ điển Kotoba (F3)
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            Sổ từ đã lưu, Tra từ điển &amp; Ôn tập SRS
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Lưu từ vựng từ bài học/bài đọc/CSV/Anki và ôn tập lặp lại ngắt quãng SM-2 đồng bộ với chuỗi ngày.
          </p>
        </div>

        <div role="tablist" aria-label="Chức năng Sổ từ" className="flex flex-wrap gap-2">
          {(
            [
              { id: "saved", label: `Từ đã lưu (${entries.length})` },
              { id: "dictionary", label: "Tra từ điển" },
              { id: "srs", label: `Ôn SRS (${dueCount + newCount} thẻ)` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-sky-dark)] ${
                tab === item.id
                  ? "bg-[var(--color-brand)] text-white shadow-xs"
                  : "border border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--color-sky)] bg-[var(--color-sky-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-sky-dark)]"
        >
          {notice}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-100"
        >
          {errorMsg}
        </div>
      )}

      {/* Saved Words Tab */}
      {tab === "saved" && (
        <div className="space-y-6">
          {!isAuthenticated ? (
            <LoginGateBanner
              title="Đăng nhập để lưu Sổ từ và đồng bộ lịch ôn tập SRS"
              nextPath="/notebook"
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 space-y-3">
                  <p className="text-xs font-extrabold uppercase text-[var(--color-sky-dark)]">
                    Tìm kiếm &amp; lọc sổ từ
                  </p>
                  <input
                    type="search"
                    value={savedSearch}
                    onChange={(e) => setSavedSearch(e.target.value)}
                    placeholder="Lọc theo chữ, cách đọc, nghĩa hoặc tag..."
                    aria-label="Tìm trong sổ từ đã lưu"
                    className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-bold text-[var(--color-ink-muted)]">
                      Cấp độ
                      <select
                        value={levelFilter}
                        onChange={(e) => setLevelFilter(e.target.value as JlptLevel | "ALL")}
                        className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                      >
                        <option value="ALL">Tất cả</option>
                        {JLPT_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-xs font-bold text-[var(--color-ink-muted)]">
                      Nguồn lưu
                      <select
                        value={sourceFilter}
                        onChange={(e) => setSourceFilter(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                      >
                        {availableSources.map((src) => (
                          <option key={src} value={src}>
                            {formatSourceLabel(src)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customWord.trim() || !customMeaning.trim()) return;
                    void handleSaveEntry({
                      word: customWord.trim(),
                      reading: customReading.trim() || customWord.trim(),
                      meaningVi: customMeaning.trim(),
                      hanViet: customHanViet.trim() || null,
                      level: customLevel,
                      source: "manual",
                    });
                    setCustomWord("");
                    setCustomReading("");
                    setCustomMeaning("");
                    setCustomHanViet("");
                  }}
                  className="lg:col-span-7 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase text-[var(--color-sky-dark)]">
                      Thêm nhanh từ mới vào Sổ từ
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowImport((prev) => !prev)}
                      className="rounded-lg border border-[var(--color-line)] px-2.5 py-1 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
                    >
                      {showImport ? "Đóng Import CSV/Anki" : "+ Import CSV / Anki"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                    <input
                      type="text"
                      value={customWord}
                      onChange={(e) => setCustomWord(e.target.value)}
                      placeholder="Từ tiếng Nhật *"
                      aria-label="Từ tiếng Nhật"
                      className="font-ja min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                      required
                    />
                    <input
                      type="text"
                      value={customReading}
                      onChange={(e) => setCustomReading(e.target.value)}
                      placeholder="Cách đọc"
                      aria-label="Cách đọc"
                      className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                    />
                    <input
                      type="text"
                      value={customMeaning}
                      onChange={(e) => setCustomMeaning(e.target.value)}
                      placeholder="Nghĩa tiếng Việt *"
                      aria-label="Nghĩa tiếng Việt"
                      className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                      required
                    />
                    <input
                      type="text"
                      value={customHanViet}
                      onChange={(e) => setCustomHanViet(e.target.value)}
                      placeholder="Hán-Việt"
                      aria-label="Âm Hán-Việt"
                      className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                    />
                    <div className="flex gap-2">
                      <select
                        value={customLevel}
                        onChange={(e) => setCustomLevel(e.target.value as JlptLevel)}
                        aria-label="Cấp độ từ"
                        className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 text-xs font-bold text-[var(--color-ink)]"
                      >
                        {JLPT_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[42px] flex-1 rounded-xl bg-[var(--color-brand)] px-3 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-50"
                      >
                        Thêm
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {showImport && (
                <form
                  onSubmit={(e) => void handleImportVocab(e)}
                  className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-[var(--color-ink)]">
                      Import hàng loạt từ CSV hoặc Anki TSV
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={importFormat}
                        onChange={(e) => setImportFormat(e.target.value as "auto" | "csv" | "anki")}
                        aria-label="Định dạng import"
                        className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)]"
                      >
                        <option value="auto">Tự nhận diện</option>
                        <option value="csv">CSV (word,reading,meaning_vi,...)</option>
                        <option value="anki">Anki TSV (phân tách bằng Tab)</option>
                      </select>
                      <select
                        value={importLevel}
                        onChange={(e) => setImportLevel(e.target.value as JlptLevel)}
                        aria-label="Cấp độ mặc định khi import"
                        className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)]"
                      >
                        {JLPT_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            Mặc định {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={importContent}
                    onChange={(e) => setImportContent(e.target.value)}
                    placeholder={"word,reading,meaning_vi,han_viet,level\n桜,さくら,Hoa anh đào,ANH,N5"}
                    aria-label="Nội dung CSV hoặc Anki TSV"
                    className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 font-mono text-xs text-[var(--color-ink)]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[42px] rounded-xl bg-[var(--color-brand)] px-4 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-50"
                    >
                      Tải danh sách vào Sổ từ
                    </button>
                  </div>
                </form>
              )}

              {filteredEntries.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-ink-muted)]">
                  Chưa có từ nào khớp bộ lọc. Bạn có thể bấm lưu từ trong bài đọc, bài học, import CSV hoặc qua tab Tra từ điển.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {filteredEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-[var(--color-sky-dark)]">
                            {entry.jlptLevel} · {formatSourceLabel(entry.source)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {entry.isLeech && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                                Khó nhớ
                              </span>
                            )}
                            <span className="text-[var(--color-ink-muted)]">
                              {formatStateLabel(entry.state)} · {entry.intervalDays}d
                            </span>
                          </div>
                        </div>
                        <p className="font-ja mt-2 text-xl font-bold text-[var(--color-ink)]" lang="ja">
                          {entry.word}
                        </p>
                        <p className="text-xs font-semibold text-[var(--color-sky-dark)]" lang="ja">
                          {entry.reading} {entry.hanViet ? `· ${entry.hanViet}` : ""}
                        </p>
                        <p className="mt-1.5 text-sm font-bold text-[var(--color-ink)]">
                          {entry.meaningVi}
                        </p>
                        {entry.exampleJa && (
                          <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
                            {entry.exampleJa}
                            {entry.exampleVi ? ` — ${entry.exampleVi}` : ""}
                          </p>
                        )}
                        {entry.leechHint && (
                          <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-100">
                            {entry.leechHint}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--color-line)] pt-2.5">
                        <button
                          type="button"
                          onClick={() => playJapaneseSpeech(entry.reading || entry.word, 1.0)}
                          className="min-h-[36px] rounded-lg border border-[var(--color-line)] px-2.5 py-1 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
                        >
                          🔊 Nghe
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteEntry(entry.id)}
                          className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/60"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Dictionary Lookup Tab */}
      {tab === "dictionary" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 flex flex-col sm:flex-row gap-3">
            <input
              type="search"
              value={dictQuery}
              onChange={(e) => setDictQuery(e.target.value)}
              placeholder="Tra theo Kanji, Hiragana, Romaji, Hán-Việt hoặc nghĩa tiếng Việt..."
              aria-label="Tìm kiếm trong từ điển Kotoba"
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 text-sm text-[var(--color-ink)]"
            />
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as JlptLevel | "ALL")}
              aria-label="Lọc cấp độ từ điển"
              className="min-h-[44px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold text-[var(--color-ink)]"
            >
              <option value="ALL">Tất cả cấp</option>
              {JLPT_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dictionaryMatches.vocabHits.map((v) => (
              <div
                key={v.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-sky-dark)]">
                      {v.level} · {v.hanViet}
                    </span>
                    <button
                      type="button"
                      onClick={() => playJapaneseSpeech(v.audioText, 1.0)}
                      className="text-xs font-bold text-[var(--color-sky-dark)]"
                    >
                      🔊 Nghe
                    </button>
                  </div>
                  <p className="font-ja mt-2 text-2xl font-bold text-[var(--color-ink)]" lang="ja">
                    {v.kanji}
                  </p>
                  <p className="text-xs text-[var(--color-sky-dark)]" lang="ja">
                    {v.hiragana} ({v.romaji})
                  </p>
                  <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
                    {v.vietnameseMeaning}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                    {v.exampleSentence.ja} — {v.exampleSentence.vi}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleSaveEntry({
                      word: v.kanji,
                      reading: v.hiragana,
                      meaningVi: v.vietnameseMeaning,
                      hanViet: v.hanViet,
                      level: v.level,
                      source: "dictionary",
                      exampleJa: v.exampleSentence.ja,
                      exampleVi: v.exampleSentence.vi,
                      notes: v.romaji ? `Romaji: ${v.romaji}` : "",
                    })
                  }
                  className="mt-3 min-h-[42px] w-full rounded-xl border border-[var(--color-sky)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)] disabled:opacity-50"
                >
                  + Lưu vào Sổ từ
                </button>
              </div>
            ))}
          </div>

          {dictionaryMatches.kanjiHits.length > 0 && (
            <section aria-label="Kết quả chữ Hán" className="space-y-3">
              <h2 className="text-base font-extrabold text-[var(--color-ink)]">
                Chữ Hán phù hợp
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {dictionaryMatches.kanjiHits.map((k) => (
                  <div
                    key={k.literal}
                    className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="font-ja flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-sky-soft)] text-2xl font-bold text-[var(--color-sky-dark)]"
                        lang="ja"
                      >
                        {k.literal}
                      </span>
                      <div>
                        <div className="text-xs font-extrabold text-[var(--color-brand)]">
                          {k.level} · {k.hanViet}
                        </div>
                        <div className="text-xs font-bold text-[var(--color-ink)]">
                          {k.meaning}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--color-ink-muted)]">
                      On: {k.onyomi.join(", ") || "—"} · Kun: {k.kunyomi.join(", ") || "—"}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SRS Deck Tab */}
      {tab === "srs" && (
        <div className="space-y-5">
          {!isAuthenticated ? (
            <LoginGateBanner
              title="Đăng nhập để sử dụng bộ thẻ ôn lặp lại ngắt quãng (SRS)"
              nextPath="/notebook"
            />
          ) : (
            <>
              <div className="mx-auto max-w-2xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--color-ink)]">
                  <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-1 text-[var(--color-sky-dark)]">
                    Đến hạn: {dueCount}
                  </span>
                  <span className="rounded-full bg-[var(--color-canvas)] px-2.5 py-1 border border-[var(--color-line)]">
                    Thẻ mới: {newCount}
                  </span>
                  {srsQueue && (
                    <span className="text-[var(--color-ink-muted)]">
                      Hôm nay: {srsQueue.limits.newDoneToday}/{srsQueue.limits.newLimit} mới ·{" "}
                      {srsQueue.limits.reviewDoneToday}/{srsQueue.limits.reviewLimit} ôn
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reviewMode}
                    onChange={(e) => {
                      setReviewMode(e.target.value as SrsReviewMode);
                      resetCardInteraction();
                    }}
                    aria-label="Chế độ ôn thẻ SRS"
                    className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 text-xs font-bold text-[var(--color-ink)]"
                  >
                    <option value="flashcard">Lật thẻ (Flashcard)</option>
                    <option value="type_reading">Gõ cách đọc</option>
                    <option value="mcq_4">Trắc nghiệm 4 đáp án</option>
                  </select>

                  <button
                    type="button"
                    disabled={!canUndo || busy}
                    onClick={() => void handleUndoLastReview()}
                    className="min-h-[38px] rounded-xl border border-[var(--color-line)] px-3 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)] disabled:opacity-40"
                  >
                    ↩ Hoàn tác
                  </button>
                </div>
              </div>

              {!currentSrsCard ? (
                <div className="mx-auto max-w-2xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-8 text-center space-y-3">
                  <p className="text-base font-extrabold text-[var(--color-ink)]">
                    {reviewedInSession > 0
                      ? `Bạn đã hoàn thành ${reviewedInSession} lượt ôn thẻ trong phiên này!`
                      : "Không còn thẻ nào đến hạn ôn tập hôm nay."}
                  </p>
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    Hãy thêm từ mới từ tab Tra từ điển, Bài học hoặc Import CSV để tiếp tục ôn tập.
                  </p>
                </div>
              ) : (
                <div className="mx-auto max-w-2xl space-y-4">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--color-ink-muted)]">
                    <span>Còn {queueCards.length} thẻ trong hàng đợi</span>
                    <span>
                      {currentSrsCard.jlptLevel} · {formatStateLabel(currentSrsCard.state)} ·
                      Lặp lại {currentSrsCard.reps} · Ease {currentSrsCard.ease.toFixed(2)}
                    </span>
                  </div>

                  {currentSrsCard.leechHint && (
                    <div
                      role="note"
                      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
                    >
                      {currentSrsCard.leechHint}
                    </div>
                  )}

                  <div className="rounded-3xl border-2 border-[var(--color-line)] bg-[var(--color-surface)] p-6 sm:p-8 text-center shadow-xs space-y-4">
                    <p
                      className="font-ja text-4xl font-bold text-[var(--color-ink)]"
                      lang="ja"
                      data-testid="srs-card-word"
                    >
                      {currentSrsCard.word}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        playJapaneseSpeech(currentSrsCard.reading || currentSrsCard.word, 1.0)
                      }
                      className="min-h-[38px] rounded-lg border border-[var(--color-line)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
                    >
                      🔊 Nghe phát âm
                    </button>

                    {reviewMode === "type_reading" && !srsFlipped && (
                      <form onSubmit={handleCheckTyping} className="mx-auto max-w-sm space-y-2 pt-2">
                        <input
                          type="text"
                          value={typedReading}
                          onChange={(e) => setTypedReading(e.target.value)}
                          placeholder="Nhập cách đọc (Hiragana/Katakana)..."
                          aria-label="Nhập cách đọc của từ"
                          className="font-ja min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 text-center text-base text-[var(--color-ink)]"
                        />
                        <button
                          type="submit"
                          className="min-h-[42px] w-full rounded-xl bg-[var(--color-sky-soft)] px-4 text-sm font-bold text-[var(--color-sky-dark)]"
                        >
                          Kiểm tra cách đọc
                        </button>
                      </form>
                    )}

                    {reviewMode === "mcq_4" && !srsFlipped && (
                      <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2 text-left">
                        {(currentSrsCard.choices && currentSrsCard.choices.length > 0
                          ? currentSrsCard.choices
                          : [currentSrsCard.meaningVi]
                        ).map((choice) => (
                          <button
                            key={choice}
                            type="button"
                            onClick={() => handleSelectChoice(choice)}
                            className="min-h-[44px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm font-bold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
                          >
                            {choice}
                          </button>
                        ))}
                      </div>
                    )}

                    {typingFeedback && (
                      <p
                        className={`text-sm font-bold ${
                          typingFeedback.correct
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        }`}
                      >
                        {typingFeedback.message}
                      </p>
                    )}

                    {selectedChoice && (
                      <p
                        className={`text-sm font-bold ${
                          selectedChoice === currentSrsCard.meaningVi
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        }`}
                      >
                        Bạn chọn: “{selectedChoice}”
                        {selectedChoice === currentSrsCard.meaningVi
                          ? " — Chính xác!"
                          : ` — Đáp án đúng: ${currentSrsCard.meaningVi}`}
                      </p>
                    )}

                    {srsFlipped ? (
                      <div className="border-t border-[var(--color-line)] pt-4 space-y-2 text-left">
                        <p className="text-sm font-bold text-[var(--color-sky-dark)]" lang="ja">
                          {currentSrsCard.reading}{" "}
                          {currentSrsCard.hanViet ? `(${currentSrsCard.hanViet})` : ""}
                        </p>
                        <p className="text-lg font-extrabold text-[var(--color-brand)]">
                          {currentSrsCard.meaningVi}
                        </p>
                        {currentSrsCard.exampleJa && (
                          <p className="text-xs text-[var(--color-ink-muted)]">
                            {currentSrsCard.exampleJa}
                            {currentSrsCard.exampleVi ? ` — ${currentSrsCard.exampleVi}` : ""}
                          </p>
                        )}
                      </div>
                    ) : reviewMode === "flashcard" ? (
                      <div>
                        <button
                          type="button"
                          onClick={() => setSrsFlipped(true)}
                          data-testid="srs-reveal-btn"
                          className="min-h-[44px] rounded-xl bg-[var(--color-sky-soft)] px-5 py-2 text-sm font-bold text-[var(--color-sky-dark)] hover:opacity-90"
                        >
                          Hiện đáp án (Space)
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        {
                          grade: "again",
                          label: "1 · Lại",
                          style:
                            "bg-rose-100 text-rose-950 hover:bg-rose-200 dark:bg-rose-950/70 dark:text-rose-100",
                        },
                        {
                          grade: "hard",
                          label: "2 · Khó",
                          style:
                            "bg-amber-100 text-amber-950 hover:bg-amber-200 dark:bg-amber-950/70 dark:text-amber-100",
                        },
                        {
                          grade: "good",
                          label: "3 · Tốt",
                          style:
                            "bg-sky-100 text-sky-950 hover:bg-sky-200 dark:bg-sky-950/70 dark:text-sky-100",
                        },
                        {
                          grade: "easy",
                          label: "4 · Dễ",
                          style:
                            "bg-emerald-100 text-emerald-950 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-100",
                        },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.grade}
                        type="button"
                        disabled={busy}
                        data-testid={`srs-grade-${btn.grade}`}
                        onClick={() => void handleRateSrs(btn.grade)}
                        className={`min-h-[46px] rounded-xl px-2 py-2 text-xs sm:text-sm font-bold transition disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-sky-dark)] ${btn.style}`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Configurable daily SRS limits */}
              <form
                onSubmit={(e) => void handleSaveLimits(e)}
                className="mx-auto max-w-2xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
              >
                <div className="grid grid-cols-2 gap-3 flex-1">
                  <label className="text-xs font-bold text-[var(--color-ink-muted)]">
                    Thẻ mới / ngày
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={newLimitInput}
                      onChange={(e) => setNewLimitInput(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                    />
                  </label>
                  <label className="text-xs font-bold text-[var(--color-ink-muted)]">
                    Thẻ ôn / ngày
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={reviewLimitInput}
                      onChange={(e) => setReviewLimitInput(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] rounded-xl border border-[var(--color-line)] px-4 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
                >
                  Lưu giới hạn
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
