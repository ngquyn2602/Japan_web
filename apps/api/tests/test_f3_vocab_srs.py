"""F3 Simplified SM-2 unit tests (lookup table), queue ordering, batch idempotency, undo, and CSV/Anki import."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest
from app.core.config import Settings
from app.db.f3_models import UserVocab
from app.db.session import get_session_factory
from app.middleware.rate_limit import rate_limiter
from app.services.srs_scheduler import (
    LEECH_LAPSE_THRESHOLD,
    SimplifiedSm2Scheduler,
    SrsScheduleState,
)
from fastapi.testclient import TestClient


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
        return str(res.json()["data"]["accessToken"])


@pytest.mark.parametrize(
    (
        "state",
        "grade",
        "in_session",
        "exp_interval",
        "exp_ease",
        "exp_reps",
        "exp_lapses",
        "exp_minutes_delta",
    ),
    [
        # New card -> Again (in session = 10 min, exit session = 1 day)
        (SrsScheduleState(ease=2.5, interval_days=0, repetitions=0, lapses=0, state="new"), "again", True, 1, 2.3, 0, 1, 10),
        (SrsScheduleState(ease=2.5, interval_days=0, repetitions=0, lapses=0, state="new"), "again", False, 1, 2.3, 0, 1, 1440),
        # Ease floor clamped at 1.3
        (SrsScheduleState(ease=1.35, interval_days=10, repetitions=3, lapses=1, state="review"), "again", True, 1, 1.3, 0, 2, 10),
        # Good progression: 1st=1d, 2nd=3d, 3rd=round(interval*ease)
        (SrsScheduleState(ease=2.5, interval_days=0, repetitions=0, lapses=0, state="new"), "good", True, 1, 2.5, 1, 0, 1440),
        (SrsScheduleState(ease=2.5, interval_days=1, repetitions=1, lapses=0, state="learning"), "good", True, 3, 2.5, 2, 0, 3 * 1440),
        (SrsScheduleState(ease=2.5, interval_days=3, repetitions=2, lapses=0, state="review"), "good", True, 8, 2.5, 3, 0, 8 * 1440),
        # Hard: max(1, round(interval * 1.2)), ease - 0.15
        (SrsScheduleState(ease=2.5, interval_days=10, repetitions=3, lapses=0, state="review"), "hard", True, 12, 2.35, 4, 0, 12 * 1440),
        (SrsScheduleState(ease=2.5, interval_days=0, repetitions=0, lapses=0, state="new"), "hard", True, 1, 2.35, 1, 0, 1440),
        # Easy: good interval * 1.3, ease + 0.15
        (SrsScheduleState(ease=2.5, interval_days=1, repetitions=1, lapses=0, state="learning"), "easy", True, 4, 2.65, 2, 0, 4 * 1440),
        (SrsScheduleState(ease=2.5, interval_days=3, repetitions=2, lapses=0, state="review"), "easy", True, 10, 2.65, 3, 0, 10 * 1440),
    ],
)
def test_simplified_sm2_lookup_table(
    state: SrsScheduleState,
    grade: str,
    in_session: bool,
    exp_interval: int,
    exp_ease: float,
    exp_reps: int,
    exp_lapses: int,
    exp_minutes_delta: int,
) -> None:
    scheduler = SimplifiedSm2Scheduler()
    now = datetime(2026, 12, 15, 10, 0, tzinfo=UTC)
    res = scheduler.schedule(state, grade, now=now, in_session=in_session)  # type: ignore[arg-type]
    assert res.interval_days == exp_interval
    assert res.ease == exp_ease
    assert res.repetitions == exp_reps
    assert res.lapses == exp_lapses
    assert res.due_at == now + timedelta(minutes=exp_minutes_delta)


def test_f3_vocab_import_filter_queue_order_batch_undo_and_leech(client: TestClient) -> None:
    _login_user(client, "srs-user@kotoba.vn")

    # 1. Create single vocab card
    created = client.post(
        "/api/v1/vocab",
        json={
            "word": "習慣",
            "reading": "しゅうかん",
            "meaningVi": "thói quen",
            "hanViet": "TẬP QUÁN",
            "level": "N3",
            "partOfSpeech": "noun",
            "exampleJa": "毎朝の習慣にする。",
            "exampleVi": "Biến thành thói quen mỗi sáng.",
            "tags": ["n3-ch1", "daily"],
        },
    )
    assert created.status_code == 200
    card0 = created.json()["data"]
    assert card0["ease"] == 2.5
    assert card0["intervalDays"] == 0
    assert card0["state"] == "new"

    # 2. Import CSV + Anki TSV
    csv_import = client.post(
        "/api/v1/vocab/import",
        json={
            "format": "csv",
            "content": (
                "word,reading,meaning_vi,han_viet,jlpt_level,tags\n"
                "努力,どりょく,nỗ lực,NỖ LỰC,N3,n3-ch1|motivation\n"
                "経験,けいけん,kinh nghiệm,KINH NGHIỆM,N3,work\n"
            ),
        },
    )
    assert csv_import.status_code == 200
    assert csv_import.json()["data"]["importedCount"] == 2

    anki_import = client.post(
        "/api/v1/vocab/import",
        json={
            "format": "anki",
            "content": "桜\tさくら\thoa anh đào\tANH ĐÀO\tN5\tspring\n水\tみず\tnước\tTHỦY\tN5\tbasic\n",
        },
    )
    assert anki_import.status_code == 200
    assert anki_import.json()["data"]["importedCount"] == 2

    # 3. Filter GET /vocab by tag, level, q
    assert len(client.get("/api/v1/vocab?level=N3").json()["data"]) == 3
    assert len(client.get("/api/v1/vocab?tag=n3-ch1").json()["data"]) == 2
    assert len(client.get("/api/v1/vocab?q=anh đào").json()["data"]) == 1

    # 4. Initial queue shows new cards (0 due, 5 new)
    q1 = client.get("/api/v1/srs/queue").json()["data"]
    assert q1["dueCount"] == 0
    assert q1["newCount"] == 5
    queue_ids = [row["id"] for row in q1["queue"]]

    # 5. Review 1st card as "again" -> state=relearning, due in 10m; review remaining 4 as "good"
    # Reviewing 5 cards triggers automatic F1 check-in in one transaction!
    batch_items = [
        {
            "userVocabId": queue_ids[0],
            "grade": "again",
            "durationMs": 2500,
            "mode": "flashcard",
            "clientEventId": "rev-0",
        },
        *[
            {
                "userVocabId": uid,
                "grade": "good",
                "durationMs": 2000,
                "mode": "type_reading",
                "clientEventId": f"rev-{idx}",
            }
            for idx, uid in enumerate(queue_ids[1:], start=1)
        ],
    ]
    batch_res = client.post(
        "/api/v1/srs/reviews",
        json={"items": batch_items, "inSession": True},
    )
    assert batch_res.status_code == 200
    bdata = batch_res.json()["data"]
    assert bdata["processed"] == 5
    assert bdata["deduplicatedCount"] == 0
    assert bdata["streak"]["current"] == 1
    assert bdata["streak"]["checkedInToday"] is True
    assert bdata["streak"]["xp"] == 20  # 5*2 + 10 goal bonus

    # Replay same batch -> idempotent!
    replay_res = client.post(
        "/api/v1/srs/reviews",
        json={"items": batch_items, "inSession": True},
    )
    assert replay_res.status_code == 200
    assert replay_res.json()["data"]["processed"] == 0
    assert replay_res.json()["data"]["deduplicatedCount"] == 5
    assert replay_res.json()["data"]["streak"]["xp"] == 20

    # 6. Undo most recent review -> restores queue_ids[-1] back to state="new", reps=0
    undo_res = client.post("/api/v1/srs/reviews/undo")
    assert undo_res.status_code == 200
    restored = undo_res.json()["data"]
    assert restored["id"] == queue_ids[-1]
    assert restored["state"] == "new"
    assert restored["reps"] == 0

    # After undo, review queue still places due card first if due <= now, then remaining new card
    client.post(
        "/api/v1/vocab",
        json={"word": "本", "reading": "ほん", "meaningVi": "sách", "level": "N5"},
    )
    # Mark queue_ids[0] as immediately due via 1 more past-due setup using in_session=False + undo/repeat check:
    # Grade queue_ids[0] "again" 7 more times to hit LEECH_LAPSE_THRESHOLD (8)
    for i in range(LEECH_LAPSE_THRESHOLD - 1):
        res_l = client.post(
            "/api/v1/srs/reviews",
            json={
                "items": [
                    {
                        "userVocabId": queue_ids[0],
                        "grade": "again",
                        "durationMs": 1000,
                        "mode": "flashcard",
                        "clientEventId": f"lapse-{i}",
                    }
                ],
                "inSession": True,
            },
        )
        assert res_l.status_code == 200

    leech_list = [
        v for v in client.get("/api/v1/vocab?q=習慣").json()["data"] if v["id"] == queue_ids[0]
    ]
    assert leech_list[0]["lapses"] == LEECH_LAPSE_THRESHOLD
    assert leech_list[0]["isLeech"] is True
    assert leech_list[0]["leechHint"] and "TẬP QUÁN" in leech_list[0]["leechHint"]

    # 7. Cross-user protection: User B cannot review User A's card
    tok_b = _login_user(client, "other-srs@kotoba.vn")
    client.cookies.clear()
    forbidden = client.post(
        "/api/v1/srs/reviews",
        headers={
            "Authorization": f"Bearer {tok_b}",
            "X-Kotoba-Client": "web-ssr",
        },
        json={
            "items": [
                {
                    "userVocabId": queue_ids[0],
                    "grade": "good",
                    "clientEventId": "steal-card",
                }
            ]
        },
    )
    assert forbidden.status_code == 404


def test_f3_queue_orders_due_before_new_and_enforces_daily_limits(
    client: TestClient, test_settings: Settings
) -> None:
    _login_user(client, "queue-order@kotoba.vn")

    # Add 4 cards: c0..c3
    ids: list[str] = []
    for idx in range(4):
        res = client.post(
            "/api/v1/vocab",
            json={
                "word": f"word-{idx}",
                "reading": f"r-{idx}",
                "meaningVi": f"nghĩa {idx}",
                "level": "N5",
            },
        )
        assert res.status_code == 200
        ids.append(res.json()["data"]["id"])

    # Make ids[3] a due review card (due in the past) while ids[0..2] stay new
    factory = get_session_factory(test_settings)
    with factory() as db:
        uv = db.get(UserVocab, ids[3])
        assert uv is not None
        uv.state = "learning"
        uv.due_at = datetime.now(UTC) - timedelta(hours=2)
        db.commit()

    # Configurable daily limits: 2 new, 10 review
    lim = client.patch(
        "/api/v1/srs/limits",
        json={"dailyNewLimit": 2, "dailyReviewLimit": 10},
    )
    assert lim.status_code == 200
    assert lim.json()["data"]["newLimit"] == 2

    q = client.get("/api/v1/srs/queue").json()["data"]
    assert q["dueCount"] == 1
    assert q["newCount"] == 2
    # Due card MUST appear first before new cards
    assert q["queue"][0]["id"] == ids[3]
    assert q["queue"][0]["state"] == "learning"
    assert all(row["state"] == "new" for row in q["queue"][1:])


def test_f3_stale_offline_reviews_sync_srs_without_patching_streak(
    client: TestClient,
) -> None:
    _login_user(client, "offline-srs@kotoba.vn")
    created_ids: list[str] = []
    for idx in range(5):
        res = client.post(
            "/api/v1/vocab",
            json={
                "word": f"sync-{idx}",
                "reading": f"s-{idx}",
                "meaningVi": f"đồng bộ {idx}",
                "level": "N4",
            },
        )
        assert res.status_code == 200
        created_ids.append(res.json()["data"]["id"])

    stale_reviewed_at = (datetime.now(UTC) - timedelta(hours=72)).isoformat()
    sync_res = client.post(
        "/api/v1/srs/reviews",
        json={
            "items": [
                {
                    "userVocabId": uid,
                    "grade": "good",
                    "durationMs": 1500,
                    "mode": "flashcard",
                    "clientEventId": f"old-rev-{idx}",
                    "reviewedAt": stale_reviewed_at,
                }
                for idx, uid in enumerate(created_ids)
            ],
            "inSession": False,
        },
    )
    assert sync_res.status_code == 200
    body = sync_res.json()["data"]
    assert body["processed"] == 5
    # SM-2 state updated from sync...
    assert all(r["reps"] == 1 and r["intervalDays"] == 1 for r in body["results"])
    # ...but >48h backfill NEVER grants XP or patches streak!
    assert body["streak"]["current"] == 0
    assert body["streak"]["xp"] == 0
    assert body["streak"]["checkedInToday"] is False


def test_f3_delete_vocab_requires_ownership(client: TestClient) -> None:
    tok_a = _login_user(client, "owner-del@kotoba.vn")
    created = client.post(
        "/api/v1/vocab",
        json={"word": "消す", "reading": "けす", "meaningVi": "Xóa", "level": "N4"},
    )
    assert created.status_code == 200
    uid = created.json()["data"]["id"]

    # Another user cannot delete it -> 404
    _login_user(client, "thief-del@kotoba.vn")
    other_del = client.delete(f"/api/v1/vocab/{uid}")
    assert other_del.status_code == 404

    # Owner deletes it -> 200 and no longer listed
    client.cookies.clear()
    own_del = client.delete(
        f"/api/v1/vocab/{uid}",
        headers={"Authorization": f"Bearer {tok_a}", "X-Kotoba-Client": "web-ssr"},
    )
    assert own_del.status_code == 200
    assert own_del.json()["data"]["deletedId"] == uid
    listed = client.get(
        "/api/v1/vocab",
        headers={"Authorization": f"Bearer {tok_a}", "X-Kotoba-Client": "web-ssr"},
    )
    assert listed.status_code == 200
    assert all(row["id"] != uid for row in listed.json()["data"])
