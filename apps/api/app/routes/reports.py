"""Error reporting routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user, require_admin_user
from app.schemas.learning import ErrorReportCreateRequest, ErrorReportStatusUpdate

router = APIRouter(prefix="/api/v1/reports", tags=["Error Reports"])


def _ctrl(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.post("", summary="Báo lỗi câu hỏi hoặc bản dịch")
def submit_report(
    body: ErrorReportCreateRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.submit_report(user, body)


@router.get("", summary="Danh sách báo lỗi (Quản trị viên)")
def list_reports(
    status: str | None = Query(default=None),
    _admin: User = Depends(require_admin_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.list_reports(status)


@router.patch("/{report_id}", summary="Cập nhật trạng thái xử lý báo lỗi (Quản trị viên)")
def update_report_status(
    report_id: str,
    body: ErrorReportStatusUpdate,
    _admin: User = Depends(require_admin_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.update_report(report_id, body)
