"""Unit and integration tests for Phase 2 learning, SM-2 SRS, streaks, notebook, reports, AI, and lesson tiering."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from unittest.mock import patch

from app.core.config import Settings
from app.db.session import get_session_factory
from app.middleware.rate_limit import rate_limiter
from app.repositories.auth_repo import AuthRepository
from app.routes.ai import get_ai_controller
from app.services.progress_service import compute_pon_state, compute_unlocked_accessories
from app.services.srs_scheduler import Sm2Scheduler, SrsScheduleState
from fastapi.testclient import TestClient


def _login_as(client: TestClient, email: str) -> None:
    captured: list[str] = []

    def fake_send(_self: object, *, email: str, code: str) -> None:
        captured.append(code)

    with patch("app.services.mailer_service.MailerService.send_otp", new=fake_send):
        assert client.post("/api/v1/auth/send-otp", json={"email": email}).status_code == 200
        assert (
            client.post(
                "/api/v1/auth/verify-otp",
                json={"email": email, "code": captured[-1]},
            ).status_code
            == 200
        )


def test_sm2_scheduler_intervals_ease_floor_and_lapses() -> None:
    scheduler = Sm2Scheduler()
    now = datetime(2026, 12, 9, 9, 0, tzinfo=UTC)

    # Rep 1 (good -> 1 day)
    r1 = scheduler.schedule(SrsScheduleState(), "good", now=now)
    assert r1.interval_days == 1
    assert r1.repetitions == 1
    assert r1.algorithm == "sm2"

    # Rep 2 (good -> 6 days)
    r2 = scheduler.schedule(
        SrsScheduleState(ease=r1.ease, interval_days=r1.interval_days, repetitions=r1.repetitions),
        "good",
        now=now,
    )
    assert r2.interval_days == 6
    assert r2.repetitions == 2
    assert r2.state == "review"

    # Rep 3 (easy -> > 6 days)
    r3 = scheduler.schedule(
        SrsScheduleState(ease=r2.ease, interval_days=r2.interval_days, repetitions=r2.repetitions),
        "easy",
        now=now,
    )
    assert r3.interval_days > 6

    # Lapse resets interval to 1 and respects 1.3 ease floor
    lapsed = scheduler.schedule(
        SrsScheduleState(ease=1.35, interval_days=20, repetitions=4, lapses=0),
        "again",
        now=now,
    )
    assert lapsed.interval_days == 1
    assert lapsed.repetitions == 0
    assert lapsed.lapses == 1
    assert lapsed.ease == 1.3
    assert lapsed.state == "relearning"


def test_pon_streak_accessories_and_states() -> None:
    assert compute_unlocked_accessories(0) == []
    assert compute_unlocked_accessories(3) == ["scarf"]
    assert compute_unlocked_accessories(7) == ["scarf", "bandana"]
    assert compute_unlocked_accessories(30) == ["scarf", "bandana", "hat", "crown"]

    assert compute_pon_state(streak_days=0, today_attempts=0, today_reviews=0) == "sit"
    assert (
        compute_pon_state(
            streak_days=1, today_attempts=1, today_reviews=0, last_is_correct=False
        )
        == "sad"
    )
    assert (
        compute_pon_state(
            streak_days=3, today_attempts=1, today_reviews=0, last_is_correct=True
        )
        == "celebrate"
    )


def test_profile_progress_weak_areas_srs_and_notebook_flow(client: TestClient) -> None:
    _login_as(client, "learner@kotoba.vn")

    # 1. Profile survey
    survey_resp = client.post(
        "/api/v1/profile/survey",
        json={"goals": ["exam", "Thi JLPT", "speaking"], "level": "N3", "dailyGoalMinutes": 25},
    )
    assert survey_resp.status_code == 200
    profile = survey_resp.json()["data"]
    assert profile["goals"] == ["exam", "speaking"]
    assert profile["targetLevel"] == "N3"
    assert profile["onboardingCompleted"] is True

    # 2. Record attempts (strong vocab, weak grammar)
    a1 = client.post(
        "/api/v1/progress/attempts",
        json={
            "questionId": "q-v1",
            "questionPrompt": "機会 nghĩa là gì?",
            "answer": "cơ hội",
            "isCorrect": True,
            "timeSpentMs": 2200,
            "skill": "vocab",
            "level": "N3",
        },
    )
    assert a1.status_code == 200
    assert a1.json()["data"]["attempt"]["xpEarned"] == 10

    a2 = client.post(
        "/api/v1/progress/attempts",
        json={
            "questionId": "q-g1",
            "questionPrompt": "毎日日本語を話す__している。",
            "answer": "ように",
            "isCorrect": False,
            "timeSpentMs": 4500,
            "skill": "grammar",
            "level": "N3",
            "grammarPointId": "n3-youni-suru",
            "kanjiLiteral": "毎",
        },
    )
    assert a2.status_code == 200
    assert a2.json()["data"]["streak"]["streakDays"] >= 1

    # 3. Weak-area analysis & recommendations
    weak = client.get("/api/v1/progress/weak-areas")
    assert weak.status_code == 200
    weak_data = weak.json()["data"]
    assert weak_data["skills"][0]["skill"] == "grammar"
    assert weak_data["grammarPoints"][0]["grammarPointId"] == "n3-youni-suru"
    assert weak_data["kanji"][0]["kanjiLiteral"] == "毎"
    assert client.get("/api/v1/progress/recommendations").status_code == 200

    # 4. Streak & Pon state
    streak_resp = client.get("/api/v1/progress/streak")
    assert streak_resp.status_code == 200
    assert streak_resp.json()["data"]["xp"] == 13
    assert len(streak_resp.json()["data"]["dailyMissions"]) == 3

    # 5. Notebook + SRS due cards
    nb_create = client.post(
        "/api/v1/notebook",
        json={
            "word": "経験",
            "reading": "けいけん",
            "hanViet": "KINH NGHIỆM",
            "meaning": "kinh nghiệm",
            "level": "N3",
            "needsAttention": True,
        },
    )
    assert nb_create.status_code == 200
    word_id = nb_create.json()["data"]["word"]["id"]

    nb_patch = client.patch(
        f"/api/v1/notebook/{word_id}",
        json={"isKnown": True, "needsAttention": False, "notes": "Đã ôn kỹ"},
    )
    assert nb_patch.status_code == 200
    assert nb_patch.json()["data"]["isKnown"] is True

    due_resp = client.get("/api/v1/srs/due")
    assert due_resp.status_code == 200
    due_cards = due_resp.json()["data"]
    assert len(due_cards) == 1
    card_id = due_cards[0]["id"]

    review_resp = client.post(
        "/api/v1/srs/review",
        json={"cardId": card_id, "rating": "good"},
    )
    assert review_resp.status_code == 200
    reviewed = review_resp.json()["data"]
    assert reviewed["intervalDays"] == 1
    due_dt = datetime.fromisoformat(reviewed["dueAt"])
    assert due_dt > datetime.now(UTC) + timedelta(hours=12)

    # Card should no longer be due today
    assert client.get("/api/v1/srs/due").json()["data"] == []

    # Delete notebook entry
    assert client.delete(f"/api/v1/notebook/{word_id}").status_code == 200


def test_reports_ai_cache_rate_limit_and_lesson_tiering(
    client: TestClient, test_settings: Settings
) -> None:
    # Unauthenticated free vs gated lessons
    pub = client.get("/api/v1/lessons/public")
    assert pub.status_code == 200
    assert len(pub.json()["data"]) >= 5
    assert client.get("/api/v1/lessons/n5-1-1").status_code == 200
    assert client.get("/api/v1/lessons/n3-1-2").status_code == 401

    # Login learner -> gated lesson unlocked
    _login_as(client, "member@kotoba.vn")
    assert client.get("/api/v1/lessons/n3-1-2").status_code == 200

    # Submit error report
    rep = client.post(
        "/api/v1/reports",
        json={
            "targetType": "question",
            "targetId": "q-n3-1",
            "reason": "Bản dịch chưa sát nghĩa",
            "details": "Cần chỉnh từ vựng",
        },
    )
    assert rep.status_code == 200
    report_id = rep.json()["data"]["id"]
    assert client.get("/api/v1/reports").status_code == 403

    # Promote an admin user & triage report
    factory = get_session_factory(test_settings)
    with factory() as db:
        AuthRepository(db).create_user(email="admin@kotoba.vn", role="admin", onboarding_completed=True)
        db.commit()
    rate_limiter.reset()
    _login_as(client, "admin@kotoba.vn")

    assert len(client.get("/api/v1/reports").json()["data"]) == 1
    patched = client.patch(
        f"/api/v1/reports/{report_id}",
        json={"status": "resolved", "reviewerNote": "Đã sửa câu hỏi"},
    )
    assert patched.status_code == 200
    assert patched.json()["data"]["status"] == "resolved"

    # Isolated AI service with fake provider: caching, unreviewed marker, rate limit
    class FakeAiProvider:
        provider_name = "mock-ai"
        calls = 0

        def complete_json(self, *, system_prompt: str, user_prompt: str) -> dict[str, Any]:
            self.calls += 1
            return {
                "prompt": "Chọn nghĩa đúng cho 機会",
                "options": ["cơ hội", "nguyên nhân", "kết quả", "thói quen"],
                "answerIndex": 0,
                "explanationVi": "機会 (Cơ hội) nghĩa là dịp, cơ hội.",
            }

    fake_ai = FakeAiProvider()
    from app.controllers.learning_controller import LearningController
    from app.core.config import get_settings
    from app.db.session import get_db
    from fastapi import Depends
    from sqlalchemy.orm import Session

    def override_ai_ctrl(
        db: Session = Depends(get_db),
        settings: Settings = Depends(get_settings),
    ) -> LearningController:
        return LearningController(db=db, settings=settings, ai_provider=fake_ai)

    client.app.dependency_overrides[get_ai_controller] = override_ai_ctrl  # type: ignore[attr-defined]

    ai_1 = client.post(
        "/api/v1/ai/question-draft",
        json={"level": "N3", "skill": "vocab", "topic": "công việc"},
    )
    assert ai_1.status_code == 200
    assert ai_1.json()["data"]["cached"] is False
    assert ai_1.json()["data"]["reviewStatus"] == "unreviewed"

    ai_2 = client.post(
        "/api/v1/ai/question-draft",
        json={"level": "N3", "skill": "vocab", "topic": "công việc"},
    )
    assert ai_2.status_code == 200
    assert ai_2.json()["data"]["cached"] is True
    assert fake_ai.calls == 1


def test_gemini_http_provider_uses_header_not_query_param(test_settings: Settings) -> None:
    from app.services.ai_service import HttpAiProvider

    cfg = Settings(
        APP_ENV="test",
        AI_PROVIDER="gemini",
        GEMINI_API_KEY="fake_gemini_test_key_for_unit_test_only",
    )
    provider = HttpAiProvider(cfg)

    captured: dict[str, Any] = {}

    class _MockResponse:
        status_code = 200

        def json(self) -> dict[str, Any]:
            return {
                "candidates": [{"content": {"parts": [{"text": "{\"ok\": true}"}]}}]
            }

    class _MockClient:
        def __init__(self, timeout: float = 20.0) -> None:
            self.timeout = timeout

        def __enter__(self) -> _MockClient:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

        def post(self, url: str, headers: dict[str, str] | None = None, json: Any = None) -> _MockResponse:
            captured["url"] = url
            captured["headers"] = headers or {}
            captured["json"] = json
            return _MockResponse()

    with patch("app.services.ai_service.httpx.Client", new=_MockClient):
        result = provider.complete_json(system_prompt="sys", user_prompt="usr")

    assert result == {"ok": True}
    assert "?key=" not in captured["url"]
    assert captured["headers"].get("x-goog-api-key") == "fake_gemini_test_key_for_unit_test_only"
