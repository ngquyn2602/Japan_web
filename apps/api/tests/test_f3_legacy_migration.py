"""Tests for Step A: idempotent legacy notebook_words/srs_cards -> F3 migration CLI."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from app.core.config import Settings
from app.db.f3_models import UserVocab, VocabItem
from app.db.learning_models import NotebookWord, SrsCard
from app.db.models import User
from app.db.session import get_session_factory
from app.scripts.migrate_legacy_srs_to_f3 import migrate_legacy_srs_to_f3
from fastapi.testclient import TestClient
from sqlalchemy import func, select


def test_f3_legacy_migration_dry_run_apply_and_idempotency(
    client: TestClient, test_settings: Settings
) -> None:
    _ = client
    factory = get_session_factory(test_settings)
    now = datetime(2026, 12, 18, 9, 0, tzinfo=UTC)

    with factory() as db:
        u1 = User(email="legacy-mig-1@kotoba.vn")
        u2 = User(email="legacy-mig-2@kotoba.vn")
        db.add_all([u1, u2])
        db.flush()

        # Overlapping pair (notebook_words + srs_cards for same user/word/reading)
        db.add(
            NotebookWord(
                user_id=u1.id,
                word="約束",
                reading="やくそく",
                han_viet="ƯỚC THÚC",
                meaning="Lời hứa",
                level="N4",
                notes="Ghi chú cũ",
                is_known=False,
                needs_attention=True,
            )
        )
        db.add(
            SrsCard(
                user_id=u1.id,
                card_key="vocab:yakusoku",
                item_type="vocab",
                level="N4",
                prompt="約束",
                reading="やくそく",
                meaning="Lời hứa",
                ease=2.65,
                interval_days=6,
                repetitions=3,
                lapses=8,
                state="review",
                due_at=now + timedelta(days=6),
                last_reviewed_at=now,
            )
        )
        # Notebook-only entry for u1
        db.add(
            NotebookWord(
                user_id=u1.id,
                word="桜",
                reading="さくら",
                han_viet="ANH",
                meaning="Hoa anh đào",
                level="N5",
                notes="",
                is_known=True,
                needs_attention=False,
            )
        )
        # SRS-only entry for u2
        db.add(
            SrsCard(
                user_id=u2.id,
                card_key="vocab:taberu",
                item_type="vocab",
                level="N5",
                prompt="食べる",
                reading="たべる",
                meaning="Ăn",
                ease=2.35,
                interval_days=1,
                repetitions=1,
                lapses=0,
                state="relearning",
                due_at=now + timedelta(hours=4),
                last_reviewed_at=now,
            )
        )
        db.commit()

        # 1. Dry run leaves zero rows in user_vocab and reports accurate reconciliation counts
        dry_report = migrate_legacy_srs_to_f3(db, dry_run=True)
        assert dry_report.dry_run is True
        assert dry_report.legacy_notebook_words_total == 2
        assert dry_report.legacy_srs_cards_total == 2
        assert dry_report.merged_unique_entries == 3
        assert dry_report.vocab_items_created == 3
        assert dry_report.user_vocab_before == 0
        assert dry_report.user_vocab_created == 3
        assert dry_report.user_vocab_skipped_existing == 0
        assert dry_report.user_vocab_after == 3
        assert dry_report.reconciled is True
        assert db.scalar(select(func.count()).select_from(UserVocab)) == 0
        assert db.scalar(select(func.count()).select_from(VocabItem)) == 0

        # 2. Live apply migrates all 3 unique entries, preserving SM-2 state, notes, and leech flag
        apply_report = migrate_legacy_srs_to_f3(db, dry_run=False)
        assert apply_report.dry_run is False
        assert apply_report.user_vocab_created == 3
        assert apply_report.user_vocab_after == 3
        assert apply_report.reconciled is True

        yakusoku = db.scalar(
            select(UserVocab)
            .join(VocabItem, VocabItem.id == UserVocab.vocab_id)
            .where(UserVocab.user_id == u1.id, VocabItem.word == "約束")
        )
        assert yakusoku is not None
        assert yakusoku.ease == 2.65
        assert yakusoku.interval_days == 6
        assert yakusoku.reps == 3
        assert yakusoku.lapses == 8
        assert yakusoku.is_leech is True
        assert yakusoku.state == "review"
        assert yakusoku.notes == "Ghi chú cũ"
        assert yakusoku.vocab_item.han_viet == "ƯỚC THÚC"

        taberu = db.scalar(
            select(UserVocab)
            .join(VocabItem, VocabItem.id == UserVocab.vocab_id)
            .where(UserVocab.user_id == u2.id, VocabItem.word == "食べる")
        )
        assert taberu is not None
        assert taberu.state == "learning"  # relearning coerced to learning cleanly
        assert taberu.ease == 2.35

        # 3. Re-running migration is 100% idempotent (0 new rows created, 3 skipped)
        rerun_report = migrate_legacy_srs_to_f3(db, dry_run=False)
        assert rerun_report.user_vocab_before == 3
        assert rerun_report.user_vocab_created == 0
        assert rerun_report.user_vocab_skipped_existing == 3
        assert rerun_report.user_vocab_after == 3
        assert rerun_report.reconciled is True
