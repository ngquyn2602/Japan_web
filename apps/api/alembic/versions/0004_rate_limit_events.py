"""Persistent rate limit events table with composite bucket/timestamp index.

Revision ID: 0004_rate_limit_events
Revises: 0003_curriculum_knowledge_layer
Create Date: 2026-12-10 10:00:00
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0004_rate_limit_events"
down_revision = "0003_curriculum_knowledge_layer"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "rate_limit_events",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("bucket_key", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_rate_limit_events_bucket_created",
        "rate_limit_events",
        ["bucket_key", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_rate_limit_events_bucket_created", table_name="rate_limit_events")
    op.drop_table("rate_limit_events")
