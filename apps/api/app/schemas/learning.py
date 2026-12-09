"""Pydantic v2 validators for Phase 2 learning, SRS, notebook, reports, and AI endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field, field_validator

from app.schemas.base import ApiModel

GoalCode = Literal["work", "exam", "speaking", "other"]
SkillCode = Literal["vocab", "kanji", "grammar", "reading", "listening"]
JlptLevelCode = Literal["N5", "N4", "N3", "N2", "N1"]
TargetLevelCode = Literal["Mới bắt đầu", "N5", "N4", "N3", "N2", "N1"]
SrsRatingCode = Literal["again", "hard", "good", "easy"]
ReportStatusCode = Literal["open", "triaged", "resolved", "dismissed"]

GOAL_ALIASES: dict[str, GoalCode] = {
    "work": "work",
    "đi làm tại nhật": "work",
    "exam": "exam",
    "thi jlpt": "exam",
    "speaking": "speaking",
    "luyện nói": "speaking",
    "other": "other",
    "du học": "other",
    "đọc báo xem anime": "other",
}


class SurveyRequest(ApiModel):
    goals: list[str] = Field(min_length=1, max_length=6)
    target_level: TargetLevelCode = Field(alias="level")
    daily_goal_minutes: int = Field(default=20, ge=5, le=240)

    @field_validator("goals")
    @classmethod
    def normalize_goals(cls, values: list[str]) -> list[str]:
        normalized: list[str] = []
        for raw in values:
            key = raw.strip().lower()
            mapped = GOAL_ALIASES.get(key)
            if mapped is None:
                raise ValueError(
                    "Mục tiêu học không hợp lệ. Chọn từ: work, exam, speaking, other."
                )
            if mapped not in normalized:
                normalized.append(mapped)
        if not normalized:
            raise ValueError("Cần chọn ít nhất một mục tiêu học tập.")
        return normalized


class ProfilePayload(ApiModel):
    user_id: str
    email: str
    goals: list[str]
    target_level: str
    daily_goal_minutes: int
    show_furigana: bool
    onboarding_completed: bool


class AttemptCreateRequest(ApiModel):
    question_id: str = Field(min_length=1, max_length=120)
    question_prompt: str = Field(min_length=1, max_length=2000)
    answer: str = Field(min_length=1, max_length=1000)
    is_correct: bool
    time_spent_ms: int = Field(default=3000, ge=0, le=3_600_000)
    skill: SkillCode
    level: JlptLevelCode
    grammar_point_id: str | None = Field(default=None, max_length=120)
    kanji_literal: str | None = Field(default=None, max_length=16)


class AttemptRecordPayload(ApiModel):
    id: str
    question_id: str
    skill: str
    level: str
    is_correct: bool
    time_spent_ms: int
    xp_earned: int
    created_at: datetime


class DailyMissionPayload(ApiModel):
    id: str
    title: str
    current: int
    target: int
    completed: bool
    xp_reward: int


class StreakPonPayload(ApiModel):
    xp: int
    streak_days: int
    longest_streak: int
    today_attempts: int
    today_correct: int
    today_reviews: int
    pon_state: str
    unlocked_accessories: list[str]
    daily_missions: list[DailyMissionPayload]


class SrsCardCreateRequest(ApiModel):
    card_key: str = Field(min_length=1, max_length=120)
    item_type: Literal["vocab", "kanji", "grammar"] = "vocab"
    level: JlptLevelCode = "N5"
    prompt: str = Field(min_length=1, max_length=255)
    reading: str = Field(default="", max_length=255)
    meaning: str = Field(min_length=1, max_length=500)


class SrsReviewRequest(ApiModel):
    card_id: str = Field(min_length=1, max_length=36)
    rating: SrsRatingCode | int = "good"

    @field_validator("rating")
    @classmethod
    def check_rating(cls, value: SrsRatingCode | int) -> SrsRatingCode | int:
        if isinstance(value, int) and not (0 <= value <= 5):
            raise ValueError("Điểm đánh giá SM-2 phải nằm trong khoảng 0 đến 5.")
        return value


class SrsCardPayload(ApiModel):
    id: str
    card_key: str
    item_type: str
    level: str
    prompt: str
    reading: str
    meaning: str
    algorithm: str
    ease: float
    interval_days: int
    repetitions: int
    lapses: int
    state: str
    due_at: datetime


class NotebookWordCreateRequest(ApiModel):
    word: str = Field(min_length=1, max_length=120)
    reading: str = Field(default="", max_length=120)
    han_viet: str | None = Field(default=None, max_length=120)
    meaning: str = Field(min_length=1, max_length=500)
    level: JlptLevelCode = "N5"
    notes: str = Field(default="", max_length=1000)
    is_known: bool = False
    needs_attention: bool = False


class NotebookWordPatchRequest(ApiModel):
    notes: str | None = Field(default=None, max_length=1000)
    is_known: bool | None = None
    needs_attention: bool | None = None


class NotebookWordPayload(ApiModel):
    id: str
    word: str
    reading: str
    han_viet: str | None
    meaning: str
    level: str
    notes: str
    is_known: bool
    needs_attention: bool
    created_at: datetime


class ErrorReportCreateRequest(ApiModel):
    target_type: Literal["question", "word", "kanji", "grammar", "passage", "translation"]
    target_id: str = Field(min_length=1, max_length=120)
    reason: str = Field(min_length=3, max_length=120)
    details: str = Field(default="", max_length=2000)


class ErrorReportStatusUpdate(ApiModel):
    status: ReportStatusCode
    reviewer_note: str | None = Field(default=None, max_length=1000)


class ErrorReportPayload(ApiModel):
    id: str
    target_type: str
    target_id: str
    reason: str
    details: str
    status: str
    reviewer_note: str | None
    created_at: datetime


class AiQuestionDraftRequest(ApiModel):
    level: JlptLevelCode = "N3"
    skill: SkillCode = "grammar"
    topic: str = Field(min_length=2, max_length=120)


class AiExplainAnswerRequest(ApiModel):
    question_prompt: str = Field(min_length=2, max_length=1000)
    user_answer: str = Field(min_length=1, max_length=500)
    correct_answer: str = Field(min_length=1, max_length=500)
    level: JlptLevelCode = "N3"
