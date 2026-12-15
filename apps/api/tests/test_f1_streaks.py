"""F1 Streak & idempotent Activity Event unit + API integration tests."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from app.core.config import Settings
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


def test_f1_read_plus_save_threshold(client: TestClient) -> None:
    _login_user(client, "reader-f1@kotoba.vn")

    # Reading 1 article alone does not satisfy check-in
    r1 = client.post(
        "/api/v1/activity/events",
        json={"clientEventId": "read-1", "eventType": "article_read"},
    )
    assert r1.status_code == 200
    assert r1.json()["data"]["streak"]["checkedInToday"] is False
    assert r1.json()["data"]["streak"]["current"] == 0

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

        res1 = svc.record_activity_event(
            user,
            ActivityEventRequest(client_event_id="ny-1", event_type="lesson_complete"),
            now=dec31_utc,
        )
        assert res1.streak.current == 1
        res2 = svc.record_activity_event(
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
            res = svc.record_activity_event(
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

        recovered = svc.record_activity_event(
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

        restarted = svc.record_activity_event(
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
        r_feb = svc.record_activity_event(
            user,
            ActivityEventRequest(client_event_id="feb27-1", event_type="lesson_complete"),
            now=feb28_2027,
        )
        r_mar = svc.record_activity_event(
            user,
            ActivityEventRequest(client_event_id="mar27-1", event_type="lesson_complete"),
            now=mar01_2027,
        )
        assert r_mar.streak.current == r_feb.streak.current + 1

        feb28_2028 = datetime(2028, 2, 28, 3, 0, tzinfo=UTC)
        feb29_2028 = datetime(2028, 2, 29, 3, 0, tzinfo=UTC)
        mar01_2028 = datetime(2028, 3, 1, 3, 0, tzinfo=UTC)
        r_l1 = svc.record_activity_event(
            user,
            ActivityEventRequest(client_event_id="leap-1", event_type="lesson_complete"),
            now=feb28_2028,
        )
        r_l2 = svc.record_activity_event(
            user,
            ActivityEventRequest(client_event_id="leap-2", event_type="lesson_complete"),
            now=feb29_2028,
        )
        r_l3 = svc.record_activity_event(
            user,
            ActivityEventRequest(client_event_id="leap-3", event_type="lesson_complete"),
            now=mar01_2028,
        )
        assert r_l2.streak.current == r_l1.streak.current + 1
        assert r_l3.streak.current == r_l2.streak.current + 1
