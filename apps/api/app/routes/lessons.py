"""Free-tier sample lessons vs login-gated curriculum lessons."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_optional_user

router = APIRouter(prefix="/api/v1/lessons", tags=["Lessons & Tiering"])


def _ctrl(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.get("/public", summary="Danh sách bài học mẫu miễn phí (không cần đăng nhập)")
def list_public_lessons(
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.list_public_lessons()


@router.get("/{lesson_id}", summary="Mở bài học (miễn phí cho bài mẫu, yêu cầu đăng nhập cho bài nâng cao)")
def get_lesson(
    lesson_id: str,
    user: User | None = Depends(get_optional_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.get_lesson(lesson_id, user)
