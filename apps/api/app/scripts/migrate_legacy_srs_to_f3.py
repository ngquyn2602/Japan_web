"""Idempotent CLI script to migrate legacy notebook_words and srs_cards into F3 tables (Step A)."""

from __future__ import annotations

import argparse
import json
from dataclasses import asdict, dataclass
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.f3_models import UserVocab, VocabItem
from app.db.learning_models import NotebookWord, SrsCard
from app.db.session import get_session_factory
from app.services.srs_scheduler import LEECH_LAPSE_THRESHOLD
from app.services.vocab_srs_service import VALID_LEVELS


@dataclass(frozen=True)
class LegacyEntry:
    user_id: str
    word: str
    reading: str
    meaning_vi: str
    han_viet: str | None
    jlpt_level: str
    part_of_speech: str
    source: str
    notes: str
    tags: list[str]
    ease: float
    interval_days: int
    reps: int
    lapses: int
    state: str
    due_at: datetime
    last_reviewed_at: datetime | None


@dataclass(frozen=True)
class MigrationReport:
    dry_run: bool
    legacy_notebook_words_total: int
    legacy_srs_cards_total: int
    merged_unique_entries: int
    vocab_items_matched: int
    vocab_items_created: int
    user_vocab_before: int
    user_vocab_created: int
    user_vocab_skipped_existing: int
    user_vocab_after: int
    reconciled: bool


def _coerce_level(raw: str | None) -> str:
    if not raw:
        return "N5"
    return VALID_LEVELS.get(raw.strip().upper(), "N5")


def _map_f3_state(raw_state: str | None) -> str:
    val = (raw_state or "").strip().lower()
    if val in {"new", "learning", "review"}:
        return val
    if val == "relearning":
        return "learning"
    return "new"


def migrate_legacy_srs_to_f3(db: Session, *, dry_run: bool = True) -> MigrationReport:
    """Merge legacy srs_cards + notebook_words into vocab_items + user_vocab idempotently."""
    notebook_rows = list(
        db.scalars(
            select(NotebookWord).order_by(
                NotebookWord.user_id, NotebookWord.created_at, NotebookWord.id
            )
        ).all()
    )
    srs_rows = list(
        db.scalars(
            select(SrsCard).order_by(SrsCard.user_id, SrsCard.card_key, SrsCard.id)
        ).all()
    )

    merged: dict[tuple[str, str, str], LegacyEntry] = {}
    now_utc = datetime.now(UTC)

    for nw in notebook_rows:
        word = nw.word.strip()
        reading = nw.reading.strip()
        if not word:
            continue
        tags = ["legacy-notebook"]
        if nw.is_known:
            tags.append("known")
        if nw.needs_attention:
            tags.append("needs-attention")

        merged[(nw.user_id, word, reading)] = LegacyEntry(
            user_id=nw.user_id,
            word=word,
            reading=reading,
            meaning_vi=nw.meaning.strip() or word,
            han_viet=nw.han_viet.strip() if nw.han_viet else None,
            jlpt_level=_coerce_level(nw.level),
            part_of_speech="noun",
            source="legacy_notebook",
            notes=nw.notes.strip(),
            tags=list(dict.fromkeys(tags)),
            ease=2.5,
            interval_days=0,
            reps=0,
            lapses=0,
            state="review" if nw.is_known else "new",
            due_at=now_utc,
            last_reviewed_at=None,
        )

    for card in srs_rows:
        word = card.prompt.strip()
        reading = card.reading.strip()
        if not word:
            continue
        key = (card.user_id, word, reading)
        existing = merged.get(key)
        due_ts = card.due_at
        if due_ts.tzinfo is None:
            due_ts = due_ts.replace(tzinfo=UTC)
        last_ts = card.last_reviewed_at
        if last_ts is not None and last_ts.tzinfo is None:
            last_ts = last_ts.replace(tzinfo=UTC)

        if existing is None:
            merged[key] = LegacyEntry(
                user_id=card.user_id,
                word=word,
                reading=reading,
                meaning_vi=card.meaning.strip() or word,
                han_viet=None,
                jlpt_level=_coerce_level(card.level),
                part_of_speech=(card.item_type or "vocab").strip()[:40] or "vocab",
                source="legacy_srs",
                notes="",
                tags=["legacy-srs"],
                ease=float(card.ease),
                interval_days=int(card.interval_days),
                reps=int(card.repetitions),
                lapses=int(card.lapses),
                state=_map_f3_state(card.state),
                due_at=due_ts,
                last_reviewed_at=last_ts,
            )
        else:
            merged_tags = list(dict.fromkeys([*existing.tags, "legacy-srs"]))
            merged[key] = LegacyEntry(
                user_id=existing.user_id,
                word=existing.word,
                reading=existing.reading,
                meaning_vi=existing.meaning_vi or card.meaning.strip() or word,
                han_viet=existing.han_viet,
                jlpt_level=existing.jlpt_level or _coerce_level(card.level),
                part_of_speech=(card.item_type or existing.part_of_speech).strip()[:40] or "noun",
                source=existing.source,
                notes=existing.notes,
                tags=merged_tags,
                ease=float(card.ease),
                interval_days=int(card.interval_days),
                reps=int(card.repetitions),
                lapses=int(card.lapses),
                state=_map_f3_state(card.state),
                due_at=due_ts,
                last_reviewed_at=last_ts,
            )

    user_vocab_before = int(db.scalar(select(func.count()).select_from(UserVocab)) or 0)
    vocab_matched = 0
    vocab_created = 0
    uv_created = 0
    uv_skipped = 0

    # Track virtual vocab keys created within this dry-run batch so duplicate keys aren't double counted
    virtual_vocab_keys: set[tuple[str, str, str]] = set()
    virtual_user_vocab_keys: set[tuple[str, str, str]] = set()

    for key, entry in merged.items():
        vocab = db.scalar(
            select(VocabItem).where(
                VocabItem.owner_user_id == entry.user_id,
                VocabItem.word == entry.word,
                VocabItem.reading == entry.reading,
            )
        )
        if vocab is None:
            vocab = db.scalar(
                select(VocabItem).where(
                    VocabItem.owner_user_id.is_(None),
                    VocabItem.word == entry.word,
                    VocabItem.reading == entry.reading,
                )
            )

        if vocab is not None or key in virtual_vocab_keys:
            vocab_matched += 1
        else:
            vocab_created += 1
            virtual_vocab_keys.add(key)
            if not dry_run:
                vocab = VocabItem(
                    owner_user_id=entry.user_id,
                    word=entry.word,
                    reading=entry.reading,
                    meaning_vi=entry.meaning_vi,
                    han_viet=entry.han_viet,
                    jlpt_level=entry.jlpt_level,
                    part_of_speech=entry.part_of_speech,
                    source=entry.source,
                    tags_json=entry.tags,
                )
                db.add(vocab)
                db.flush()

        existing_uv: UserVocab | None = None
        if vocab is not None:
            existing_uv = db.scalar(
                select(UserVocab).where(
                    UserVocab.user_id == entry.user_id,
                    UserVocab.vocab_id == vocab.id,
                )
            )

        if existing_uv is not None or key in virtual_user_vocab_keys:
            uv_skipped += 1
        else:
            uv_created += 1
            virtual_user_vocab_keys.add(key)
            if not dry_run:
                assert vocab is not None
                db.add(
                    UserVocab(
                        user_id=entry.user_id,
                        vocab_id=vocab.id,
                        ease=entry.ease,
                        interval_days=entry.interval_days,
                        reps=entry.reps,
                        lapses=entry.lapses,
                        due_at=entry.due_at,
                        state=entry.state,
                        notes=entry.notes,
                        is_leech=entry.lapses >= LEECH_LAPSE_THRESHOLD,
                        last_reviewed_at=entry.last_reviewed_at,
                    )
                )

    if dry_run:
        db.rollback()
        user_vocab_after = user_vocab_before + uv_created
    else:
        db.commit()
        user_vocab_after = int(db.scalar(select(func.count()).select_from(UserVocab)) or 0)

    merged_count = len(merged)
    reconciled = (
        (uv_created + uv_skipped == merged_count)
        and (user_vocab_before + uv_created == user_vocab_after)
    )

    return MigrationReport(
        dry_run=dry_run,
        legacy_notebook_words_total=len(notebook_rows),
        legacy_srs_cards_total=len(srs_rows),
        merged_unique_entries=merged_count,
        vocab_items_matched=vocab_matched,
        vocab_items_created=vocab_created,
        user_vocab_before=user_vocab_before,
        user_vocab_created=uv_created,
        user_vocab_skipped_existing=uv_skipped,
        user_vocab_after=user_vocab_after,
        reconciled=reconciled,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Di chuyển dữ liệu legacy notebook_words & srs_cards sang bảng F3 (mặc định dry-run)."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Ghi dữ liệu vào DB. Nếu bỏ qua cờ này, script chỉ chạy thử (--dry-run).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Xuất báo cáo đối chiếu dạng JSON.",
    )
    args = parser.parse_args(argv)

    settings = get_settings()
    factory = get_session_factory(settings)
    with factory() as db:
        report = migrate_legacy_srs_to_f3(db, dry_run=not args.apply)

    if args.json:
        print(json.dumps(asdict(report), ensure_ascii=False, indent=2))
    else:
        mode = "DRY-RUN (chưa ghi DB)" if report.dry_run else "APPLY (đã ghi DB)"
        print(f"=== Legacy SRS/Notebook -> F3 Migration [{mode}] ===")
        print(f"legacy notebook_words        : {report.legacy_notebook_words_total}")
        print(f"legacy srs_cards             : {report.legacy_srs_cards_total}")
        print(f"merged unique (user,word,rd) : {report.merged_unique_entries}")
        print(f"vocab_items matched / created: {report.vocab_items_matched} / {report.vocab_items_created}")
        print(f"user_vocab before -> after   : {report.user_vocab_before} -> {report.user_vocab_after}")
        print(
            f"user_vocab created / skipped : {report.user_vocab_created} / {report.user_vocab_skipped_existing}"
        )
        print(f"reconciled                   : {report.reconciled}")
    return 0 if report.reconciled else 1


if __name__ == "__main__":
    raise SystemExit(main())
