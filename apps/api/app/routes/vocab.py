"""F3 Vocabulary routes (manual add, CSV/Anki import, filtered listing)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.common import ApiResponse, ok_response
from app.schemas.vocab_srs import (
    VocabCreateRequest,
    VocabEntryPayload,
    VocabImportRequest,
    VocabImportResultPayload,
)
from app.services.vocab_srs_service import VocabSrsService

router = APIRouter(prefix="/api/v1/vocab", tags=["Vocabulary"])


@router.get(
    "",
    summary="Danh sách từ vựng cá nhân kèm bộ lọc tag, level, q, state (F3)",
    response_model=ApiResponse[list[VocabEntryPayload]],
)
def list_vocab(
    tag: str | None = Query(default=None),
    level: str | None = Query(default=None),
    q: str | None = Query(default=None),
    state: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    rows = VocabSrsService(db).list_vocab(
        user, tag=tag, level=level, q=q, state=state
    )
    return ok_response([r.model_dump(by_alias=True) for r in rows])


@router.post(
    "",
    summary="Thêm từ vựng vào sổ từ cá nhân và hàng đợi SRS (F3)",
    response_model=ApiResponse[VocabEntryPayload],
)
def create_vocab(
    body: VocabCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).create_or_get_vocab(user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/import",
    summary="Import danh sách từ vựng hàng loạt từ CSV hoặc Anki TSV (F3)",
    response_model=ApiResponse[VocabImportResultPayload],
)
def import_vocab(
    body: VocabImportRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).import_vocab(user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.delete(
    "/{user_vocab_id}",
    summary="Xóa từ vựng khỏi sổ từ cá nhân và hàng đợi SRS (F3)",
    response_model=ApiResponse[dict[str, str]],
)
def delete_vocab(
    user_vocab_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).delete_vocab(user, user_vocab_id)
    return ok_response(payload)
