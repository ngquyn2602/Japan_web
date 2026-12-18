"""Pydantic schemas for course-slug-driven roadmaps, lessons, timed tests, placement, and publishing."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import ConfigDict, Field

from app.schemas.base import ApiModel
from app.schemas.streak import StreakSummaryPayload

StationStatus = Literal["completed", "current", "upcoming", "locked"]
LessonStatus = Literal["completed", "unlocked", "locked"]


class CourseSummaryPayload(ApiModel):
    id: str
    slug: str
    level: str
    title: str
    description_vi: str
    version: str
    status: str
    station_count: int
    total_days: int
    default_daily_new_vocab_limit: int
    max_daily_new_vocab_limit: int
    published_at: datetime | None = None
    daily_new_vocab_limit: int
    current_station_order: int | None = None
    placement_station_order: int | None = None
    completed_days_count: int = 0
    course_completed_at: datetime | None = None


class CoursePublishPayload(ApiModel):
    slug: str
    status: str
    published_at: datetime | None = None
    published_by_user_id: str | None = None


class CourseSettingsUpdateRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    daily_new_vocab_limit: int = Field(ge=1, le=40)


class CourseSettingsPayload(ApiModel):
    course_slug: str
    daily_new_vocab_limit: int
    max_daily_new_vocab_limit: int


class MapStationLessonPayload(ApiModel):
    id: str
    slug: str
    order: int
    day_number: int
    title_vi: str
    kind: str
    is_optional: bool
    status: LessonStatus
    score: float | None = None
    linked_test_slug: str | None = None
    estimated_minutes: int


class MapStationPayload(ApiModel):
    id: str
    slug: str
    order: int
    title_vi: str
    summary_vi: str
    phase_label: str
    status: StationStatus
    unlocked_via: str | None = None
    best_quiz_score: float | None = None
    gate_test_slug: str | None = None
    gate_mode: str = "score"
    pass_score: int = 70
    completed_lessons_count: int = 0
    total_lessons_count: int = 0
    lessons: list[MapStationLessonPayload] = Field(default_factory=list)


class CourseMapPayload(ApiModel):
    course: CourseSummaryPayload
    daily_new_vocab_limit: int
    current_station_order: int
    placement_station_order: int | None = None
    course_completed_at: datetime | None = None
    progress_percent: int
    stations: list[MapStationPayload]


class PublicExerciseChoice(ApiModel):
    id: str
    text: str


class PublicExercisePayload(ApiModel):
    """Learner-facing exercise payload (strictly omits answer, explanation, and translation)."""

    id: str
    slug: str
    order: int
    type: str
    jlpt_kind: int | None = None
    prompt: str
    body_text: str | None = None
    audio_transcript: str | None = None
    audio_url: str | None = None
    audio_mode: str | None = None
    choices: list[PublicExerciseChoice] = Field(default_factory=list)
    pieces: list[PublicExerciseChoice] = Field(default_factory=list)
    star_position: int | None = None
    difficulty: str
    tags: list[str] = Field(default_factory=list)


class LessonBlockPayload(ApiModel):
    id: str
    order: int
    type: str
    title_vi: str
    body_md: str
    body_html_sanitized: str
    audio_url: str | None = None
    audio_mode: str | None = None
    data: dict[str, Any] = Field(default_factory=dict)


class LessonVocabItemPayload(ApiModel):
    vocab_id: str
    word: str
    reading: str
    meaning_vi: str
    han_viet: str | None = None
    jlpt_level: str
    part_of_speech: str
    example_ja: str
    example_vi: str
    is_extra: bool
    is_review_word: bool
    topic_group: str | None = None
    in_srs_queue: bool = False


class LessonKanjiItemPayload(ApiModel):
    id: str
    literal: str
    is_core: bool
    onyomi: list[str]
    kunyomi: list[str]
    han_viet: list[str]
    meaning_vi: str | None = None
    examples: list[dict[str, Any]]
    reviewed: bool


class LessonGrammarItemPayload(ApiModel):
    id: str
    slug: str | None = None
    pattern: str
    formula: str
    meaning_vi: str
    connection_rules: str
    nuance_vi: str
    common_mistakes_vi: str
    example_ja: str
    example_vi: str
    example_furigana_json: dict[str, Any] | None = None


class LessonDetailPayload(ApiModel):
    course_slug: str
    station_slug: str
    station_order: int
    id: str
    slug: str
    day_number: int
    order: int
    title_vi: str
    objective_vi: str
    estimated_minutes: int
    kind: str
    is_optional: bool
    status: LessonStatus
    score: float | None = None
    linked_test_slug: str | None = None
    blocks: list[LessonBlockPayload]
    vocabulary: list[LessonVocabItemPayload]
    kanji: list[LessonKanjiItemPayload]
    grammar: list[LessonGrammarItemPayload]
    exercises: list[PublicExercisePayload]


class ExerciseAnswerSubmission(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    question_key: str = Field(min_length=1, max_length=120)
    answer_id: str | None = Field(default=None, max_length=120)
    sequence: list[str] | str | None = None


class LessonSubmitRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    client_event_id: str = Field(min_length=1, max_length=128)
    answers: list[ExerciseAnswerSubmission] = Field(default_factory=list, max_length=200)
    self_report_data: dict[str, Any] | None = None
    duration_seconds: int = Field(default=0, ge=0, le=14_400)


class GradedQuestionResult(ApiModel):
    question_key: str
    exercise_id: str | None = None
    section: str = "general"
    is_correct: bool
    selected_answer_id: str | None = None
    correct_answer_id: str | None = None
    correct_value: str | None = None
    explanation_vi: str = ""
    translation_vi: str | None = None
    was_seen_before: bool = False


class LessonSubmitPayload(ApiModel):
    deduplicated: bool
    lesson_slug: str
    status: LessonStatus
    score_pct: float
    passed: bool
    pass_threshold_pct: int
    correct_count: int
    total_count: int
    xp_awarded: int
    srs_enqueued_count: int
    srs_skipped_by_limit: int
    course_completed: bool
    unlocked_lesson_slugs: list[str] = Field(default_factory=list)
    unlocked_station_slugs: list[str] = Field(default_factory=list)
    results: list[GradedQuestionResult] = Field(default_factory=list)
    streak: StreakSummaryPayload


class TestOverviewPayload(ApiModel):
    id: str
    slug: str
    title: str
    kind: str
    station_slug: str | None = None
    day_number: int | None = None
    is_station_gate: bool
    gate_mode: str
    duration_minutes: int
    pass_score: int
    sections: list[dict[str, Any]]
    question_count: int
    active_attempt_id: str | None = None
    active_expires_at: datetime | None = None
    best_score: float | None = None
    latest_attempt_id: str | None = None
    latest_passed: bool | None = None
    attempt_count: int = 0


class StationDetailPayload(ApiModel):
    course_slug: str
    station: MapStationPayload
    gate_test: TestOverviewPayload | None = None


class TestQuestionPublicPayload(ApiModel):
    """Server-generated or shuffled static question (strictly omits answers/explanations)."""

    order: int
    section: str
    question_key: str
    exercise_id: str | None = None
    type: str
    jlpt_kind: int | None = None
    prompt: str
    body_text: str | None = None
    audio_transcript: str | None = None
    audio_url: str | None = None
    audio_mode: str | None = None
    choices: list[PublicExerciseChoice] = Field(default_factory=list)
    pieces: list[PublicExerciseChoice] = Field(default_factory=list)
    star_position: int | None = None
    points: int = 1
    was_seen_before: bool = False


class TestStartPayload(ApiModel):
    attempt_id: str
    course_slug: str
    test_slug: str
    title: str
    kind: str
    gate_mode: str
    pass_score: int
    duration_minutes: int
    started_at: datetime
    expires_at: datetime
    remaining_seconds: int
    server_now: datetime
    resumed: bool
    draft_answers: dict[str, Any] = Field(default_factory=dict)
    questions: list[TestQuestionPublicPayload]


class TestDraftSaveRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    attempt_id: str = Field(min_length=1, max_length=36)
    answers: dict[str, Any] = Field(default_factory=dict)


class TestDraftSavePayload(ApiModel):
    attempt_id: str
    saved_count: int
    remaining_seconds: int


class TestSubmitRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    attempt_id: str = Field(min_length=1, max_length=36)
    client_event_id: str = Field(min_length=1, max_length=128)
    answers: list[ExerciseAnswerSubmission] = Field(default_factory=list, max_length=300)
    duration_seconds: int = Field(default=0, ge=0, le=18_000)


class SectionScorePayload(ApiModel):
    section: str
    correct: int
    total: int
    score_pct: float


class TestReportPayload(ApiModel):
    attempt_id: str
    course_slug: str
    test_slug: str
    title: str
    kind: str
    gate_mode: str
    status: str
    passed: bool
    deduplicated: bool
    score_pct: float
    pass_score: int
    new_questions_score: float | None = None
    seen_questions_score: float | None = None
    new_questions_count: int = 0
    seen_questions_count: int = 0
    correct_count: int
    total_count: int
    started_at: datetime
    submitted_at: datetime | None = None
    xp_awarded: int = 0
    course_completed: bool = False
    unlocked_station_slugs: list[str] = Field(default_factory=list)
    section_scores: list[SectionScorePayload] = Field(default_factory=list)
    results: list[GradedQuestionResult] = Field(default_factory=list)
    streak: StreakSummaryPayload | None = None


class PlacementStartPayload(ApiModel):
    placement_attempt_id: str
    course_slug: str
    started_at: datetime
    expires_at: datetime
    remaining_seconds: int
    question_count: int
    questions: list[TestQuestionPublicPayload]


class PlacementSubmitRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    placement_attempt_id: str = Field(min_length=1, max_length=36)
    client_event_id: str = Field(min_length=1, max_length=128)
    answers: list[ExerciseAnswerSubmission] = Field(default_factory=list, max_length=100)


class PlacementReportPayload(ApiModel):
    placement_attempt_id: str
    course_slug: str
    deduplicated: bool
    score_pct: float
    correct_count: int
    total_count: int
    recommended_station_order: int
    unlocked_station_orders: list[int]
    results: list[GradedQuestionResult]
