"""Tests for Kotoba N5-N1 curriculum layer, distractors, quality checks, review queue, and 5 engines."""

from __future__ import annotations

from unittest.mock import patch

import pytest
from app.core.config import Settings
from app.core.errors import AppError
from app.db.curriculum_models import ExampleSentence, GrammarPoint, Kanji, Question, Word
from app.db.session import get_session_factory
from app.repositories.auth_repo import AuthRepository
from app.scripts.seed_curriculum import seed_curriculum
from app.services.content_pipeline import ContentPipelineService, run_automated_checks
from app.services.exercise_engine import DistractorGenerator
from fastapi.testclient import TestClient
from sqlalchemy import select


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


def test_seeded_coverage_and_curriculum_paths(client: TestClient, test_settings: Settings) -> None:
    with get_session_factory(test_settings)() as db:
        coverage = seed_curriculum(db)
        assert ContentPipelineService(db).validate_database_content() == []

    for lvl in ("N5", "N4", "N3", "N2", "N1"):
        lvl_stats = coverage["levels"][lvl]
        assert lvl_stats["wordsReviewed"] >= 100
        assert lvl_stats["kanjiReviewed"] >= 30
        assert lvl_stats["grammarReviewed"] >= 15
        assert lvl_stats["examplesTotal"] >= 75
        assert lvl_stats["questionsReviewed"] >= 50

    cov_res = client.get("/api/v1/curriculum/coverage")
    assert cov_res.status_code == 200
    assert cov_res.json()["data"]["levels"]["N3"]["wordsReviewed"] >= 100

    paths_res = client.get("/api/v1/curriculum/paths", params={"level": "N3"})
    assert paths_res.status_code == 200
    paths = paths_res.json()["data"]
    modes = {p["mode"] for p in paths}
    assert modes == {"kotoba_path", "textbook_companion", "weak_skill"}
    assert all("official" not in p["levelBasis"].lower() for p in paths)
    kotoba_n3 = next(p for p in paths if p["mode"] == "kotoba_path")
    assert "Thoi quen" in kotoba_n3["units"][0]["title"]
    assert kotoba_n3["units"][0]["isPublicSample"] is True


def test_distractors_never_below_level_and_plausible(
    client: TestClient, test_settings: Settings
) -> None:
    with get_session_factory(test_settings)() as db:
        seed_curriculum(db)
        gen = DistractorGenerator(db)

        n1_word = db.scalar(select(Word).where(Word.level == "N1").order_by(Word.id))
        assert n1_word is not None
        word_dists = gen.meaning_distractors(n1_word, count=3)
        assert len(word_dists) == 3
        assert all(d.level == "N1" for d in word_dists)
        assert all(d.meaning_vi != n1_word.meaning_vi for d in word_dists)

        read_dists = gen.reading_distractors(n1_word, count=3)
        assert len(read_dists) == 3
        assert n1_word.reading not in read_dists

        n2_kanji = db.scalar(select(Kanji).where(Kanji.literal == "曖"))
        assert n2_kanji is not None
        assert n2_kanji.level == "N2"
        k_dists = gen.kanji_distractors(n2_kanji, count=3)
        assert len(k_dists) == 3
        assert all(k.level == "N2" for k in k_dists)
        assert {k.literal for k in k_dists}.intersection({"暖", "愛"})

        n3_grammar = db.scalar(select(GrammarPoint).where(GrammarPoint.level == "N3"))
        assert n3_grammar is not None
        g_dists = gen.grammar_distractors(n3_grammar, count=3)
        assert len(g_dists) == 3
        assert all(g.level == "N3" for g in g_dists)


def test_automated_checks_catch_level_ceiling_hanviet_and_options() -> None:
    n5_k = Kanji(
        id="k-test-n5",
        literal="日",
        han_viet_readings=["NHẬT"],
        onyomi=["ニチ"],
        kunyomi=["ひ"],
        radical="日",
        strokes=4,
        mnemonic_vi="Mặt trời",
        meaning_vi="ngày, mặt trời",
        visually_similar=["目"],
        level="N5",
        level_basis="JMdict N5 estimate",
        tags=[],
        source="Kotoba",
        source_url="",
        license="CC-BY-SA-4.0",
        attribution="",
        created_by="human",
        review_status="human_reviewed",
    )
    n1_k = Kanji(
        id="k-test-n1",
        literal="緻",
        han_viet_readings=["TRÍ"],
        onyomi=["チ"],
        kunyomi=[],
        radical="糸",
        strokes=16,
        mnemonic_vi="Tinh tế",
        meaning_vi="tỉ mỉ",
        visually_similar=["致"],
        level="N1",
        level_basis="JMdict N1 estimate",
        tags=[],
        source="Kotoba",
        source_url="",
        license="CC-BY-SA-4.0",
        attribution="",
        created_by="human",
        review_status="human_reviewed",
    )
    bad_n5_word = Word(
        id="w-bad-n5",
        lemma="緻密",
        reading="ちみつ",
        romaji="chimitsu",
        part_of_speech="noun",
        han_viet_readings=["PHIÊU"],
        mnemonic_vi="",
        meaning_vi="tỉ mỉ",
        semantic_group="work",
        level="N5",
        level_basis="JMdict test",
        tags=[],
        source="Kotoba",
        source_url="",
        license="CC-BY-SA-4.0",
        attribution="",
        created_by="human",
        review_status="draft",
    )
    bad_q = Question(
        id="q-bad-dup",
        engine_type="multiple_choice",
        skill="vocab",
        prompt="Test",
        correct_answer="A",
        options=["A", "A", "B", "C"],
        option_explanations=[],
        explanation_vi="",
        level="N3",
        level_basis="Kotoba test",
        tags=[],
        source="Kotoba",
        source_url="",
        license="CC-BY-SA-4.0",
        attribution="",
        created_by="ai",
        review_status="draft",
    )
    issues = run_automated_checks(
        words=[bad_n5_word],
        kanji_list=[n5_k, n1_k],
        grammar_points=[],
        examples=[
            ExampleSentence(
                id="ex-1",
                japanese="緻密な計画。",
                reading="ちみつなけいかく。",
                vietnamese="",
                level="N1",
                level_basis="Kotoba test",
                tags=[],
                source="Kotoba",
                source_url="",
                license="CC-BY-SA-4.0",
                attribution="",
                created_by="human",
                review_status="draft",
            )
        ],
        questions=[bad_q],
    )
    joined = "\n".join(issues)
    assert "vượt cấp N5" in joined
    assert "chưa khớp từ điển kanji" in joined
    assert "thiếu bản dịch tiếng Việt" in joined
    assert "thiếu giải thích tiếng Việt" in joined
    assert "lựa chọn trùng lặp" in joined


def test_import_pipeline_rejects_missing_provenance_and_official_label(
    client: TestClient, test_settings: Settings
) -> None:
    with get_session_factory(test_settings)() as db:
        pipeline = ContentPipelineService(db)

        bad_csv = (
            "lemma,reading,part_of_speech,meaning_vi,level,level_basis,source,license\n"
            "試す,ためす,verb,thử nghiệm,N3,Kotoba,,MIT\n"
        )
        with pytest.raises(AppError) as missing_exc:
            pipeline.import_csv_words(bad_csv)
        assert missing_exc.value.code == "MISSING_PROVENANCE"

        official_csv = (
            "lemma,reading,part_of_speech,meaning_vi,level,level_basis,source,license\n"
            "試す,ためす,verb,thử nghiệm,N3,Official JLPT list,Kotoba,CC-BY-SA-4.0\n"
        )
        with pytest.raises(AppError) as official_exc:
            pipeline.import_csv_words(official_csv)
        assert official_exc.value.code == "INVALID_LEVEL_BASIS"

        valid_csv = (
            "lemma,reading,part_of_speech,meaning_vi,level,level_basis,source,license\n"
            "試す,ためす,verb,thử nghiệm,N3,JMdict estimate N3,Kotoba CSV Import,CC-BY-SA-4.0\n"
        )
        result = pipeline.import_csv_words(valid_csv)
        assert result["words"] == 1


def test_review_queue_ai_draft_and_error_report_feedback(
    client: TestClient, test_settings: Settings
) -> None:
    with get_session_factory(test_settings)() as db:
        seed_curriculum(db)
        pipeline = ContentPipelineService(db)
        pipeline.upsert_payload(
            {
                "questions": [
                    {
                        "id": "q-ai-draft-n3",
                        "engine_type": "multiple_choice",
                        "skill": "vocab",
                        "prompt": "AI Draft N3 question?",
                        "correct_answer": "Đúng",
                        "options": ["Đúng", "Nhiễu 1", "Nhiễu 2", "Nhiễu 3"],
                        "option_explanations": ["Đúng", "Sai", "Sai", "Sai"],
                        "explanation_vi": "Giải thích bản nháp AI.",
                        "level": "N3",
                        "level_basis": "AI draft based on N3 pattern",
                        "source": "Kotoba AI Generator",
                        "license": "Kotoba Internal",
                        "created_by": "ai",
                        "review_status": "human_reviewed",
                    }
                ]
            }
        )
        # Ensure admin account exists
        repo = AuthRepository(db)
        repo.create_user(
            email="reviewer@kotoba.vn",
            role="admin",
            display_name="Reviewer",
            onboarding_completed=True,
        )
        db.commit()

    # Learner cannot receive unreviewed AI draft in normal session
    learner_session = client.post(
        "/api/v1/curriculum/exercises/session",
        json={"level": "N3", "engineType": "multiple_choice", "limit": 20},
    )
    assert learner_session.status_code == 200
    returned_ids = {q["id"] for q in learner_session.json()["data"]["questions"]}
    assert "q-ai-draft-n3" not in returned_ids

    # Admin inspects queue & approves
    _login_as(client, "reviewer@kotoba.vn")
    q_res = client.get("/api/v1/curriculum/review-queue")
    assert q_res.status_code == 200
    queue_items = q_res.json()["data"]
    assert any(item["id"] == "q-ai-draft-n3" and item["reviewBadge"] == "Chưa kiểm duyệt" for item in queue_items)

    approve_res = client.post(
        "/api/v1/curriculum/review/question/q-ai-draft-n3",
        json={"decision": "approve", "comment": "Đã đối chiếu từ điển."},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["data"]["reviewBadge"] == "Đã kiểm duyệt"

    # Learner error report increments report_count on question
    _login_as(client, "learner-report@kotoba.vn")
    rep_res = client.post(
        "/api/v1/reports",
        json={
            "targetType": "question",
            "targetId": "q-ai-draft-n3",
            "reason": "Cần thêm ví dụ minh họa rõ hơn.",
        },
    )
    assert rep_res.status_code == 200
    with get_session_factory(test_settings)() as db:
        q_row = db.get(Question, "q-ai-draft-n3")
        assert q_row is not None
        assert q_row.report_count == 1


def test_five_exercise_engines_and_answer_check(
    client: TestClient, test_settings: Settings
) -> None:
    with get_session_factory(test_settings)() as db:
        seed_curriculum(db)

    eng_res = client.get("/api/v1/curriculum/engines")
    assert eng_res.status_code == 200
    engines = eng_res.json()["data"]["engines"]
    assert set(engines) == {"multiple_choice", "typed_answer", "ordering", "listening", "speaking"}
    assert len(eng_res.json()["data"]["modeMapping"]) == 11

    for eng in engines:
        sess_res = client.post(
            "/api/v1/curriculum/exercises/session",
            json={"level": "N3", "engineType": eng, "limit": 5},
        )
        assert sess_res.status_code == 200
        questions = sess_res.json()["data"]["questions"]
        assert len(questions) >= 2
        first_q = questions[0]
        assert first_q["reviewBadge"] == "Đã kiểm duyệt"

        if eng == "ordering":
            assert "★" in first_q["prompt"]
            assert len(first_q["options"]) == 4

        check_res = client.post(
            "/api/v1/curriculum/exercises/check",
            json={"questionId": first_q["id"], "answer": "__wrong_probe__"},
        )
        assert check_res.status_code == 200
        checked = check_res.json()["data"]
        assert checked["isCorrect"] is False
        assert len(checked["explanationVi"]) > 0
        assert checked["correctAnswer"]
