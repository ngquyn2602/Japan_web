"""Personal vocabulary notebook routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.learning import NotebookWordCreateRequest, NotebookWordPatchRequest

router = APIRouter(prefix="/api/v1/notebook", tags=["Notebook"])


def _ctrl(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LearningController:
    return LearningController(db=db, settings=settings)


@router.get("", summary="Danh sách từ vựng trong Sổ tay cá nhân")
def list_notebook(
    is_known: bool | None = Query(default=None),
    needs_attention: bool | None = Query(default=None),
    level: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.list_notebook(
        user, is_known=is_known, needs_attention=needs_attention, level=level
    )


@router.post("", summary="Thêm từ vựng vào Sổ tay cá nhân")
def add_notebook_word(
    body: NotebookWordCreateRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.add_notebook_word(user, body)


@router.patch("/{word_id}", summary="Cập nhật cờ đã thuộc / cần chú ý hoặc ghi chú")
def update_notebook_word(
    word_id: str,
    body: NotebookWordPatchRequest,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.update_notebook_word(user, word_id, body)


@router.delete("/{word_id}", summary="Xóa từ vựng khỏi Sổ tay")
def delete_notebook_word(
    word_id: str,
    user: User = Depends(get_current_user),
    ctrl: LearningController = Depends(_ctrl),
) -> dict[str, object]:
    return ctrl.delete_notebook_word(user, word_id)
