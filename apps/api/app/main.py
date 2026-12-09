"""FastAPI service for the Kotoba News Japanese reading experience."""

import json
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class HealthResponse(ApiModel):
    status: str
    app: str
    version: str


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


app = FastAPI(
    title="Kotoba News API",
    description="Bài đọc tiếng Nhật, từ vựng theo ngữ cảnh và câu hỏi kiểm tra đọc hiểu.",
    version="1.0.0",
)

cors_origins_raw = "http://localhost:3001,http://127.0.0.1:3001"
cors_origins = [origin.strip() for origin in cors_origins_raw.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

CONTENT_PATH = Path(__file__).resolve().parents[3] / "packages" / "content" / "news.json"
_seed_articles = json.loads(CONTENT_PATH.read_text(encoding="utf-8"))
ARTICLES = {
    article.id: article for article in (NewsArticleSeed.model_validate(item) for item in _seed_articles)
}


def _public_article(article: NewsArticleSeed) -> NewsArticle:
    fields = article.model_dump(exclude={"quiz"}, by_alias=True)
    return NewsArticle.model_validate(
        {
            **fields,
            "quiz": {
                "question": article.quiz.question,
                "options": article.quiz.options,
            },
        }
    )


def _find_article(article_id: str) -> NewsArticleSeed:
    article = ARTICLES.get(article_id)
    if article is None:
        raise HTTPException(status_code=404, detail="Bài đọc không tồn tại.")
    return article


@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health_check() -> HealthResponse:
    return HealthResponse(status="ok", app="kotoba-news-api", version="1.0.0")


@app.get("/api/v1/news", response_model=list[NewsArticle], tags=["News"])
async def list_news(
    level: str | None = Query(None, description="Lọc theo cấp độ JLPT."),
    category: str | None = Query(None, description="Lọc theo chủ đề."),
    q: str | None = Query(None, min_length=1, description="Tìm trong tiêu đề và tóm tắt."),
) -> list[NewsArticle]:
    articles = list(ARTICLES.values())
    if level:
        articles = [article for article in articles if article.level.casefold() == level.casefold()]
    if category:
        articles = [article for article in articles if article.category.casefold() == category.casefold()]
    if q:
        needle = q.casefold()
        articles = [
            article
            for article in articles
            if needle in article.title.casefold() or needle in article.summary.casefold()
        ]
    return [_public_article(article) for article in articles]


@app.get("/api/v1/news/{article_id}", response_model=NewsArticle, tags=["News"])
async def get_news(article_id: str) -> NewsArticle:
    return _public_article(_find_article(article_id))


@app.get(
    "/api/v1/news/{article_id}/vocabulary",
    response_model=list[VocabularyItem],
    tags=["Learning"],
)
async def get_article_vocabulary(article_id: str) -> list[VocabularyItem]:
    return _find_article(article_id).vocabulary


@app.post(
    "/api/v1/news/{article_id}/quiz",
    response_model=QuizAnswerResult,
    tags=["Learning"],
)
async def submit_quiz_answer(article_id: str, answer: QuizAnswerRequest) -> QuizAnswerResult:
    article = _find_article(article_id)
    if answer.answer_index >= len(article.quiz.options):
        raise HTTPException(status_code=422, detail="Lựa chọn không hợp lệ.")
    return QuizAnswerResult(
        is_correct=answer.answer_index == article.quiz.answer_index,
        explanation=article.quiz.explanation,
    )
