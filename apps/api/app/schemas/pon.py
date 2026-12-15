"""Pydantic schemas for F2 Pon mascot state, accessories catalog, and slot equipment."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import ConfigDict, Field

from app.schemas.base import ApiModel

PonSlot = Literal["head", "eyes", "neck", "ear"]
PonMood = Literal["idle", "happy", "cheer", "sleepy", "miss"]


class PonDialogPayload(ApiModel):
    ja: str
    vi: str


class PonItemPayload(ApiModel):
    id: str
    slug: str
    slot: PonSlot
    name_vi: str
    unlock_type: str
    unlock_value: int
    unlock_requirement_vi: str
    asset_url: str
    rarity: str
    unlocked: bool
    unlocked_at: datetime | None
    equipped: bool


class PonStatePayload(ApiModel):
    streak_current: int
    streak_longest: int
    freezes: int
    checked_in_today: bool
    pon_mood: PonMood
    dialog: PonDialogPayload
    unlocked_count: int
    total_count: int
    items: list[PonItemPayload]
    equipped_by_slot: dict[PonSlot, PonItemPayload | None]


class PonEquipRequest(ApiModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    slot: PonSlot
    item_id: str | None = Field(default=None, max_length=36)
