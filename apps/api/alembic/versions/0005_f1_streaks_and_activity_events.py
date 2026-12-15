"""F1 streaks, freezes, timezone, app_settings, daily_activity, and activity_events.

Revision ID: 0005_f1_streaks_and_activity_events
Revises: 0004_rate_limit_events
Create Date: 2026-12-15 00:00:00
"""

from __future__ import annotations

import json
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0005_f1_streaks_and_activity_events"
down_revision = "0004_rate_limit_events"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "user_profiles",
        sa.Column(
            "timezone",
            sa.String(length=64),
            nullable=False,
            server_default="Asia/Ho_Chi_Minh",
        ),
    )
    op.add_column(
        "user_streaks",
        sa.Column("freezes", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "app_settings",
        sa.Column("key", sa.String(length=80), nullable=False),
        sa.Column("value_json", sa.JSON(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )

    op.create_table(
        "daily_activity",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("xp", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("xp_from_cards", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("cards", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("lessons", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("articles_read", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("words_saved", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("minutes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("goal_met", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("checked_in_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "date", name="uq_daily_activity_user_date"),
    )
    op.create_index("ix_daily_activity_user_id", "daily_activity", ["user_id"], unique=False)
    op.create_index(
        "ix_daily_activity_user_date", "daily_activity", ["user_id", "date"], unique=False
    )

    op.create_table(
        "activity_events",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("client_event_id", sa.String(length=128), nullable=False),
        sa.Column("event_type", sa.String(length=40), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("local_date", sa.Date(), nullable=False),
        sa.Column("timezone", sa.String(length=64), nullable=False),
        sa.Column("xp_awarded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("cards_delta", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("lessons_delta", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("articles_read_delta", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("words_saved_delta", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("minutes_delta", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("metadata_json", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "client_event_id", name="uq_activity_events_user_client"),
    )
    op.create_index("ix_activity_events_user_id", "activity_events", ["user_id"], unique=False)
    op.create_index("ix_activity_events_type", "activity_events", ["event_type"], unique=False)

    # Default configurable thresholds stored in settings table (no redeploy needed)
    conn = op.get_bind()
    default_thresholds = {
        "min_cards": 5,
        "min_lessons": 1,
        "min_articles_read": 1,
        "min_words_saved_for_read": 1,
        "freeze_interval_days": 7,
        "max_freezes": 2,
    }
    conn.execute(
        sa.text(
            "INSERT INTO app_settings (key, value_json, updated_at) VALUES (:k, :v, :u)"
        ),
        {
            "k": "streak_thresholds",
            "v": json.dumps(default_thresholds),
            "u": datetime.now(UTC),
        },
    )


def downgrade() -> None:
    op.drop_index("ix_activity_events_type", table_name="activity_events")
    op.drop_index("ix_activity_events_user_id", table_name="activity_events")
    op.drop_table("activity_events")
    op.drop_index("ix_daily_activity_user_date", table_name="daily_activity")
    op.drop_index("ix_daily_activity_user_id", table_name="daily_activity")
    op.drop_table("daily_activity")
    op.drop_table("app_settings")
    op.drop_column("user_streaks", "freezes")
    op.drop_column("user_profiles", "timezone")
