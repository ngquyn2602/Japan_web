"""News article and reading quiz schemas."""

from __future__ import annotations

from pydantic import Field

from app.schemas.common import ApiModel


class HealthPayload(ApiModel):
    status: str
    app: str
    version: str
    db: str


class JapaneseToken(ApiModel):
    text: str
    reading: str | None = None
    vocabulary_id: str | None = None


class ArticleParagraph(ApiModel):
    tokens: list[JapaneseToken]
    romaji: str
    translation: str


class VocabularyItem(ApiModel):
    id: str
    word: str
    reading: str
    romaji: str
    meaning: str
    part_of_speech: str
    level: str
    example: str
    example_translation: str


class QuizQuestion(ApiModel):
    question: str
    options: list[str]


class QuizSeed(QuizQuestion):
    answer_index: int
    explanation: str


class NewsArticleFields(ApiModel):
    id: str
    title: str
    title_reading: str
    category: str
    level: str
    read_minutes: int
    display_date: str
    source_name: str
    source_url: str
    summary: str
    hero_kicker: str
    hero_caption: str
    paragraphs: list[ArticleParagraph]
    vocabulary: list[VocabularyItem]


class NewsArticleSeed(NewsArticleFields):
    quiz: QuizSeed


class NewsArticle(NewsArticleFields):
    quiz: QuizQuestion


class QuizAnswerRequest(ApiModel):
    answer_index: int = Field(ge=0)


class QuizAnswerResult(ApiModel):
    is_correct: bool
    explanation: str
