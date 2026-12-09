"""News reading and comprehension quiz service."""

from __future__ import annotations

from app.core.errors import AppError, NotFoundError
from app.repositories.news_repo import NewsRepository
from app.schemas.news import (
    NewsArticle,
    NewsArticleSeed,
    QuizAnswerResult,
    VocabularyItem,
)


class NewsService:
    """Business logic for Kotoba News articles and quizzes."""

    def __init__(self, repo: NewsRepository | None = None) -> None:
        self.repo = repo or NewsRepository()

    @staticmethod
    def _to_public(article: NewsArticleSeed) -> NewsArticle:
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

    def _find_or_raise(self, article_id: str) -> NewsArticleSeed:
        article = self.repo.get_by_id(article_id)
        if article is None:
            raise NotFoundError("Bài đọc không tồn tại.")
        return article

    def list_articles(
        self,
        *,
        level: str | None = None,
        category: str | None = None,
        query: str | None = None,
    ) -> list[NewsArticle]:
        articles = self.repo.list_all()
        if level:
            articles = [a for a in articles if a.level.casefold() == level.casefold()]
        if category:
            articles = [a for a in articles if a.category.casefold() == category.casefold()]
        if query:
            needle = query.casefold()
            articles = [
                a
                for a in articles
                if needle in a.title.casefold() or needle in a.summary.casefold()
            ]
        return [self._to_public(a) for a in articles]

    def get_article(self, article_id: str) -> NewsArticle:
        return self._to_public(self._find_or_raise(article_id))

    def get_vocabulary(self, article_id: str) -> list[VocabularyItem]:
        return self._find_or_raise(article_id).vocabulary

    def grade_quiz(self, article_id: str, answer_index: int) -> QuizAnswerResult:
        article = self._find_or_raise(article_id)
        if answer_index >= len(article.quiz.options):
            raise AppError(
                "Lựa chọn đáp án vượt quá số lượng phương án của câu hỏi.",
                status_code=422,
                code="INVALID_ANSWER_INDEX",
            )
        return QuizAnswerResult(
            is_correct=answer_index == article.quiz.answer_index,
            explanation=article.quiz.explanation,
        )
