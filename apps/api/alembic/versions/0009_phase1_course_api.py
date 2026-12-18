"""Phase 1 course API additive columns and submission/placement attempt tables.

Revision ID: 0009_phase1_course_api
Revises: 0008_n4_course_roadmap
Create Date: 2026-12-18 16:00:00
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0009_phase1_course_api"
down_revision = "0008_n4_course_roadmap"
branch_labels = None
depends_on = None

JSONB_TYPE = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")


def upgrade() -> None:
    with op.batch_alter_table("courses") as batch_op:
        batch_op.add_column(sa.Column("published_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(
            sa.Column("published_by_user_id", sa.String(length=36), nullable=True)
        )
        batch_op.create_foreign_key(
            "fk_courses_published_by_user_id",
            "users",
            ["published_by_user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("test_attempts") as batch_op:
        batch_op.add_column(
            sa.Column("draft_answers_json", JSONB_TYPE, nullable=False, server_default="{}")
        )
        batch_op.add_column(
            sa.Column("graded_results_json", JSONB_TYPE, nullable=False, server_default="[]")
        )

    op.create_table(
        "lesson_submissions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "lesson_id",
            sa.String(length=36),
            sa.ForeignKey("lessons.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("client_event_id", sa.String(length=128), nullable=False),
        sa.Column("score_pct", sa.Float(), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("xp_awarded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("result_json", JSONB_TYPE, nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("client_event_id", name="uq_lesson_submissions_client_event_id"),
    )
    op.create_index(
        "ix_lesson_submissions_user_id", "lesson_submissions", ["user_id"]
    )
    op.create_index(
        "ix_lesson_submissions_lesson_id", "lesson_submissions", ["lesson_id"]
    )
    op.create_index(
        "ix_lesson_submissions_user_lesson",
        "lesson_submissions",
        ["user_id", "lesson_id", "created_at"],
    )

    op.create_table(
        "placement_attempts",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "course_id",
            sa.String(length=36),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("questions_snapshot", JSONB_TYPE, nullable=False, server_default="[]"),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="in_progress"),
        sa.Column("score_pct", sa.Float(), nullable=True),
        sa.Column("recommended_station_order", sa.Integer(), nullable=True),
        sa.Column("unlocked_station_orders", JSONB_TYPE, nullable=False, server_default="[]"),
        sa.Column("result_json", JSONB_TYPE, nullable=False, server_default="{}"),
        sa.Column("client_event_id", sa.String(length=128), nullable=True),
        sa.UniqueConstraint("client_event_id", name="uq_placement_attempts_client_event_id"),
    )
    op.create_index(
        "ix_placement_attempts_user_id", "placement_attempts", ["user_id"]
    )
    op.create_index(
        "ix_placement_attempts_course_id", "placement_attempts", ["course_id"]
    )
    op.create_index(
        "ix_placement_attempts_user_course",
        "placement_attempts",
        ["user_id", "course_id", "started_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_placement_attempts_user_course", table_name="placement_attempts")
    op.drop_index("ix_placement_attempts_course_id", table_name="placement_attempts")
    op.drop_index("ix_placement_attempts_user_id", table_name="placement_attempts")
    op.drop_table("placement_attempts")

    op.drop_index("ix_lesson_submissions_user_lesson", table_name="lesson_submissions")
    op.drop_index("ix_lesson_submissions_lesson_id", table_name="lesson_submissions")
    op.drop_index("ix_lesson_submissions_user_id", table_name="lesson_submissions")
    op.drop_table("lesson_submissions")

    with op.batch_alter_table("test_attempts") as batch_op:
        batch_op.drop_column("graded_results_json")
        batch_op.drop_column("draft_answers_json")

    with op.batch_alter_table("courses") as batch_op:
        batch_op.drop_constraint("fk_courses_published_by_user_id", type_="foreignkey")
        batch_op.drop_column("published_by_user_id")
        batch_op.drop_column("published_at")
