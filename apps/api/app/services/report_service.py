"""Error reporting service feeding learner flags into the editorial review queue."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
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
        report = self.repo.create_report(
            user_id=user.id,
            target_type=body.target_type,
            target_id=body.target_id.strip(),
            reason=body.reason.strip(),
            details=body.details.strip(),
        )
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
