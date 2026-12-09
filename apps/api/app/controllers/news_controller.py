"""News controller formatting article and quiz responses."""

from __future__ import annotations

from app.schemas.common import ok_response
from app.schemas.news import QuizAnswerRequest
from app.services.news_service import NewsService


class NewsController:
    """Controller for Kotoba News endpoints."""

    def __init__(self, service: NewsService | None = None) -> None:
        self.service = service or NewsService()

    def list_news(
        self, *, level: str | None, category: str | None, q: str | None
    ) -> dict[str, object]:
        articles = self.service.list_articles(level=level, category=category, query=q)
        return ok_response([item.model_dump(by_alias=True) for item in articles])

    def get_news(self, article_id: str) -> dict[str, object]:
        article = self.service.get_article(article_id)
        return ok_response(article.model_dump(by_alias=True))

    def get_vocabulary(self, article_id: str) -> dict[str, object]:
        vocab = self.service.get_vocabulary(article_id)
        return ok_response([item.model_dump(by_alias=True) for item in vocab])

    def submit_quiz(self, article_id: str, body: QuizAnswerRequest) -> dict[str, object]:
        result = self.service.grade_quiz(article_id, body.answer_index)
        return ok_response(result.model_dump(by_alias=True))
