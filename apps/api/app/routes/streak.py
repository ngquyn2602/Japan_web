"""F1 Streak and idempotent Activity Events routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.common import ApiResponse, ok_response
from app.schemas.streak import (
    ActivityEventRequest,
    ActivityEventResultPayload,
    StreakSummaryPayload,
)
from app.services.streak_service import StreakService

router = APIRouter(prefix="/api/v1", tags=["Streaks & Activity"])


@router.get(
    "/streak",
    summary="Trạng thái chuỗi ngày, thẻ đóng băng và hoạt động hôm nay (F1)",
    response_model=ApiResponse[StreakSummaryPayload],
)
def get_streak(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = StreakService(db).get_streak(user)
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/activity/events",
    summary="Ghi nhận sự kiện học tập idempotent theo clientEventId và tính chuỗi (F1)",
    response_model=ApiResponse[ActivityEventResultPayload],
)
def record_activity_event(
    body: ActivityEventRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = StreakService(db).record_activity_event(user, body)
    return ok_response(payload.model_dump(by_alias=True))
