"""SQLAlchemy ORM models for structured N4 90-day course roadmap, exercises, tests, and learner progress."""

from __future__ import annotations

from datetime import datetime
from typing import Any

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
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.models import new_uuid, utc_now

JSONB_TYPE = JSON().with_variant(postgresql.JSONB(astext_type=Text()), "postgresql")
TEXT_ARRAY_TYPE = JSON().with_variant(postgresql.ARRAY(Text()), "postgresql")


class Course(Base):
    """Top-level structured course (e.g., jlpt-n4-90d)."""

    __tablename__ = "courses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    level: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    version: Mapped[str] = mapped_column(String(32), nullable=False, default="1.0")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft", index=True)
    source: Mapped[str] = mapped_column(String(120), nullable=False, default="author-n4-90d")
    license: Mapped[str] = mapped_column(String(160), nullable=False, default="author-owned")
    default_daily_new_vocab_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    max_daily_new_vocab_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=40)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published_by_user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    stations: Mapped[list[Station]] = relationship(
        back_populates="course", cascade="all, delete-orphan"
    )
    tests: Mapped[list[CourseTest]] = relationship(
        back_populates="course", cascade="all, delete-orphan"
    )

    __table_args__ = (UniqueConstraint("slug", name="uq_courses_slug"),)


class Station(Base):
    """Ordered station along a course roadmap (11 stations for N4 90-day roadmap)."""

    __tablename__ = "stations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    course_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    title_vi: Mapped[str] = mapped_column(String(240), nullable=False)
    summary_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    phase_label: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    unlock_rule: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")

    course: Mapped[Course] = relationship(back_populates="stations")
    lessons: Mapped[list[Lesson]] = relationship(
        back_populates="station", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("slug", name="uq_stations_slug"),
        UniqueConstraint("course_id", "order", name="uq_stations_course_order"),
    )


class Lesson(Base):
    """Daily unit inside a station (days 1..90 with distinct kind)."""

    __tablename__ = "lessons"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    station_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    day_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    title_vi: Mapped[str] = mapped_column(String(240), nullable=False)
    objective_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    estimated_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=45)
    kind: Mapped[str] = mapped_column(String(32), nullable=False, default="learn", index=True)
    is_optional: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    source_lesson_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    linked_test_slug: Mapped[str | None] = mapped_column(String(80), nullable=True)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")

    station: Mapped[Station] = relationship(back_populates="lessons")
    blocks: Mapped[list[LessonBlock]] = relationship(
        back_populates="lesson", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("slug", name="uq_lessons_slug"),
        UniqueConstraint("station_id", "order", name="uq_lessons_station_order"),
    )


class LessonBlock(Base):
    """Structured content block inside a lesson (vocab, grammar, kanji, reading, listening, etc.)."""

    __tablename__ = "lesson_blocks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    lesson_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    title_vi: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    body_md: Mapped[str] = mapped_column(Text, nullable=False, default="")
    body_html_sanitized: Mapped[str] = mapped_column(Text, nullable=False, default="")
    audio_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    audio_mode: Mapped[str | None] = mapped_column(String(16), nullable=True)
    data: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")

    lesson: Mapped[Lesson] = relationship(back_populates="blocks")

    __table_args__ = (
        UniqueConstraint("lesson_id", "order", name="uq_lesson_blocks_lesson_order"),
    )


class KanjiItem(Base):
    """Kanji knowledge record linked to N4 lessons (480 characters, reviewed flag for drafts)."""

    __tablename__ = "kanji_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    literal: Mapped[str] = mapped_column(String(8), nullable=False)
    is_core: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    onyomi: Mapped[list[str]] = mapped_column(JSONB_TYPE, nullable=False, default=list)
    kunyomi: Mapped[list[str]] = mapped_column(JSONB_TYPE, nullable=False, default=list)
    han_viet: Mapped[list[str]] = mapped_column(JSONB_TYPE, nullable=False, default=list)
    meaning_vi: Mapped[str | None] = mapped_column(String(300), nullable=True)
    examples: Mapped[list[dict[str, Any]]] = mapped_column(JSONB_TYPE, nullable=False, default=list)
    source: Mapped[str] = mapped_column(String(80), nullable=False, default="author-n4-90d")
    reviewed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    __table_args__ = (UniqueConstraint("literal", name="uq_kanji_items_literal"),)


class LessonVocab(Base):
    """Association between a lesson and vocab_items with optional course-specific meaning override."""

    __tablename__ = "lesson_vocab"

    lesson_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True
    )
    vocab_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("vocab_items.id", ondelete="CASCADE"), primary_key=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_extra: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_review_word: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    meaning_vi: Mapped[str | None] = mapped_column(String(500), nullable=True)
    topic_group: Mapped[str | None] = mapped_column(String(160), nullable=True)

    __table_args__ = (
        Index("ix_lesson_vocab_lesson_extra_order", "lesson_id", "is_extra", "order"),
        Index("ix_lesson_vocab_vocab_id", "vocab_id"),
    )


class LessonKanji(Base):
    """Association between a lesson and kanji_items."""

    __tablename__ = "lesson_kanji"

    lesson_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True
    )
    kanji_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("kanji_items.id", ondelete="CASCADE"), primary_key=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    __table_args__ = (Index("ix_lesson_kanji_kanji_id", "kanji_id"),)


class LessonGrammar(Base):
    """Association between a lesson and grammar_points."""

    __tablename__ = "lesson_grammar"

    lesson_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True
    )
    grammar_point_id: Mapped[str] = mapped_column(
        String(80), ForeignKey("grammar_points.id", ondelete="CASCADE"), primary_key=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    __table_args__ = (Index("ix_lesson_grammar_grammar_id", "grammar_point_id"),)


class CourseTest(Base):
    """Timed weekly/cumulative/mock/final tests along a course roadmap."""

    __tablename__ = "tests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    course_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    station_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("stations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    day_number: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    kind: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    is_station_gate: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    gate_mode: Mapped[str] = mapped_column(String(24), nullable=False, default="score")
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    pass_score: Mapped[int] = mapped_column(Integer, nullable=False, default=70)
    sections: Mapped[list[dict[str, Any]]] = mapped_column(JSONB_TYPE, nullable=False, default=list)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")

    course: Mapped[Course] = relationship(back_populates="tests")

    __table_args__ = (UniqueConstraint("slug", name="uq_tests_slug"),)


class Exercise(Base):
    """Server-graded exercise belonging to a lesson or test (answer never exposed pre-submit)."""

    __tablename__ = "exercises"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(100), nullable=False)
    lesson_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=True, index=True
    )
    test_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("tests.id", ondelete="CASCADE"), nullable=True, index=True
    )
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    type: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    jlpt_kind: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    body_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    audio_transcript: Mapped[str | None] = mapped_column(Text, nullable=True)
    audio_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    audio_mode: Mapped[str | None] = mapped_column(String(16), nullable=True)
    options: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    answer: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    explanation_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    translation_vi: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list[str]] = mapped_column(TEXT_ARRAY_TYPE, nullable=False, default=list)
    difficulty: Mapped[str] = mapped_column(String(16), nullable=False, default="N4")
    reviewed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")

    __table_args__ = (
        UniqueConstraint("slug", name="uq_exercises_slug"),
        Index("ix_exercises_lesson_order", "lesson_id", "order"),
        Index("ix_exercises_test_order", "test_id", "order"),
    )


class TestQuestion(Base):
    """Question slot inside a structured test (referencing an Exercise or inline dynamic spec)."""

    __tablename__ = "test_questions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    test_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("tests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    section: Mapped[str] = mapped_column(String(40), nullable=False, default="general")
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    exercise_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("exercises.id", ondelete="CASCADE"), nullable=True, index=True
    )
    inline_spec: Mapped[dict[str, Any] | None] = mapped_column(JSONB_TYPE, nullable=True)
    points: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    __table_args__ = (UniqueConstraint("test_id", "order", name="uq_test_questions_test_order"),)


class ContentIssue(Base):
    """Ingest and editorial review issues logged without mutating source Japanese text."""

    __tablename__ = "content_issues"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    course_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("courses.id", ondelete="CASCADE"), nullable=True, index=True
    )
    issue_key: Mapped[str] = mapped_column(String(160), nullable=False)
    issue_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(16), nullable=False, default="warning")
    location: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    message_vi: Mapped[str] = mapped_column(Text, nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="open", index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (UniqueConstraint("issue_key", name="uq_content_issues_key"),)


class UserCourseSetting(Base):
    """Per-user course preferences (daily new vocab cap 1..40, placement & completion state)."""

    __tablename__ = "user_course_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    course_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    daily_new_vocab_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    current_station_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("stations.id", ondelete="SET NULL"), nullable=True
    )
    placement_station_order: Mapped[int | None] = mapped_column(Integer, nullable=True)
    placement_completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    course_completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        UniqueConstraint("user_id", "course_id", name="uq_user_course_settings_user_course"),
    )


class UserStationProgress(Base):
    """Per-user unlock and completion status for each station on the roadmap."""

    __tablename__ = "user_station_progress"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    station_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="locked")
    best_quiz_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    unlocked_via: Mapped[str | None] = mapped_column(String(24), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        UniqueConstraint("user_id", "station_id", name="uq_user_station_progress_user_station"),
    )


class UserLessonProgress(Base):
    """Per-user lesson completion, score, self-report payload, and SRS enqueue marker."""

    __tablename__ = "user_lesson_progress"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    lesson_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="locked")
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    self_report_data: Mapped[dict[str, Any] | None] = mapped_column(JSONB_TYPE, nullable=True)
    srs_enqueued_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_progress_user_lesson"),
    )


class TestAttempt(Base):
    """Server-timed test attempt storing per-attempt shuffled snapshot and split new/seen scores."""

    __tablename__ = "test_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    test_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("tests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    attempt_seed: Mapped[str] = mapped_column(String(80), nullable=False)
    questions_snapshot: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB_TYPE, nullable=False, default=list
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="in_progress")
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    new_questions_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    seen_questions_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    section_scores: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    draft_answers_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB_TYPE, nullable=False, default=dict
    )
    graded_results_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB_TYPE, nullable=False, default=list
    )
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    client_event_id: Mapped[str | None] = mapped_column(String(128), nullable=True)

    __table_args__ = (
        UniqueConstraint("client_event_id", name="uq_test_attempts_client_event_id"),
        Index("ix_test_attempts_user_test", "user_id", "test_id", "started_at"),
    )


class ExerciseAttempt(Base):
    """Idempotent individual exercise answer log tied to lesson or test attempt."""

    __tablename__ = "exercise_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exercise_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("exercises.id", ondelete="CASCADE"), nullable=True, index=True
    )
    question_key: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    lesson_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="SET NULL"), nullable=True, index=True
    )
    test_attempt_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("test_attempts.id", ondelete="SET NULL"), nullable=True, index=True
    )
    answer: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False)
    was_seen_before: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    client_event_id: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    __table_args__ = (
        UniqueConstraint("client_event_id", name="uq_exercise_attempts_client_event_id"),
    )


class UserSeenQuestion(Base):
    """Tracks previously encountered questions per user so mock estimates isolate unseen items."""

    __tablename__ = "user_seen_questions"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    question_id: Mapped[str] = mapped_column(String(120), primary_key=True)
    times_seen: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    first_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        Index("ix_user_seen_questions_user_first_seen", "user_id", "first_seen_at"),
    )


class LessonSubmission(Base):
    """Idempotent submission record for a course lesson (keyed by client_event_id)."""

    __tablename__ = "lesson_submissions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    lesson_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False, index=True
    )
    client_event_id: Mapped[str] = mapped_column(String(128), nullable=False)
    score_pct: Mapped[float] = mapped_column(Float, nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False)
    xp_awarded: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    result_json: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    __table_args__ = (
        UniqueConstraint("client_event_id", name="uq_lesson_submissions_client_event_id"),
        Index("ix_lesson_submissions_user_lesson", "user_id", "lesson_id", "created_at"),
    )


class PlacementAttempt(Base):
    """Short server-graded placement diagnostic per course to unlock initial stations."""

    __tablename__ = "placement_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    course_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    questions_snapshot: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB_TYPE, nullable=False, default=list
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="in_progress")
    score_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    recommended_station_order: Mapped[int | None] = mapped_column(Integer, nullable=True)
    unlocked_station_orders: Mapped[list[int]] = mapped_column(
        JSONB_TYPE, nullable=False, default=list
    )
    result_json: Mapped[dict[str, Any]] = mapped_column(JSONB_TYPE, nullable=False, default=dict)
    client_event_id: Mapped[str | None] = mapped_column(String(128), nullable=True)

    __table_args__ = (
        UniqueConstraint("client_event_id", name="uq_placement_attempts_client_event_id"),
        Index("ix_placement_attempts_user_course", "user_id", "course_id", "started_at"),
    )
