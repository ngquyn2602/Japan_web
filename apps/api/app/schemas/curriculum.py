"""Schemas for curriculum provenance, review queue, coverage, and 5 exercise engines."""

from __future__ import annotations

from typing import Literal

from pydantic import Field, field_validator

from app.schemas.base import ApiModel

JlptLevel = Literal["N5", "N4", "N3", "N2", "N1"]
CreatedBy = Literal["human", "ai", "import"]
ReviewStatus = Literal["draft", "auto_checked", "human_reviewed", "rejected"]
EngineType = Literal["multiple_choice", "typed_answer", "ordering", "listening", "speaking"]


def review_badge_for(status: str) -> str:
    return "Đã kiểm duyệt" if status == "human_reviewed" else "Chưa kiểm duyệt"


class ProvenanceOut(ApiModel):
    id: str
    level: str
    level_basis: str
    tags: list[str]
    source: str
    source_url: str
    license: str
    attribution: str
    created_by: str
    review_status: str
    review_badge: str
    version: int
    report_count: int


class ReviewDecisionRequest(ApiModel):
    decision: Literal["approve", "reject"]
    comment: str | None = Field(default=None, max_length=500)


class ExerciseSessionRequest(ApiModel):
    level: JlptLevel = "N3"
    engine_type: EngineType | None = None
    skill: Literal["vocab", "kanji", "grammar", "reading", "listening", "speaking"] | None = None
    limit: int = Field(default=10, ge=1, le=20)
    include_unreviewed: bool = False


class ExerciseCheckRequest(ApiModel):
    question_id: str = Field(min_length=1, max_length=80)
    answer: str = Field(min_length=1, max_length=500)
    time_spent_ms: int = Field(default=3000, ge=0, le=3_600_000)


class ImportWordRow(ApiModel):
    id: str | None = None
    lemma: str = Field(min_length=1)
    reading: str = Field(min_length=1)
    romaji: str = ""
    part_of_speech: str = Field(min_length=1)
    han_viet_readings: list[str] = Field(default_factory=list)
    mnemonic_vi: str = ""
    meaning_vi: str = Field(min_length=1)
    semantic_group: str = "general"
    level: JlptLevel
    level_basis: str = Field(min_length=3)
    source: str = Field(min_length=2)
    source_url: str = ""
    license: str = Field(min_length=2)
    attribution: str = ""
    tags: list[str] = Field(default_factory=list)

    @field_validator("level_basis")
    @classmethod
    def forbid_official_claim(cls, value: str) -> str:
        lower = value.strip().lower()
        if "official jlpt list" in lower or lower == "official":
            raise ValueError(
                "Không được gắn nhãn 'official' cho danh sách từ vựng/kanji JLPT hậu 2010."
            )
        return value.strip()
