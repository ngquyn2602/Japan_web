"""Content pipeline: automated quality checks, JSON/CSV import, review queue, and coverage."""

from __future__ import annotations

import csv
import io
import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError, NotFoundError
from app.db.curriculum_models import (
    AudioAsset,
    Curriculum,
    CurriculumUnit,
    ExampleSentence,
    GrammarPoint,
    Kanji,
    Question,
    ReadingPassage,
    UnitItem,
    Word,
)
from app.db.models import User

VALID_LEVELS = {"N5", "N4", "N3", "N2", "N1"}


def _contains_kanji(text: str) -> bool:
    return any("\u4e00" <= ch <= "\u9fff" for ch in text)


def _extract_kanji_chars(text: str) -> list[str]:
    return [ch for ch in text if "\u4e00" <= ch <= "\u9fff"]


def _is_kana(text: str) -> bool:
    return any(("\u3040" <= ch <= "\u309f") or ("\u30a0" <= ch <= "\u30ff") for ch in text)


def run_automated_checks(
    *,
    words: list[Word],
    kanji_list: list[Kanji],
    grammar_points: list[GrammarPoint],
    examples: list[ExampleSentence],
    questions: list[Question],
) -> list[str]:
    """Verify furigana, N5 kanji ceiling, single answer, unique options, Vietnamese, and Han-Viet."""
    issues: list[str] = []
    kanji_by_char = {k.literal: k for k in kanji_list}
    n5_kanji = {k.literal for k in kanji_list if k.level == "N5"}

    for k in kanji_list:
        if not k.meaning_vi.strip():
            issues.append(f"Kanji {k.literal}: thiếu nghĩa tiếng Việt.")
        if not k.han_viet_readings:
            issues.append(f"Kanji {k.literal}: thiếu âm Hán-Việt.")
        if not k.source.strip() or not k.license.strip() or not k.level_basis.strip():
            issues.append(f"Kanji {k.literal}: thiếu thông tin provenance (source/license/level_basis).")

    for w in words:
        if not w.meaning_vi.strip():
            issues.append(f"Word {w.lemma}: thiếu nghĩa tiếng Việt.")
        if _contains_kanji(w.lemma) and not _is_kana(w.reading):
            issues.append(f"Word {w.lemma}: từ có chữ Hán nhưng thiếu reading kana khớp.")
        if w.level == "N5" and n5_kanji:
            for ch in _extract_kanji_chars(w.lemma):
                known = kanji_by_char.get(ch)
                if known is not None and known.level != "N5":
                    issues.append(
                        f"Word {w.lemma} (N5): chứa kanji {ch} thuộc cấp {known.level} vượt cấp N5."
                    )
        if w.han_viet_readings:
            for ch in _extract_kanji_chars(w.lemma):
                known = kanji_by_char.get(ch)
                if known is not None and known.han_viet_readings:
                    hv_joined = " ".join(w.han_viet_readings).upper()
                    if not any(hv.upper() in hv_joined for hv in known.han_viet_readings):
                        issues.append(
                            f"Word {w.lemma}: Hán-Việt {w.han_viet_readings} chưa khớp từ điển kanji {ch} ({known.han_viet_readings})."
                        )

    examples_by_grammar: dict[str, int] = {}
    for ex in examples:
        if not ex.vietnamese.strip() or not ex.reading.strip():
            issues.append(f"Example {ex.id}: thiếu bản dịch tiếng Việt hoặc furigana/reading.")
        if ex.grammar_point_id:
            examples_by_grammar[ex.grammar_point_id] = (
                examples_by_grammar.get(ex.grammar_point_id, 0) + 1
            )

    for g in grammar_points:
        if not g.meaning_vi.strip() or not g.nuance_vi.strip():
            issues.append(f"Grammar {g.pattern}: thiếu nghĩa hoặc sắc thái tiếng Việt.")
        if examples_by_grammar.get(g.id, 0) < 5:
            issues.append(
                f"Grammar {g.pattern} ({g.level}): mới có {examples_by_grammar.get(g.id, 0)} ví dụ (yêu cầu >= 5)."
            )

    for q in questions:
        if not q.explanation_vi.strip():
            issues.append(f"Question {q.id}: thiếu giải thích tiếng Việt.")
        if q.engine_type in {"multiple_choice", "ordering", "listening"}:
            if len(q.options) < 2:
                issues.append(f"Question {q.id}: ít hơn 2 lựa chọn.")
            if len(set(q.options)) != len(q.options):
                issues.append(f"Question {q.id}: có lựa chọn trùng lặp.")
            if q.options.count(q.correct_answer) != 1:
                issues.append(
                    f"Question {q.id}: đáp án đúng '{q.correct_answer}' phải xuất hiện đúng 1 lần trong options."
                )

    return issues


class ContentPipelineService:
    """Validates imports, runs auto-checks, manages human review queue, and reports coverage."""

    def __init__(self, db: Session) -> None:
        self.db = db

    @staticmethod
    def _validate_provenance(record: dict[str, Any], entity_name: str) -> None:
        missing = [
            field
            for field in ("level", "level_basis", "source", "license")
            if not str(record.get(field, "")).strip()
        ]
        if missing:
            raise AppError(
                f"Bản ghi {entity_name} thiếu trường bắt buộc: {', '.join(missing)}.",
                status_code=422,
                code="MISSING_PROVENANCE",
            )
        if str(record["level"]) not in VALID_LEVELS:
            raise AppError(
                f"Cấp độ '{record['level']}' không hợp lệ (chỉ chấp nhận N5-N1).",
                status_code=422,
                code="INVALID_LEVEL",
            )
        basis_lower = str(record["level_basis"]).strip().lower()
        if basis_lower == "official" or "official jlpt list" in basis_lower:
            raise AppError(
                "level_basis không được ghi nhận là danh sách chính thức (official JLPT).",
                status_code=422,
                code="INVALID_LEVEL_BASIS",
            )

    def upsert_payload(self, payload: dict[str, Any]) -> dict[str, int]:
        """Upsert validated curriculum records across all entity types."""
        counts: dict[str, int] = {
            "kanji": 0,
            "words": 0,
            "grammar_points": 0,
            "example_sentences": 0,
            "reading_passages": 0,
            "audio_assets": 0,
            "questions": 0,
            "curricula": 0,
            "units": 0,
            "unit_items": 0,
        }

        def _prov_kwargs(row: dict[str, Any]) -> dict[str, Any]:
            status = str(row.get("review_status", "auto_checked"))
            created_by = str(row.get("created_by", "import"))
            if created_by == "ai":
                status = "draft"
            verified_at = (
                datetime.now(UTC) if status == "human_reviewed" else None
            )
            return {
                "level": str(row["level"]),
                "level_basis": str(row["level_basis"]),
                "tags": list(row.get("tags") or []),
                "source": str(row["source"]),
                "source_url": str(row.get("source_url", "")),
                "license": str(row["license"]),
                "attribution": str(row.get("attribution", "")),
                "created_by": created_by,
                "review_status": status,
                "reviewed_by": row.get("reviewed_by"),
                "verified_at": verified_at,
                "version": int(row.get("version", 1)),
                "report_count": int(row.get("report_count", 0)),
            }

        for row in payload.get("kanji", []):
            self._validate_provenance(row, f"kanji:{row.get('literal')}")
            prov = _prov_kwargs(row)
            existing = self.db.scalar(select(Kanji).where(Kanji.literal == row["literal"]))
            if existing is None:
                self.db.add(
                    Kanji(
                        id=str(row.get("id") or f"k-{row['literal']}"),
                        literal=str(row["literal"]),
                        han_viet_readings=list(row.get("han_viet_readings") or []),
                        onyomi=list(row.get("onyomi") or []),
                        kunyomi=list(row.get("kunyomi") or []),
                        radical=str(row.get("radical", "")),
                        strokes=int(row.get("strokes", 1)),
                        mnemonic_vi=str(row.get("mnemonic_vi", "")),
                        meaning_vi=str(row["meaning_vi"]),
                        visually_similar=list(row.get("visually_similar") or []),
                        **prov,
                    )
                )
            else:
                existing.han_viet_readings = list(row.get("han_viet_readings") or [])
                existing.meaning_vi = str(row["meaning_vi"])
                existing.mnemonic_vi = str(row.get("mnemonic_vi", existing.mnemonic_vi))
                existing.review_status = prov["review_status"]
                existing.version += 1
            counts["kanji"] += 1
        self.db.flush()

        for row in payload.get("words", []):
            self._validate_provenance(row, f"word:{row.get('lemma')}")
            prov = _prov_kwargs(row)
            word_id = str(row["id"])
            existing_w = self.db.get(Word, word_id)
            if existing_w is None:
                self.db.add(
                    Word(
                        id=word_id,
                        lemma=str(row["lemma"]),
                        reading=str(row["reading"]),
                        romaji=str(row.get("romaji", "")),
                        part_of_speech=str(row.get("part_of_speech", "noun")),
                        han_viet_readings=list(row.get("han_viet_readings") or []),
                        mnemonic_vi=str(row.get("mnemonic_vi", "")),
                        meaning_vi=str(row["meaning_vi"]),
                        semantic_group=str(row.get("semantic_group", "general")),
                        **prov,
                    )
                )
            else:
                existing_w.meaning_vi = str(row["meaning_vi"])
                existing_w.reading = str(row["reading"])
                existing_w.review_status = prov["review_status"]
                existing_w.version += 1
            counts["words"] += 1
        self.db.flush()

        for row in payload.get("grammar_points", []):
            self._validate_provenance(row, f"grammar:{row.get('pattern')}")
            prov = _prov_kwargs(row)
            gid = str(row["id"])
            existing_g = self.db.get(GrammarPoint, gid)
            if existing_g is None:
                self.db.add(
                    GrammarPoint(
                        id=gid,
                        pattern=str(row["pattern"]),
                        connection_rules=str(row.get("connection_rules", "")),
                        meaning_vi=str(row["meaning_vi"]),
                        nuance_vi=str(row.get("nuance_vi", "")),
                        common_mistakes_vi=str(row.get("common_mistakes_vi", "")),
                        similar_contrasts=list(row.get("similar_contrasts") or []),
                        **prov,
                    )
                )
            else:
                existing_g.meaning_vi = str(row["meaning_vi"])
                existing_g.nuance_vi = str(row.get("nuance_vi", existing_g.nuance_vi))
                existing_g.review_status = prov["review_status"]
                existing_g.version += 1
            counts["grammar_points"] += 1
        self.db.flush()

        for row in payload.get("example_sentences", []):
            self._validate_provenance(row, f"example:{row.get('id')}")
            prov = _prov_kwargs(row)
            eid = str(row["id"])
            if self.db.get(ExampleSentence, eid) is None:
                self.db.add(
                    ExampleSentence(
                        id=eid,
                        japanese=str(row["japanese"]),
                        reading=str(row["reading"]),
                        vietnamese=str(row["vietnamese"]),
                        word_id=row.get("word_id"),
                        grammar_point_id=row.get("grammar_point_id"),
                        kanji_literal=row.get("kanji_literal"),
                        **prov,
                    )
                )
            counts["example_sentences"] += 1

        for row in payload.get("reading_passages", []):
            self._validate_provenance(row, f"passage:{row.get('id')}")
            prov = _prov_kwargs(row)
            pid = str(row["id"])
            if self.db.get(ReadingPassage, pid) is None:
                self.db.add(
                    ReadingPassage(
                        id=pid,
                        title=str(row["title"]),
                        title_reading=str(row["title_reading"]),
                        topic=str(row.get("topic", "general")),
                        body_paragraphs=list(row.get("body_paragraphs") or []),
                        summary_vi=str(row["summary_vi"]),
                        **prov,
                    )
                )
            counts["reading_passages"] += 1

        for row in payload.get("audio_assets", []):
            self._validate_provenance(row, f"audio:{row.get('id')}")
            prov = _prov_kwargs(row)
            aid = str(row["id"])
            if self.db.get(AudioAsset, aid) is None:
                self.db.add(
                    AudioAsset(
                        id=aid,
                        title=str(row["title"]),
                        transcript_ja=str(row["transcript_ja"]),
                        transcript_reading=str(row["transcript_reading"]),
                        transcript_vi=str(row["transcript_vi"]),
                        audio_url=str(row.get("audio_url", "")),
                        speaker=str(row.get("speaker", "Kotoba Studio")),
                        duration_sec=int(row.get("duration_sec", 15)),
                        **prov,
                    )
                )
            counts["audio_assets"] += 1
        self.db.flush()

        for row in payload.get("questions", []):
            self._validate_provenance(row, f"question:{row.get('id')}")
            prov = _prov_kwargs(row)
            qid = str(row["id"])
            existing_q = self.db.get(Question, qid)
            if existing_q is None:
                self.db.add(
                    Question(
                        id=qid,
                        engine_type=str(row["engine_type"]),
                        skill=str(row["skill"]),
                        prompt=str(row["prompt"]),
                        correct_answer=str(row["correct_answer"]),
                        options=list(row.get("options") or []),
                        option_explanations=list(row.get("option_explanations") or []),
                        explanation_vi=str(row["explanation_vi"]),
                        word_id=row.get("word_id"),
                        kanji_literal=row.get("kanji_literal"),
                        grammar_point_id=row.get("grammar_point_id"),
                        passage_id=row.get("passage_id"),
                        audio_id=row.get("audio_id"),
                        **prov,
                    )
                )
            else:
                existing_q.prompt = str(row["prompt"])
                existing_q.options = list(row.get("options") or [])
                existing_q.review_status = prov["review_status"]
                existing_q.version += 1
            counts["questions"] += 1

        for row in payload.get("curricula", []):
            self._validate_provenance(row, f"curriculum:{row.get('slug')}")
            prov = _prov_kwargs(row)
            cid = str(row["id"])
            if self.db.get(Curriculum, cid) is None:
                self.db.add(
                    Curriculum(
                        id=cid,
                        slug=str(row["slug"]),
                        title=str(row["title"]),
                        mode=str(row.get("mode", "kotoba_path")),
                        companion_book=row.get("companion_book"),
                        description_vi=str(row["description_vi"]),
                        **prov,
                    )
                )
            counts["curricula"] += 1
        self.db.flush()

        for row in payload.get("units", []):
            self._validate_provenance(row, f"unit:{row.get('id')}")
            prov = _prov_kwargs(row)
            uid = str(row["id"])
            if self.db.get(CurriculumUnit, uid) is None:
                self.db.add(
                    CurriculumUnit(
                        id=uid,
                        curriculum_id=str(row["curriculum_id"]),
                        order_index=int(row.get("order_index", 1)),
                        title=str(row["title"]),
                        topic=str(row.get("topic", "")),
                        is_public_sample=bool(row.get("is_public_sample", False)),
                        **prov,
                    )
                )
            counts["units"] += 1
        self.db.flush()

        for row in payload.get("unit_items", []):
            uiid = str(row["id"])
            if self.db.get(UnitItem, uiid) is None:
                self.db.add(
                    UnitItem(
                        id=uiid,
                        unit_id=str(row["unit_id"]),
                        item_type=str(row["item_type"]),
                        item_id=str(row["item_id"]),
                        order_index=int(row.get("order_index", 1)),
                    )
                )
            counts["unit_items"] += 1

        self.db.commit()
        return counts

    def import_csv_words(self, csv_text: str) -> dict[str, int]:
        """Parse and upsert word records from CSV, rejecting rows missing source/license/level."""
        reader = csv.DictReader(io.StringIO(csv_text))
        rows: list[dict[str, Any]] = []
        for idx, row in enumerate(reader, start=1):
            word_payload = {
                "id": row.get("id") or f"csv-w-{idx}-{row.get('lemma', '')}",
                "lemma": row.get("lemma", ""),
                "reading": row.get("reading", ""),
                "romaji": row.get("romaji", ""),
                "part_of_speech": row.get("part_of_speech", "noun"),
                "han_viet_readings": [
                    x.strip() for x in (row.get("han_viet") or "").split("|") if x.strip()
                ],
                "mnemonic_vi": row.get("mnemonic_vi", ""),
                "meaning_vi": row.get("meaning_vi", ""),
                "semantic_group": row.get("semantic_group", "general"),
                "level": row.get("level", ""),
                "level_basis": row.get("level_basis", ""),
                "source": row.get("source", ""),
                "source_url": row.get("source_url", ""),
                "license": row.get("license", ""),
                "attribution": row.get("attribution", ""),
                "created_by": "import",
                "review_status": "auto_checked",
            }
            self._validate_provenance(word_payload, f"csv-row-{idx}")
            rows.append(word_payload)
        return self.upsert_payload({"words": rows})

    def import_from_file(self, file_path: Path, fmt: str) -> dict[str, int]:
        text = file_path.read_text(encoding="utf-8")
        if fmt == "csv":
            return self.import_csv_words(text)
        data = json.loads(text)
        if not isinstance(data, dict):
            raise AppError("Tệp JSON nhập liệu phải là object chứa danh sách nội dung.", status_code=422)
        return self.upsert_payload(data)

    def validate_database_content(self) -> list[str]:
        return run_automated_checks(
            words=list(self.db.scalars(select(Word))),
            kanji_list=list(self.db.scalars(select(Kanji))),
            grammar_points=list(self.db.scalars(select(GrammarPoint))),
            examples=list(self.db.scalars(select(ExampleSentence))),
            questions=list(self.db.scalars(select(Question))),
        )

    def list_review_queue(self, limit: int = 100) -> list[dict[str, object]]:
        items: list[dict[str, object]] = []
        entries: tuple[tuple[str, type[Any], str], ...] = (
            ("word", Word, "lemma"),
            ("kanji", Kanji, "literal"),
            ("grammar", GrammarPoint, "pattern"),
            ("question", Question, "prompt"),
        )
        for entity_type, model, label_attr in entries:
            rows: list[Any] = list(
                self.db.scalars(
                    select(model)
                    .where((model.review_status != "human_reviewed") | (model.report_count > 0))
                    .limit(limit)
                )
            )
            for row in rows:
                items.append(
                    {
                        "entityType": entity_type,
                        "id": row.id,
                        "label": getattr(row, label_attr),
                        "level": row.level,
                        "createdBy": row.created_by,
                        "reviewStatus": row.review_status,
                        "reviewBadge": (
                            "Đã kiểm duyệt"
                            if row.review_status == "human_reviewed"
                            else "Chưa kiểm duyệt"
                        ),
                        "reportCount": row.report_count,
                    }
                )
        return items

    def review_item(
        self,
        *,
        entity_type: str,
        entity_id: str,
        decision: str,
        reviewer: User,
    ) -> dict[str, object]:
        model_map: dict[str, Any] = {
            "word": Word,
            "kanji": Kanji,
            "grammar": GrammarPoint,
            "question": Question,
        }
        model = model_map.get(entity_type)
        if model is None:
            raise AppError("Loại nội dung kiểm duyệt không hợp lệ.", status_code=400)

        record = self.db.get(model, entity_id)
        if record is None:
            raise NotFoundError("Không tìm thấy mục nội dung cần kiểm duyệt.")

        record.review_status = "human_reviewed" if decision == "approve" else "rejected"
        record.reviewed_by = reviewer.email
        record.verified_at = datetime.now(UTC)
        record.version += 1
        self.db.commit()

        return {
            "entityType": entity_type,
            "id": record.id,
            "reviewStatus": record.review_status,
            "reviewBadge": (
                "Đã kiểm duyệt" if record.review_status == "human_reviewed" else "Chưa kiểm duyệt"
            ),
            "reviewedBy": record.reviewed_by,
            "version": record.version,
        }

    def get_coverage_report(self) -> dict[str, object]:
        levels: dict[str, dict[str, object]] = {}
        words = list(self.db.scalars(select(Word)))
        kanji_list = list(self.db.scalars(select(Kanji)))
        grammar_points = list(self.db.scalars(select(GrammarPoint)))
        questions = list(self.db.scalars(select(Question)))
        examples = list(self.db.scalars(select(ExampleSentence)))

        for lvl in ("N5", "N4", "N3", "N2", "N1"):
            lvl_words = [w for w in words if w.level == lvl]
            lvl_kanji = [k for k in kanji_list if k.level == lvl]
            lvl_grammar = [g for g in grammar_points if g.level == lvl]
            lvl_questions = [q for q in questions if q.level == lvl]
            lvl_examples = [e for e in examples if e.level == lvl]
            levels[lvl] = {
                "wordsTotal": len(lvl_words),
                "wordsReviewed": sum(1 for w in lvl_words if w.review_status == "human_reviewed"),
                "kanjiTotal": len(lvl_kanji),
                "kanjiReviewed": sum(1 for k in lvl_kanji if k.review_status == "human_reviewed"),
                "grammarTotal": len(lvl_grammar),
                "grammarReviewed": sum(1 for g in lvl_grammar if g.review_status == "human_reviewed"),
                "examplesTotal": len(lvl_examples),
                "questionsTotal": len(lvl_questions),
                "questionsReviewed": sum(1 for q in lvl_questions if q.review_status == "human_reviewed"),
            }
        return {"levels": levels}
