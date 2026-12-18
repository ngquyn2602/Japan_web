"""F3 SQLAlchemy ORM models: vocab_items, user_vocab, and review_logs."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.models import new_uuid, utc_now


class VocabItem(Base):
    """Normalized Japanese vocabulary item with Vietnamese & Han-Viet metadata."""

    __tablename__ = "vocab_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    owner_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    word: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    reading: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    meaning_vi: Mapped[str] = mapped_column(String(500), nullable=False)
    han_viet: Mapped[str | None] = mapped_column(String(120), nullable=True)
    jlpt_level: Mapped[str] = mapped_column(String(10), nullable=False, default="N5", index=True)
    part_of_speech: Mapped[str] = mapped_column(String(40), nullable=False, default="noun")
    example_ja: Mapped[str] = mapped_column(Text, nullable=False, default="")
    example_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    audio_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    source: Mapped[str] = mapped_column(String(40), nullable=False, default="manual")
    anki_guid: Mapped[str | None] = mapped_column(String(64), nullable=True)
    tags_json: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    mnemonic_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    user_entries: Mapped[list[UserVocab]] = relationship(
        back_populates="vocab_item", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("anki_guid", name="uq_vocab_items_anki_guid"),
        Index("ix_vocab_items_word_reading", "word", "reading"),
        Index("ix_vocab_items_source", "source"),
    )


class UserVocab(Base):
    """Per-user SM-2 scheduling state and personal notes for a vocabulary item."""

    __tablename__ = "user_vocab"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    vocab_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("vocab_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ease: Mapped[float] = mapped_column(Float, nullable=False, default=2.5)
    interval_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lapses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    due_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    state: Mapped[str] = mapped_column(String(24), nullable=False, default="new")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_leech: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    vocab_item: Mapped[VocabItem] = relationship(back_populates="user_entries")

    __table_args__ = (
        UniqueConstraint("user_id", "vocab_id", name="uq_user_vocab_user_vocab"),
        Index("ix_user_vocab_user_state_due", "user_id", "state", "due_at"),
    )


class ReviewLog(Base):
    """Idempotent SRS review history supporting single-step undo and daily caps."""

    __tablename__ = "review_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    vocab_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("vocab_items.id", ondelete="CASCADE"), nullable=False
    )
    user_vocab_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("user_vocab.id", ondelete="CASCADE"), nullable=False, index=True
    )
    grade: Mapped[str] = mapped_column(String(16), nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    mode: Mapped[str] = mapped_column(String(32), nullable=False, default="flashcard")
    reviewed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    client_event_id: Mapped[str] = mapped_column(String(128), nullable=False)
    prev_state_json: Mapped[dict[str, object] | None] = mapped_column(JSON, nullable=True)
    undone_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        UniqueConstraint("user_id", "client_event_id", name="uq_review_logs_user_client_event"),
        Index("ix_review_logs_user_reviewed", "user_id", "reviewed_at"),
    )
