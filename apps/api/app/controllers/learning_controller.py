"""Controllers for profile, progress, SM-2 SRS, notebook, reports, AI, and lessons."""

from __future__ import annotations

from fastapi import Response
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.models import User
from app.middleware.rate_limit import get_rate_limiter
from app.schemas.common import ok_response
from app.schemas.learning import (
    AiExplainAnswerRequest,
    AiQuestionDraftRequest,
    AttemptCreateRequest,
    ErrorReportCreateRequest,
    ErrorReportPayload,
    ErrorReportStatusUpdate,
    NotebookWordCreateRequest,
    NotebookWordPatchRequest,
    NotebookWordPayload,
    SrsCardCreateRequest,
    SrsCardPayload,
    SrsReviewRequest,
    SurveyRequest,
)
from app.services.ai_service import AiProvider, AiService
from app.services.lesson_access_service import LessonAccessService
from app.services.progress_service import ProgressService
from app.services.report_service import ReportService
from app.services.srs_notebook_service import SrsNotebookService


class LearningController:
    """Orchestrates HTTP endpoints for Phase 2 learner features."""

    def __init__(
        self,
        db: Session,
        settings: Settings,
        ai_provider: AiProvider | None = None,
    ) -> None:
        self.db = db
        self.settings = settings
        self.progress = ProgressService(db)
        self.srs_notebook = SrsNotebookService(db)
        self.reports = ReportService(db)
        self.lessons = LessonAccessService()
        self.ai = AiService(
            db=db,
            settings=settings,
            limiter=get_rate_limiter(db=db, settings=settings),
            provider=ai_provider,
        )

    # --- Profile ---
    def get_profile(self, user: User) -> dict[str, object]:
        return ok_response(self.progress.get_profile(user).model_dump(by_alias=True))

    def save_survey(self, user: User, body: SurveyRequest) -> dict[str, object]:
        return ok_response(self.progress.save_survey(user, body).model_dump(by_alias=True))

    def export_user_data(self, user: User) -> dict[str, object]:
        return ok_response(self.progress.export_user_data(user))

    def delete_account(self, user: User, response: Response) -> dict[str, object]:
        self.progress.delete_user_account(user)
        response.delete_cookie("kotoba_api_access", path="/")
        response.delete_cookie(self.settings.session_cookie_name, path="/")
        response.delete_cookie("kotoba_session", path="/")
        return ok_response({"deleted": True})

    # --- Progress, Streaks, Weak Areas ---
    def record_attempt(
        self, user: User, body: AttemptCreateRequest
    ) -> dict[str, object]:
        attempt_data, streak_payload = self.progress.record_attempt(user, body)
        return ok_response(
            {
                "attempt": attempt_data,
                "streak": streak_payload.model_dump(by_alias=True),
            }
        )

    def get_streak(self, user: User) -> dict[str, object]:
        return ok_response(self.progress.get_streak_state(user).model_dump(by_alias=True))

    def get_weak_areas(self, user: User) -> dict[str, object]:
        return ok_response(self.progress.analyze_weak_areas(user))

    def get_recommendations(self, user: User) -> dict[str, object]:
        analysis = self.progress.analyze_weak_areas(user)
        return ok_response(
            {
                "recommendations": analysis["recommendations"],
                "weakestSkills": analysis["skills"],
            }
        )

    # --- SRS ---
    def list_due_cards(self, user: User, limit: int) -> dict[str, object]:
        cards = self.srs_notebook.list_due_cards(user, limit=limit)
        return ok_response(
            [SrsCardPayload.model_validate(c).model_dump(by_alias=True) for c in cards]
        )

    def create_srs_card(
        self, user: User, body: SrsCardCreateRequest
    ) -> dict[str, object]:
        card = self.srs_notebook.create_or_get_card(user, body)
        return ok_response(SrsCardPayload.model_validate(card).model_dump(by_alias=True))

    def review_srs_card(
        self, user: User, body: SrsReviewRequest
    ) -> dict[str, object]:
        card = self.srs_notebook.review_card(user, body)
        return ok_response(SrsCardPayload.model_validate(card).model_dump(by_alias=True))

    # --- Notebook ---
    def list_notebook(
        self,
        user: User,
        *,
        is_known: bool | None,
        needs_attention: bool | None,
        level: str | None,
    ) -> dict[str, object]:
        entries = self.srs_notebook.list_notebook(
            user,
            is_known=is_known,
            needs_attention=needs_attention,
            level=level,
        )
        return ok_response(
            [NotebookWordPayload.model_validate(e).model_dump(by_alias=True) for e in entries]
        )

    def add_notebook_word(
        self, user: User, body: NotebookWordCreateRequest
    ) -> dict[str, object]:
        entry, created = self.srs_notebook.add_notebook_word(user, body)
        return ok_response(
            {
                "created": created,
                "word": NotebookWordPayload.model_validate(entry).model_dump(by_alias=True),
            }
        )

    def update_notebook_word(
        self, user: User, word_id: str, body: NotebookWordPatchRequest
    ) -> dict[str, object]:
        entry = self.srs_notebook.update_notebook_word(user, word_id, body)
        return ok_response(NotebookWordPayload.model_validate(entry).model_dump(by_alias=True))

    def delete_notebook_word(self, user: User, word_id: str) -> dict[str, object]:
        self.srs_notebook.delete_notebook_word(user, word_id)
        return ok_response({"deleted": True, "id": word_id})

    # --- Error Reports ---
    def submit_report(
        self, user: User, body: ErrorReportCreateRequest
    ) -> dict[str, object]:
        report = self.reports.submit_report(user, body)
        return ok_response(ErrorReportPayload.model_validate(report).model_dump(by_alias=True))

    def list_reports(self, status: str | None) -> dict[str, object]:
        rows = self.reports.list_reports(status=status)
        return ok_response(
            [ErrorReportPayload.model_validate(r).model_dump(by_alias=True) for r in rows]
        )

    def update_report(
        self, report_id: str, body: ErrorReportStatusUpdate
    ) -> dict[str, object]:
        report = self.reports.update_status(report_id, body)
        return ok_response(ErrorReportPayload.model_validate(report).model_dump(by_alias=True))

    # --- AI ---
    def generate_ai_draft(
        self, user: User, body: AiQuestionDraftRequest
    ) -> dict[str, object]:
        return ok_response(
            self.ai.generate_question_draft(
                user, level=body.level, skill=body.skill, topic=body.topic
            )
        )

    def explain_ai_answer(
        self, user: User, body: AiExplainAnswerRequest
    ) -> dict[str, object]:
        return ok_response(
            self.ai.explain_answer(
                user,
                question_prompt=body.question_prompt,
                user_answer=body.user_answer,
                correct_answer=body.correct_answer,
                level=body.level,
            )
        )

    def recommend_ai_practice(self, user: User) -> dict[str, object]:
        return ok_response(self.ai.recommend_practice(user))

    # --- Free Tier vs Login Lessons ---
    def list_public_lessons(self) -> dict[str, object]:
        return ok_response(self.lessons.list_public_samples())

    def get_lesson(self, lesson_id: str, user: User | None) -> dict[str, object]:
        return ok_response(self.lessons.get_lesson(lesson_id, user))
