"""N4 90-day course roadmap, exercises, timed tests, and learner progress tables.

Revision ID: 0008_n4_course_roadmap
Revises: 0007_f2_pon_items
Create Date: 2026-12-16 09:05:00
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0008_n4_course_roadmap"
down_revision = "0007_f2_pon_items"
branch_labels = None
depends_on = None

JSONB_TYPE = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")
TEXT_ARRAY_TYPE = sa.JSON().with_variant(postgresql.ARRAY(sa.Text()), "postgresql")


def upgrade() -> None:
    with op.batch_alter_table("vocab_items") as batch_op:
        batch_op.add_column(sa.Column("anki_guid", sa.String(length=64), nullable=True))
        batch_op.create_unique_constraint("uq_vocab_items_anki_guid", ["anki_guid"])
        batch_op.create_index("ix_vocab_items_word_reading", ["word", "reading"], unique=False)
        batch_op.create_index("ix_vocab_items_source", ["source"], unique=False)

    with op.batch_alter_table("grammar_points") as batch_op:
        batch_op.add_column(sa.Column("slug", sa.String(length=80), nullable=True))
        batch_op.add_column(
            sa.Column("formula", sa.Text(), nullable=False, server_default="")
        )
        batch_op.add_column(
            sa.Column("example_ja", sa.Text(), nullable=False, server_default="")
        )
        batch_op.add_column(
            sa.Column("example_vi", sa.Text(), nullable=False, server_default="")
        )
        batch_op.add_column(sa.Column("example_furigana_json", sa.JSON(), nullable=True))
        batch_op.add_column(sa.Column("content_hash", sa.String(length=64), nullable=True))
        batch_op.create_unique_constraint("uq_grammar_points_slug", ["slug"])

    op.create_table(
        "courses",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("level", sa.String(length=16), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("version", sa.String(length=32), nullable=False, server_default="1.0"),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="draft"),
        sa.Column("source", sa.String(length=120), nullable=False, server_default="author-n4-90d"),
        sa.Column("license", sa.String(length=160), nullable=False, server_default="author-owned"),
        sa.Column(
            "default_daily_new_vocab_limit", sa.Integer(), nullable=False, server_default="20"
        ),
        sa.Column(
            "max_daily_new_vocab_limit", sa.Integer(), nullable=False, server_default="40"
        ),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_courses_slug"),
    )
    op.create_index("ix_courses_level", "courses", ["level"], unique=False)
    op.create_index("ix_courses_status", "courses", ["status"], unique=False)

    op.create_table(
        "stations",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("course_id", sa.String(length=36), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("title_vi", sa.String(length=240), nullable=False),
        sa.Column("summary_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("phase_label", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("unlock_rule", JSONB_TYPE, nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_stations_slug"),
        sa.UniqueConstraint("course_id", "order", name="uq_stations_course_order"),
    )
    op.create_index("ix_stations_course_id", "stations", ["course_id"], unique=False)

    op.create_table(
        "lessons",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("station_id", sa.String(length=36), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("day_number", sa.Integer(), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("title_vi", sa.String(length=240), nullable=False),
        sa.Column("objective_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("estimated_minutes", sa.Integer(), nullable=False, server_default="45"),
        sa.Column("kind", sa.String(length=32), nullable=False, server_default="learn"),
        sa.Column("is_optional", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("source_lesson_number", sa.Integer(), nullable=True),
        sa.Column("linked_test_slug", sa.String(length=80), nullable=True),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.ForeignKeyConstraint(["station_id"], ["stations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_lessons_slug"),
        sa.UniqueConstraint("station_id", "order", name="uq_lessons_station_order"),
    )
    op.create_index("ix_lessons_station_id", "lessons", ["station_id"], unique=False)
    op.create_index("ix_lessons_day_number", "lessons", ["day_number"], unique=False)
    op.create_index("ix_lessons_kind", "lessons", ["kind"], unique=False)

    op.create_table(
        "lesson_blocks",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("lesson_id", sa.String(length=36), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("type", sa.String(length=32), nullable=False),
        sa.Column("title_vi", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("body_md", sa.Text(), nullable=False, server_default=""),
        sa.Column("body_html_sanitized", sa.Text(), nullable=False, server_default=""),
        sa.Column("audio_url", sa.String(length=255), nullable=True),
        sa.Column("audio_mode", sa.String(length=16), nullable=True),
        sa.Column("data", JSONB_TYPE, nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("lesson_id", "order", name="uq_lesson_blocks_lesson_order"),
    )
    op.create_index("ix_lesson_blocks_lesson_id", "lesson_blocks", ["lesson_id"], unique=False)
    op.create_index("ix_lesson_blocks_type", "lesson_blocks", ["type"], unique=False)

    op.create_table(
        "kanji_items",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("literal", sa.String(length=8), nullable=False),
        sa.Column("is_core", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("onyomi", JSONB_TYPE, nullable=False),
        sa.Column("kunyomi", JSONB_TYPE, nullable=False),
        sa.Column("han_viet", JSONB_TYPE, nullable=False),
        sa.Column("meaning_vi", sa.String(length=300), nullable=True),
        sa.Column("examples", JSONB_TYPE, nullable=False),
        sa.Column("source", sa.String(length=80), nullable=False, server_default="author-n4-90d"),
        sa.Column("reviewed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("literal", name="uq_kanji_items_literal"),
    )
    op.create_index("ix_kanji_items_is_core", "kanji_items", ["is_core"], unique=False)
    op.create_index("ix_kanji_items_reviewed", "kanji_items", ["reviewed"], unique=False)

    op.create_table(
        "lesson_vocab",
        sa.Column("lesson_id", sa.String(length=36), nullable=False),
        sa.Column("vocab_id", sa.String(length=36), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_extra", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_review_word", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("meaning_vi", sa.String(length=500), nullable=True),
        sa.Column("topic_group", sa.String(length=160), nullable=True),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["vocab_id"], ["vocab_items.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("lesson_id", "vocab_id"),
    )
    op.create_index(
        "ix_lesson_vocab_lesson_extra_order",
        "lesson_vocab",
        ["lesson_id", "is_extra", "order"],
        unique=False,
    )
    op.create_index("ix_lesson_vocab_vocab_id", "lesson_vocab", ["vocab_id"], unique=False)

    op.create_table(
        "lesson_kanji",
        sa.Column("lesson_id", sa.String(length=36), nullable=False),
        sa.Column("kanji_id", sa.String(length=36), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(["kanji_id"], ["kanji_items.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("lesson_id", "kanji_id"),
    )
    op.create_index("ix_lesson_kanji_kanji_id", "lesson_kanji", ["kanji_id"], unique=False)

    op.create_table(
        "lesson_grammar",
        sa.Column("lesson_id", sa.String(length=36), nullable=False),
        sa.Column("grammar_point_id", sa.String(length=80), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(["grammar_point_id"], ["grammar_points.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("lesson_id", "grammar_point_id"),
    )
    op.create_index(
        "ix_lesson_grammar_grammar_id", "lesson_grammar", ["grammar_point_id"], unique=False
    )

    op.create_table(
        "tests",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("course_id", sa.String(length=36), nullable=False),
        sa.Column("station_id", sa.String(length=36), nullable=True),
        sa.Column("day_number", sa.Integer(), nullable=True),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("kind", sa.String(length=32), nullable=False),
        sa.Column("is_station_gate", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("gate_mode", sa.String(length=24), nullable=False, server_default="score"),
        sa.Column("duration_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("pass_score", sa.Integer(), nullable=False, server_default="70"),
        sa.Column("sections", JSONB_TYPE, nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["station_id"], ["stations.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_tests_slug"),
    )
    op.create_index("ix_tests_course_id", "tests", ["course_id"], unique=False)
    op.create_index("ix_tests_station_id", "tests", ["station_id"], unique=False)
    op.create_index("ix_tests_day_number", "tests", ["day_number"], unique=False)
    op.create_index("ix_tests_kind", "tests", ["kind"], unique=False)

    op.create_table(
        "exercises",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("slug", sa.String(length=100), nullable=False),
        sa.Column("lesson_id", sa.String(length=36), nullable=True),
        sa.Column("test_id", sa.String(length=36), nullable=True),
        sa.Column("order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("type", sa.String(length=24), nullable=False),
        sa.Column("jlpt_kind", sa.Integer(), nullable=True),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("body_text", sa.Text(), nullable=True),
        sa.Column("audio_transcript", sa.Text(), nullable=True),
        sa.Column("audio_url", sa.String(length=255), nullable=True),
        sa.Column("audio_mode", sa.String(length=16), nullable=True),
        sa.Column("options", JSONB_TYPE, nullable=False),
        sa.Column("answer", JSONB_TYPE, nullable=False),
        sa.Column("explanation_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("translation_vi", sa.Text(), nullable=True),
        sa.Column("tags", TEXT_ARRAY_TYPE, nullable=False),
        sa.Column("difficulty", sa.String(length=16), nullable=False, server_default="N4"),
        sa.Column("reviewed", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("content_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["test_id"], ["tests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_exercises_slug"),
    )
    op.create_index("ix_exercises_lesson_id", "exercises", ["lesson_id"], unique=False)
    op.create_index("ix_exercises_test_id", "exercises", ["test_id"], unique=False)
    op.create_index("ix_exercises_type", "exercises", ["type"], unique=False)
    op.create_index("ix_exercises_jlpt_kind", "exercises", ["jlpt_kind"], unique=False)
    op.create_index("ix_exercises_lesson_order", "exercises", ["lesson_id", "order"], unique=False)
    op.create_index("ix_exercises_test_order", "exercises", ["test_id", "order"], unique=False)

    op.create_table(
        "test_questions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("test_id", sa.String(length=36), nullable=False),
        sa.Column("section", sa.String(length=40), nullable=False, server_default="general"),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("exercise_id", sa.String(length=36), nullable=True),
        sa.Column("inline_spec", JSONB_TYPE, nullable=True),
        sa.Column("points", sa.Integer(), nullable=False, server_default="1"),
        sa.ForeignKeyConstraint(["exercise_id"], ["exercises.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["test_id"], ["tests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("test_id", "order", name="uq_test_questions_test_order"),
    )
    op.create_index("ix_test_questions_test_id", "test_questions", ["test_id"], unique=False)
    op.create_index(
        "ix_test_questions_exercise_id", "test_questions", ["exercise_id"], unique=False
    )

    op.create_table(
        "content_issues",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("course_id", sa.String(length=36), nullable=True),
        sa.Column("issue_key", sa.String(length=160), nullable=False),
        sa.Column("issue_type", sa.String(length=40), nullable=False),
        sa.Column("severity", sa.String(length=16), nullable=False, server_default="warning"),
        sa.Column("location", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("message_vi", sa.Text(), nullable=False),
        sa.Column("payload", JSONB_TYPE, nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("issue_key", name="uq_content_issues_key"),
    )
    op.create_index("ix_content_issues_course_id", "content_issues", ["course_id"], unique=False)
    op.create_index("ix_content_issues_issue_type", "content_issues", ["issue_type"], unique=False)
    op.create_index("ix_content_issues_status", "content_issues", ["status"], unique=False)

    op.create_table(
        "user_course_settings",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("course_id", sa.String(length=36), nullable=False),
        sa.Column("daily_new_vocab_limit", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("current_station_id", sa.String(length=36), nullable=True),
        sa.Column("placement_station_order", sa.Integer(), nullable=True),
        sa.Column("placement_completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("course_completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["current_station_id"], ["stations.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id", "course_id", name="uq_user_course_settings_user_course"
        ),
    )
    op.create_index(
        "ix_user_course_settings_user_id", "user_course_settings", ["user_id"], unique=False
    )
    op.create_index(
        "ix_user_course_settings_course_id", "user_course_settings", ["course_id"], unique=False
    )

    op.create_table(
        "user_station_progress",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("station_id", sa.String(length=36), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="locked"),
        sa.Column("best_quiz_score", sa.Float(), nullable=True),
        sa.Column("unlocked_via", sa.String(length=24), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["station_id"], ["stations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id", "station_id", name="uq_user_station_progress_user_station"
        ),
    )
    op.create_index(
        "ix_user_station_progress_user_id", "user_station_progress", ["user_id"], unique=False
    )
    op.create_index(
        "ix_user_station_progress_station_id",
        "user_station_progress",
        ["station_id"],
        unique=False,
    )

    op.create_table(
        "user_lesson_progress",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("lesson_id", sa.String(length=36), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="locked"),
        sa.Column("score", sa.Float(), nullable=True),
        sa.Column("self_report_data", JSONB_TYPE, nullable=True),
        sa.Column("srs_enqueued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id", "lesson_id", name="uq_user_lesson_progress_user_lesson"
        ),
    )
    op.create_index(
        "ix_user_lesson_progress_user_id", "user_lesson_progress", ["user_id"], unique=False
    )
    op.create_index(
        "ix_user_lesson_progress_lesson_id", "user_lesson_progress", ["lesson_id"], unique=False
    )

    op.create_table(
        "test_attempts",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("test_id", sa.String(length=36), nullable=False),
        sa.Column("attempt_seed", sa.String(length=80), nullable=False),
        sa.Column("questions_snapshot", JSONB_TYPE, nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="in_progress"),
        sa.Column("score", sa.Float(), nullable=True),
        sa.Column("new_questions_score", sa.Float(), nullable=True),
        sa.Column("seen_questions_score", sa.Float(), nullable=True),
        sa.Column("section_scores", JSONB_TYPE, nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=True),
        sa.Column("client_event_id", sa.String(length=128), nullable=True),
        sa.ForeignKeyConstraint(["test_id"], ["tests.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("client_event_id", name="uq_test_attempts_client_event_id"),
    )
    op.create_index("ix_test_attempts_user_id", "test_attempts", ["user_id"], unique=False)
    op.create_index("ix_test_attempts_test_id", "test_attempts", ["test_id"], unique=False)
    op.create_index(
        "ix_test_attempts_user_test",
        "test_attempts",
        ["user_id", "test_id", "started_at"],
        unique=False,
    )

    op.create_table(
        "exercise_attempts",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("exercise_id", sa.String(length=36), nullable=True),
        sa.Column("question_key", sa.String(length=120), nullable=False),
        sa.Column("lesson_id", sa.String(length=36), nullable=True),
        sa.Column("test_attempt_id", sa.String(length=36), nullable=True),
        sa.Column("answer", JSONB_TYPE, nullable=False),
        sa.Column("is_correct", sa.Boolean(), nullable=False),
        sa.Column("was_seen_before", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("duration_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("client_event_id", sa.String(length=128), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["exercise_id"], ["exercises.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["test_attempt_id"], ["test_attempts.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("client_event_id", name="uq_exercise_attempts_client_event_id"),
    )
    op.create_index(
        "ix_exercise_attempts_user_id", "exercise_attempts", ["user_id"], unique=False
    )
    op.create_index(
        "ix_exercise_attempts_exercise_id", "exercise_attempts", ["exercise_id"], unique=False
    )
    op.create_index(
        "ix_exercise_attempts_question_key", "exercise_attempts", ["question_key"], unique=False
    )
    op.create_index(
        "ix_exercise_attempts_lesson_id", "exercise_attempts", ["lesson_id"], unique=False
    )
    op.create_index(
        "ix_exercise_attempts_test_attempt_id",
        "exercise_attempts",
        ["test_attempt_id"],
        unique=False,
    )
    op.create_index(
        "ix_exercise_attempts_created_at", "exercise_attempts", ["created_at"], unique=False
    )

    op.create_table(
        "user_seen_questions",
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("question_id", sa.String(length=120), nullable=False),
        sa.Column("times_seen", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "question_id"),
    )
    op.create_index(
        "ix_user_seen_questions_user_first_seen",
        "user_seen_questions",
        ["user_id", "first_seen_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_user_seen_questions_user_first_seen", table_name="user_seen_questions")
    op.drop_table("user_seen_questions")

    op.drop_index("ix_exercise_attempts_created_at", table_name="exercise_attempts")
    op.drop_index("ix_exercise_attempts_test_attempt_id", table_name="exercise_attempts")
    op.drop_index("ix_exercise_attempts_lesson_id", table_name="exercise_attempts")
    op.drop_index("ix_exercise_attempts_question_key", table_name="exercise_attempts")
    op.drop_index("ix_exercise_attempts_exercise_id", table_name="exercise_attempts")
    op.drop_index("ix_exercise_attempts_user_id", table_name="exercise_attempts")
    op.drop_table("exercise_attempts")

    op.drop_index("ix_test_attempts_user_test", table_name="test_attempts")
    op.drop_index("ix_test_attempts_test_id", table_name="test_attempts")
    op.drop_index("ix_test_attempts_user_id", table_name="test_attempts")
    op.drop_table("test_attempts")

    op.drop_index("ix_user_lesson_progress_lesson_id", table_name="user_lesson_progress")
    op.drop_index("ix_user_lesson_progress_user_id", table_name="user_lesson_progress")
    op.drop_table("user_lesson_progress")

    op.drop_index("ix_user_station_progress_station_id", table_name="user_station_progress")
    op.drop_index("ix_user_station_progress_user_id", table_name="user_station_progress")
    op.drop_table("user_station_progress")

    op.drop_index("ix_user_course_settings_course_id", table_name="user_course_settings")
    op.drop_index("ix_user_course_settings_user_id", table_name="user_course_settings")
    op.drop_table("user_course_settings")

    op.drop_index("ix_content_issues_status", table_name="content_issues")
    op.drop_index("ix_content_issues_issue_type", table_name="content_issues")
    op.drop_index("ix_content_issues_course_id", table_name="content_issues")
    op.drop_table("content_issues")

    op.drop_index("ix_test_questions_exercise_id", table_name="test_questions")
    op.drop_index("ix_test_questions_test_id", table_name="test_questions")
    op.drop_table("test_questions")

    op.drop_index("ix_exercises_test_order", table_name="exercises")
    op.drop_index("ix_exercises_lesson_order", table_name="exercises")
    op.drop_index("ix_exercises_jlpt_kind", table_name="exercises")
    op.drop_index("ix_exercises_type", table_name="exercises")
    op.drop_index("ix_exercises_test_id", table_name="exercises")
    op.drop_index("ix_exercises_lesson_id", table_name="exercises")
    op.drop_table("exercises")

    op.drop_index("ix_tests_kind", table_name="tests")
    op.drop_index("ix_tests_day_number", table_name="tests")
    op.drop_index("ix_tests_station_id", table_name="tests")
    op.drop_index("ix_tests_course_id", table_name="tests")
    op.drop_table("tests")

    op.drop_index("ix_lesson_grammar_grammar_id", table_name="lesson_grammar")
    op.drop_table("lesson_grammar")

    op.drop_index("ix_lesson_kanji_kanji_id", table_name="lesson_kanji")
    op.drop_table("lesson_kanji")

    op.drop_index("ix_lesson_vocab_vocab_id", table_name="lesson_vocab")
    op.drop_index("ix_lesson_vocab_lesson_extra_order", table_name="lesson_vocab")
    op.drop_table("lesson_vocab")

    op.drop_index("ix_kanji_items_reviewed", table_name="kanji_items")
    op.drop_index("ix_kanji_items_is_core", table_name="kanji_items")
    op.drop_table("kanji_items")

    op.drop_index("ix_lesson_blocks_type", table_name="lesson_blocks")
    op.drop_index("ix_lesson_blocks_lesson_id", table_name="lesson_blocks")
    op.drop_table("lesson_blocks")

    op.drop_index("ix_lessons_kind", table_name="lessons")
    op.drop_index("ix_lessons_day_number", table_name="lessons")
    op.drop_index("ix_lessons_station_id", table_name="lessons")
    op.drop_table("lessons")

    op.drop_index("ix_stations_course_id", table_name="stations")
    op.drop_table("stations")

    op.drop_index("ix_courses_status", table_name="courses")
    op.drop_index("ix_courses_level", table_name="courses")
    op.drop_table("courses")

    with op.batch_alter_table("grammar_points") as batch_op:
        batch_op.drop_constraint("uq_grammar_points_slug", type_="unique")
        batch_op.drop_column("content_hash")
        batch_op.drop_column("example_furigana_json")
        batch_op.drop_column("example_vi")
        batch_op.drop_column("example_ja")
        batch_op.drop_column("formula")
        batch_op.drop_column("slug")

    with op.batch_alter_table("vocab_items") as batch_op:
        batch_op.drop_index("ix_vocab_items_source")
        batch_op.drop_index("ix_vocab_items_word_reading")
        batch_op.drop_constraint("uq_vocab_items_anki_guid", type_="unique")
        batch_op.drop_column("anki_guid")
