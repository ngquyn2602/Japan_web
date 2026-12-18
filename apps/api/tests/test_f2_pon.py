"""F2 Pon mascot wardrobe, streak unlock persistence, slot equip, and mood tests."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from app.core.config import Settings
from app.db.models import User
from app.db.session import get_session_factory
from app.middleware.rate_limit import rate_limiter
from app.schemas.streak import ActivityEventRequest
from app.services.pon_service import PonService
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


def test_f2_pon_catalog_unlock_at_milestones_never_revoked_and_equip_slot(
    client: TestClient, test_settings: Settings
) -> None:
    assert client.get("/api/v1/pon").status_code == 401

    user_id = _login_user(client, "pon-lover@kotoba.vn")
    initial = client.get("/api/v1/pon")
    assert initial.status_code == 200
    init_data = initial.json()["data"]
    assert init_data["totalCount"] == 4
    assert init_data["unlockedCount"] == 0
    assert init_data["ponMood"] == "idle"

    scarf_item = next(i for i in init_data["items"] if i["slug"] == "red-scarf")
    glasses_item = next(i for i in init_data["items"] if i["slug"] == "round-glasses")

    # Cannot equip locked item -> 403
    locked_attempt = client.post(
        "/api/v1/pon/equip",
        json={"slot": "neck", "itemId": scarf_item["id"]},
    )
    assert locked_attempt.status_code == 403

    # Simulate 3 consecutive study days -> day 3 unlocks red-scarf!
    factory = get_session_factory(test_settings)
    base = datetime(2026, 12, 1, 3, 0, tzinfo=UTC)
    with factory() as db:
        user = db.scalar(select(User).where(User.id == user_id))
        assert user is not None
        streaks = StreakService(db)
        last_res = None
        for d in range(3):
            last_res = streaks.record_internal_activity_event(
                user,
                ActivityEventRequest(client_event_id=f"pon-d{d}", event_type="lesson_complete"),
                now=base + timedelta(days=d),
            )
        assert last_res is not None
        assert last_res.streak.current == 3
        assert "red-scarf" in last_res.newly_unlocked

        # Mood on active checked-in day = cheer
        assert PonService(db).get_pon_state(user, now=base + timedelta(days=2)).pon_mood == "cheer"
        # Mood after >24h idle = sleepy
        assert PonService(db).get_pon_state(user, now=base + timedelta(days=4)).pon_mood == "sleepy"
        # Mood after >=3 days idle = miss (and streak reset, yet scarf remains unlocked!)
        missed_state = PonService(db).get_pon_state(user, now=base + timedelta(days=6))
        assert missed_state.pon_mood == "miss"
        assert missed_state.streak_current == 0
        assert missed_state.unlocked_count == 1
        assert "nhẹ nhàng" in missed_state.dialog.vi.lower()

    # Equip unlocked red-scarf via API and verify persistence across reloads
    equip_res = client.post(
        "/api/v1/pon/equip",
        json={"slot": "neck", "itemId": scarf_item["id"]},
    )
    assert equip_res.status_code == 200
    assert equip_res.json()["data"]["equippedBySlot"]["neck"]["slug"] == "red-scarf"

    reloaded = client.get("/api/v1/pon").json()["data"]
    assert reloaded["equippedBySlot"]["neck"]["slug"] == "red-scarf"

    # Slot mismatch rejected (400)
    mismatch = client.post(
        "/api/v1/pon/equip",
        json={"slot": "head", "itemId": glasses_item["id"]},
    )
    assert mismatch.status_code == 400

    # Unequip neck slot cleanly
    unequip = client.post("/api/v1/pon/equip", json={"slot": "neck", "itemId": None})
    assert unequip.status_code == 200
    assert unequip.json()["data"]["equippedBySlot"]["neck"] is None
