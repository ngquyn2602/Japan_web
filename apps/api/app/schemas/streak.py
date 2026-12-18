"""Pydantic schemas for F1 streaks, daily activity, timezone, and activity events."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import ConfigDict, Field

from app.schemas.base import ApiModel

ActivityEventType = Literal[
    "card_review",
    "lesson_complete",
    "article_read",
    "test_pass",
    "word_save",
    "manual_checkin",
]

SERVER_ONLY_EVENT_TYPES: frozenset[str] = frozenset(
    {"lesson_complete", "article_read", "test_pass"}
)


class ActivityEventRequest(ApiModel):
    """Client activity payload; explicitly forbids client-supplied streak/XP/accessories."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    client_event_id: str = Field(min_length=1, max_length=128)
    event_type: ActivityEventType
    occurred_at: datetime | None = None
    count: int = Field(default=1, ge=1, le=200)
    duration_seconds: int = Field(default=0, ge=0, le=14_400)
    target_id: str | None = Field(default=None, max_length=120)


class TimezoneUpdateRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    timezone: str = Field(min_length=1, max_length=64)


class StreakThresholdsPayload(ApiModel):
    min_cards: int
    min_lessons: int
    min_articles_read: int
    min_words_saved_for_read: int
    freeze_interval_days: int
    max_freezes: int


class DailyActivityPayload(ApiModel):
    date: date
    xp: int
    cards: int
    lessons: int
    articles_read: int
    words_saved: int
    minutes: int
    goal_met: bool


class StreakSummaryPayload(ApiModel):
    current: int
    longest: int
    last_active_date: date | None
    freezes: int
    xp: int
    timezone: str
    checked_in_today: bool
    freeze_protected: bool
    manual_checkin_available: bool
    today_activity: DailyActivityPayload
    thresholds: StreakThresholdsPayload
    unlocked_accessories: list[str]
    pon_state: str


class ActivityEventResultPayload(ApiModel):
    event_id: str
    client_event_id: str
    event_type: str
    deduplicated: bool
    xp_awarded: int
    streak_backfill_ignored: bool = False
    newly_unlocked: list[str]
    streak: StreakSummaryPayload
