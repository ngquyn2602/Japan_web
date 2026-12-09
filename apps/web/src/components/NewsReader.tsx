"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useMemo, useState } from "react";
import type { ArticleVocabulary, JapaneseToken, NewsArticle } from "@/types/article";
import type { JlptLevel } from "@/types";
import { GRAMMAR_LIST, LISTENING_QUIZ_LIST, VOCABULARY_LIST } from "@/data/learningData";

type Section = "read" | "dictionary" | "notebook" | "progress";

const LEVELS: Array<JlptLevel | "ALL"> = ["ALL", "N5", "N4", "N3", "N2", "N1"];
const LEVEL_STORAGE_KEY = "kotoba-level";

const ICONS: Record<string, string> = {
  book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z M4 5.5v16 M8 7h8 M8 11h7",
  dictionary: "M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z M4 4.5v17 M8 7h8 M8 11h5",
  bookmark: "M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z",
  chart: "M4 19V5 M4 19h17 M8 15v-4 M13 15V7 M18 15v-7",
  search: "m20 20-4.5-4.5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  play: "M8 5v14l11-7z",
  pause: "M8 5h3v14H8z M15 5h3v14h-3z",
  volume: "M4 10v4h4l5 4V6l-5 4z M17 9a5 5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12",
  check: "m5 12 4 4L19 6",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  close: "m6 6 12 12M18 6 6 18",
};

function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function readStoredList(key: string): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function JapaneseText({
  tokens,
  showFurigana,
  activeWordId,
  onSelectWord,
}: {
  tokens: JapaneseToken[];
  showFurigana: boolean;
  activeWordId: string | null;
  onSelectWord: (id: string) => void;
}) {
  return (
    <>
      {tokens.map((token, index) => {
        const text = showFurigana && token.reading ? (
          <ruby>
            {token.text}
            <rt>{token.reading}</rt>
          </ruby>
        ) : (
          token.text
        );

        if (!token.vocabularyId) return <span key={`${token.text}-${index}`}>{text}</span>;
        return (
          <button
            key={`${token.text}-${index}`}
            type="button"
            className={`inline-word ${activeWordId === token.vocabularyId ? "is-highlighted" : ""}`}
            onClick={() => onSelectWord(token.vocabularyId!)}
            title="Xem từ này trong danh sách từ vựng"
          >
            {text}
          </button>
        );
      })}
    </>
  );
}

function NavButton({
  name,
  label,
  selected,
  count,
  onClick,
}: {
  name: keyof typeof ICONS;
  label: string;
  selected: boolean;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`side-nav-item ${selected ? "selected" : ""}`}
      aria-current={selected ? "page" : undefined}
      onClick={onClick}
    >
      <Icon name={name} />
      <span>{label}</span>
      {count !== undefined && count > 0 && <span className="nav-count">{count}</span>}
    </button>
  );
}

function VocabularyRow({
  item,
  active,
  saved,
  onSelect,
  onSave,
}: {
  item: ArticleVocabulary;
  active: boolean;
  saved: boolean;
  onSelect: () => void;
  onSave: () => void;
}) {
  return (
    <div className={`vocabulary-row ${active ? "active" : ""}`}>
      <button type="button" className="vocabulary-open" onClick={onSelect}>
        <span className="vocab-word" lang="ja">
          {item.word}
        </span>
        <span className="vocab-reading" lang="ja">
          {item.reading}
        </span>
        <span className="vocab-meaning">{item.meaning}</span>
      </button>
      <button
        type="button"
        className={`tiny-save ${saved ? "saved" : ""}`}
        aria-label={saved ? `Bỏ lưu ${item.word}` : `Lưu ${item.word}`}
        title={saved ? "Bỏ lưu từ" : "Lưu từ vào sổ tay"}
        onClick={onSave}
      >
        <Icon name="bookmark" size={15} />
      </button>
    </div>
  );
}

export function NewsReader({
  articles,
  apiConnected,
}: {
  articles: NewsArticle[];
  apiConnected: boolean;
}) {
  const article = articles[0];
  const [section, setSection] = useState<Section>("read");
  const [activeWordId, setActiveWordId] = useState<string | null>(article.vocabulary[0]?.id ?? null);
  const [savedArticles, setSavedArticles] = useState<string[]>(() =>
    typeof window !== "undefined" ? readStoredList("kotoba-saved-articles") : [],
  );
  const [savedWords, setSavedWords] = useState<string[]>(() =>
    typeof window !== "undefined" ? readStoredList("kotoba-saved-words") : [],
  );
  const [readArticles, setReadArticles] = useState<string[]>(() =>
    typeof window !== "undefined" ? readStoredList("kotoba-read-articles") : [],
  );
  const [showFurigana, setShowFurigana] = useState(true);
  const [showRomaji, setShowRomaji] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [quizResult, setQuizResult] = useState<{ isCorrect: boolean; explanation: string } | null>(null);
  const [toast, setToast] = useState("");
  const [level, setLevel] = useState<JlptLevel | "ALL">(() => {
    if (typeof window === "undefined") return "ALL";
    try {
      const saved = window.localStorage.getItem(LEVEL_STORAGE_KEY);
      if (saved && LEVELS.includes(saved as JlptLevel | "ALL")) return saved as JlptLevel | "ALL";
    } catch {
      // ignore
    }
    return "ALL";
  });
  const [authUser, setAuthUser] = useState<{ email: string; level: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; user?: { email: string; level: string | null } } | null) => {
        if (active && data?.authenticated && data.user) {
          setAuthUser(data.user);
        }
      })
      .catch(() => {
        // Bỏ qua nếu chưa cấu hình hoặc offline
      });
    return () => {
      active = false;
    };
  }, []);

  const selectLevel = (lvl: JlptLevel | "ALL") => {
    setLevel(lvl);
    try {
      window.localStorage.setItem(LEVEL_STORAGE_KEY, lvl);
    } catch {
      // bỏ qua
    }
  };

  const levelArticles = level === "ALL" ? articles : articles.filter((item) => item.level === level);
  const todayArticle = levelArticles[0] ?? null;
  const countForLevel = (list: Array<{ level: string }>) =>
    level === "ALL" ? list.length : list.filter((item) => item.level === level).length;
  const learningPaths = [
    { title: "Từ vựng", desc: "Flashcard Hán-Việt, pitch accent, mẹo nhớ", icon: "🃏", href: `/practice?mode=flashcard&level=${level}`, count: countForLevel(VOCABULARY_LIST) },
    { title: "Ngữ pháp", desc: "Cấu trúc và câu ví dụ theo cấp", icon: "📖", href: `/practice?mode=grammar&level=${level}`, count: countForLevel(GRAMMAR_LIST) },
    { title: "Nghe hiểu", desc: "Nghe và chọn đáp án đúng", icon: "🎧", href: `/practice?mode=listening-quiz&level=${level}`, count: countForLevel(LISTENING_QUIZ_LIST) },
    { title: "Đọc hiểu", desc: "Bài báo tiếng Nhật theo ngữ cảnh", icon: "📰", href: "#top", count: levelArticles.length, current: true },
  ];

  useEffect(() => {
    window.localStorage.setItem("kotoba-saved-articles", JSON.stringify(savedArticles));
  }, [savedArticles]);

  useEffect(() => {
    window.localStorage.setItem("kotoba-saved-words", JSON.stringify(savedWords));
  }, [savedWords]);

  useEffect(() => {
    window.localStorage.setItem("kotoba-read-articles", JSON.stringify(readArticles));
  }, [readArticles]);

  const activeWord = article.vocabulary.find((item) => item.id === activeWordId) ?? article.vocabulary[0];
  const filteredVocabulary = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    if (!query) return article.vocabulary;
    return article.vocabulary.filter((item) =>
      [item.word, item.reading, item.romaji, item.meaning].some((field) =>
        field.toLocaleLowerCase().includes(query),
      ),
    );
  }, [article.vocabulary, searchTerm]);
  const articleSaved = savedArticles.includes(article.id);
  const articleRead = readArticles.includes(article.id);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const toggleArticleSave = () => {
    setSavedArticles((current) =>
      current.includes(article.id) ? current.filter((id) => id !== article.id) : [...current, article.id],
    );
    notify(articleSaved ? "Đã bỏ lưu bài đọc." : "Đã lưu bài đọc vào sổ tay.");
  };

  const toggleWordSave = (id: string) => {
    const isSaved = savedWords.includes(id);
    setSavedWords((current) => (isSaved ? current.filter((wordId) => wordId !== id) : [...current, id]));
    notify(isSaved ? "Đã bỏ từ khỏi sổ tay." : "Đã lưu từ vào sổ tay.");
  };

  const playArticle = () => {
    if (!("speechSynthesis" in window)) {
      notify("Trình duyệt này chưa hỗ trợ đọc văn bản.");
      return;
    }
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const text = article.paragraphs.map((paragraph) => paragraph.tokens.map((token) => token.text).join("")).join("。 ");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    utterance.rate = 0.88;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const submitAnswer = async () => {
    if (selectedAnswer === null) return;
    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
      const response = await fetch(`${apiBase}/api/v1/news/${article.id}/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerIndex: selectedAnswer }),
      });
      if (!response.ok) throw new Error("Không thể gửi câu trả lời.");
      const result = (await response.json()) as { isCorrect: boolean; explanation: string };
      setQuizResult({ isCorrect: result.isCorrect, explanation: result.explanation });
      return;
    } catch {
      if (article.quiz.answerIndex !== undefined) {
        setQuizResult({
          isCorrect: selectedAnswer === article.quiz.answerIndex,
          explanation: article.quiz.explanation ?? "Hãy tìm lại câu trả lời trong bài đọc.",
        });
        return;
      }
      notify("Chưa kết nối được máy chủ để chấm câu trả lời.");
    }
  };

  const markAsRead = () => {
    setReadArticles((current) => (current.includes(article.id) ? current : [...current, article.id]));
    notify("Đã cập nhật tiến độ đọc.");
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      setAuthUser(null);
      notify("Đã đăng xuất khỏi tài khoản Kotoba.");
    } catch {
      notify("Không thể đăng xuất lúc này.");
    }
  };

  const selectSection = (nextSection: Section) => {
    setSection(nextSection);
    setSearchTerm("");
  };

  return (
    <div className="site-frame">
      <header className="topbar">
        <a className="brand" href="#top" onClick={() => selectSection("read")} aria-label="Kotoba News, về trang đọc tin">
          <span className="brand-mark" lang="ja">言</span>
          <span className="brand-copy">
            <strong>KOTOBA <i>NEWS</i></strong>
            <small>ĐỌC TIN · HỌC TIẾNG NHẬT</small>
          </span>
        </a>

        <nav className="top-nav" aria-label="Điều hướng chính">
          <button type="button" className={section === "read" ? "top-link active" : "top-link"} onClick={() => selectSection("read")}>Luyện đọc</button>
          <button type="button" className={section === "dictionary" ? "top-link active" : "top-link"} onClick={() => selectSection("dictionary")}>Từ điển</button>
          <button type="button" className={section === "notebook" ? "top-link active" : "top-link"} onClick={() => selectSection("notebook")}>Sổ tay</button>
          <Link href="/practice" className="top-link">Luyện tập 11 chế độ</Link>
        </nav>

        <div className="top-actions">
          <span className={`api-indicator ${apiConnected ? "online" : "offline"}`} title={apiConnected ? "Đang lấy dữ liệu từ FastAPI" : "Đang dùng dữ liệu mẫu"}>
            <span />{apiConnected ? "API đang chạy" : "Bản xem trước"}
          </span>
          {authUser ? (
            <>
              <button type="button" className="profile-button" onClick={() => selectSection("progress")} aria-label="Xem tiến độ học">
                <span className="profile-avatar">{authUser.email.slice(0, 1).toUpperCase()}</span>
                <span className="profile-name">{authUser.email.split("@")[0]}</span>
              </button>
              <button type="button" className="top-link" onClick={() => void handleLogout()}>
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <button type="button" className="profile-button" onClick={() => selectSection("progress")} aria-label="Xem tiến độ học">
                <span className="profile-avatar">A</span>
                <span className="profile-name">Học viên</span>
              </button>
              <Link href="/login" className="top-link">
                Đăng nhập
              </Link>
            </>
          )}
        </div>
      </header>

      <div className="level-strip" role="group" aria-label="Chọn cấp độ JLPT">
        <span className="level-strip-label">CẤP ĐỘ JLPT</span>
        {LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            className={level === lvl ? "level-chip active" : "level-chip"}
            aria-pressed={level === lvl}
            onClick={() => selectLevel(lvl)}
          >
            {lvl}
          </button>
        ))}
        <span className="level-strip-hint">Lọc bài đọc & lộ trình theo cấp</span>
      </div>

      <div className="workspace" id="top">
        <aside className="left-rail">
          <div className="rail-heading">KHÔNG GIAN HỌC</div>
          <div className="side-navigation">
            <NavButton name="book" label="Luyện đọc" selected={section === "read"} onClick={() => selectSection("read")} />
            <NavButton name="dictionary" label="Từ điển bài đọc" selected={section === "dictionary"} count={article.vocabulary.length} onClick={() => selectSection("dictionary")} />
            <NavButton name="bookmark" label="Sổ tay của tôi" selected={section === "notebook"} count={savedWords.length + savedArticles.length} onClick={() => selectSection("notebook")} />
            <NavButton name="chart" label="Tiến độ học" selected={section === "progress"} onClick={() => selectSection("progress")} />
          </div>

          <div className="rail-section-title">
            <span>BÀI ĐỌC HÔM NAY{level !== "ALL" ? ` · ${level}` : ""}</span>
            <span className="rail-dot" />
          </div>
          {todayArticle ? (
            <button type="button" className="today-article" onClick={() => selectSection("read")}>
              <span className="today-tag">{todayArticle.level} · {todayArticle.readMinutes} PHÚT</span>
              <span className="today-title" lang="ja">{todayArticle.title}</span>
              <span className="today-summary">{todayArticle.summary}</span>
              <span className="today-open">Mở bài đọc <Icon name="arrow" size={15} /></span>
            </button>
          ) : (
            <div className="today-empty">
              Chưa có bài đọc cấp {level} — đang biên soạn. Chọn <strong>Tất cả</strong> để xem bài hiện có.
            </div>
          )}

          <div className="rail-footer-card">
            <span className="mini-label">MỤC TIÊU HÔM NAY</span>
            <strong>{articleRead ? "Hoàn thành rồi!" : "Một bài đọc mới"}</strong>
            <span className="goal-track"><span style={{ width: articleRead ? "100%" : "18%" }} /></span>
            <small>{articleRead ? "1 / 1 bài" : "0 / 1 bài"} đã đọc</small>
          </div>
        </aside>

        <main className="main-content">
          {section === "read" && (
            <>
              <section className="path-grid" aria-label="Lộ trình học theo cấp độ">
                {learningPaths.map((path) =>
                  path.current ? (
                    <button key={path.title} type="button" className="path-card" onClick={() => selectSection("read")}>
                      <span className="path-icon">{path.icon}</span>
                      <span className="path-body"><strong>{path.title}</strong><small>{path.desc}</small></span>
                      <span className="path-count">{path.count} bài</span>
                    </button>
                  ) : (
                    <Link key={path.title} href={path.href as Route} className="path-card">
                      <span className="path-icon">{path.icon}</span>
                      <span className="path-body"><strong>{path.title}</strong><small>{path.desc}</small></span>
                      <span className="path-count">{path.count} mục</span>
                    </Link>
                  ),
                )}
              </section>

              <div className="breadcrumb"><span>Kho bài đọc</span><span className="breadcrumb-slash">/</span><span>{article.category}</span><span className="breadcrumb-slash">/</span><strong>{article.level}</strong></div>

              <article className="article-card">
                <div className="article-eyebrow">
                  <span className="category-pill">{article.category}</span>
                  <span className="level-pill">JLPT {article.level}</span>
                  <span className="read-time"><span className="read-time-mark">◷</span>{article.readMinutes} phút đọc</span>
                </div>
                <h1 className="article-title" lang="ja">{article.title}</h1>
                <div className="title-reading" lang="ja">{article.titleReading}</div>
                <p className="article-summary">{article.summary}</p>

                <div className="article-byline">
                  <div className="publisher-mark">K</div>
                  <div className="byline-copy"><strong>Biên tập Kotoba</strong><span>{article.displayDate} · Nguồn: {article.sourceName}</span></div>
                  <div className="byline-actions">
                    <button type="button" className={`icon-action ${articleSaved ? "active" : ""}`} onClick={toggleArticleSave} aria-label={articleSaved ? "Bỏ lưu bài" : "Lưu bài"} title={articleSaved ? "Bỏ lưu bài" : "Lưu bài đọc"}><Icon name="bookmark" size={17} /></button>
                    <button type="button" className="listen-button" onClick={playArticle}><Icon name={speaking ? "pause" : "volume"} size={16} />{speaking ? "Dừng nghe" : "Nghe bài"}</button>
                  </div>
                </div>

                <div className="story-art" aria-label={article.heroCaption}>
                  <div className="art-grid" />
                  <div className="art-copy"><span>{article.heroKicker}</span><strong>記録の<br />その先へ。</strong><small>{article.heroCaption}</small></div>
                  <div className="art-stamp" lang="ja"><span>今</span><span>日</span><span>の</span><span>話</span></div>
                  <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
                  <div className="art-caption">KOTOBA EDITION <span>01 — 01</span></div>
                </div>

                <div className="reader-toolbar">
                  <div><span className="toolbar-title">CHẾ ĐỘ ĐỌC</span><span className="toolbar-subtitle">Tùy chỉnh để học theo cách của bạn</span></div>
                  <div className="reader-toggles">
                    <button type="button" className={showFurigana ? "toggle-chip on" : "toggle-chip"} onClick={() => setShowFurigana((value) => !value)}><span className="toggle-ja">あ</span>Furigana</button>
                    <button type="button" className={showRomaji ? "toggle-chip on" : "toggle-chip"} onClick={() => setShowRomaji((value) => !value)}><span className="toggle-latin">A</span>Romaji</button>
                    <button type="button" className={showTranslation ? "toggle-chip on" : "toggle-chip"} onClick={() => setShowTranslation((value) => !value)}><span className="toggle-translate">文</span>Dịch</button>
                  </div>
                </div>

                <div className="article-body">
                  {article.paragraphs.map((paragraph, index) => (
                    <section className="reading-paragraph" key={`${article.id}-${index}`}>
                      <span className="paragraph-number">0{index + 1}</span>
                      <div className="paragraph-copy">
                        <p className="japanese-copy" lang="ja">
                          <JapaneseText tokens={paragraph.tokens} showFurigana={showFurigana} activeWordId={activeWordId} onSelectWord={setActiveWordId} />
                        </p>
                        {showRomaji && <p className="romaji-copy">{paragraph.romaji}</p>}
                        {showTranslation && <p className="translation-copy">{paragraph.translation}</p>}
                      </div>
                    </section>
                  ))}
                </div>

                <div className="reading-complete">
                  <div className="complete-icon"><Icon name="check" size={17} /></div>
                  <div><strong>{articleRead ? "Bạn đã hoàn thành bài đọc này" : "Bạn đã đọc đến cuối bài"}</strong><span>Lưu tiến độ để tiếp tục luyện tập vào lần sau.</span></div>
                  <button type="button" className={articleRead ? "complete-button done" : "complete-button"} onClick={markAsRead}>{articleRead ? "Đã hoàn thành" : "Đánh dấu đã đọc"}</button>
                </div>

                <section className="quiz-card">
                  <div className="quiz-topline"><span className="quiz-icon">問</span><span>KIỂM TRA ĐỌC HIỂU</span><span className="quiz-progress">Câu 1 / 1</span></div>
                  <h2>{article.quiz.question}</h2>
                  <div className="answer-list">
                    {article.quiz.options.map((option, index) => {
                      const isChosen = selectedAnswer === index;
                      const isCorrect = quizResult?.isCorrect && isChosen;
                      const isWrong = quizResult && isChosen && !quizResult.isCorrect;
                      return (
                        <button
                          type="button"
                          key={option}
                          className={`answer-option ${isChosen ? "chosen" : ""} ${isCorrect ? "correct" : ""} ${isWrong ? "wrong" : ""}`}
                          onClick={() => { setSelectedAnswer(index); setQuizResult(null); }}
                        >
                          <span className="answer-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span>
                        </button>
                      );
                    })}
                  </div>
                  {quizResult && <div className={quizResult.isCorrect ? "quiz-feedback success" : "quiz-feedback retry"}><strong>{quizResult.isCorrect ? "Chính xác!" : "Chưa đúng, hãy xem lại bài."}</strong><span>{quizResult.explanation}</span></div>}
                  <div className="quiz-footer"><span>Đọc kỹ nội dung rồi chọn một đáp án.</span><button type="button" className="submit-answer" disabled={selectedAnswer === null} onClick={submitAnswer}>Kiểm tra đáp án <Icon name="arrow" size={16} /></button></div>
                </section>

                <div className="source-note"><span className="source-note-icon">i</span><p>Bài đọc này được biên soạn để luyện ngôn ngữ. <a href={article.sourceUrl} target="_blank" rel="noreferrer">Xem nội dung gốc tại {article.sourceName}<Icon name="arrow" size={13} /></a></p></div>
              </article>
            </>
          )}

          {section === "dictionary" && (
            <section className="section-card">
              <div className="section-heading"><div><span className="section-kicker">TRA CỨU THEO NGỮ CẢNH</span><h1>Từ vựng bài đọc</h1><p>Những từ quan trọng trong bài “{article.title}”.</p></div><span className="section-count">{article.vocabulary.length} TỪ</span></div>
              <label className="dictionary-search"><Icon name="search" size={18} /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Tìm kanji, cách đọc hoặc nghĩa tiếng Việt" /></label>
              <div className="dictionary-list">
                {filteredVocabulary.map((item) => <VocabularyRow key={item.id} item={item} active={activeWordId === item.id} saved={savedWords.includes(item.id)} onSelect={() => setActiveWordId(item.id)} onSave={() => toggleWordSave(item.id)} />)}
                {filteredVocabulary.length === 0 && <div className="empty-state">Không tìm thấy từ phù hợp. Thử tìm bằng kanji hoặc nghĩa tiếng Việt.</div>}
              </div>
            </section>
          )}

          {section === "notebook" && (
            <section className="section-card">
              <div className="section-heading"><div><span className="section-kicker">ÔN LẠI BẤT CỨ LÚC NÀO</span><h1>Sổ tay của tôi</h1><p>Các bài đọc và từ vựng bạn đã lưu trên thiết bị này.</p></div><span className="section-count">{savedArticles.length + savedWords.length} MỤC</span></div>
              {articleSaved && <button type="button" className="saved-article-card" onClick={() => setSection("read")}><span className="category-pill">{article.category} · {article.level}</span><strong lang="ja">{article.title}</strong><span>{article.summary}</span><span className="today-open">Mở bài đọc <Icon name="arrow" size={15} /></span></button>}
              {savedWords.length > 0 && <div className="dictionary-list notebook-words"><h2>Từ đã lưu</h2>{article.vocabulary.filter((item) => savedWords.includes(item.id)).map((item) => <VocabularyRow key={item.id} item={item} active={activeWordId === item.id} saved onSelect={() => setActiveWordId(item.id)} onSave={() => toggleWordSave(item.id)} />)}</div>}
              {!articleSaved && savedWords.length === 0 && <div className="empty-state large"><span className="empty-bookmark"><Icon name="bookmark" size={23} /></span><strong>Sổ tay đang trống</strong><span>Lưu bài đọc hoặc từ vựng để chúng xuất hiện ở đây.</span><button type="button" className="text-link-button" onClick={() => setSection("read")}>Quay lại bài đọc <Icon name="arrow" size={15} /></button></div>}
            </section>
          )}

          {section === "progress" && (
            <section className="section-card progress-page">
              <div className="section-heading"><div><span className="section-kicker">BẠN ĐANG TIẾN BỘ</span><h1>Tiến độ học</h1><p>Một chút tiếng Nhật mỗi ngày sẽ tạo nên khác biệt.</p></div><span className="progress-spark">✳</span></div>
              <div className="stats-grid"><div className="stat-tile"><span>BÀI ĐỌC HOÀN THÀNH</span><strong>{readArticles.length}<small> / {articles.length}</small></strong><div className="stat-track"><i style={{ width: `${readArticles.length ? 100 : 0}%` }} /></div></div><div className="stat-tile"><span>TỪ VỰNG ĐÃ LƯU</span><strong>{savedWords.length}<small> từ</small></strong><p>Thêm từ mới từ phần tra cứu.</p></div><div className="stat-tile"><span>BÀI ĐỌC ĐÃ LƯU</span><strong>{savedArticles.length}<small> bài</small></strong><p>Trở lại những bài bạn quan tâm.</p></div></div>
              <div className="next-step"><span className="next-step-icon">日</span><div><strong>Tiếp tục với bài đọc hôm nay</strong><span>{article.title} · {article.level} · {article.readMinutes} phút</span></div><button type="button" className="submit-answer" onClick={() => setSection("read")}>Mở bài <Icon name="arrow" size={15} /></button></div>
            </section>
          )}
        </main>

        <aside className="right-rail">
          <section className="vocab-card">
            <div className="right-card-heading"><div><span className="mini-label">TỪ VỰNG TRỌNG TÂM</span><strong>Học từ trong bài</strong></div><button type="button" className="round-action" onClick={() => selectSection("dictionary")} aria-label="Mở toàn bộ từ vựng"><Icon name="arrow" size={15} /></button></div>
            <div className="vocabulary-list">
              {article.vocabulary.slice(0, 5).map((item) => <VocabularyRow key={item.id} item={item} active={activeWordId === item.id} saved={savedWords.includes(item.id)} onSelect={() => setActiveWordId(item.id)} onSave={() => toggleWordSave(item.id)} />)}
            </div>
            <button type="button" className="all-words-button" onClick={() => selectSection("dictionary")}>Xem toàn bộ {article.vocabulary.length} từ <Icon name="arrow" size={15} /></button>
          </section>

          {activeWord && <section className="word-detail-card">
            <div className="detail-topline"><span>ĐANG XEM TỪ</span><span className="detail-level">{activeWord.level}</span></div>
            <div className="detail-word" lang="ja">{activeWord.word}</div>
            <div className="detail-reading" lang="ja">{activeWord.reading}<span>{activeWord.romaji}</span></div>
            <strong className="detail-meaning">{activeWord.meaning}</strong>
            <span className="part-of-speech">{activeWord.partOfSpeech}</span>
            <div className="detail-example"><p lang="ja">{activeWord.example}</p><span>{activeWord.exampleTranslation}</span></div>
            <button type="button" className={savedWords.includes(activeWord.id) ? "detail-save saved" : "detail-save"} onClick={() => toggleWordSave(activeWord.id)}><Icon name="bookmark" size={15} />{savedWords.includes(activeWord.id) ? "Đã lưu vào sổ tay" : "Lưu từ này"}</button>
          </section>}

          <section className="source-card"><span className="mini-label">NGUỒN BÀI ĐỌC</span><strong>{article.sourceName}</strong><span>{article.displayDate} · {article.category}</span><a href={article.sourceUrl} target="_blank" rel="noreferrer">Mở trang nguồn <Icon name="arrow" size={14} /></a></section>
          <div className="right-rail-note"><span>ことば</span><p>Đọc một bài. Hiểu thêm một thế giới.</p></div>
        </aside>
      </div>

      <footer className="site-footer"><span>言葉から、世界を読む。</span><span>© 2026 KOTOBA NEWS · BÀI HỌC TIẾNG NHẬT</span><button type="button" onClick={() => selectSection("progress")}>Tiến độ học <Icon name="arrow" size={13} /></button></footer>
      {toast && <div role="status" className="toast-message"><span className="toast-check"><Icon name="check" size={15} /></span>{toast}</div>}
    </div>
  );
}
