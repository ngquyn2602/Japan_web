"""News reading and comprehension quiz routes."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.controllers.news_controller import NewsController
from app.schemas.news import QuizAnswerRequest

router = APIRouter(prefix="/api/v1/news", tags=["News & Reading"])
_controller = NewsController()


@router.get("", summary="Danh sách bài đọc tiếng Nhật")
def list_news(
    level: str | None = Query(None, description="Lọc theo cấp độ JLPT."),
    category: str | None = Query(None, description="Lọc theo chủ đề."),
    q: str | None = Query(None, min_length=1, description="Tìm trong tiêu đề và tóm tắt."),
) -> dict[str, object]:
    return _controller.list_news(level=level, category=category, q=q)


@router.get("/{article_id}", summary="Chi tiết một bài đọc")
def get_news(article_id: str) -> dict[str, object]:
    return _controller.get_news(article_id)


@router.get("/{article_id}/vocabulary", summary="Từ vựng trọng tâm của bài đọc")
def get_article_vocabulary(article_id: str) -> dict[str, object]:
    return _controller.get_vocabulary(article_id)


@router.post("/{article_id}/quiz", summary="Chấm câu hỏi đọc hiểu của bài đọc")
def submit_quiz_answer(article_id: str, answer: QuizAnswerRequest) -> dict[str, object]:
    return _controller.submit_quiz(article_id, answer)
