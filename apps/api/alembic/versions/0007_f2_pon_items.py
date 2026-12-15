"""F2 Pon mascot accessories (pon_items, user_pon_items) with 4 streak rewards.

Revision ID: 0007_f2_pon_items
Revises: 0006_f3_vocab_srs_tables
Create Date: 2026-12-15 00:10:00
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0007_f2_pon_items"
down_revision = "0006_f3_vocab_srs_tables"
branch_labels = None
depends_on = None

DEFAULT_PON_ITEMS = [
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f201")),
        "slug": "red-scarf",
        "slot": "neck",
        "name_vi": "Khăn quàng ấm áp",
        "unlock_type": "streak",
        "unlock_value": 3,
        "asset_url": "/pon/accessories/red-scarf.svg",
        "rarity": "common",
        "sort_order": 1,
    },
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f202")),
        "slug": "sakura-ear",
        "slot": "ear",
        "name_vi": "Hoa anh đào cài tai",
        "unlock_type": "streak",
        "unlock_value": 7,
        "asset_url": "/pon/accessories/sakura-ear.svg",
        "rarity": "rare",
        "sort_order": 2,
    },
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f203")),
        "slug": "round-glasses",
        "slot": "eyes",
        "name_vi": "Kính tròn học giả",
        "unlock_type": "streak",
        "unlock_value": 14,
        "asset_url": "/pon/accessories/round-glasses.svg",
        "rarity": "epic",
        "sort_order": 3,
    },
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f204")),
        "slug": "hachimaki",
        "slot": "head",
        "name_vi": "Băng đô Hachimaki",
        "unlock_type": "streak",
        "unlock_value": 30,
        "asset_url": "/pon/accessories/hachimaki.svg",
        "rarity": "legendary",
        "sort_order": 4,
    },
]


def upgrade() -> None:
    op.create_table(
        "pon_items",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("slot", sa.String(length=20), nullable=False),
        sa.Column("name_vi", sa.String(length=120), nullable=False),
        sa.Column("unlock_type", sa.String(length=24), nullable=False, server_default="streak"),
        sa.Column("unlock_value", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("asset_url", sa.String(length=255), nullable=False),
        sa.Column("rarity", sa.String(length=24), nullable=False, server_default="common"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_pon_items_slug"),
    )
    op.create_index("ix_pon_items_slug", "pon_items", ["slug"], unique=False)
    op.create_index("ix_pon_items_slot", "pon_items", ["slot"], unique=False)

    op.create_table(
        "user_pon_items",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("item_id", sa.String(length=36), nullable=False),
        sa.Column("unlocked_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("equipped", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.ForeignKeyConstraint(["item_id"], ["pon_items.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "item_id", name="uq_user_pon_items_user_item"),
    )
    op.create_index("ix_user_pon_items_user_id", "user_pon_items", ["user_id"], unique=False)
    op.create_index("ix_user_pon_items_item_id", "user_pon_items", ["item_id"], unique=False)
    op.create_index(
        "ix_user_pon_items_user_equipped", "user_pon_items", ["user_id", "equipped"], unique=False
    )

    now = datetime.now(UTC)
    conn = op.get_bind()
    for row in DEFAULT_PON_ITEMS:
        conn.execute(
            sa.text(
                "INSERT INTO pon_items "
                "(id, slug, slot, name_vi, unlock_type, unlock_value, asset_url, rarity, sort_order, created_at) "
                "VALUES (:id, :slug, :slot, :name_vi, :unlock_type, :unlock_value, :asset_url, :rarity, :sort_order, :created_at)"
            ),
            {**row, "created_at": now},
        )


def downgrade() -> None:
    op.drop_index("ix_user_pon_items_user_equipped", table_name="user_pon_items")
    op.drop_index("ix_user_pon_items_item_id", table_name="user_pon_items")
    op.drop_index("ix_user_pon_items_user_id", table_name="user_pon_items")
    op.drop_table("user_pon_items")
    op.drop_index("ix_pon_items_slot", table_name="pon_items")
    op.drop_index("ix_pon_items_slug", table_name="pon_items")
    op.drop_table("pon_items")
