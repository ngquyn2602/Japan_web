"""F1 streak, freeze, daily activity, timezone, and idempotent activity event service."""

from __future__ import annotations

import math
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.f1_models import ActivityEvent, AppSetting, DailyActivity
from app.db.learning_models import UserProfile, UserStreak
from app.db.models import User, new_uuid
from app.repositories.learning_repo import LearningRepository
from app.schemas.streak import (
    SERVER_ONLY_EVENT_TYPES,
    ActivityEventRequest,
    ActivityEventResultPayload,
    DailyActivityPayload,
    StreakSummaryPayload,
    StreakThresholdsPayload,
)
from app.services.progress_service import (
    compute_pon_state,
    compute_unlocked_accessories,
)

DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh"
DEFAULT_STREAK_THRESHOLDS: dict[str, int] = {
    "min_cards": 5,
    "min_lessons": 1,
    "min_articles_read": 1,
    "min_words_saved_for_read": 1,
    "freeze_interval_days": 7,
    "max_freezes": 2,
}
DAILY_XP_CAPS_BY_EVENT: dict[str, int] = {
    "card_review": 100,
    "lesson_complete": 60,
    "article_read": 45,
    "test_pass": 150,
    "word_save": 0,
    "manual_checkin": 0,
}
XP_PER_EVENT_UNIT: dict[str, int] = {
    "card_review": 2,
    "lesson_complete": 20,
    "article_read": 15,
    "test_pass": 50,
    "word_save": 0,
    "manual_checkin": 0,
}
STREAK_BACKFILL_MAX_AGE = timedelta(hours=48)
TIMEZONE_CHANGE_COOLDOWN = timedelta(days=7)


def _ensure_utc(ts: datetime | None) -> datetime:
    if ts is None:
        return datetime.now(UTC)
    return ts.replace(tzinfo=UTC) if ts.tzinfo is None else ts.astimezone(UTC)


def validate_timezone(tz_name: str) -> ZoneInfo:
    try:
        return ZoneInfo(tz_name.strip())
    except (ZoneInfoNotFoundError, KeyError, ValueError) as exc:
        raise AppError(
            "Múi giờ không hợp lệ. Vui lòng chọn múi giờ IANA hợp lệ (ví dụ: Asia/Ho_Chi_Minh).",
            status_code=400,
            code="INVALID_TIMEZONE",
        ) from exc


def local_date_for(ts: datetime, tz_name: str) -> date:
    tz = validate_timezone(tz_name)
    return _ensure_utc(ts).astimezone(tz).date()


class StreakService:
    """Server-authoritative daily check-in, freeze, XP, and streak computation."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = LearningRepository(db)

    def get_thresholds(self) -> StreakThresholdsPayload:
        setting = self.db.scalar(
            select(AppSetting).where(AppSetting.key == "streak_thresholds")
        )
        raw = dict(DEFAULT_STREAK_THRESHOLDS)
        if setting and isinstance(setting.value_json, dict):
            for key in DEFAULT_STREAK_THRESHOLDS:
                val = setting.value_json.get(key)
                if isinstance(val, int) and val >= 0:
                    raw[key] = val
        return StreakThresholdsPayload(**raw)

    def get_user_timezone(self, user_id: str) -> str:
        profile = self.repo.get_profile(user_id)
        if profile is not None and profile.timezone:
            return profile.timezone
        return DEFAULT_TIMEZONE

    def update_timezone(
        self,
        user: User,
        timezone_name: str,
        *,
        now: datetime | None = None,
    ) -> StreakSummaryPayload:
        server_now = _ensure_utc(now)
        cleaned = timezone_name.strip()
        validate_timezone(cleaned)

        current_tz = self.get_user_timezone(user.id)
        if cleaned == current_tz:
            return self.get_streak(user, now=server_now)

        last_change = self.db.scalar(
            select(ActivityEvent)
            .where(
                ActivityEvent.user_id == user.id,
                ActivityEvent.event_type == "timezone_change",
            )
            .order_by(ActivityEvent.occurred_at.desc())
            .limit(1)
        )
        if last_change is not None:
            elapsed = server_now - _ensure_utc(last_change.occurred_at)
            if elapsed < TIMEZONE_CHANGE_COOLDOWN:
                remaining = TIMEZONE_CHANGE_COOLDOWN - elapsed
                retry_days = max(1, math.ceil(remaining.total_seconds() / 86_400))
                raise AppError(
                    f"Bạn chỉ có thể đổi múi giờ tối đa 1 lần mỗi 7 ngày. Vui lòng thử lại sau {retry_days} ngày.",
                    status_code=429,
                    code="TIMEZONE_CHANGE_COOLDOWN",
                    details={"retryAfterSeconds": int(remaining.total_seconds())},
                    headers={"Retry-After": str(int(remaining.total_seconds()))},
                )

        profile = self.repo.get_profile(user.id)
        if profile is None:
            profile = UserProfile(
                user_id=user.id,
                goals=[],
                target_level="N5",
                daily_goal_minutes=20,
                timezone=cleaned,
            )
            self.db.add(profile)
        else:
            profile.timezone = cleaned

        self.db.add(
            ActivityEvent(
                user_id=user.id,
                client_event_id=f"tz-change:{new_uuid()}",
                event_type="timezone_change",
                occurred_at=server_now,
                local_date=local_date_for(server_now, cleaned),
                timezone=cleaned,
                metadata_json={"previousTimezone": current_tz, "nextTimezone": cleaned},
            )
        )
        self.db.commit()
        return self.get_streak(user, now=server_now)

    def _get_or_create_daily(self, user_id: str, day: date) -> DailyActivity:
        row = self.db.scalar(
            select(DailyActivity).where(
                DailyActivity.user_id == user_id,
                DailyActivity.date == day,
            )
        )
        if row is None:
            try:
                with self.db.begin_nested():
                    row = DailyActivity(user_id=user_id, date=day)
                    self.db.add(row)
                    self.db.flush()
            except IntegrityError:
                row = self.db.scalar(
                    select(DailyActivity).where(
                        DailyActivity.user_id == user_id,
                        DailyActivity.date == day,
                    )
                )
                assert row is not None
        return row

    @staticmethod
    def _meets_threshold(
        activity: DailyActivity, thresholds: StreakThresholdsPayload
    ) -> bool:
        return (
            activity.cards >= thresholds.min_cards
            or activity.lessons >= thresholds.min_lessons
            or (
                activity.articles_read >= thresholds.min_articles_read
                and activity.words_saved >= thresholds.min_words_saved_for_read
            )
        )

    def _reconcile_passive_decay(
        self, streak: UserStreak, *, today: date
    ) -> tuple[int, bool]:
        """Compute active streak & freeze-protection status without mutating freezes until study."""
        last_date = streak.last_studied_date
        if last_date is None or streak.streak_days == 0:
            return 0, False
        gap_days = (today - last_date).days
        if gap_days <= 1:
            return streak.streak_days, False
        if gap_days == 2:
            if streak.freezes >= 1:
                return streak.streak_days, True
            streak.streak_days = 0
            return 0, False
        streak.streak_days = 0
        return 0, False

    def _build_summary(
        self,
        *,
        user_id: str,
        streak: UserStreak,
        today_activity: DailyActivity,
        thresholds: StreakThresholdsPayload,
        tz_name: str,
        today: date,
    ) -> StreakSummaryPayload:
        current, freeze_protected = self._reconcile_passive_decay(streak, today=today)
        meets = self._meets_threshold(today_activity, thresholds)
        manual_available = bool(meets and not today_activity.goal_met)
        inactive_long = (
            streak.last_studied_date is not None and (today - streak.last_studied_date).days >= 1
        )
        if current > 0 and today_activity.goal_met:
            pon_state = (
                "celebrate"
                if current in {3, 7, 14, 30, 60, 100}
                else compute_pon_state(
                    streak_days=current,
                    today_attempts=today_activity.lessons,
                    today_reviews=today_activity.cards,
                )
            )
        elif today_activity.cards > 0 or today_activity.lessons > 0:
            pon_state = "happy"
        elif inactive_long and (today - streak.last_studied_date).days >= 3:  # type: ignore[operator]
            pon_state = "sleep"
        else:
            pon_state = "sit"

        unlocked_slugs = list(compute_unlocked_accessories(streak.longest_streak))
        return StreakSummaryPayload(
            current=current,
            longest=streak.longest_streak,
            last_active_date=streak.last_studied_date,
            freezes=streak.freezes,
            xp=streak.xp,
            timezone=tz_name,
            checked_in_today=today_activity.goal_met,
            freeze_protected=freeze_protected,
            manual_checkin_available=manual_available,
            today_activity=DailyActivityPayload(
                date=today_activity.date,
                xp=today_activity.xp,
                cards=today_activity.cards,
                lessons=today_activity.lessons,
                articles_read=today_activity.articles_read,
                words_saved=today_activity.words_saved,
                minutes=today_activity.minutes,
                goal_met=today_activity.goal_met,
            ),
            thresholds=thresholds,
            unlocked_accessories=unlocked_slugs,
            pon_state=pon_state,
        )

    def get_streak(
        self, user: User, *, now: datetime | None = None
    ) -> StreakSummaryPayload:
        ts = _ensure_utc(now)
        tz_name = self.get_user_timezone(user.id)
        today = local_date_for(ts, tz_name)
        thresholds = self.get_thresholds()
        streak = self.repo.get_or_create_streak(user.id)
        today_activity = self._get_or_create_daily(user.id, today)
        self.db.commit()
        return self._build_summary(
            user_id=user.id,
            streak=streak,
            today_activity=today_activity,
            thresholds=thresholds,
            tz_name=tz_name,
            today=today,
        )

    def _apply_checkin_for_date(
        self,
        *,
        streak: UserStreak,
        activity: DailyActivity,
        event_date: date,
        occurred_ts: datetime,
        thresholds: StreakThresholdsPayload,
    ) -> list[str]:
        if activity.goal_met:
            return []

        previous_longest = streak.longest_streak
        activity.goal_met = True
        activity.checked_in_at = occurred_ts

        activity.xp += 10
        streak.xp += 10

        last_date = streak.last_studied_date
        if last_date is None or streak.streak_days == 0:
            streak.streak_days = 1
        elif event_date <= last_date:
            pass
        elif (event_date - last_date).days == 1:
            streak.streak_days += 1
        else:
            missed_days = (event_date - last_date).days - 1
            if missed_days == 1 and streak.freezes >= 1:
                streak.freezes -= 1
                streak.streak_days += 1
            else:
                streak.streak_days = 1

        if last_date is None or event_date > last_date:
            streak.last_studied_date = event_date
        streak.longest_streak = max(streak.longest_streak, streak.streak_days)

        if (
            streak.streak_days > 0
            and thresholds.freeze_interval_days > 0
            and streak.streak_days % thresholds.freeze_interval_days == 0
        ):
            streak.freezes = min(thresholds.max_freezes, streak.freezes + 1)

        from app.services.pon_service import PonService

        newly_unlocked_items = PonService.sync_streak_unlocks(
            self.db, user_id=streak.user_id, streak_days=streak.longest_streak
        )
        if newly_unlocked_items:
            return newly_unlocked_items

        prev_accessories = set(compute_unlocked_accessories(previous_longest))
        now_accessories = list(compute_unlocked_accessories(streak.longest_streak))
        return [slug for slug in now_accessories if slug not in prev_accessories]

    def record_activity_event(
        self,
        user: User,
        body: ActivityEventRequest,
        *,
        now: datetime | None = None,
    ) -> ActivityEventResultPayload:
        """Public /activity/events handler: rejects completion events reserved for server grading."""
        if body.event_type in SERVER_ONLY_EVENT_TYPES:
            raise AppError(
                "Sự kiện hoàn thành bài học, bài đọc hoặc bài kiểm tra chỉ được ghi nhận từ hệ thống chấm điểm trên máy chủ.",
                status_code=403,
                code="CLIENT_COMPLETION_FORBIDDEN",
            )
        return self.record_internal_activity_event(user, body, now=now)

    def record_internal_activity_event(
        self,
        user: User,
        body: ActivityEventRequest,
        *,
        now: datetime | None = None,
    ) -> ActivityEventResultPayload:
        server_now = _ensure_utc(now)
        tz_name = self.get_user_timezone(user.id)
        thresholds = self.get_thresholds()

        existing = self.db.scalar(
            select(ActivityEvent).where(
                ActivityEvent.user_id == user.id,
                ActivityEvent.client_event_id == body.client_event_id,
            )
        )
        if existing is not None:
            today = local_date_for(server_now, tz_name)
            streak = self.repo.get_or_create_streak(user.id)
            today_activity = self._get_or_create_daily(user.id, today)
            self.db.commit()
            summary = self._build_summary(
                user_id=user.id,
                streak=streak,
                today_activity=today_activity,
                thresholds=thresholds,
                tz_name=tz_name,
                today=today,
            )
            return ActivityEventResultPayload(
                event_id=existing.id,
                client_event_id=existing.client_event_id,
                event_type=existing.event_type,
                deduplicated=True,
                xp_awarded=existing.xp_awarded,
                newly_unlocked=[],
                streak=summary,
            )

        occurred_ts = _ensure_utc(body.occurred_at) if body.occurred_at else server_now
        if occurred_ts > server_now + timedelta(minutes=5):
            raise AppError(
                "Thời gian sự kiện học không được ở tương lai.",
                status_code=400,
                code="INVALID_EVENT_TIMESTAMP",
            )
        if occurred_ts < server_now - timedelta(days=30):
            raise AppError(
                "Sự kiện đồng bộ quá cũ (quá 30 ngày).",
                status_code=400,
                code="EVENT_TOO_OLD",
            )

        within_backfill_window = occurred_ts >= (server_now - STREAK_BACKFILL_MAX_AGE)
        event_date = local_date_for(occurred_ts, tz_name)
        streak = self.repo.get_or_create_streak(user.id)
        activity = self._get_or_create_daily(user.id, event_date)

        cards_delta = body.count if body.event_type == "card_review" else 0
        lessons_delta = body.count if body.event_type == "lesson_complete" else 0
        articles_delta = body.count if body.event_type == "article_read" else 0
        words_delta = body.count if body.event_type == "word_save" else 0
        minutes_delta = max(0, round(body.duration_seconds / 60))

        if body.event_type == "manual_checkin" and (
            not within_backfill_window or not self._meets_threshold(activity, thresholds)
        ):
            raise AppError(
                "Chưa đạt ngưỡng học tối thiểu trong 48 giờ gần nhất (5 thẻ, 1 bài học, hoặc 1 bài đọc + lưu 1 từ).",
                status_code=400,
                code="CHECKIN_THRESHOLD_NOT_MET",
            )

        xp_awarded = 0
        if within_backfill_window:
            cap = DAILY_XP_CAPS_BY_EVENT.get(body.event_type, 0)
            unit_xp = XP_PER_EVENT_UNIT.get(body.event_type, 0)
            raw_xp = body.count * unit_xp
            if cap > 0 and raw_xp > 0:
                awarded_today = int(
                    self.db.scalar(
                        select(func.coalesce(func.sum(ActivityEvent.xp_awarded), 0)).where(
                            ActivityEvent.user_id == user.id,
                            ActivityEvent.event_type == body.event_type,
                            ActivityEvent.local_date == event_date,
                        )
                    )
                    or 0
                )
                if body.event_type == "card_review":
                    awarded_today = max(awarded_today, activity.xp_from_cards)
                remaining_cap = max(0, cap - awarded_today)
                xp_awarded = min(raw_xp, remaining_cap)
                if body.event_type == "card_review":
                    activity.xp_from_cards += xp_awarded
                    streak.today_reviews += body.count
            elif body.event_type == "card_review":
                streak.today_reviews += body.count

        activity.xp += xp_awarded
        activity.cards += cards_delta
        activity.lessons += lessons_delta
        activity.articles_read += articles_delta
        activity.words_saved += words_delta
        activity.minutes += minutes_delta
        streak.xp += xp_awarded

        newly_unlocked: list[str] = []
        if within_backfill_window and self._meets_threshold(activity, thresholds):
            newly_unlocked = self._apply_checkin_for_date(
                streak=streak,
                activity=activity,
                event_date=event_date,
                occurred_ts=occurred_ts,
                thresholds=thresholds,
            )

        event_meta: dict[str, object] = {}
        if body.target_id:
            event_meta["targetId"] = body.target_id
        if not within_backfill_window:
            event_meta["streakBackfillIgnored"] = True

        event_row = ActivityEvent(
            user_id=user.id,
            client_event_id=body.client_event_id,
            event_type=body.event_type,
            occurred_at=occurred_ts,
            local_date=event_date,
            timezone=tz_name,
            xp_awarded=xp_awarded,
            cards_delta=cards_delta,
            lessons_delta=lessons_delta,
            articles_read_delta=articles_delta,
            words_saved_delta=words_delta,
            minutes_delta=minutes_delta,
            metadata_json=event_meta,
        )
        self.db.add(event_row)
        self.db.commit()

        today_date = local_date_for(server_now, tz_name)
        today_activity = (
            activity if today_date == event_date else self._get_or_create_daily(user.id, today_date)
        )
        summary = self._build_summary(
            user_id=user.id,
            streak=streak,
            today_activity=today_activity,
            thresholds=thresholds,
            tz_name=tz_name,
            today=today_date,
        )
        return ActivityEventResultPayload(
            event_id=event_row.id,
            client_event_id=event_row.client_event_id,
            event_type=event_row.event_type,
            deduplicated=False,
            xp_awarded=xp_awarded,
            streak_backfill_ignored=not within_backfill_window,
            newly_unlocked=newly_unlocked,
            streak=summary,
        )
