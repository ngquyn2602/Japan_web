export type JlptLevel = "N5" | "N4" | "N3" | "N2" | "N1";

export interface VocabularyItem {
  id: string;
  kanji: string;
  hiragana: string;
  furiganaHtml: string;
  romaji: string;
  hanViet: string; // Âm Hán Việt rất quan trọng cho người Việt
  vietnameseMeaning: string;
  level: JlptLevel;
  partOfSpeech: string;
  exampleSentence: {
    ja: string;
    furiganaHtml: string;
    vi: string;
  };
  audioText: string;
  pitchAccent?: string; // Ví dụ: ⓪, ①
  mnemonic?: string; // Mẹo nhớ dành cho người Việt
}

export interface GrammarItem {
  id: string;
  title: string;
  formula: string;
  level: JlptLevel;
  meaning: string;
  explanation: string;
  caution?: string;
  examples: Array<{
    ja: string;
    furiganaHtml: string;
    vi: string;
  }>;
}

export interface ListeningQuizItem {
  id: string;
  level: JlptLevel;
  audioPrompt: string; // text to speak or prompt
  questionJa: string;
  furiganaHtml: string;
  questionVi: string;
  options: Array<{
    id: string;
    text: string;
    isCorrect: boolean;
  }>;
  explanation: string;
}

export interface ClozeItem {
  id: string;
  level: JlptLevel;
  sentencePre: string;
  sentencePost: string;
  fullJa: string;
  fullFuriganaHtml: string;
  translationVi: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface SentenceBuilderItem {
  id: string;
  level: JlptLevel;
  vietnameseMeaning: string;
  correctSentence: string;
  tokens: string[]; // Các mảnh từ xáo trộn
  explanation: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  speakerAvatar: string;
  ja: string;
  furiganaHtml: string;
  vi: string;
  startTimeSec: number;
  durationSec: number;
}

export interface DialogueItem {
  id: string;
  title: string;
  scenario: string;
  level: JlptLevel;
  lines: DialogueLine[];
}

export interface ShadowingItem {
  id: string;
  title: string;
  level: JlptLevel;
  topic: string;
  speedModifier: number;
  lines: Array<{
    id: string;
    ja: string;
    furiganaHtml: string;
    moraBreakdown: string[]; // ['ko', 'n', 'ni', 'chi', 'wa']
    vi: string;
    targetDurationSec: number;
  }>;
}

export interface RoleplayItem {
  id: string;
  title: string;
  context: string;
  level: JlptLevel;
  partnerPromptJa: string;
  partnerPromptFurigana: string;
  partnerPromptVi: string;
  options: Array<{
    id: string;
    ja: string;
    furiganaHtml: string;
    vi: string;
    formality: "Lịch sự (Polite)" | "Thân mật (Casual)" | "Kính ngữ (Keigo)";
    isBestChoice: boolean;
    feedback: string;
  }>;
}

export interface SrsProgress {
  itemId: string;
  itemType: "vocab" | "grammar";
  repetitionCount: number;
  easeFactor: number;
  intervalDays: number;
  nextReviewDate: string; // ISO
  lastReviewedDate?: string;
  state: "new" | "learning" | "review" | "mastered";
  mistakeCount: number;
}

export interface UserStats {
  xp: number;
  streakDays: number;
  todayReviewsCount: number;
  totalMasteredWords: number;
  pronunciationAverageScore: number;
  studiedDates: string[]; // YYYY-MM-DD
}

export interface GrammarQuizItem {
  id: string;
  level: JlptLevel;
  prompt: string;
  furiganaHtml: string;
  translationVi: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface DictationItem {
  id: string;
  level: JlptLevel;
  audioText: string;
  expectedJa: string;
  expectedHiragana: string;
  furiganaHtml: string;
  translationVi: string;
  hint: string;
}

export type LearningMode =
  | "vocab-flashcard"
  | "vocab-meaning"
  | "kanji-recognition"
  | "kanji-reading"
  | "grammar-quiz"
  | "grammar-cloze"
  | "sentence-builder"
  | "timed-reading"
  | "listening-quiz"
  | "dictation"
  | "shadowing"
  | "flashcard"
  | "grammar"
  | "cloze"
  | "transcript"
  | "read-aloud"
  | "roleplay"
  | "srs"
  | "dashboard";
