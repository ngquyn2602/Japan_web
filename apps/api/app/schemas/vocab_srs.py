"""Pydantic schemas for F3 vocabulary items, CSV/Anki import, SRS queue, batch reviews, and undo."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import ConfigDict, Field

from app.schemas.base import ApiModel
from app.schemas.learning import JlptLevelCode
from app.schemas.streak import StreakSummaryPayload

ReviewGrade = Literal["again", "hard", "good", "easy"]
ReviewMode = Literal["flashcard", "type_reading", "mcq_4", "listening_mcq"]


class VocabCreateRequest(ApiModel):
    word: str = Field(min_length=1, max_length=120)
    reading: str = Field(default="", max_length=120)
    meaning_vi: str = Field(min_length=1, max_length=500)
    han_viet: str | None = Field(default=None, max_length=120)
    jlpt_level: JlptLevelCode = Field(default="N5", alias="level")
    part_of_speech: str = Field(default="noun", max_length=40)
    example_ja: str = Field(default="", max_length=1000)
    example_vi: str = Field(default="", max_length=1000)
    audio_url: str | None = Field(default=None, max_length=255)
    source: str = Field(default="manual", max_length=40)
    tags: list[str] = Field(default_factory=list, max_length=20)
    notes: str = Field(default="", max_length=1000)
    mnemonic_vi: str = Field(default="", max_length=500)


class VocabImportRequest(ApiModel):
    format: Literal["auto", "csv", "anki"] = "auto"
    content: str = Field(min_length=1, max_length=250_000)
    default_level: JlptLevelCode = "N5"
    default_tags: list[str] = Field(default_factory=list, max_length=10)


class VocabEntryPayload(ApiModel):
    id: str
    vocab_id: str
    word: str
    reading: str
    meaning_vi: str
    han_viet: str | None
    jlpt_level: str
    part_of_speech: str
    example_ja: str
    example_vi: str
    audio_url: str | None
    source: str
    tags: list[str]
    notes: str
    mnemonic_vi: str
    ease: float
    interval_days: int
    reps: int
    lapses: int
    state: str
    is_leech: bool
    leech_hint: str | None
    due_at: datetime
    last_reviewed_at: datetime | None
    choices: list[str] = Field(default_factory=list)


class SrsLimitsPayload(ApiModel):
    new_limit: int
    review_limit: int
    new_done_today: int
    review_done_today: int


class SrsLimitsUpdateRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    daily_new_limit: int = Field(ge=0, le=200)
    daily_review_limit: int = Field(ge=1, le=500)


class SrsQueuePayload(ApiModel):
    queue: list[VocabEntryPayload]
    due_count: int
    new_count: int
    limits: SrsLimitsPayload
    review_modes: list[str]


class ReviewBatchItemRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    user_vocab_id: str = Field(min_length=1, max_length=36)
    grade: ReviewGrade
    duration_ms: int = Field(default=3000, ge=0, le=600_000)
    mode: ReviewMode = "flashcard"
    client_event_id: str = Field(min_length=1, max_length=128)
    reviewed_at: datetime | None = None


class ReviewBatchRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    items: list[ReviewBatchItemRequest] = Field(min_length=1, max_length=100)
    in_session: bool = True


class ReviewItemResultPayload(ApiModel):
    user_vocab_id: str
    client_event_id: str
    deduplicated: bool
    grade: str
    ease: float
    interval_days: int
    reps: int
    lapses: int
    state: str
    is_leech: bool
    due_at: datetime


class ReviewBatchResultPayload(ApiModel):
    processed: int
    deduplicated_count: int
    results: list[ReviewItemResultPayload]
    streak: StreakSummaryPayload


class VocabImportResultPayload(ApiModel):
    imported_count: int
    skipped_count: int
    items: list[VocabEntryPayload]
