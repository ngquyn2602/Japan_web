"""Tests for N4 90-day curriculum & Anki vocab ingest pipeline (Step 2)."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from app.core.config import Settings
from app.db.course_models import (
    ContentIssue,
    Course,
    CourseTest,
    Exercise,
    KanjiItem,
    Lesson,
    LessonGrammar,
    LessonKanji,
    LessonVocab,
    Station,
)
from app.db.curriculum_models import GrammarPoint
from app.db.f3_models import VocabItem
from app.db.session import get_engine_for_url, get_session_factory
from app.services.n4_ingest_service import (
    compute_anki_guid,
    run_n4_ingest,
    sanitize_html,
)
from sqlalchemy import func, select
from sqlalchemy.orm import Session

REPO_ROOT = Path(__file__).resolve().parents[3]
N4_SOURCE_DIR = REPO_ROOT / "content" / "n4"


@pytest.fixture()
def migrated_db(test_settings: Settings) -> Generator[Session, None, None]:
    alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_settings.database_url_sync)
    command.upgrade(alembic_cfg, "head")

    factory = get_session_factory(test_settings)
    db = factory()
    try:
        yield db
    finally:
        db.close()
        get_engine_for_url.cache_clear()


def test_sanitize_html_blocks_scripts_iframes_and_event_handlers() -> None:
    dirty = (
        '<p onclick="alert(1)">Ví dụ <ruby>日本語<rt>にほんご</rt></ruby></p>'
        "<script>window.hack = true;</script>"
        '<iframe src="https://evil.example"></iframe>'
        '<img src="x" onerror="steal()">'
        "<ul><li><strong>Chú ý</strong></li></ul>"
    )
    cleaned = sanitize_html(dirty)
    assert "<script" not in cleaned.lower()
    assert "window.hack" not in cleaned
    assert "<iframe" not in cleaned.lower()
    assert "onclick" not in cleaned.lower()
    assert "onerror" not in cleaned.lower()
    assert "<img" not in cleaned.lower()
    assert "<p>Ví dụ <ruby>日本語<rt>にほんご</rt></ruby></p>" in cleaned
    assert "<ul><li><strong>Chú ý</strong></li></ul>" in cleaned


def test_n4_dry_run_report_counts_and_zero_validation_errors(
    test_settings: Settings,
) -> None:
    if not N4_SOURCE_DIR.exists():
        pytest.skip("content/n4 not present")

    report = run_n4_ingest(
        source_dir=N4_SOURCE_DIR,
        db=None,
        dry_run=True,
        publish=False,
        settings=test_settings,
    )
    assert report.validation_errors == []
    assert report.counts["courses"] == 1
    assert report.counts["stations"] == 11
    assert report.counts["days_total"] == 90
    assert report.counts["vocab_total"] == 1588
    assert report.counts["vocab_core"] == 1137
    assert report.counts["vocab_extra"] == 451
    assert report.counts["kanji"] == 480
    assert report.counts["grammar_points"] == 138
    assert report.counts["exercises_static"] == 297
    assert report.counts["tests"] == 18
    assert report.issues_summary["low_question_bank"] == 9
    assert report.issues_summary["source_question_anomaly"] == 1
    assert report.kanji_coverage["covered_catalog"] == 81
    assert report.kanji_coverage["missing_metadata"] == 399


def test_n4_ingest_is_idempotent_and_preserves_existing_vocab(
    migrated_db: Session, test_settings: Settings
) -> None:
    if not N4_SOURCE_DIR.exists():
        pytest.skip("content/n4 not present")

    # Pre-seed an overlapping catalog word with broader meaning
    pre_vocab = VocabItem(
        owner_user_id=None,
        word="起きる",
        reading="おきる",
        meaning_vi="thức dậy, xảy ra",
        jlpt_level="N4",
        part_of_speech="verb",
        source="seed-catalog",
        tags_json=["daily"],
    )
    migrated_db.add(pre_vocab)
    migrated_db.commit()

    # First ingest (draft)
    r1 = run_n4_ingest(
        source_dir=N4_SOURCE_DIR,
        db=migrated_db,
        dry_run=False,
        publish=False,
        settings=test_settings,
    )
    assert r1.validation_errors == []
    assert r1.upsert_stats["courses"]["created"] == 1
    assert r1.upsert_stats["stations"]["created"] == 11
    assert r1.upsert_stats["lessons"]["created"] == 90

    # Verify draft status & counts
    course = migrated_db.execute(select(Course).where(Course.slug == "jlpt-n4-90d")).scalar_one()
    assert course.status == "draft"
    assert course.default_daily_new_vocab_limit == 20
    assert course.max_daily_new_vocab_limit == 40

    assert migrated_db.execute(select(func.count()).select_from(Station)).scalar_one() == 11
    assert migrated_db.execute(select(func.count()).select_from(Lesson)).scalar_one() == 90
    assert migrated_db.execute(select(func.count()).select_from(VocabItem)).scalar_one() == 1588
    assert migrated_db.execute(select(func.count()).select_from(KanjiItem)).scalar_one() == 480
    assert migrated_db.execute(select(func.count()).select_from(GrammarPoint)).scalar_one() == 138
    assert migrated_db.execute(select(func.count()).select_from(Exercise)).scalar_one() == 297
    assert migrated_db.execute(select(func.count()).select_from(CourseTest)).scalar_one() == 18
    assert migrated_db.execute(select(func.count()).select_from(LessonKanji)).scalar_one() > 480
    assert migrated_db.execute(select(func.count()).select_from(LessonGrammar)).scalar_one() == 138

    core_new_lv = migrated_db.execute(
        select(func.count())
        .select_from(LessonVocab)
        .where(LessonVocab.is_extra.is_(False), LessonVocab.is_review_word.is_(False))
    ).scalar_one()
    core_review_lv = migrated_db.execute(
        select(func.count())
        .select_from(LessonVocab)
        .where(LessonVocab.is_extra.is_(False), LessonVocab.is_review_word.is_(True))
    ).scalar_one()
    extra_lv = migrated_db.execute(
        select(func.count()).select_from(LessonVocab).where(LessonVocab.is_extra.is_(True))
    ).scalar_one()
    assert core_new_lv == 1137
    assert core_review_lv == 9
    assert extra_lv == 451

    # Overlapping word preserved in vocab_items, course meaning stored on lesson_vocab
    migrated_db.refresh(pre_vocab)
    assert pre_vocab.meaning_vi == "thức dậy, xảy ra"
    assert pre_vocab.source == "seed-catalog"
    assert pre_vocab.anki_guid == compute_anki_guid("起きる", "おきる")

    lv_okiru = migrated_db.execute(
        select(LessonVocab).where(LessonVocab.vocab_id == pre_vocab.id)
    ).scalar_one()
    assert lv_okiru.meaning_vi == "thức dậy"

    # Dạng 7 order exercise stores pieces, star_position, and answer_id
    d7 = migrated_db.execute(select(Exercise).where(Exercise.slug == "n4-ex-d7-1")).scalar_one()
    assert d7.type == "order"
    assert d7.options["star_position"] == 3
    assert len(d7.options["pieces"]) == 4
    assert d7.answer["value"] == "ように"
    assert d7.answer["sequence"].startswith("毎日")

    # Content issues recorded for g23-1 and low-bank kinds
    g23_issue = migrated_db.execute(
        select(ContentIssue).where(ContentIssue.issue_key == "n4:source-anomaly:g23-1")
    ).scalar_one_or_none()
    assert g23_issue is not None

    # Second ingest must create/update 0 records
    r2 = run_n4_ingest(
        source_dir=N4_SOURCE_DIR,
        db=migrated_db,
        dry_run=False,
        publish=False,
        settings=test_settings,
    )
    assert r2.validation_errors == []
    for table_name, st in r2.upsert_stats.items():
        assert st["created"] == 0, f"{table_name} created {st['created']} on rerun"
        assert st["updated"] == 0, f"{table_name} updated {st['updated']} on rerun"
