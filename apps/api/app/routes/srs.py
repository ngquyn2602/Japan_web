"""Spaced repetition (SM-2) routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.learning import SrsCardCreateRequest, SrsReviewRequest

router = APIRouter(prefix="/api/v1/srs", tags=["Spaced Repetition"])


def _ctrl(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.get("/due", summary="Danh sách thẻ đến hạn ôn tập hôm nay")
def get_due_cards(
    limit: int = Query(default=50, ge=1, le=200),
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.list_due_cards(user, limit)


@router.post("/cards", summary="Thêm hoặc lấy thẻ SRS cho tài khoản")
def create_card(
    body: SrsCardCreateRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.create_srs_card(user, body)


@router.post("/review", summary="Chấm thẻ SRS theo thuật toán SM-2")
def review_card(
    body: SrsReviewRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.review_srs_card(user, body)
