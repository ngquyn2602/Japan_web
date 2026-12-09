"use client";

import { useMemo, useState } from "react";
import { KANJI_LIST } from "@/data/curriculum/kanjiData";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import { VOCABULARY_LIST } from "@/data/learningData";
import type { NotebookEntry, NotebookSource } from "@/lib/data/app-store";
import type { JlptLevel } from "@/types";
import { playJapaneseSpeech } from "@/utils/speech";
import type { SrsRating } from "@/utils/srs";
import { LoginGateBanner } from "./LoginGateBanner";

interface NotebookStudioProps {
  isAuthenticated: boolean;
  initialEntries: NotebookEntry[];
  initialNowMs: number;
}

type NotebookTab = "saved" | "dictionary" | "srs";

const SOURCES: Array<NotebookSource | "ALL"> = [
  "ALL",
  "Bài đọc",
  "Bài học",
  "Từ điển",
  "Tự thêm",
];

export function NotebookStudio({
  isAuthenticated,
  initialEntries,
  initialNowMs,
}: NotebookStudioProps) {
  const [tab, setTab] = useState<NotebookTab>(isAuthenticated ? "saved" : "dictionary");
  const [entries, setEntries] = useState<NotebookEntry[]>(initialEntries);
  const [nowMs, setNowMs] = useState<number>(initialNowMs);
  const [levelFilter, setLevelFilter] = useState<JlptLevel | "ALL">("ALL");
  const [sourceFilter, setSourceFilter] = useState<NotebookSource | "ALL">("ALL");
  const [dictQuery, setDictQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  // Add custom word form
  const [customWord, setCustomWord] = useState("");
  const [customReading, setCustomReading] = useState("");
  const [customMeaning, setCustomMeaning] = useState("");
  const [customLevel, setCustomLevel] = useState<JlptLevel>("N5");

  // SRS state
  const [srsFlipped, setSrsFlipped] = useState(false);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (levelFilter !== "ALL" && entry.level !== levelFilter) return false;
      if (sourceFilter !== "ALL" && entry.source !== sourceFilter) return false;
      return true;
    });
  }, [entries, levelFilter, sourceFilter]);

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

  const dueSrsCards = useMemo(() => {
    return entries.filter((entry) => {
      const nextMs = Date.parse(entry.srs.nextReviewDate);
      return Number.isNaN(nextMs) || nextMs <= nowMs;
    });
  }, [entries, nowMs]);

  const currentSrsCard = dueSrsCards[0] ?? entries[0];

  const handleSaveEntry = async (payload: {
    word: string;
    reading: string;
    romaji: string;
    hanViet?: string;
    meaning: string;
    level: JlptLevel;
    source: NotebookSource;
    example?: string;
    exampleTranslation?: string;
  }) => {
    if (!isAuthenticated) {
      setNotice("Vui lòng đăng nhập để lưu từ vào Sổ từ cá nhân.");
      return;
    }

    const response = await fetch("/api/notebook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      created?: boolean;
      entry?: NotebookEntry;
      error?: string;
    };
    if (!response.ok || !data.ok || !data.entry) {
      setNotice(data.error ?? "Không thể lưu từ vào Sổ từ.");
      return;
    }
    setEntries((prev) =>
      prev.some((e) => e.id === data.entry!.id) ? prev : [data.entry!, ...prev],
    );
    setNotice(
      data.created
        ? `Đã thêm "${data.entry.word}" vào Sổ từ.`
        : `Từ "${data.entry.word}" đã có sẵn trong Sổ từ.`,
    );
  };

  const handleDeleteEntry = async (id: string) => {
    const response = await fetch(`/api/notebook?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) {
      setEntries((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleRateSrs = async (rating: SrsRating) => {
    if (!currentSrsCard) return;
    const response = await fetch("/api/notebook", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: currentSrsCard.id, rating }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      entry?: NotebookEntry;
    };
    if (response.ok && data.ok && data.entry) {
      setEntries((prev) =>
        prev.map((item) => (item.id === data.entry!.id ? data.entry! : item)),
      );
      const reviewedMs = data.entry.srs.lastReviewedDate
        ? Date.parse(data.entry.srs.lastReviewedDate)
        : Number.NaN;
      if (!Number.isNaN(reviewedMs)) {
        setNowMs(reviewedMs);
      }
      setSrsFlipped(false);
      setNotice(
        `Đã cập nhật lịch ôn "${data.entry.word}" (ôn lại sau ${data.entry.srs.intervalDays} ngày).`,
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
            Sổ từ &amp; Từ điển Kotoba
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
            Sổ từ đã lưu, Tra từ điển &amp; Ôn tập SRS
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Lưu từ vựng từ bài đọc hoặc bài học, lọc theo cấp độ/nguồn và ôn tập lặp lại ngắt quãng SM-2.
          </p>
        </div>

        <div role="tablist" aria-label="Chức năng Sổ từ" className="flex flex-wrap gap-2">
          {(
            [
              { id: "saved", label: `Từ đã lưu (${entries.length})` },
              { id: "dictionary", label: "Tra từ điển" },
              { id: "srs", label: `Ôn SRS (${dueSrsCards.length} đến hạn)` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-bold ${
                tab === item.id
                  ? "bg-[var(--color-brand)] text-white shadow-xs"
                  : "border border-[var(--color-line)] bg-white text-[var(--color-ink-muted)] hover:bg-[var(--color-sky-soft)]"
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
              {/* Filters + Custom Add */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 rounded-2xl border border-[var(--color-line)] bg-white p-4 space-y-3">
                  <p className="text-xs font-extrabold uppercase text-[var(--color-sky-dark)]">
                    Lọc theo cấp độ &amp; nguồn
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-bold text-[var(--color-ink-muted)]">
                      Cấp độ
                      <select
                        value={levelFilter}
                        onChange={(e) => setLevelFilter(e.target.value as JlptLevel | "ALL")}
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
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
                        onChange={(e) =>
                          setSourceFilter(e.target.value as NotebookSource | "ALL")
                        }
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)]"
                      >
                        {SOURCES.map((src) => (
                          <option key={src} value={src}>
                            {src === "ALL" ? "Tất cả nguồn" : src}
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
                      romaji: "",
                      meaning: customMeaning.trim(),
                      level: customLevel,
                      source: "Tự thêm",
                    });
                    setCustomWord("");
                    setCustomReading("");
                    setCustomMeaning("");
                  }}
                  className="lg:col-span-7 rounded-2xl border border-[var(--color-line)] bg-white p-4 space-y-3"
                >
                  <p className="text-xs font-extrabold uppercase text-[var(--color-sky-dark)]">
                    Thêm nhanh từ mới vào Sổ từ
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <input
                      type="text"
                      value={customWord}
                      onChange={(e) => setCustomWord(e.target.value)}
                      placeholder="Từ tiếng Nhật *"
                      aria-label="Từ tiếng Nhật"
                      className="font-ja min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                      required
                    />
                    <input
                      type="text"
                      value={customReading}
                      onChange={(e) => setCustomReading(e.target.value)}
                      placeholder="Cách đọc"
                      aria-label="Cách đọc"
                      className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={customMeaning}
                      onChange={(e) => setCustomMeaning(e.target.value)}
                      placeholder="Nghĩa tiếng Việt *"
                      aria-label="Nghĩa tiếng Việt"
                      className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm"
                      required
                    />
                    <div className="flex gap-2">
                      <select
                        value={customLevel}
                        onChange={(e) => setCustomLevel(e.target.value as JlptLevel)}
                        aria-label="Cấp độ từ"
                        className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 text-xs font-bold"
                      >
                        {JLPT_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="min-h-[40px] flex-1 rounded-xl bg-[var(--color-brand)] px-3 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)]"
                      >
                        Thêm
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {filteredEntries.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
                  Chưa có từ nào khớp bộ lọc. Bạn có thể bấm lưu từ trong bài đọc, bài học hoặc qua tab Tra từ điển.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {filteredEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-white p-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-[var(--color-sky-dark)]">
                            {entry.level} · {entry.source}
                          </span>
                          <span className="text-[var(--color-ink-muted)]">
                            {entry.srs.state}
                          </span>
                        </div>
                        <p className="font-ja mt-2 text-xl font-bold text-[var(--color-ink)]" lang="ja">
                          {entry.word}
                        </p>
                        <p className="text-xs font-semibold text-[var(--color-sky)]" lang="ja">
                          {entry.reading} {entry.hanViet ? `· ${entry.hanViet}` : ""}
                        </p>
                        <p className="mt-1.5 text-sm font-bold text-[var(--color-ink)]">
                          {entry.meaning}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--color-line)] pt-2.5">
                        <button
                          type="button"
                          onClick={() => playJapaneseSpeech(entry.reading || entry.word, 1.0)}
                          className="rounded-lg border border-[var(--color-line)] px-2.5 py-1 text-xs font-bold text-[var(--color-sky-dark)]"
                        >
                          🔊 Nghe
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(entry.id)}
                          className="rounded-lg px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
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
          <div className="rounded-2xl border border-[var(--color-line)] bg-white p-4 flex flex-col sm:flex-row gap-3">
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
              className="min-h-[44px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold"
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
                className="flex flex-col justify-between rounded-2xl border border-[var(--color-line)] bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-sky-dark)]">
                      {v.level} · {v.hanViet}
                    </span>
                    <button
                      type="button"
                      onClick={() => playJapaneseSpeech(v.audioText, 1.0)}
                      className="text-xs font-bold text-[var(--color-sky)]"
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
                  onClick={() =>
                    void handleSaveEntry({
                      word: v.kanji,
                      reading: v.hiragana,
                      romaji: v.romaji,
                      hanViet: v.hanViet,
                      meaning: v.vietnameseMeaning,
                      level: v.level,
                      source: "Từ điển",
                      example: v.exampleSentence.ja,
                      exampleTranslation: v.exampleSentence.vi,
                    })
                  }
                  className="mt-3 min-h-[38px] w-full rounded-xl border border-[var(--color-sky)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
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
                    className="rounded-2xl border border-[var(--color-line)] bg-white p-4"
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
        <div>
          {!isAuthenticated ? (
            <LoginGateBanner
              title="Đăng nhập để sử dụng bộ thẻ ôn lặp lại ngắt quãng (SRS)"
              nextPath="/notebook"
            />
          ) : !currentSrsCard ? (
            <div className="rounded-2xl border border-[var(--color-line)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
              Sổ từ của bạn chưa có thẻ nào. Hãy lưu từ vựng từ Bài học, Bài đọc hoặc Từ điển để bắt đầu ôn SRS.
            </div>
          ) : (
            <div className="mx-auto max-w-xl space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--color-ink-muted)]">
                <span>Thẻ đến hạn: {dueSrsCards.length}</span>
                <span>
                  Trạng thái: {currentSrsCard.srs.state} · Chuỗi nhớ:{" "}
                  {currentSrsCard.srs.repetitionCount}
                </span>
              </div>

              <div className="rounded-3xl border-2 border-[var(--color-line)] bg-white p-8 text-center shadow-xs space-y-4">
                <p className="font-ja text-4xl font-bold text-[var(--color-ink)]" lang="ja">
                  {currentSrsCard.word}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    playJapaneseSpeech(currentSrsCard.reading || currentSrsCard.word, 1.0)
                  }
                  className="rounded-lg border border-[var(--color-line)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)]"
                >
                  🔊 Nghe phát âm
                </button>

                {srsFlipped ? (
                  <div className="border-t border-[var(--color-line)] pt-4 space-y-2 text-left">
                    <p className="text-sm font-bold text-[var(--color-sky)]" lang="ja">
                      {currentSrsCard.reading}{" "}
                      {currentSrsCard.hanViet ? `(${currentSrsCard.hanViet})` : ""}
                    </p>
                    <p className="text-lg font-extrabold text-[var(--color-brand)]">
                      {currentSrsCard.meaning}
                    </p>
                    {currentSrsCard.example && (
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        {currentSrsCard.example} — {currentSrsCard.exampleTranslation}
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => setSrsFlipped(true)}
                      className="min-h-[42px] rounded-xl bg-[var(--color-sky-soft)] px-5 py-2 text-sm font-bold text-[var(--color-sky-dark)]"
                    >
                      Hiện đáp án
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { rating: "again", label: "Quên", style: "bg-rose-100 text-rose-900" },
                    { rating: "hard", label: "Khó", style: "bg-amber-100 text-amber-900" },
                    { rating: "good", label: "Tốt", style: "bg-sky-100 text-sky-900" },
                    { rating: "easy", label: "Dễ", style: "bg-emerald-100 text-emerald-900" },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.rating}
                    type="button"
                    onClick={() => void handleRateSrs(btn.rating)}
                    className={`min-h-[44px] rounded-xl px-2 py-2 text-xs sm:text-sm font-bold ${btn.style}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
