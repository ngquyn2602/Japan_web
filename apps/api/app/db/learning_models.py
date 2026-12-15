"""Phase 2 ORM models: profiles, attempts, streaks, SM-2 cards, notebook, reports, AI cache."""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.models import new_uuid, utc_now


class UserProfile(Base):
    """Learner onboarding survey and study preferences."""

    __tablename__ = "user_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    goals: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    target_level: Mapped[str] = mapped_column(String(20), nullable=False, default="N5")
    daily_goal_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    show_furigana: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, default="Asia/Ho_Chi_Minh")
    daily_new_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    daily_review_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class Attempt(Base):
    """Individual question attempt for progress tracking and weak-area aggregation."""

    __tablename__ = "attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    question_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False)
    time_spent_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    skill: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    level: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    grammar_point_id: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    kanji_literal: Mapped[str | None] = mapped_column(String(16), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    __table_args__ = (
        Index("ix_attempts_user_skill_level", "user_id", "skill", "level"),
    )


class UserStreak(Base):
    """Learner XP, streak count, and daily mission progress (consumed by Pon mascot)."""

    __tablename__ = "user_streaks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    xp: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    streak_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    longest_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_studied_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    freezes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    today_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    today_correct: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    today_reviews: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class SrsCard(Base):
    """Per-user spaced-repetition card scheduled via SM-2 (swappable for FSRS)."""

    __tablename__ = "srs_cards"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    card_key: Mapped[str] = mapped_column(String(120), nullable=False)
    item_type: Mapped[str] = mapped_column(String(24), nullable=False, default="vocab")
    level: Mapped[str] = mapped_column(String(10), nullable=False, default="N5")
    prompt: Mapped[str] = mapped_column(String(255), nullable=False)
    reading: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    meaning: Mapped[str] = mapped_column(String(500), nullable=False)
    algorithm: Mapped[str] = mapped_column(String(16), nullable=False, default="sm2")
    ease: Mapped[float] = mapped_column(Float, nullable=False, default=2.5)
    interval_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    repetitions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lapses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    state: Mapped[str] = mapped_column(String(20), nullable=False, default="new")
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        UniqueConstraint("user_id", "card_key", name="uq_srs_cards_user_card_key"),
        Index("ix_srs_cards_user_due", "user_id", "due_at"),
    )


class NotebookWord(Base):
    """Personal vocabulary notebook entry with known/unknown and needs-attention flags."""

    __tablename__ = "notebook_words"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    word: Mapped[str] = mapped_column(String(120), nullable=False)
    reading: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    han_viet: Mapped[str | None] = mapped_column(String(120), nullable=True)
    meaning: Mapped[str] = mapped_column(String(500), nullable=False)
    level: Mapped[str] = mapped_column(String(10), nullable=False, default="N5")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_known: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    needs_attention: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        UniqueConstraint("user_id", "word", "reading", name="uq_notebook_user_word_reading"),
    )


class ErrorReport(Base):
    """Learner-submitted bug/translation/question quality reports feeding review queue."""

    __tablename__ = "error_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    target_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    target_id: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    reason: Mapped[str] = mapped_column(String(120), nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="open", index=True)
    reviewer_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class AiCacheEntry(Base):
    """Cached AI generations, always stamped review_status='unreviewed'."""

    __tablename__ = "ai_cache_entries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    cache_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    task_type: Mapped[str] = mapped_column(String(40), nullable=False)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    review_status: Mapped[str] = mapped_column(String(24), nullable=False, default="unreviewed")
    payload: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
