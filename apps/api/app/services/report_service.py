"""Error reporting service feeding learner flags into the editorial review queue."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.curriculum_models import (
    GrammarPoint,
    Kanji,
    ProvenanceMixin,
    Question,
    ReadingPassage,
    Word,
)
from app.db.learning_models import ErrorReport
from app.db.models import User
from app.repositories.learning_repo import LearningRepository
from app.schemas.learning import ErrorReportCreateRequest, ErrorReportStatusUpdate


class ReportService:
    """Stores user-flagged question/translation errors and manages triage status."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = LearningRepository(db)

    def submit_report(self, user: User, body: ErrorReportCreateRequest) -> ErrorReport:
        target_id = body.target_id.strip()
        report = self.repo.create_report(
            user_id=user.id,
            target_type=body.target_type,
            target_id=target_id,
            reason=body.reason.strip(),
            details=body.details.strip(),
        )
        model_map: dict[str, type[ProvenanceMixin]] = {
            "question": Question,
            "word": Word,
            "kanji": Kanji,
            "grammar": GrammarPoint,
            "passage": ReadingPassage,
        }
        target_model: type[Any] | None = model_map.get(body.target_type)
        if target_model is not None:
            item = self.db.get(target_model, target_id)
            if isinstance(item, ProvenanceMixin):
                item.report_count += 1
        self.db.commit()
        return report

    def list_reports(self, status: str | None = None) -> list[ErrorReport]:
        return self.repo.list_reports(status=status)

    def update_status(
        self, report_id: str, body: ErrorReportStatusUpdate
    ) -> ErrorReport:
        report = self.repo.get_report(report_id)
        if report is None:
            raise NotFoundError("Không tìm thấy báo lỗi cần cập nhật.")
        report.status = body.status
        if body.reviewer_note is not None:
            report.reviewer_note = body.reviewer_note.strip()
        self.db.commit()
        return report
