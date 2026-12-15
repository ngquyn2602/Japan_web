"""Spaced repetition (SM-2) routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers.learning_controller import LearningController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.common import ApiResponse, ok_response
from app.schemas.learning import SrsCardCreateRequest, SrsReviewRequest
from app.schemas.vocab_srs import (
    ReviewBatchRequest,
    ReviewBatchResultPayload,
    SrsLimitsPayload,
    SrsLimitsUpdateRequest,
    SrsQueuePayload,
    VocabEntryPayload,
)
from app.services.vocab_srs_service import VocabSrsService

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


@router.get(
    "/queue",
    summary="Hàng đợi ôn tập SRS hôm nay: thẻ đến hạn trước, thẻ mới sau (F3)",
    response_model=ApiResponse[SrsQueuePayload],
)
def get_srs_queue(
    new_limit: int | None = Query(default=None, ge=0, le=200),
    review_limit: int | None = Query(default=None, ge=1, le=500),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).get_queue(
        user, new_limit=new_limit, review_limit=review_limit
    )
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/reviews",
    summary="Gửi theo lô kết quả ôn SRS (idempotent theo clientEventId, tự tích hợp F1) (F3)",
    response_model=ApiResponse[ReviewBatchResultPayload],
)
def submit_srs_reviews(
    body: ReviewBatchRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).submit_reviews_batch(user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/reviews/undo",
    summary="Hoàn tác lượt chấm SRS gần nhất (F3)",
    response_model=ApiResponse[VocabEntryPayload],
)
def undo_last_review(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).undo_last_review(user)
    return ok_response(payload.model_dump(by_alias=True))


@router.patch(
    "/limits",
    summary="Cập nhật giới hạn thẻ mới / thẻ ôn mỗi ngày (F3)",
    response_model=ApiResponse[SrsLimitsPayload],
)
def update_srs_limits(
    body: SrsLimitsUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = VocabSrsService(db).update_limits(
        user,
        daily_new_limit=body.daily_new_limit,
        daily_review_limit=body.daily_review_limit,
    )
    return ok_response(payload.model_dump(by_alias=True))
