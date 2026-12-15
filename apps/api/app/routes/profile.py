"""Profile and onboarding survey routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.learning import SurveyRequest

router = APIRouter(prefix="/api/v1/profile", tags=["Profile"])


def _ctrl(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.get("", summary="Lấy hồ sơ học viên")
def get_profile(
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.get_profile(user)


@router.post("/survey", summary="Lưu khảo sát mục tiêu và trình độ đầu vào")
def save_survey(
    body: SurveyRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.save_survey(user, body)


@router.get("/export", summary="Xuất toàn bộ dữ liệu học tập cá nhân (F17)")
def export_profile_data(
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.export_user_data(user)


@router.delete("/account", summary="Xóa tài khoản và toàn bộ dữ liệu cá nhân (F17)")
def delete_account(
    response: Response,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.delete_account(user, response)
