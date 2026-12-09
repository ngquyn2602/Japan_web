"""Learning attempts, streaks/XP/daily missions, and weak-area analytics routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.learning import AttemptCreateRequest

router = APIRouter(prefix="/api/v1/progress", tags=["Progress & Analytics"])


def _ctrl(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.post("/attempts", summary="Ghi nhận câu trả lời và cập nhật XP/Streak")
def record_attempt(
    body: AttemptCreateRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.record_attempt(user, body)


@router.get("/streak", summary="Trạng thái streak, XP, nhiệm vụ ngày và linh vật Pon")
def get_streak(
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.get_streak(user)


@router.get("/weak-areas", summary="Phân tích điểm yếu theo kỹ năng, ngữ pháp và Hán tự")
def get_weak_areas(
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.get_weak_areas(user)


@router.get("/recommendations", summary="Đề xuất bài học và kỹ năng cần luyện tiếp")
def get_recommendations(
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.get_recommendations(user)
