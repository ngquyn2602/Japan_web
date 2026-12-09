"""Health check route."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.schemas.common import ok_response
from app.schemas.news import HealthPayload

router = APIRouter(tags=["System"])


@router.get("/health", summary="Kiểm tra trạng thái API và kết nối CSDL")
def health_check(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    db_status = "ok"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    payload = HealthPayload(
        status="ok" if db_status == "ok" else "degraded",
        app=settings.app_name,
        version=settings.app_version,
        db=db_status,
    )
    return ok_response(payload.model_dump(by_alias=True))
