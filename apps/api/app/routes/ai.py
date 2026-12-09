"""Isolated AI endpoints (cached, rate-limited, always marked unreviewed)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.learning import AiExplainAnswerRequest, AiQuestionDraftRequest

router = APIRouter(prefix="/api/v1/ai", tags=["AI Assistant"])


def get_ai_controller(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.post("/question-draft", summary="Sinh bản nháp câu hỏi (chưa kiểm duyệt)")
def generate_question_draft(
    body: AiQuestionDraftRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(get_ai_controller),
) -> dict[str, object]:
    return ctrl.generate_ai_draft(user, body)


@router.post("/explain-answer", summary="Giải thích đáp án bằng tiếng Việt")
def explain_answer(
    body: AiExplainAnswerRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(get_ai_controller),
) -> dict[str, object]:
    return ctrl.explain_ai_answer(user, body)


@router.post("/recommend-practice", summary="Gợi ý bài luyện tiếp theo dựa trên điểm yếu")
def recommend_practice(
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(get_ai_controller),
) -> dict[str, object]:
    return ctrl.recommend_ai_practice(user)
