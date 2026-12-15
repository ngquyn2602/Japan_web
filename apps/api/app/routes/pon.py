"""F2 Pon mascot wardrobe and equipment routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.common import ApiResponse, ok_response
from app.schemas.pon import PonEquipRequest, PonStatePayload
from app.services.pon_service import PonService

router = APIRouter(prefix="/api/v1/pon", tags=["Pon Mascot"])


@router.get(
    "",
    summary="Trạng thái hiện tại của Pon và danh sách phụ kiện theo slot (F2)",
    response_model=ApiResponse[PonStatePayload],
)
def get_pon(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = PonService(db).get_pon_state(user)
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/equip",
    summary="Mặc hoặc tháo phụ kiện cho Pon ở vị trí đầu/mắt/cổ/tai (F2)",
    response_model=ApiResponse[PonStatePayload],
)
def equip_pon_item(
    body: PonEquipRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    payload = PonService(db).equip_item(user, body)
    return ok_response(payload.model_dump(by_alias=True))
