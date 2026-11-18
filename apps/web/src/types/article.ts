export interface JapaneseToken {
  text: string;
  reading?: string;
  vocabularyId?: string;
}

export interface ArticleParagraph {
  tokens: JapaneseToken[];
  romaji: string;
  translation: string;
}

export interface ArticleVocabulary {
  id: string;
  word: string;
  reading: string;
  romaji: string;
  meaning: string;
  partOfSpeech: string;
  level: string;
  example: string;
  exampleTranslation: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex?: number;
  explanation?: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  titleReading: string;
  category: string;
  level: string;
  readMinutes: number;
  displayDate: string;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  heroKicker: string;
  heroCaption: string;
  paragraphs: ArticleParagraph[];
  vocabulary: ArticleVocabulary[];
  quiz: QuizQuestion;
}
