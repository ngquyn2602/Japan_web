"""F1 Streak & idempotent Activity Event unit + API integration tests."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest
from app.core.config import Settings
from app.core.errors import AppError
from app.db.f1_models import DailyActivity
from app.db.models import User
from app.db.session import get_session_factory
from app.middleware.rate_limit import rate_limiter
from app.schemas.streak import ActivityEventRequest
from app.services.streak_service import StreakService
from fastapi.testclient import TestClient
from sqlalchemy import select


def _login_user(client: TestClient, email: str) -> str:
    codes: list[str] = []

    def capture(_self: object, *, email: str, code: str) -> None:
        codes.append(code)

    rate_limiter.reset()
    with patch("app.services.mailer_service.MailerService.send_otp", new=capture):
        assert client.post("/api/v1/auth/send-otp", json={"email": email}).status_code == 200
        res = client.post(
            "/api/v1/auth/verify-otp",
            json={"email": email, "code": codes[-1]},
        )
        assert res.status_code == 200
        return str(res.json()["data"]["user"]["id"])


def test_f1_api_idempotency_thresholds_forbid_client_xp_and_timezone(
    client: TestClient,
) -> None:
    # Unauthenticated access rejected
    assert client.get("/api/v1/streak").status_code == 401
    assert (
        client.post(
            "/api/v1/activity/events",
            json={"clientEventId": "ev-anon", "eventType": "lesson_complete"},
        ).status_code
        == 401
    )

    _login_user(client, "streak-api@kotoba.vn")

    # Client cannot pass streak / xp / unlockedAccessories
    forged = client.post(
        "/api/v1/activity/events",
        json={
            "clientEventId": "ev-forged",
            "eventType": "lesson_complete",
            "xp": 99999,
            "streak": 500,
        },
    )
    assert forged.status_code == 422

    # 4 card reviews do NOT trigger check-in yet (threshold = 5)
    cards_4 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "ev-c4", "eventType": "card_review", "count": 4},
    )
    assert cards_4.status_code == 200
    assert cards_4.json()["data"]["streak"]["current"] == 0
    assert cards_4.json()["data"]["streak"]["checkedInToday"] is False
    assert cards_4.json()["data"]["xpAwarded"] == 8

    # Manual check-in fails cleanly before reaching threshold
    manual_fail = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "ev-manual-fail", "eventType": "manual_checkin"},
    )
    assert manual_fail.status_code == 400

    # 5th card review automatically checks in (XP = 8 + 2 + 10 goal bonus = 20)
    card_5 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "ev-c5", "eventType": "card_review", "count": 1},
    )
    assert card_5.status_code == 200
    d5 = card_5.json()["data"]
    assert d5["deduplicated"] is False
    assert d5["streak"]["current"] == 1
    assert d5["streak"]["longest"] == 1
    assert d5["streak"]["checkedInToday"] is True
    assert d5["streak"]["xp"] == 20

    # Duplicate clientEventId returns cached result without double-counting
    dup = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "ev-c5", "eventType": "card_review", "count": 1},
    )
    assert dup.status_code == 200
    assert dup.json()["data"]["deduplicated"] is True
    assert dup.json()["data"]["streak"]["xp"] == 20
    assert dup.json()["data"]["streak"]["todayActivity"]["cards"] == 5

    # Changing timezone does not lose current streak
    tz_res = client.patch(
        "/api/v1/profile/timezone", json={"timezone": "America/New_York"}
    )
    assert tz_res.status_code == 200
    assert tz_res.json()["data"]["timezone"] == "America/New_York"
    assert tz_res.json()["data"]["current"] == 1
    assert tz_res.json()["data"]["longest"] == 1


def test_f1_read_plus_save_threshold(
    client: TestClient, test_settings: Settings
) -> None:
    user_id = _login_user(client, "reader-f1@kotoba.vn")
    factory = get_session_factory(test_settings)

    # Reading 1 article (recorded internally by grading/reading service) does not satisfy check-in alone
    with factory() as db:
        user = db.scalar(select(User).where(User.id == user_id))
        assert user is not None
        r1 = StreakService(db).record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="read-1", event_type="article_read"),
        )
        assert r1.streak.checked_in_today is False
        assert r1.streak.current == 0

    # Saving 1 word alongside 1 article read triggers automatic check-in
    w1 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "save-1", "eventType": "word_save"},
    )
    assert w1.status_code == 200
    assert w1.json()["data"]["streak"]["checkedInToday"] is True
    assert w1.json()["data"]["streak"]["current"] == 1


def test_f1_streak_boundaries_freezes_and_resets(
    client: TestClient, test_settings: Settings
) -> None:
    user_id = _login_user(client, "boundaries@kotoba.vn")
    factory = get_session_factory(test_settings)

    with factory() as db:
        user = db.scalar(select(User).where(User.id == user_id))
        assert user is not None
        svc = StreakService(db)

        # 1. Midnight 00:00 in Asia/Ho_Chi_Minh:
        # 2026-12-31 23:55 +07:00 == 2026-12-31 16:55 UTC
        # 2027-01-01 00:05 +07:00 == 2026-12-31 17:05 UTC (New Year rollover!)
        dec31_utc = datetime(2026, 12, 31, 16, 55, tzinfo=UTC)
        jan01_utc = datetime(2026, 12, 31, 17, 5, tzinfo=UTC)

        res1 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="ny-1", event_type="lesson_complete"),
            now=dec31_utc,
        )
        assert res1.streak.current == 1
        res2 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="ny-2", event_type="lesson_complete"),
            now=jan01_utc,
        )
        assert res2.streak.current == 2
        assert res2.streak.longest == 2

        # 2. Streak continues through 7 days -> grants 1 freeze; reaches 14 -> max 2 freezes; 21 -> still capped at 2
        base = jan01_utc
        for day_offset in range(1, 20):
            ts = base + timedelta(days=day_offset)
            res = svc.record_internal_activity_event(
                user,
                ActivityEventRequest(
                    client_event_id=f"c-{day_offset}", event_type="lesson_complete"
                ),
                now=ts,
            )
        assert res.streak.current == 21
        assert res.streak.longest == 21
        assert res.streak.freezes == 2  # Capped at max_freezes = 2

        # 3. Miss 1 full day WITH freeze -> freeze consumed (2 -> 1), streak preserved & incremented!
        day22_missed_then_23 = base + timedelta(days=21)  # 2 days after day 19+1
        summary_gap_1 = svc.get_streak(user, now=day22_missed_then_23)
        assert summary_gap_1.current == 21
        assert summary_gap_1.freeze_protected is True

        recovered = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="recover-1", event_type="lesson_complete"),
            now=day22_missed_then_23,
        )
        assert recovered.streak.current == 22
        assert recovered.streak.freezes == 1

        # 4. Miss multiple days (2 full missed days) -> resets to 0 on GET, next study = 1, longest stays 22
        multi_gap = day22_missed_then_23 + timedelta(days=3)
        summary_multi_miss = svc.get_streak(user, now=multi_gap)
        assert summary_multi_miss.current == 0
        assert summary_multi_miss.longest == 22

        restarted = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="restart-1", event_type="lesson_complete"),
            now=multi_gap,
        )
        assert restarted.streak.current == 1
        assert restarted.streak.longest == 22

        # 5. Miss 1 full day WITHOUT freeze (drain freezes first) -> resets to 0
        streak_row = svc.repo.get_or_create_streak(user.id)
        streak_row.freezes = 0
        db.commit()
        miss_no_freeze = multi_gap + timedelta(days=2)
        summary_no_freeze = svc.get_streak(user, now=miss_no_freeze)
        assert summary_no_freeze.current == 0
        assert summary_no_freeze.longest == 22

        # 6. End of February (non-leap 2027-02-28 -> 2027-03-01 and leap 2028-02-28 -> 02-29 -> 03-01)
        feb28_2027 = datetime(2027, 2, 28, 3, 0, tzinfo=UTC)
        mar01_2027 = datetime(2027, 3, 1, 3, 0, tzinfo=UTC)
        r_feb = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="feb27-1", event_type="lesson_complete"),
            now=feb28_2027,
        )
        r_mar = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="mar27-1", event_type="lesson_complete"),
            now=mar01_2027,
        )
        assert r_mar.streak.current == r_feb.streak.current + 1

        feb28_2028 = datetime(2028, 2, 28, 3, 0, tzinfo=UTC)
        feb29_2028 = datetime(2028, 2, 29, 3, 0, tzinfo=UTC)
        mar01_2028 = datetime(2028, 3, 1, 3, 0, tzinfo=UTC)
        r_l1 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="leap-1", event_type="lesson_complete"),
            now=feb28_2028,
        )
        r_l2 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="leap-2", event_type="lesson_complete"),
            now=feb29_2028,
        )
        r_l3 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="leap-3", event_type="lesson_complete"),
            now=mar01_2028,
        )
        assert r_l2.streak.current == r_l1.streak.current + 1
        assert r_l3.streak.current == r_l2.streak.current + 1


def test_f1_occurred_at_48h_backfill_cap_and_7day_timezone_cooldown(
    client: TestClient, test_settings: Settings
) -> None:
    user_id = _login_user(client, "guardrails@kotoba.vn")
    factory = get_session_factory(test_settings)
    base_now = datetime(2026, 12, 18, 6, 0, tzinfo=UTC)

    with factory() as db:
        user = db.scalar(select(User).where(User.id == user_id))
        assert user is not None
        svc = StreakService(db)

        # 1. Event older than 48h (49h ago): syncs event & card count but does NOT award XP or patch streak!
        stale_ts = base_now - timedelta(hours=49)
        stale_res = svc.record_activity_event(
            user,
            ActivityEventRequest(
                client_event_id="stale-sync-49h",
                event_type="card_review",
                occurred_at=stale_ts,
                count=5,
            ),
            now=base_now,
        )
        assert stale_res.deduplicated is False
        assert stale_res.streak_backfill_ignored is True
        assert stale_res.xp_awarded == 0
        assert stale_res.streak.xp == 0
        assert stale_res.streak.current == 0
        assert stale_res.streak.last_active_date is None

        stale_local_date = (stale_ts + timedelta(hours=7)).date()
        stale_day_row = db.scalar(
            select(DailyActivity).where(
                DailyActivity.user_id == user_id,
                DailyActivity.date == stale_local_date,
            )
        )
        # Verify DailyActivity synced cards for audit/history without setting goal_met
        assert stale_day_row is not None
        assert stale_day_row.cards == 5
        assert stale_day_row.goal_met is False

        # Replaying same stale clientEventId is still idempotent
        replay_stale = svc.record_activity_event(
            user,
            ActivityEventRequest(
                client_event_id="stale-sync-49h",
                event_type="card_review",
                occurred_at=stale_ts,
                count=5,
            ),
            now=base_now,
        )
        assert replay_stale.deduplicated is True

        # 2. Boundary just past 48h (48h01m ago): also ignored for XP & streak
        stale_48h1m = base_now - timedelta(hours=48, minutes=1)
        boundary_stale = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(
                client_event_id="stale-sync-48h1m",
                event_type="lesson_complete",
                occurred_at=stale_48h1m,
            ),
            now=base_now,
        )
        assert boundary_stale.streak_backfill_ignored is True
        assert boundary_stale.xp_awarded == 0
        assert boundary_stale.streak.xp == 0

        # 3. Event within 48h (25h ago -> yesterday local date): counts normally toward XP & active streak
        valid_ts = base_now - timedelta(hours=25)
        valid_res = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(
                client_event_id="valid-sync-25h",
                event_type="lesson_complete",
                occurred_at=valid_ts,
            ),
            now=base_now,
        )
        assert valid_res.streak_backfill_ignored is False
        assert valid_res.xp_awarded == 20
        assert valid_res.streak.current == 1
        assert valid_res.streak.longest == 1
        assert valid_res.streak.xp == 30  # 20 lesson + 10 goal bonus

        # 3. Timezone change cooldown: 1 change every 7 days
        tz1 = svc.update_timezone(user, "America/New_York", now=base_now)
        assert tz1.timezone == "America/New_York"
        assert tz1.current == 1

        # Same timezone re-save does not fail
        assert svc.update_timezone(user, "America/New_York", now=base_now).timezone == "America/New_York"

        # Within 7 days (day +6) -> blocked with 429 TIMEZONE_CHANGE_COOLDOWN
        with pytest.raises(AppError) as exc_info:
            svc.update_timezone(user, "Asia/Tokyo", now=base_now + timedelta(days=6))
        assert exc_info.value.status_code == 429
        assert exc_info.value.code == "TIMEZONE_CHANGE_COOLDOWN"

        # After 7 days + 1 minute -> allowed again
        tz2 = svc.update_timezone(
            user, "Asia/Tokyo", now=base_now + timedelta(days=7, minutes=1)
        )
        assert tz2.timezone == "Asia/Tokyo"

    # API test for HTTP 429 on immediate repeat timezone switch
    _login_user(client, "tz-http@kotoba.vn")
    assert (
        client.patch(
            "/api/v1/profile/timezone", json={"timezone": "America/New_York"}
        ).status_code
        == 200
    )
    blocked = client.patch(
        "/api/v1/profile/timezone", json={"timezone": "Asia/Tokyo"}
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "TIMEZONE_CHANGE_COOLDOWN"


def test_f1_client_cannot_spoof_server_only_completion_events(
    client: TestClient,
) -> None:
    _login_user(client, "spoof-blocker@kotoba.vn")

    for ev_type in ("lesson_complete", "article_read", "test_pass"):
        res = client.post(
            "/api/v1/activity/events",
            json={
                "clientEventId": f"spoof-{ev_type}",
                "eventType": ev_type,
                "count": 3,
                "targetId": "fake-id",
            },
        )
        assert res.status_code == 403
        assert res.json()["error"]["code"] == "CLIENT_COMPLETION_FORBIDDEN"

    streak_after = client.get("/api/v1/streak")
    assert streak_after.status_code == 200
    assert streak_after.json()["data"]["xp"] == 0
    assert streak_after.json()["data"]["current"] == 0
    assert streak_after.json()["data"]["checkedInToday"] is False
    assert streak_after.json()["data"]["todayActivity"]["lessons"] == 0
    assert streak_after.json()["data"]["todayActivity"]["articlesRead"] == 0


def test_f1_daily_xp_caps_by_event_type(
    client: TestClient, test_settings: Settings
) -> None:
    user_id = _login_user(client, "xpcaps@kotoba.vn")
    factory = get_session_factory(test_settings)

    # 1 & 2 & 3. Server-internal completion events respect daily caps (60 / 45 / 150)
    with factory() as db:
        user = db.scalar(select(User).where(User.id == user_id))
        assert user is not None
        svc = StreakService(db)

        for idx in range(3):
            r = svc.record_internal_activity_event(
                user,
                ActivityEventRequest(client_event_id=f"les-{idx}", event_type="lesson_complete"),
            )
            assert r.xp_awarded == 20

        r4 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="les-3", event_type="lesson_complete"),
        )
        assert r4.xp_awarded == 0

        for idx in range(3):
            a = svc.record_internal_activity_event(
                user,
                ActivityEventRequest(client_event_id=f"art-{idx}", event_type="article_read"),
            )
            assert a.xp_awarded == 15

        a4 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="art-3", event_type="article_read"),
        )
        assert a4.xp_awarded == 0

        for idx in range(3):
            t = svc.record_internal_activity_event(
                user,
                ActivityEventRequest(client_event_id=f"tst-{idx}", event_type="test_pass"),
            )
            assert t.xp_awarded == 50

        t4 = svc.record_internal_activity_event(
            user,
            ActivityEventRequest(client_event_id="tst-3", event_type="test_pass"),
        )
        assert t4.xp_awarded == 0

    # 4. card_review capped at 100 XP/day (45 cards -> 90 XP, +10 cards -> capped at +10 XP)
    c1 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "crd-1", "eventType": "card_review", "count": 45},
    )
    assert c1.status_code == 200
    assert c1.json()["data"]["xpAwarded"] == 90

    c2 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "crd-2", "eventType": "card_review", "count": 10},
    )
    assert c2.status_code == 200
    assert c2.json()["data"]["xpAwarded"] == 10

    c3 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "crd-3", "eventType": "card_review", "count": 5},
    )
    assert c3.status_code == 200
    assert c3.json()["data"]["xpAwarded"] == 0

    # Total today XP = 60 (lessons) + 10 (goal bonus once) + 45 (articles) + 150 (tests) + 100 (cards) = 365 XP
    assert c3.json()["data"]["streak"]["xp"] == 365
