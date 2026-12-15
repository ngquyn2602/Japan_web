"""F2 SQLAlchemy ORM models: pon_items and user_pon_items."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.models import new_uuid, utc_now


class PonItem(Base):
    """Catalog of Pon mascot accessories unlockable by streak, badge, event, or level."""

    __tablename__ = "pon_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    slot: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    name_vi: Mapped[str] = mapped_column(String(120), nullable=False)
    unlock_type: Mapped[str] = mapped_column(String(24), nullable=False, default="streak")
    unlock_value: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    asset_url: Mapped[str] = mapped_column(String(255), nullable=False)
    rarity: Mapped[str] = mapped_column(String(24), nullable=False, default="common")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    user_items: Mapped[list[UserPonItem]] = relationship(
        back_populates="item", cascade="all, delete-orphan"
    )


class UserPonItem(Base):
    """Permanent per-user unlocked Pon accessories and currently equipped slot item."""

    __tablename__ = "user_pon_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("pon_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    unlocked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    equipped: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    item: Mapped[PonItem] = relationship(back_populates="user_items")

    __table_args__ = (
        UniqueConstraint("user_id", "item_id", name="uq_user_pon_items_user_item"),
        Index("ix_user_pon_items_user_equipped", "user_id", "equipped"),
    )
