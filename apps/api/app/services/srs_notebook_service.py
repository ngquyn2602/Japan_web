"""SM-2 spaced-repetition card service and personal vocabulary notebook service."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.learning_models import NotebookWord, SrsCard
from app.db.models import User
from app.repositories.learning_repo import LearningRepository
from app.schemas.learning import (
    NotebookWordCreateRequest,
    NotebookWordPatchRequest,
    SrsCardCreateRequest,
    SrsReviewRequest,
)
from app.services.progress_service import ProgressService
from app.services.srs_scheduler import Sm2Scheduler, SrsScheduler, SrsScheduleState


class SrsNotebookService:
    """Manages spaced repetition cards and personal notebook words."""

    def __init__(self, db: Session, scheduler: SrsScheduler | None = None) -> None:
        self.db = db
        self.repo = LearningRepository(db)
        self.scheduler: SrsScheduler = scheduler or Sm2Scheduler()
        self.progress = ProgressService(db)

    def create_or_get_card(self, user: User, body: SrsCardCreateRequest) -> SrsCard:
        card = self.repo.upsert_srs_card(
            user_id=user.id,
            card_key=body.card_key.strip(),
            item_type=body.item_type,
            level=body.level,
            prompt=body.prompt.strip(),
            reading=body.reading.strip(),
            meaning=body.meaning.strip(),
            due_at=datetime.now(UTC),
        )
        self.db.commit()
        return card

    def list_due_cards(self, user: User, limit: int = 50) -> list[SrsCard]:
        return self.repo.list_due_srs_cards(user.id, datetime.now(UTC), limit=limit)

    def review_card(self, user: User, body: SrsReviewRequest) -> SrsCard:
        card = self.repo.get_srs_card(user.id, body.card_id)
        if card is None:
            raise NotFoundError("Không tìm thấy thẻ ôn tập trong tài khoản của bạn.")

        now = datetime.now(UTC)
        next_state = self.scheduler.schedule(
            SrsScheduleState(
                ease=card.ease,
                interval_days=card.interval_days,
                repetitions=card.repetitions,
                lapses=card.lapses,
                state=card.state,
            ),
            body.rating,
            now=now,
        )

        card.ease = next_state.ease
        card.interval_days = next_state.interval_days
        card.repetitions = next_state.repetitions
        card.lapses = next_state.lapses
        card.state = next_state.state
        card.due_at = next_state.due_at
        card.algorithm = next_state.algorithm
        card.last_reviewed_at = now

        xp = 8 if body.rating not in {"again", 0, 1, 2} else 3
        self.progress.apply_study_activity(
            user_id=user.id,
            xp_earned=xp,
            is_srs_review=True,
            now=now,
        )
        self.db.commit()
        return card

    def list_notebook(
        self,
        user: User,
        *,
        is_known: bool | None = None,
        needs_attention: bool | None = None,
        level: str | None = None,
    ) -> list[NotebookWord]:
        return self.repo.list_notebook_words(
            user.id,
            is_known=is_known,
            needs_attention=needs_attention,
            level=level,
        )

    def add_notebook_word(
        self, user: User, body: NotebookWordCreateRequest
    ) -> tuple[NotebookWord, bool]:
        word = body.word.strip()
        reading = body.reading.strip()
        existing = self.repo.get_notebook_word_by_text(user.id, word, reading)
        if existing is not None:
            return existing, False

        entry = self.repo.create_notebook_word(
            user_id=user.id,
            word=word,
            reading=reading,
            han_viet=body.han_viet.strip() if body.han_viet else None,
            meaning=body.meaning.strip(),
            level=body.level,
            notes=body.notes.strip(),
            is_known=body.is_known,
            needs_attention=body.needs_attention,
        )
        # Ensure corresponding SRS card exists so notebook & flashcard stay synchronized.
        self.repo.upsert_srs_card(
            user_id=user.id,
            card_key=f"nb:{word}:{reading}",
            item_type="vocab",
            level=body.level,
            prompt=word,
            reading=reading,
            meaning=body.meaning.strip(),
            due_at=datetime.now(UTC),
        )
        self.db.commit()
        return entry, True

    def update_notebook_word(
        self, user: User, word_id: str, body: NotebookWordPatchRequest
    ) -> NotebookWord:
        entry = self.repo.get_notebook_word(user.id, word_id)
        if entry is None:
            raise NotFoundError("Không tìm thấy từ vựng trong Sổ từ của bạn.")

        if body.notes is not None:
            entry.notes = body.notes.strip()
        if body.is_known is not None:
            entry.is_known = body.is_known
        if body.needs_attention is not None:
            entry.needs_attention = body.needs_attention
        self.db.commit()
        return entry

    def delete_notebook_word(self, user: User, word_id: str) -> None:
        entry = self.repo.get_notebook_word(user.id, word_id)
        if entry is None:
            raise NotFoundError("Không tìm thấy từ vựng cần xóa.")
        self.repo.delete_notebook_word(entry)
        self.db.commit()
