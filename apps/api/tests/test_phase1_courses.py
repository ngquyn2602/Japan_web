"""Phase 1 tests: unified course_slug APIs, publishing, sequential rules, dynamic drills, clock, and isolation."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from app.core.config import Settings
from app.db.course_models import (
    Course,
    CourseTest,
    Exercise,
    Lesson,
    LessonVocab,
    Station,
    UserLessonProgress,
    UserStationProgress,
)
from app.db.course_models import (
    TestAttempt as CourseTestAttempt,
)
from app.db.course_models import (
    TestQuestion as CourseTestQuestion,
)
from app.db.f3_models import UserVocab, VocabItem
from app.db.learning_models import UserStreak
from app.db.models import User
from app.db.session import get_session_factory
from app.middleware.rate_limit import rate_limiter
from fastapi.testclient import TestClient
from sqlalchemy import select


def _login_as(client: TestClient, email: str, *, role: str | None = None, test_settings: Settings | None = None) -> tuple[str, str]:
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
        data = res.json()["data"]
        user_id = str(data["user"]["id"])
        token = str(data["accessToken"])

    if role == "admin" and test_settings is not None:
        factory = get_session_factory(test_settings)
        with factory() as db:
            u = db.get(User, user_id)
            assert u is not None
            u.role = "admin"
            db.commit()
    return user_id, token


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}", "X-Kotoba-Client": "web-ssr"}


def _seed_sample_course(
    test_settings: Settings,
    *,
    slug: str = "jlpt-n4-sample",
    level: str = "N4",
    status: str = "draft",
    station_count: int = 11,
) -> dict[str, str]:
    """Create a realistic multi-station course with required/optional lessons, static/order/dynamic drills, and gates."""
    factory = get_session_factory(test_settings)
    with factory() as db:
        course = Course(
            slug=slug,
            level=level,
            title=f"Khóa {level} mẫu",
            description_vi="Lộ trình kiểm thử chuẩn Phase 1",
            status=status,
            default_daily_new_vocab_limit=3,
            max_daily_new_vocab_limit=5,
        )
        db.add(course)
        db.flush()

        # Core & extra vocab for SRS + dynamic drills (modes 0, 1, 2)
        vocab_core: list[VocabItem] = []
        for idx in range(6):
            vi = VocabItem(
                owner_user_id=None,
                word=f"言葉{idx}",
                reading=f"ことば{idx}",
                meaning_vi=f"từ vựng số {idx}",
                jlpt_level=level,
                part_of_speech="noun",
                source="seed-test",
            )
            db.add(vi)
            vocab_core.append(vi)
        extra_v = VocabItem(
            owner_user_id=None,
            word="余分",
            reading="よぶん",
            meaning_vi="từ mở rộng không vào SRS",
            jlpt_level=level,
            part_of_speech="noun",
            source="seed-test",
        )
        db.add(extra_v)
        db.flush()

        stations: list[Station] = []
        day_counter = 1
        lesson1_slug = f"{slug}-l1"
        lesson2_opt_slug = f"{slug}-l2-opt"
        lesson3_slug = f"{slug}-l3"
        day90_slug = f"{slug}-day90"
        gate1_slug = f"{slug}-t-s1"
        cum_slug = f"{slug}-t-cum"
        mock_slug = f"{slug}-t-mock"

        for order in range(1, station_count + 1):
            is_mock_station = order >= 10 and station_count >= 11
            gate_slug = (
                gate1_slug
                if order == 1
                else (
                    cum_slug
                    if order == 2
                    else (mock_slug if order == 10 else f"{slug}-t-s{order}")
                )
            )
            st = Station(
                course_id=course.id,
                order=order,
                slug=f"{slug}-s{order}",
                title_vi=f"Chặng {order}",
                summary_vi=f"Tóm tắt chặng {order}",
                phase_label="Nền tảng",
                unlock_rule={"gate_test_slug": gate_slug},
            )
            db.add(st)
            db.flush()
            stations.append(st)

            if order == 1:
                # Lesson 1 (learn with 2 exercises: MCQ + Order ★, 4 core vocab + 1 extra)
                l1 = Lesson(
                    station_id=st.id,
                    order=1,
                    day_number=1,
                    slug=lesson1_slug,
                    title_vi="Ngày 1: Bài học chính",
                    kind="learn",
                    is_optional=False,
                    source_lesson_number=1,
                )
                l2 = Lesson(
                    station_id=st.id,
                    order=2,
                    day_number=2,
                    slug=lesson2_opt_slug,
                    title_vi="Ngày 2: Ôn giãn cách (tùy chọn)",
                    kind="spaced",
                    is_optional=True,
                )
                l3 = Lesson(
                    station_id=st.id,
                    order=3,
                    day_number=3,
                    slug=lesson3_slug,
                    title_vi="Ngày 3: Ngữ pháp tiếp theo",
                    kind="learn",
                    is_optional=False,
                    source_lesson_number=2,
                )
                l4 = Lesson(
                    station_id=st.id,
                    order=4,
                    day_number=4,
                    slug=f"{slug}-l4-quiz",
                    title_vi="Ngày 4: Chốt Chặng 1",
                    kind="weekly_quiz",
                    is_optional=False,
                    linked_test_slug=gate1_slug,
                )
                db.add_all([l1, l2, l3, l4])
                db.flush()
                day_counter = 5

                for v_idx, vi in enumerate(vocab_core, start=1):
                    db.add(
                        LessonVocab(
                            lesson_id=l1.id,
                            vocab_id=vi.id,
                            order=v_idx,
                            is_extra=False,
                        )
                    )
                db.add(
                    LessonVocab(
                        lesson_id=l1.id,
                        vocab_id=extra_v.id,
                        order=99,
                        is_extra=True,
                    )
                )

                # Static MCQ & Order ★ exercises on l1
                db.add(
                    Exercise(
                        slug=f"{slug}-ex-1",
                        lesson_id=l1.id,
                        order=1,
                        type="mcq",
                        jlpt_kind=6,
                        prompt="Chọn trợ từ đúng: 日本( )行きます。",
                        options={
                            "choices": [
                                {"id": "opt_1a", "text": "へ"},
                                {"id": "opt_1b", "text": "を"},
                                {"id": "opt_1c", "text": "で"},
                                {"id": "opt_1d", "text": "が"},
                            ]
                        },
                        answer={"answer_id": "opt_1a", "value": "へ"},
                        explanation_vi="SECRET_EXPL_EX1: Dùng へ chỉ hướng di chuyển.",
                        translation_vi="Tôi đi đến Nhật Bản.",
                    )
                )
                db.add(
                    Exercise(
                        slug=f"{slug}-ex-2",
                        lesson_id=l1.id,
                        order=2,
                        type="order",
                        jlpt_kind=7,
                        prompt="Sắp xếp câu và chọn từ ở vị trí ★: きのう _ _ ★ _。",
                        options={
                            "pieces": [
                                {"id": "p_1", "text": "ともだち"},
                                {"id": "p_2", "text": "と"},
                                {"id": "p_3", "text": "えいがを"},
                                {"id": "p_4", "text": "みました"},
                            ],
                            "star_position": 3,
                        },
                        answer={
                            "answer_id": "p_3",
                            "value": "えいがを",
                            "sequence": "ともだちとえいがをみました",
                        },
                        explanation_vi="SECRET_EXPL_EX2: Vị trí thứ 3 là えいがを.",
                        translation_vi="Hôm qua tôi đã xem phim cùng bạn.",
                    )
                )

                # Station 1 Gate Test: 1 static + 2 dynamic (kinds 0, 1)
                t1 = CourseTest(
                    course_id=course.id,
                    station_id=st.id,
                    day_number=4,
                    slug=gate1_slug,
                    title="Kiểm tra Chặng 1",
                    kind="weekly_quiz",
                    is_station_gate=True,
                    gate_mode="score",
                    duration_minutes=15,
                    pass_score=70,
                )
                db.add(t1)
                db.flush()
                static_q = Exercise(
                    slug=f"{slug}-gate1-q1",
                    order=1,
                    type="mcq",
                    jlpt_kind=6,
                    prompt="Động từ thể ます của 食べる là gì?",
                    options={
                        "choices": [
                            {"id": "g1_a", "text": "たべます"},
                            {"id": "g1_b", "text": "たべります"},
                            {"id": "g1_c", "text": "たべるます"},
                            {"id": "g1_d", "text": "たべない"},
                        ]
                    },
                    answer={"answer_id": "g1_a", "value": "たべます"},
                    explanation_vi="SECRET_GATE1_EXPL: Nhóm II bỏ る + ます.",
                    translation_vi="Ăn (lịch sự).",
                )
                db.add(static_q)
                db.flush()
                db.add(
                    CourseTestQuestion(
                        test_id=t1.id,
                        section="grammar",
                        order=1,
                        exercise_id=static_q.id,
                    )
                )
                db.add(
                    CourseTestQuestion(
                        test_id=t1.id,
                        section="vocab_recall",
                        order=2,
                        inline_spec={"kind": "dynamic_pool", "jlpt_kind": 0},
                    )
                )
                db.add(
                    CourseTestQuestion(
                        test_id=t1.id,
                        section="kanji_reading",
                        order=3,
                        inline_spec={"kind": "dynamic_pool", "jlpt_kind": 1},
                    )
                )
            else:
                ls = Lesson(
                    station_id=st.id,
                    order=1,
                    day_number=90 if order == station_count else day_counter,
                    slug=day90_slug if order == station_count else f"{slug}-s{order}-l1",
                    title_vi=f"Bài chặng {order}",
                    kind="final" if order == station_count else ("mock" if is_mock_station else "learn"),
                    is_optional=False,
                    linked_test_slug=gate_slug if (order == 2 or is_mock_station) else None,
                )
                db.add(ls)
                day_counter += 1
                ct = CourseTest(
                    course_id=course.id,
                    station_id=st.id,
                    day_number=ls.day_number,
                    slug=gate_slug,
                    title=f"Đề chặng {order}",
                    kind="cumulative_quiz" if order == 2 else ("mock" if is_mock_station else "weekly_quiz"),
                    is_station_gate=True,
                    gate_mode="complete" if is_mock_station else "score",
                    duration_minutes=30,
                    pass_score=70,
                )
                db.add(ct)
                db.flush()
                # Station 2 includes both previously seen static_q and fresh dynamic kind 2
                if order == 2:
                    seen_ref = db.scalar(
                        select(Exercise).where(Exercise.slug == f"{slug}-gate1-q1")
                    )
                    assert seen_ref is not None
                    db.add(
                        CourseTestQuestion(
                            test_id=ct.id,
                            section="grammar",
                            order=1,
                            exercise_id=seen_ref.id,
                        )
                    )
                    db.add(
                        CourseTestQuestion(
                            test_id=ct.id,
                            section="kanji_write",
                            order=2,
                            inline_spec={"kind": "dynamic_pool", "jlpt_kind": 2},
                        )
                    )
                else:
                    db.add(
                        CourseTestQuestion(
                            test_id=ct.id,
                            section="vocab_recall",
                            order=1,
                            inline_spec={"kind": "dynamic_pool", "jlpt_kind": 0},
                        )
                    )
        db.commit()

    return {
        "slug": slug,
        "lesson1": lesson1_slug,
        "lesson2_opt": lesson2_opt_slug,
        "lesson3": lesson3_slug,
        "day90": day90_slug,
        "gate1": gate1_slug,
        "cum": cum_slug,
        "mock": mock_slug,
    }


def _assert_no_answer_leaked(raw_text: str) -> None:
    for forbidden in (
        "SECRET_EXPL_EX1",
        "SECRET_EXPL_EX2",
        "SECRET_GATE1_EXPL",
        "\"answer\"",
        "\"answerId\"",
        "\"correctAnswerId\"",
        "\"correctValue\"",
        "\"explanationVi\"",
        "\"translationVi\"",
        "\"sequence\"",
    ):
        assert forbidden not in raw_text, f"Leaked answer/explanation marker: {forbidden}"


def test_phase1_publish_visibility_draft_preview_and_no_answer_leaks(
    client: TestClient, test_settings: Settings
) -> None:
    seeded = _seed_sample_course(test_settings, slug="n4-vis", status="draft", station_count=3)
    slug = seeded["slug"]

    # Unauthenticated publish is 401
    assert client.post(f"/api/v1/admin/courses/{slug}/publish").status_code == 401

    _, learner_tok = _login_as(client, "learner-vis@kotoba.vn")
    _, admin_tok = _login_as(client, "admin-vis@kotoba.vn", role="admin", test_settings=test_settings)
    client.cookies.clear()

    # Non-admin publish -> 403
    assert (
        client.post(
            f"/api/v1/admin/courses/{slug}/publish",
            headers=_auth_headers(learner_tok),
        ).status_code
        == 403
    )

    # Learner cannot see draft course or request ?preview=true
    list_learner = client.get("/api/v1/courses", headers=_auth_headers(learner_tok))
    assert list_learner.status_code == 200
    assert all(c["slug"] != slug for c in list_learner.json()["data"])
    assert (
        client.get(f"/api/v1/courses/{slug}/map", headers=_auth_headers(learner_tok)).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/v1/courses/{slug}/map?preview=true", headers=_auth_headers(learner_tok)
        ).status_code
        == 403
    )

    # Admin CAN preview draft course, locked lessons, and exercises (with answers still stripped)
    preview_list = client.get(
        "/api/v1/courses?preview=true", headers=_auth_headers(admin_tok)
    )
    assert preview_list.status_code == 200
    assert any(c["slug"] == slug and c["status"] == "draft" for c in preview_list.json()["data"])

    preview_lesson3 = client.get(
        f"/api/v1/courses/{slug}/lessons/{seeded['lesson3']}?preview=true",
        headers=_auth_headers(admin_tok),
    )
    assert preview_lesson3.status_code == 200

    # Admin publishes -> learner now sees course cleanly, and NO answers leak pre-submit
    pub = client.post(
        f"/api/v1/admin/courses/{slug}/publish", headers=_auth_headers(admin_tok)
    )
    assert pub.status_code == 200
    assert pub.json()["data"]["status"] == "published"

    l1_res = client.get(
        f"/api/v1/courses/{slug}/lessons/{seeded['lesson1']}",
        headers=_auth_headers(learner_tok),
    )
    assert l1_res.status_code == 200
    _assert_no_answer_leaked(l1_res.text)

    # Also verify test start & placement start never leak answers/explanations
    t_start = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/start",
        headers=_auth_headers(learner_tok),
    )
    assert t_start.status_code == 200
    _assert_no_answer_leaked(t_start.text)
    questions = t_start.json()["data"]["questions"]
    assert len(questions) == 3  # 1 static + 2 dynamic (modes 0 & 1)
    assert all(len(q["choices"]) == 4 for q in questions)

    p_start = client.post(
        f"/api/v1/courses/{slug}/placement",
        headers=_auth_headers(learner_tok),
    )
    assert p_start.status_code == 200
    _assert_no_answer_leaked(p_start.text)


def test_phase1_sequential_progression_srs_core_only_limit_and_idempotency(
    client: TestClient, test_settings: Settings
) -> None:
    seeded = _seed_sample_course(test_settings, slug="n4-prog", status="published", station_count=11)
    slug = seeded["slug"]
    user_id, tok = _login_as(client, "prog@kotoba.vn")
    client.cookies.clear()
    hdrs = _auth_headers(tok)

    # Lesson 3 is locked initially; Lesson 1 is unlocked
    assert (
        client.get(f"/api/v1/courses/{slug}/lessons/{seeded['lesson3']}", headers=hdrs).status_code
        == 403
    )
    assert (
        client.get(f"/api/v1/courses/{slug}/lessons/{seeded['lesson1']}", headers=hdrs).status_code
        == 200
    )

    # Fail Lesson 1 (0/2 = 0% < 70%) -> stays unlocked, does NOT unlock lesson 3, awards 0 XP & 0 SRS
    fail_res = client.post(
        f"/api/v1/courses/{slug}/lessons/{seeded['lesson1']}/submit",
        headers=hdrs,
        json={
            "clientEventId": "sub-l1-fail",
            "answers": [
                {"questionKey": f"{slug}-ex-1", "answerId": "opt_1b"},
                {"questionKey": f"{slug}-ex-2", "answerId": "p_1"},
            ],
            "durationSeconds": 60,
        },
    )
    assert fail_res.status_code == 200
    fail_data = fail_res.json()["data"]
    assert fail_data["passed"] is False
    assert fail_data["xpAwarded"] == 0
    assert fail_data["srsEnqueuedCount"] == 0
    assert (
        client.get(f"/api/v1/courses/{slug}/lessons/{seeded['lesson3']}", headers=hdrs).status_code
        == 403
    )

    # Pass Lesson 1 using full sequence on Order ★ (100% >= 70%):
    # - Unlocks optional Day 2 AND required Day 3 (self_report/spaced never block)
    # - Enqueues max daily_new_vocab_limit (3) CORE words into UserVocab, skipping extra vocab
    # - Grants lesson_complete XP once (20 + 10 goal bonus = 30 XP) & increments streak to 1
    pass_res = client.post(
        f"/api/v1/courses/{slug}/lessons/{seeded['lesson1']}/submit",
        headers=hdrs,
        json={
            "clientEventId": "sub-l1-pass",
            "answers": [
                {"questionKey": f"{slug}-ex-1", "answerId": "opt_1a"},
                {
                    "questionKey": f"{slug}-ex-2",
                    "sequence": ["p_1", "p_2", "p_3", "p_4"],
                },
            ],
            "durationSeconds": 120,
        },
    )
    assert pass_res.status_code == 200
    p_data = pass_res.json()["data"]
    assert p_data["passed"] is True
    assert p_data["scorePct"] == 100.0
    assert p_data["xpAwarded"] == 20
    assert p_data["streak"]["current"] == 1
    assert p_data["streak"]["xp"] == 30
    assert p_data["srsEnqueuedCount"] == 3
    assert p_data["srsSkippedByLimit"] == 3  # 6 core words, daily cap=3
    assert seeded["lesson2_opt"] in p_data["unlockedLessonSlugs"]
    assert seeded["lesson3"] in p_data["unlockedLessonSlugs"]

    # Explanations returned cleanly AFTER submit
    assert any("SECRET_EXPL_EX1" in r["explanationVi"] for r in p_data["results"])

    # Verify NO extra vocab item entered F3 queue
    factory = get_session_factory(test_settings)
    with factory() as db:
        uv_words = list(
            db.scalars(
                select(VocabItem.word)
                .join(UserVocab, UserVocab.vocab_id == VocabItem.id)
                .where(UserVocab.user_id == user_id)
            ).all()
        )
        assert len(uv_words) == 3
        assert "余分" not in uv_words

    # Replaying exact same clientEventId is idempotent (0 extra XP, deduplicated=True)
    replay = client.post(
        f"/api/v1/courses/{slug}/lessons/{seeded['lesson1']}/submit",
        headers=hdrs,
        json={
            "clientEventId": "sub-l1-pass",
            "answers": [
                {"questionKey": f"{slug}-ex-1", "answerId": "opt_1a"},
                {"questionKey": f"{slug}-ex-2", "answerId": "p_3"},
            ],
        },
    )
    assert replay.status_code == 200
    assert replay.json()["data"]["deduplicated"] is True
    assert replay.json()["data"]["streak"]["xp"] == 30

    # Day 3 is now unlocked without requiring Day 2 optional completion
    assert (
        client.get(f"/api/v1/courses/{slug}/lessons/{seeded['lesson3']}", headers=hdrs).status_code
        == 200
    )


def test_phase1_timed_test_clock_draft_seen_vs_new_gates_and_isolation(
    client: TestClient, test_settings: Settings
) -> None:
    seeded = _seed_sample_course(test_settings, slug="n4-tests", status="published", station_count=11)
    slug = seeded["slug"]
    user_a, tok_a = _login_as(client, "test-a@kotoba.vn")
    _, tok_b = _login_as(client, "test-b@kotoba.vn")
    client.cookies.clear()
    hdrs_a = _auth_headers(tok_a)
    hdrs_b = _auth_headers(tok_b)

    # Station 2 is initially locked for User A -> cannot start Station 2 test
    assert (
        client.post(f"/api/v1/courses/{slug}/tests/{seeded['cum']}/start", headers=hdrs_a).status_code
        == 403
    )

    # Start Station 1 gate test
    s1_start = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/start", headers=hdrs_a
    )
    assert s1_start.status_code == 200
    attempt_1 = s1_start.json()["data"]["attemptId"]
    qs1 = s1_start.json()["data"]["questions"]
    assert all(q["wasSeenBefore"] is False for q in qs1)

    # Save draft answers and resume on second start call
    draft_res = client.patch(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/draft",
        headers=hdrs_a,
        json={"attemptId": attempt_1, "answers": {qs1[0]["questionKey"]: qs1[0]["choices"][0]["id"]}},
    )
    assert draft_res.status_code == 200
    assert draft_res.json()["data"]["savedCount"] == 1

    resumed = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/start", headers=hdrs_a
    )
    assert resumed.status_code == 200
    assert resumed.json()["data"]["resumed"] is True
    assert resumed.json()["data"]["attemptId"] == attempt_1
    assert resumed.json()["data"]["draftAnswers"][qs1[0]["questionKey"]] == qs1[0]["choices"][0]["id"]

    # Cross-user isolation: User B cannot save draft, submit, or view User A's attempt
    assert (
        client.patch(
            f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/draft",
            headers=hdrs_b,
            json={"attemptId": attempt_1, "answers": {}},
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/submit",
            headers=hdrs_b,
            json={"attemptId": attempt_1, "clientEventId": "steal-attempt", "answers": []},
        ).status_code
        == 404
    )

    # Fail attempt 1 (wrong answers) -> Station 2 stays locked, unlimited retries allowed!
    fail_sub = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/submit",
        headers=hdrs_a,
        json={
            "attemptId": attempt_1,
            "clientEventId": "t1-fail",
            "answers": [
                {"questionKey": q["questionKey"], "answerId": "wrong-id"} for q in qs1
            ],
        },
    )
    assert fail_sub.status_code == 200
    assert fail_sub.json()["data"]["passed"] is False
    assert fail_sub.json()["data"]["newQuestionsScore"] == 0.0
    assert fail_sub.json()["data"]["seenQuestionsScore"] is None
    assert (
        client.post(f"/api/v1/courses/{slug}/tests/{seeded['cum']}/start", headers=hdrs_a).status_code
        == 403
    )

    # Retry attempt 2 -> expire clock on server and verify rejected with 400 TEST_TIME_EXPIRED
    s1_retry_expired = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/start", headers=hdrs_a
    )
    assert s1_retry_expired.status_code == 200
    expired_id = s1_retry_expired.json()["data"]["attemptId"]
    factory = get_session_factory(test_settings)
    with factory() as db:
        att = db.get(CourseTestAttempt, expired_id)
        assert att is not None
        att.expires_at = datetime.now(UTC) - timedelta(minutes=5)
        db.commit()

    expired_resp = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/submit",
        headers=hdrs_a,
        json={"attemptId": expired_id, "clientEventId": "t1-expired", "answers": []},
    )
    assert expired_resp.status_code == 400
    assert expired_resp.json()["error"]["code"] == "TEST_TIME_EXPIRED"

    # Retry attempt 3: inspect correct IDs from DB ONLY inside test setup to submit 100% and pass
    s1_retry_pass = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/start", headers=hdrs_a
    )
    assert s1_retry_pass.status_code == 200
    pass_id = s1_retry_pass.json()["data"]["attemptId"]
    with factory() as db:
        att = db.get(CourseTestAttempt, pass_id)
        assert att is not None
        pass_answers = [
            {
                "questionKey": str(q["question_key"]),
                "answerId": str(q["answer"]["answer_id"]),
            }
            for q in att.questions_snapshot
        ]

    pass_sub = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/submit",
        headers=hdrs_a,
        json={
            "attemptId": pass_id,
            "clientEventId": "t1-pass",
            "answers": pass_answers,
        },
    )
    assert pass_sub.status_code == 200
    pd = pass_sub.json()["data"]
    assert pd["passed"] is True
    assert pd["scorePct"] == 100.0
    assert pd["xpAwarded"] == 50
    assert f"{slug}-s2" in pd["unlockedStationSlugs"]
    # Static question was definitely seen in attempt 1 -> seenQuestionsCount >= 1 and 100% score
    assert pd["seenQuestionsCount"] >= 1
    assert pd["seenQuestionsCount"] + pd["newQuestionsCount"] == 3
    assert pd["seenQuestionsScore"] == 100.0

    # Replay same clientEventId -> 0 duplicate XP
    xp_before_replay = pd["streak"]["xp"]
    dup_sub = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/submit",
        headers=hdrs_a,
        json={"attemptId": pass_id, "clientEventId": "t1-pass", "answers": pass_answers},
    )
    assert dup_sub.status_code == 200
    assert dup_sub.json()["data"]["deduplicated"] is True
    assert dup_sub.json()["data"]["streak"]["xp"] == xp_before_replay

    # Cross-user report check: User B cannot read User A's report
    assert (
        client.get(
            f"/api/v1/courses/{slug}/tests/{seeded['gate1']}/report?attempt_id={pass_id}",
            headers=hdrs_b,
        ).status_code
        == 404
    )

    # Now Station 2 cumulative test has BOTH 1 seen question (from Station 1) + 1 NEW dynamic kind 2 question!
    s2_start = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['cum']}/start", headers=hdrs_a
    )
    assert s2_start.status_code == 200
    s2_id = s2_start.json()["data"]["attemptId"]
    s2_qs = s2_start.json()["data"]["questions"]
    assert any(q["wasSeenBefore"] is True for q in s2_qs)
    assert any(q["wasSeenBefore"] is False for q in s2_qs)

    with factory() as db:
        att2 = db.get(CourseTestAttempt, s2_id)
        assert att2 is not None
        # Answer seen question WRONG, new question RIGHT -> seen=0.0, new=100.0
        s2_answers = []
        for q in att2.questions_snapshot:
            if q["was_seen_before"]:
                s2_answers.append({"questionKey": q["question_key"], "answerId": "wrong"})
            else:
                s2_answers.append(
                    {"questionKey": q["question_key"], "answerId": q["answer"]["answer_id"]}
                )

    s2_sub = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['cum']}/submit",
        headers=hdrs_a,
        json={"attemptId": s2_id, "clientEventId": "t2-split", "answers": s2_answers},
    )
    assert s2_sub.status_code == 200
    s2d = s2_sub.json()["data"]
    assert s2d["seenQuestionsScore"] == 0.0
    assert s2d["newQuestionsScore"] == 100.0
    assert s2d["scorePct"] == 50.0
    assert s2d["passed"] is False

    # Verify Station 10 mock (gate_mode="complete") passes even with 0% score!
    with factory() as db:
        st10 = db.scalar(select(Station).where(Station.slug == f"{slug}-s10"))
        assert st10 is not None
        db.add(
            UserStationProgress(
                user_id=user_a,
                station_id=st10.id,
                status="current",
                unlocked_via="test_setup",
            )
        )
        db.commit()

    m_start = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['mock']}/start", headers=hdrs_a
    )
    assert m_start.status_code == 200
    m_id = m_start.json()["data"]["attemptId"]
    m_sub = client.post(
        f"/api/v1/courses/{slug}/tests/{seeded['mock']}/submit",
        headers=hdrs_a,
        json={"attemptId": m_id, "clientEventId": "mock-zero", "answers": []},
    )
    assert m_sub.status_code == 200
    assert m_sub.json()["data"]["scorePct"] == 0.0
    assert m_sub.json()["data"]["passed"] is True
    assert f"{slug}-s11" in m_sub.json()["data"]["unlockedStationSlugs"]


def test_phase1_n5_completion_exempts_n4_stations_1_to_3_without_duplicate_xp_and_placement(
    client: TestClient, test_settings: Settings
) -> None:
    n5 = _seed_sample_course(test_settings, slug="jlpt-n5-road", level="N5", status="published", station_count=2)
    n4 = _seed_sample_course(test_settings, slug="jlpt-n4-road", level="N4", status="published", station_count=5)

    user_id, tok = _login_as(client, "bridge-n5-n4@kotoba.vn")
    client.cookies.clear()
    hdrs = _auth_headers(tok)

    # First check N4 map before finishing N5 -> starts at Station 1
    m_before = client.get(f"/api/v1/courses/{n4['slug']}/map", headers=hdrs)
    assert m_before.status_code == 200
    assert m_before.json()["data"]["currentStationOrder"] == 1

    # Unlock Day 90 (final station lesson) of N5 and complete it -> Day 90 completes N5!
    factory = get_session_factory(test_settings)
    with factory() as db:
        st2 = db.scalar(select(Station).where(Station.slug == f"{n5['slug']}-s2"))
        ls90 = db.scalar(select(Lesson).where(Lesson.slug == n5["day90"]))
        assert st2 is not None and ls90 is not None
        db.add(UserStationProgress(user_id=user_id, station_id=st2.id, status="current"))
        db.add(UserLessonProgress(user_id=user_id, lesson_id=ls90.id, status="unlocked"))
        db.commit()

    done_n5 = client.post(
        f"/api/v1/courses/{n5['slug']}/lessons/{n5['day90']}/submit",
        headers=hdrs,
        json={"clientEventId": "n5-day90-done", "answers": []},
    )
    assert done_n5.status_code == 200
    assert done_n5.json()["data"]["courseCompleted"] is True
    xp_after_n5 = done_n5.json()["data"]["streak"]["xp"]

    # Check N4 map now: Stations 1..3 automatically completed with unlockedVia="n5_exempt", Station 4 is current, ZERO extra XP!
    m_after = client.get(f"/api/v1/courses/{n4['slug']}/map", headers=hdrs)
    assert m_after.status_code == 200
    m_data = m_after.json()["data"]
    assert m_data["currentStationOrder"] == 4
    st_statuses = {st["order"]: (st["status"], st["unlockedVia"]) for st in m_data["stations"]}
    assert st_statuses[1] == ("completed", "n5_exempt")
    assert st_statuses[2] == ("completed", "n5_exempt")
    assert st_statuses[3] == ("completed", "n5_exempt")
    assert st_statuses[4] == ("current", "n5_exempt")
    assert st_statuses[5] == ("upcoming", None)
    with factory() as db:
        streak_row = db.scalar(select(UserStreak).where(UserStreak.user_id == user_id))
        assert streak_row is not None
        assert streak_row.xp == xp_after_n5

    # Also test compact placement diagnostic on another user
    _, tok_place = _login_as(client, "placement@kotoba.vn")
    client.cookies.clear()
    hdrs_p = _auth_headers(tok_place)
    p_start = client.post(f"/api/v1/courses/{n4['slug']}/placement", headers=hdrs_p)
    assert p_start.status_code == 200
    p_id = p_start.json()["data"]["placementAttemptId"]

    with factory() as db:
        from app.db.course_models import PlacementAttempt

        pa = db.get(PlacementAttempt, p_id)
        assert pa is not None
        all_right = [
            {
                "questionKey": str(q["question_key"]),
                "answerId": str(q["answer"]["answer_id"]),
            }
            for q in pa.questions_snapshot
        ]

    p_sub = client.post(
        f"/api/v1/courses/{n4['slug']}/placement/submit",
        headers=hdrs_p,
        json={"placementAttemptId": p_id, "clientEventId": "place-1", "answers": all_right},
    )
    assert p_sub.status_code == 200
    pd = p_sub.json()["data"]
    assert pd["scorePct"] == 100.0
    assert pd["recommendedStationOrder"] == 4  # 5 stations -> jumps up to Station 4 before final Station 5
    assert 4 in pd["unlockedStationOrders"]
    # Replay placement submit is idempotent
    p_dup = client.post(
        f"/api/v1/courses/{n4['slug']}/placement/submit",
        headers=hdrs_p,
        json={"placementAttemptId": p_id, "clientEventId": "place-1", "answers": []},
    )
    assert p_dup.status_code == 200
    assert p_dup.json()["data"]["deduplicated"] is True
