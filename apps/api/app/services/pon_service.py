"""F2 Pon mascot state, permanent streak accessory unlocks, and slot equipping service."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ForbiddenError, NotFoundError
from app.db.f1_models import DailyActivity
from app.db.f2_models import PonItem, UserPonItem
from app.db.models import User
from app.schemas.pon import (
    PonDialogPayload,
    PonEquipRequest,
    PonItemPayload,
    PonMood,
    PonSlot,
    PonStatePayload,
)
from app.services.streak_service import StreakService, local_date_for

PON_SLOTS: tuple[PonSlot, ...] = ("head", "eyes", "neck", "ear")

MOOD_DIALOGS: dict[PonMood, PonDialogPayload] = {
    "idle": PonDialogPayload(
        ja="いっしょに勉強しよう!",
        vi="Hôm nay cùng Pon học một chút tiếng Nhật nhé!",
    ),
    "happy": PonDialogPayload(
        ja="その調子! すごいよ!",
        vi="Bạn đang làm rất tốt! Thêm vài thẻ nữa là giữ chuỗi hôm nay!",
    ),
    "cheer": PonDialogPayload(
        ja="やったね! 目標達成!",
        vi="Chúc mừng bạn đã hoàn thành mục tiêu hôm nay!",
    ),
    "sleepy": PonDialogPayload(
        ja="ふわあ…待ってたよ。",
        vi="Hơn 24 giờ rồi chưa thấy bạn, cùng ôn nhẹ 5 thẻ để khởi động nha!",
    ),
    "miss": PonDialogPayload(
        ja="元気? また一緒に歩もう。",
        vi="Lâu rồi không gặp, mình cùng ôn lại 3 từ nhẹ nhàng hôm nay nhé!",
    ),
}


def _unlock_requirement_text(item: PonItem) -> str:
    if item.unlock_type == "streak":
        return f"Đạt chuỗi {item.unlock_value} ngày học liên tiếp"
    if item.unlock_type == "badge":
        return f"Mở khóa huy hiệu cấp {item.unlock_value}"
    if item.unlock_type == "event":
        return "Tham gia sự kiện theo mùa Kotoba"
    return f"Đạt cấp độ {item.unlock_value}"


class PonService:
    """Manages Pon accessory unlocks (never revoked on streak reset) and slot equipment."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.streaks = StreakService(db)

    @staticmethod
    def sync_streak_unlocks(
        db: Session, *, user_id: str, streak_days: int
    ) -> list[str]:
        """Grant any streak-based pon_items reached; never revokes existing unlocked items."""
        catalog = list(
            db.scalars(
                select(PonItem).where(
                    PonItem.unlock_type == "streak",
                    PonItem.unlock_value <= streak_days,
                )
            )
        )
        if not catalog:
            return []

        existing_ids = set(
            db.scalars(
                select(UserPonItem.item_id).where(UserPonItem.user_id == user_id)
            )
        )
        now = datetime.now(UTC)
        newly_unlocked: list[str] = []
        for item in catalog:
            if item.id not in existing_ids:
                db.add(
                    UserPonItem(
                        user_id=user_id,
                        item_id=item.id,
                        unlocked_at=now,
                        equipped=False,
                    )
                )
                newly_unlocked.append(item.slug)
        db.flush()
        return newly_unlocked

    def _resolve_mood(self, user: User, *, now: datetime) -> PonMood:
        summary = self.streaks.get_streak(user, now=now)
        tz_name = summary.timezone
        today = local_date_for(now, tz_name)
        activity = self.db.scalar(
            select(DailyActivity).where(
                DailyActivity.user_id == user.id,
                DailyActivity.date == today,
            )
        )
        if activity and activity.goal_met:
            return "cheer"
        if activity and (activity.cards > 0 or activity.lessons > 0 or activity.articles_read > 0):
            return "happy"
        if summary.last_active_date is not None:
            days_idle = (today - summary.last_active_date).days
            if days_idle >= 3:
                return "miss"
            if days_idle >= 1:
                return "sleepy"
        return "idle"

    def get_pon_state(
        self, user: User, *, now: datetime | None = None
    ) -> PonStatePayload:
        ts = now or datetime.now(UTC)
        streak = self.streaks.repo.get_or_create_streak(user.id)
        # Reconcile unlocks using highest streak earned (losing streak never revokes items!)
        milestone_ref = max(streak.streak_days, streak.longest_streak)
        self.sync_streak_unlocks(self.db, user_id=user.id, streak_days=milestone_ref)
        self.db.commit()

        summary = self.streaks.get_streak(user, now=ts)
        mood = self._resolve_mood(user, now=ts)

        catalog = list(
            self.db.scalars(select(PonItem).order_by(PonItem.sort_order.asc()))
        )
        user_rows = list(
            self.db.scalars(
                select(UserPonItem).where(UserPonItem.user_id == user.id)
            )
        )
        by_item_id = {row.item_id: row for row in user_rows}

        items_payload: list[PonItemPayload] = []
        equipped_by_slot: dict[PonSlot, PonItemPayload | None] = dict.fromkeys(PON_SLOTS)

        for item in catalog:
            user_row = by_item_id.get(item.id)
            slot_val: PonSlot = item.slot  # type: ignore[assignment]
            entry = PonItemPayload(
                id=item.id,
                slug=item.slug,
                slot=slot_val,
                name_vi=item.name_vi,
                unlock_type=item.unlock_type,
                unlock_value=item.unlock_value,
                unlock_requirement_vi=_unlock_requirement_text(item),
                asset_url=item.asset_url,
                rarity=item.rarity,
                unlocked=user_row is not None,
                unlocked_at=user_row.unlocked_at if user_row else None,
                equipped=bool(user_row and user_row.equipped),
            )
            items_payload.append(entry)
            if entry.equipped and slot_val in equipped_by_slot:
                equipped_by_slot[slot_val] = entry

        return PonStatePayload(
            streak_current=summary.current,
            streak_longest=summary.longest,
            freezes=summary.freezes,
            checked_in_today=summary.checked_in_today,
            pon_mood=mood,
            dialog=MOOD_DIALOGS[mood],
            unlocked_count=sum(1 for i in items_payload if i.unlocked),
            total_count=len(items_payload),
            items=items_payload,
            equipped_by_slot=equipped_by_slot,
        )

    def equip_item(self, user: User, body: PonEquipRequest) -> PonStatePayload:
        streak = self.streaks.repo.get_or_create_streak(user.id)
        self.sync_streak_unlocks(
            self.db,
            user_id=user.id,
            streak_days=max(streak.streak_days, streak.longest_streak),
        )

        # Unequip any currently equipped item in the requested slot
        slot_item_ids = list(
            self.db.scalars(select(PonItem.id).where(PonItem.slot == body.slot))
        )
        if slot_item_ids:
            existing_rows = list(
                self.db.scalars(
                    select(UserPonItem).where(
                        UserPonItem.user_id == user.id,
                        UserPonItem.item_id.in_(slot_item_ids),
                    )
                )
            )
            for row in existing_rows:
                row.equipped = False

        if body.item_id is not None:
            target_item = self.db.scalar(
                select(PonItem).where(PonItem.id == body.item_id)
            )
            if target_item is None:
                raise NotFoundError("Không tìm thấy phụ kiện này.")
            if target_item.slot != body.slot:
                raise AppError(
                    f"Phụ kiện này thuộc vị trí '{target_item.slot}', không thể gắn vào '{body.slot}'.",
                    status_code=400,
                    code="SLOT_MISMATCH",
                )
            owned = self.db.scalar(
                select(UserPonItem).where(
                    UserPonItem.user_id == user.id,
                    UserPonItem.item_id == target_item.id,
                )
            )
            if owned is None:
                raise ForbiddenError(
                    f"Bạn chưa mở khóa phụ kiện này ({_unlock_requirement_text(target_item)})."
                )
            owned.equipped = True

        self.db.commit()
        return self.get_pon_state(user)
