"""Curriculum paths, review queue, coverage reporting, and 5-engine exercise routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.curriculum_models import Curriculum, CurriculumUnit, UnitItem
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_optional_user, require_admin_user
from app.schemas.common import ok_response
from app.schemas.curriculum import (
    ExerciseCheckRequest,
    ExerciseSessionRequest,
    ReviewDecisionRequest,
    review_badge_for,
)
from app.services.content_pipeline import ContentPipelineService
from app.services.exercise_engine import MODE_TO_ENGINE, ExerciseEngineService

router = APIRouter(prefix="/api/v1/curriculum", tags=["Curriculum & Exercises"])


@router.get("/paths", summary="Danh sách lộ trình học (Kotoba Path, Companion Mode, Weak Skill)")
def list_curricula(
    level: str | None = Query(default=None),
    mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    stmt = select(Curriculum)
    if level:
        stmt = stmt.where(Curriculum.level == level)
    if mode:
        stmt = stmt.where(Curriculum.mode == mode)
    curricula = list(db.scalars(stmt))

    payload: list[dict[str, object]] = []
    for cur in curricula:
        units = list(
            db.scalars(
                select(CurriculumUnit)
                .where(CurriculumUnit.curriculum_id == cur.id)
                .order_by(CurriculumUnit.order_index.asc())
            )
        )
        unit_rows = []
        for u in units:
            item_count = len(
                list(db.scalars(select(UnitItem).where(UnitItem.unit_id == u.id)))
            )
            unit_rows.append(
                {
                    "id": u.id,
                    "orderIndex": u.order_index,
                    "title": u.title,
                    "topic": u.topic,
                    "isPublicSample": u.is_public_sample,
                    "itemCount": item_count,
                    "reviewBadge": review_badge_for(u.review_status),
                }
            )
        payload.append(
            {
                "id": cur.id,
                "slug": cur.slug,
                "level": cur.level,
                "levelBasis": cur.level_basis,
                "title": cur.title,
                "mode": cur.mode,
                "companionBook": cur.companion_book,
                "descriptionVi": cur.description_vi,
                "reviewBadge": review_badge_for(cur.review_status),
                "units": unit_rows,
            }
        )
    return ok_response(payload)


@router.get("/coverage", summary="Thống kê độ phủ từ vựng, kanji, ngữ pháp và câu hỏi theo cấp độ")
def get_coverage(db: Session = Depends(get_db)) -> dict[str, object]:
    return ok_response(ContentPipelineService(db).get_coverage_report())


@router.get("/review-queue", summary="Hàng đợi kiểm duyệt nội dung (Quản trị viên)")
def list_review_queue(
    limit: int = Query(default=100, ge=1, le=300),
    _admin: User = Depends(require_admin_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    return ok_response(ContentPipelineService(db).list_review_queue(limit=limit))


@router.post("/review/{entity_type}/{entity_id}", summary="Phê duyệt hoặc từ chối nội dung")
def review_content_item(
    entity_type: str,
    entity_id: str,
    body: ReviewDecisionRequest,
    admin: User = Depends(require_admin_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    result = ContentPipelineService(db).review_item(
        entity_type=entity_type,
        entity_id=entity_id,
        decision=body.decision,
        reviewer=admin,
    )
    return ok_response(result)


@router.get("/engines", summary="Ánh xạ 11 chế độ sang 5 engine bài tập cốt lõi")
def list_engines() -> dict[str, object]:
    return ok_response(
        {
            "engines": ["multiple_choice", "typed_answer", "ordering", "listening", "speaking"],
            "modeMapping": MODE_TO_ENGINE,
        }
    )


@router.post("/exercises/session", summary="Tạo phiên luyện tập 10-20 câu theo cấp độ và engine")
def create_exercise_session(
    body: ExerciseSessionRequest,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    include_unreviewed = bool(body.include_unreviewed and user is not None and user.role == "admin")
    items = ExerciseEngineService(db).generate_session(
        level=body.level,
        engine_type=body.engine_type,
        skill=body.skill,
        limit=body.limit,
        include_unreviewed=include_unreviewed,
    )
    if not items:
        raise NotFoundError("Chưa có câu hỏi đã kiểm duyệt cho bộ lọc hiện tại.")
    return ok_response({"level": body.level, "count": len(items), "questions": items})


@router.post("/exercises/check", summary="Chấm từng câu hỏi và trả về giải thích chi tiết từng đáp án")
def check_exercise_answer(
    body: ExerciseCheckRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    return ok_response(
        ExerciseEngineService(db).check_answer(
            question_id=body.question_id,
            answer=body.answer,
        )
    )
