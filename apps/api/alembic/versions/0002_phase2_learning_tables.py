"""Phase 2 learning tables: profiles, attempts, streaks, SRS cards, notebook, reports, AI cache.

Revision ID: 0002_phase2_learning_tables
Revises: 0001_initial_core_schema
Create Date: 2026-12-09 09:20:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0002_phase2_learning_tables"
down_revision = "0001_initial_core_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_profiles",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("goals", sa.JSON(), nullable=False),
        sa.Column("target_level", sa.String(length=20), nullable=False, server_default="N5"),
        sa.Column("daily_goal_minutes", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("show_furigana", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("user_id"),
    )

    op.create_table(
        "attempts",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("question_id", sa.String(length=120), nullable=False),
        sa.Column("question_prompt", sa.Text(), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("is_correct", sa.Boolean(), nullable=False),
        sa.Column("time_spent_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("skill", sa.String(length=32), nullable=False),
        sa.Column("level", sa.String(length=10), nullable=False),
        sa.Column("grammar_point_id", sa.String(length=120), nullable=True),
        sa.Column("kanji_literal", sa.String(length=16), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_attempts_user_id", "attempts", ["user_id"])
    op.create_index("ix_attempts_question_id", "attempts", ["question_id"])
    op.create_index("ix_attempts_skill", "attempts", ["skill"])
    op.create_index("ix_attempts_level", "attempts", ["level"])
    op.create_index("ix_attempts_grammar_point_id", "attempts", ["grammar_point_id"])
    op.create_index("ix_attempts_kanji_literal", "attempts", ["kanji_literal"])
    op.create_index("ix_attempts_created_at", "attempts", ["created_at"])
    op.create_index("ix_attempts_user_skill_level", "attempts", ["user_id", "skill", "level"])

    op.create_table(
        "user_streaks",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("xp", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("streak_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("longest_streak", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_studied_date", sa.Date(), nullable=True),
        sa.Column("today_attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("today_correct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("today_reviews", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("user_id"),
    )

    op.create_table(
        "srs_cards",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("card_key", sa.String(length=120), nullable=False),
        sa.Column("item_type", sa.String(length=24), nullable=False, server_default="vocab"),
        sa.Column("level", sa.String(length=10), nullable=False, server_default="N5"),
        sa.Column("prompt", sa.String(length=255), nullable=False),
        sa.Column("reading", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("meaning", sa.String(length=500), nullable=False),
        sa.Column("algorithm", sa.String(length=16), nullable=False, server_default="sm2"),
        sa.Column("ease", sa.Float(), nullable=False, server_default="2.5"),
        sa.Column("interval_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("repetitions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("lapses", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("state", sa.String(length=20), nullable=False, server_default="new"),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("user_id", "card_key", name="uq_srs_cards_user_card_key"),
    )
    op.create_index("ix_srs_cards_user_id", "srs_cards", ["user_id"])
    op.create_index("ix_srs_cards_user_due", "srs_cards", ["user_id", "due_at"])

    op.create_table(
        "notebook_words",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("word", sa.String(length=120), nullable=False),
        sa.Column("reading", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("han_viet", sa.String(length=120), nullable=True),
        sa.Column("meaning", sa.String(length=500), nullable=False),
        sa.Column("level", sa.String(length=10), nullable=False, server_default="N5"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_known", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("needs_attention", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("user_id", "word", "reading", name="uq_notebook_user_word_reading"),
    )
    op.create_index("ix_notebook_words_user_id", "notebook_words", ["user_id"])

    op.create_table(
        "error_reports",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), nullable=True),
        sa.Column("target_type", sa.String(length=40), nullable=False),
        sa.Column("target_id", sa.String(length=120), nullable=False),
        sa.Column("reason", sa.String(length=120), nullable=False),
        sa.Column("details", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="open"),
        sa.Column("reviewer_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
    )
    op.create_index("ix_error_reports_user_id", "error_reports", ["user_id"])
    op.create_index("ix_error_reports_target_type", "error_reports", ["target_type"])
    op.create_index("ix_error_reports_target_id", "error_reports", ["target_id"])
    op.create_index("ix_error_reports_status", "error_reports", ["status"])

    op.create_table(
        "ai_cache_entries",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("cache_key", sa.String(length=128), nullable=False),
        sa.Column("task_type", sa.String(length=40), nullable=False),
        sa.Column("provider", sa.String(length=40), nullable=False),
        sa.Column("review_status", sa.String(length=24), nullable=False, server_default="unreviewed"),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("cache_key"),
    )
    op.create_index("ix_ai_cache_entries_cache_key", "ai_cache_entries", ["cache_key"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_ai_cache_entries_cache_key", table_name="ai_cache_entries")
    op.drop_table("ai_cache_entries")
    op.drop_index("ix_error_reports_status", table_name="error_reports")
    op.drop_index("ix_error_reports_target_id", table_name="error_reports")
    op.drop_index("ix_error_reports_target_type", table_name="error_reports")
    op.drop_index("ix_error_reports_user_id", table_name="error_reports")
    op.drop_table("error_reports")
    op.drop_index("ix_notebook_words_user_id", table_name="notebook_words")
    op.drop_table("notebook_words")
    op.drop_index("ix_srs_cards_user_due", table_name="srs_cards")
    op.drop_index("ix_srs_cards_user_id", table_name="srs_cards")
    op.drop_table("srs_cards")
    op.drop_table("user_streaks")
    op.drop_index("ix_attempts_user_skill_level", table_name="attempts")
    op.drop_index("ix_attempts_created_at", table_name="attempts")
    op.drop_index("ix_attempts_kanji_literal", table_name="attempts")
    op.drop_index("ix_attempts_grammar_point_id", table_name="attempts")
    op.drop_index("ix_attempts_level", table_name="attempts")
    op.drop_index("ix_attempts_skill", table_name="attempts")
    op.drop_index("ix_attempts_question_id", table_name="attempts")
    op.drop_index("ix_attempts_user_id", table_name="attempts")
    op.drop_table("attempts")
    op.drop_table("user_profiles")
