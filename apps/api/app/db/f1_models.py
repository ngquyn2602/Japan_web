"""F1 SQLAlchemy ORM models: app_settings, daily_activity, and idempotent activity_events."""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.models import new_uuid, utc_now


class AppSetting(Base):
    """Runtime-configurable application thresholds (e.g., streak_thresholds)."""

    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value_json: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class DailyActivity(Base):
    """Per-user per-local-date learning totals and streak qualification state."""

    __tablename__ = "daily_activity"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    xp: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    xp_from_cards: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cards: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lessons: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    articles_read: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    words_saved: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    goal_met: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        UniqueConstraint("user_id", "date", name="uq_daily_activity_user_date"),
        Index("ix_daily_activity_user_date", "user_id", "date"),
    )


class ActivityEvent(Base):
    """Idempotent audit log of user learning events keyed by (user_id, client_event_id)."""

    __tablename__ = "activity_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    client_event_id: Mapped[str] = mapped_column(String(128), nullable=False)
    event_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    local_date: Mapped[date] = mapped_column(Date, nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, default="Asia/Ho_Chi_Minh")
    xp_awarded: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cards_delta: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lessons_delta: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    articles_read_delta: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    words_saved_delta: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    minutes_delta: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    metadata_json: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    __table_args__ = (
        UniqueConstraint("user_id", "client_event_id", name="uq_activity_events_user_client"),
    )
