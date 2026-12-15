"""F3 vocabulary & simplified SM-2 SRS tables (vocab_items, user_vocab, review_logs).

Revision ID: 0006_f3_vocab_srs_tables
Revises: 0005_f1_streaks_and_activity_events
Create Date: 2026-12-15 00:05:00
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0006_f3_vocab_srs_tables"
down_revision = "0005_f1_streaks_and_activity_events"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "user_profiles",
        sa.Column("daily_new_limit", sa.Integer(), nullable=False, server_default="10"),
    )
    op.add_column(
        "user_profiles",
        sa.Column("daily_review_limit", sa.Integer(), nullable=False, server_default="100"),
    )

    op.create_table(
        "vocab_items",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("owner_user_id", sa.String(length=36), nullable=True),
        sa.Column("word", sa.String(length=120), nullable=False),
        sa.Column("reading", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("meaning_vi", sa.String(length=500), nullable=False),
        sa.Column("han_viet", sa.String(length=120), nullable=True),
        sa.Column("jlpt_level", sa.String(length=10), nullable=False, server_default="N5"),
        sa.Column("part_of_speech", sa.String(length=40), nullable=False, server_default="noun"),
        sa.Column("example_ja", sa.Text(), nullable=False, server_default=""),
        sa.Column("example_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("audio_url", sa.String(length=255), nullable=True),
        sa.Column("source", sa.String(length=40), nullable=False, server_default="manual"),
        sa.Column("tags_json", sa.JSON(), nullable=False),
        sa.Column("mnemonic_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_vocab_items_owner_user_id", "vocab_items", ["owner_user_id"], unique=False)
    op.create_index("ix_vocab_items_word", "vocab_items", ["word"], unique=False)
    op.create_index("ix_vocab_items_jlpt_level", "vocab_items", ["jlpt_level"], unique=False)

    op.create_table(
        "user_vocab",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("vocab_id", sa.String(length=36), nullable=False),
        sa.Column("ease", sa.Float(), nullable=False, server_default="2.5"),
        sa.Column("interval_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reps", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("lapses", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("state", sa.String(length=24), nullable=False, server_default="new"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_leech", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("last_reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["vocab_id"], ["vocab_items.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "vocab_id", name="uq_user_vocab_user_vocab"),
    )
    op.create_index("ix_user_vocab_user_id", "user_vocab", ["user_id"], unique=False)
    op.create_index("ix_user_vocab_vocab_id", "user_vocab", ["vocab_id"], unique=False)
    op.create_index(
        "ix_user_vocab_user_state_due", "user_vocab", ["user_id", "state", "due_at"], unique=False
    )

    op.create_table(
        "review_logs",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("vocab_id", sa.String(length=36), nullable=False),
        sa.Column("user_vocab_id", sa.String(length=36), nullable=False),
        sa.Column("grade", sa.String(length=16), nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("mode", sa.String(length=32), nullable=False, server_default="flashcard"),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("client_event_id", sa.String(length=128), nullable=False),
        sa.Column("prev_state_json", sa.JSON(), nullable=True),
        sa.Column("undone_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["vocab_id"], ["vocab_items.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_vocab_id"], ["user_vocab.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "client_event_id", name="uq_review_logs_user_client_event"),
    )
    op.create_index("ix_review_logs_user_id", "review_logs", ["user_id"], unique=False)
    op.create_index("ix_review_logs_user_vocab_id", "review_logs", ["user_vocab_id"], unique=False)
    op.create_index(
        "ix_review_logs_user_reviewed", "review_logs", ["user_id", "reviewed_at"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_review_logs_user_reviewed", table_name="review_logs")
    op.drop_index("ix_review_logs_user_vocab_id", table_name="review_logs")
    op.drop_index("ix_review_logs_user_id", table_name="review_logs")
    op.drop_table("review_logs")
    op.drop_index("ix_user_vocab_user_state_due", table_name="user_vocab")
    op.drop_index("ix_user_vocab_vocab_id", table_name="user_vocab")
    op.drop_index("ix_user_vocab_user_id", table_name="user_vocab")
    op.drop_table("user_vocab")
    op.drop_index("ix_vocab_items_jlpt_level", table_name="vocab_items")
    op.drop_index("ix_vocab_items_word", table_name="vocab_items")
    op.drop_index("ix_vocab_items_owner_user_id", table_name="vocab_items")
    op.drop_table("vocab_items")
    op.drop_column("user_profiles", "daily_review_limit")
    op.drop_column("user_profiles", "daily_new_limit")
