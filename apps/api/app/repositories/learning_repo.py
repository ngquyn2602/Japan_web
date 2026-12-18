"""Repository for user profiles, attempts, streaks, SRS cards, notebook, and reports."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.learning_models import (
    AiCacheEntry,
    Attempt,
    ErrorReport,
    NotebookWord,
    SrsCard,
    UserProfile,
    UserStreak,
)


class LearningRepository:
    """SQL persistence operations for Phase 2 learner tables."""

    def __init__(self, db: Session) -> None:
        self.db = db

    # --- Profile ---
    def get_profile(self, user_id: str) -> UserProfile | None:
        return self.db.scalar(select(UserProfile).where(UserProfile.user_id == user_id))

    def upsert_profile(
        self,
        *,
        user_id: str,
        goals: list[str],
        target_level: str,
        daily_goal_minutes: int,
    ) -> UserProfile:
        profile = self.get_profile(user_id)
        if profile is None:
            profile = UserProfile(
                user_id=user_id,
                goals=goals,
                target_level=target_level,
                daily_goal_minutes=daily_goal_minutes,
            )
            self.db.add(profile)
        else:
            profile.goals = goals
            profile.target_level = target_level
            profile.daily_goal_minutes = daily_goal_minutes
        self.db.flush()
        return profile

    # --- Streaks ---
    def get_or_create_streak(self, user_id: str) -> UserStreak:
        streak = self.db.scalar(select(UserStreak).where(UserStreak.user_id == user_id))
        if streak is None:
            try:
                with self.db.begin_nested():
                    streak = UserStreak(user_id=user_id)
                    self.db.add(streak)
                    self.db.flush()
            except IntegrityError:
                streak = self.db.scalar(
                    select(UserStreak).where(UserStreak.user_id == user_id)
                )
                assert streak is not None
        return streak

    # --- Attempts ---
    def add_attempt(
        self,
        *,
        user_id: str,
        question_id: str,
        question_prompt: str,
        answer: str,
        is_correct: bool,
        time_spent_ms: int,
        skill: str,
        level: str,
        grammar_point_id: str | None = None,
        kanji_literal: str | None = None,
    ) -> Attempt:
        attempt = Attempt(
            user_id=user_id,
            question_id=question_id,
            question_prompt=question_prompt,
            answer=answer,
            is_correct=is_correct,
            time_spent_ms=time_spent_ms,
            skill=skill,
            level=level,
            grammar_point_id=grammar_point_id,
            kanji_literal=kanji_literal,
        )
        self.db.add(attempt)
        self.db.flush()
        return attempt

    def list_user_attempts(self, user_id: str, limit: int = 500) -> list[Attempt]:
        stmt = (
            select(Attempt)
            .where(Attempt.user_id == user_id)
            .order_by(Attempt.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt))

    # --- SRS Cards ---
    def get_srs_card(self, user_id: str, card_id: str) -> SrsCard | None:
        return self.db.scalar(
            select(SrsCard).where(SrsCard.id == card_id, SrsCard.user_id == user_id)
        )

    def get_srs_card_by_key(self, user_id: str, card_key: str) -> SrsCard | None:
        return self.db.scalar(
            select(SrsCard).where(SrsCard.user_id == user_id, SrsCard.card_key == card_key)
        )

    def upsert_srs_card(
        self,
        *,
        user_id: str,
        card_key: str,
        item_type: str,
        level: str,
        prompt: str,
        reading: str,
        meaning: str,
        due_at: datetime,
    ) -> SrsCard:
        card = self.get_srs_card_by_key(user_id, card_key)
        if card is None:
            card = SrsCard(
                user_id=user_id,
                card_key=card_key,
                item_type=item_type,
                level=level,
                prompt=prompt,
                reading=reading,
                meaning=meaning,
                due_at=due_at,
            )
            self.db.add(card)
            self.db.flush()
        return card

    def list_due_srs_cards(self, user_id: str, now: datetime, limit: int = 50) -> list[SrsCard]:
        stmt = (
            select(SrsCard)
            .where(SrsCard.user_id == user_id, SrsCard.due_at <= now)
            .order_by(SrsCard.due_at.asc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt))

    # --- Notebook ---
    def list_notebook_words(
        self,
        user_id: str,
        *,
        is_known: bool | None = None,
        needs_attention: bool | None = None,
        level: str | None = None,
    ) -> list[NotebookWord]:
        stmt = select(NotebookWord).where(NotebookWord.user_id == user_id)
        if is_known is not None:
            stmt = stmt.where(NotebookWord.is_known == is_known)
        if needs_attention is not None:
            stmt = stmt.where(NotebookWord.needs_attention == needs_attention)
        if level:
            stmt = stmt.where(NotebookWord.level == level)
        stmt = stmt.order_by(NotebookWord.created_at.desc())
        return list(self.db.scalars(stmt))

    def get_notebook_word(self, user_id: str, word_id: str) -> NotebookWord | None:
        return self.db.scalar(
            select(NotebookWord).where(
                NotebookWord.id == word_id, NotebookWord.user_id == user_id
            )
        )

    def get_notebook_word_by_text(
        self, user_id: str, word: str, reading: str
    ) -> NotebookWord | None:
        return self.db.scalar(
            select(NotebookWord).where(
                NotebookWord.user_id == user_id,
                NotebookWord.word == word,
                NotebookWord.reading == reading,
            )
        )

    def create_notebook_word(
        self,
        *,
        user_id: str,
        word: str,
        reading: str,
        han_viet: str | None,
        meaning: str,
        level: str,
        notes: str,
        is_known: bool,
        needs_attention: bool,
    ) -> NotebookWord:
        entry = NotebookWord(
            user_id=user_id,
            word=word,
            reading=reading,
            han_viet=han_viet,
            meaning=meaning,
            level=level,
            notes=notes,
            is_known=is_known,
            needs_attention=needs_attention,
        )
        self.db.add(entry)
        self.db.flush()
        return entry

    def delete_notebook_word(self, entry: NotebookWord) -> None:
        self.db.delete(entry)

    # --- Error Reports ---
    def create_report(
        self,
        *,
        user_id: str | None,
        target_type: str,
        target_id: str,
        reason: str,
        details: str,
    ) -> ErrorReport:
        report = ErrorReport(
            user_id=user_id,
            target_type=target_type,
            target_id=target_id,
            reason=reason,
            details=details,
        )
        self.db.add(report)
        self.db.flush()
        return report

    def list_reports(self, status: str | None = None) -> list[ErrorReport]:
        stmt = select(ErrorReport)
        if status:
            stmt = stmt.where(ErrorReport.status == status)
        stmt = stmt.order_by(ErrorReport.created_at.desc())
        return list(self.db.scalars(stmt))

    def get_report(self, report_id: str) -> ErrorReport | None:
        return self.db.scalar(select(ErrorReport).where(ErrorReport.id == report_id))

    # --- AI Cache ---
    def get_ai_cache(self, cache_key: str) -> AiCacheEntry | None:
        return self.db.scalar(
            select(AiCacheEntry).where(AiCacheEntry.cache_key == cache_key)
        )

    def save_ai_cache(
        self,
        *,
        cache_key: str,
        task_type: str,
        provider: str,
        payload: dict[str, object],
    ) -> AiCacheEntry:
        entry = AiCacheEntry(
            cache_key=cache_key,
            task_type=task_type,
            provider=provider,
            review_status="unreviewed",
            payload=payload,
        )
        self.db.add(entry)
        self.db.flush()
        return entry
