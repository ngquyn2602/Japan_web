"""5-engine exercise runtime and strict same-level plausible distractor generator."""

from __future__ import annotations

import random

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.db.curriculum_models import GrammarPoint, Kanji, Question, Word
from app.schemas.curriculum import review_badge_for

MODE_TO_ENGINE: dict[str, str] = {
    "vocab-flashcard": "speaking",
    "vocab-meaning": "multiple_choice",
    "kanji-recognition": "multiple_choice",
    "kanji-reading": "multiple_choice",
    "grammar-quiz": "multiple_choice",
    "timed-reading": "multiple_choice",
    "grammar-cloze": "typed_answer",
    "dictation": "typed_answer",
    "sentence-builder": "ordering",
    "listening-quiz": "listening",
    "shadowing": "speaking",
}

VOICING_SWAPS: dict[str, str] = {
    "か": "が", "き": "ぎ", "く": "ぐ", "け": "げ", "こ": "ご",
    "さ": "ざ", "し": "じ", "す": "ず", "せ": "ぜ", "そ": "ぞ",
    "た": "だ", "ち": "ぢ", "つ": "づ", "て": "で", "と": "ど",
    "は": "ば", "ひ": "び", "ふ": "ぶ", "へ": "べ", "ほ": "ぼ",
    "が": "か", "ぎ": "き", "ぐ": "く", "げ": "け", "ご": "こ",
    "ざ": "さ", "じ": "し", "ず": "す", "ぜ": "せ", "ぞ": "そ",
    "だ": "た", "ば": "は", "び": "ひ", "ぶ": "ふ", "べ": "へ", "ぼ": "ほ",
}


def generate_similar_reading_variants(reading: str) -> list[str]:
    """Produce plausible Japanese phonetic distractors (voicing, long-vowel, sokuon)."""
    variants: list[str] = []
    chars = list(reading)
    for idx, ch in enumerate(chars):
        if ch in VOICING_SWAPS:
            mutated = chars.copy()
            mutated[idx] = VOICING_SWAPS[ch]
            cand = "".join(mutated)
            if cand != reading and cand not in variants:
                variants.append(cand)

    if "う" in reading:
        shortened = reading.replace("う", "", 1)
        if shortened and shortened != reading and shortened not in variants:
            variants.append(shortened)
    elif len(reading) >= 2:
        lengthened = reading[:2] + "う" + reading[2:]
        if lengthened not in variants:
            variants.append(lengthened)

    if "ょう" in reading:
        alt = reading.replace("ょう", "ゅう", 1)
        if alt not in variants:
            variants.append(alt)
    elif "ゅう" in reading:
        alt = reading.replace("ゅう", "ょう", 1)
        if alt not in variants:
            variants.append(alt)

    if "しょ" in reading:
        alt = reading.replace("しょ", "ちょ", 1)
        if alt not in variants:
            variants.append(alt)
    elif "ちょ" in reading:
        alt = reading.replace("ちょ", "しょ", 1)
        if alt not in variants:
            variants.append(alt)

    return variants


class DistractorGenerator:
    """Generates same-level, plausible wrong options — never using lower-level filler."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def meaning_distractors(self, target: Word, count: int = 3) -> list[Word]:
        same_level = list(
            self.db.scalars(
                select(Word).where(
                    Word.level == target.level,
                    Word.id != target.id,
                    Word.meaning_vi != target.meaning_vi,
                )
            )
        )
        # Rank: same POS + same semantic_group > same POS > same level
        ranked = sorted(
            same_level,
            key=lambda w: (
                int(w.part_of_speech == target.part_of_speech),
                int(w.semantic_group == target.semantic_group),
            ),
            reverse=True,
        )
        seen_meanings = {target.meaning_vi}
        chosen: list[Word] = []
        for candidate in ranked:
            if candidate.meaning_vi not in seen_meanings:
                seen_meanings.add(candidate.meaning_vi)
                chosen.append(candidate)
            if len(chosen) >= count:
                break
        return chosen

    def reading_distractors(self, target: Word, count: int = 3) -> list[str]:
        candidates = generate_similar_reading_variants(target.reading)
        same_level_words = list(
            self.db.scalars(
                select(Word).where(
                    Word.level == target.level,
                    Word.id != target.id,
                    Word.reading != target.reading,
                )
            )
        )
        for w in same_level_words:
            if len(candidates) >= count + 3:
                break
            if len(w.reading) == len(target.reading) and w.reading not in candidates:
                candidates.append(w.reading)
        for w in same_level_words:
            if len(candidates) >= count + 3:
                break
            if w.reading not in candidates:
                candidates.append(w.reading)
        return [c for c in candidates if c != target.reading][:count]

    def kanji_distractors(self, target: Kanji, count: int = 3) -> list[Kanji]:
        same_level = list(
            self.db.scalars(
                select(Kanji).where(
                    Kanji.level == target.level,
                    Kanji.literal != target.literal,
                )
            )
        )
        similar_set = set(target.visually_similar)
        ranked = sorted(
            same_level,
            key=lambda k: (
                int(k.literal in similar_set),
                int(k.radical == target.radical),
            ),
            reverse=True,
        )
        return ranked[:count]

    def grammar_distractors(self, target: GrammarPoint, count: int = 3) -> list[GrammarPoint]:
        same_level = list(
            self.db.scalars(
                select(GrammarPoint).where(
                    GrammarPoint.level == target.level,
                    GrammarPoint.id != target.id,
                )
            )
        )
        contrast_patterns = {
            c.get("pattern", "") for c in target.similar_contrasts if isinstance(c, dict)
        }
        ranked = sorted(
            same_level,
            key=lambda g: int(g.pattern in contrast_patterns),
            reverse=True,
        )
        return ranked[:count]


class ExerciseEngineService:
    """Runs the 5 unified exercise engines with instant per-option explanations."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.distractors = DistractorGenerator(db)

    def generate_session(
        self,
        *,
        level: str,
        engine_type: str | None = None,
        skill: str | None = None,
        limit: int = 10,
        include_unreviewed: bool = False,
    ) -> list[dict[str, object]]:
        stmt = select(Question).where(Question.level == level)
        if not include_unreviewed:
            stmt = stmt.where(Question.review_status == "human_reviewed")
        if engine_type:
            stmt = stmt.where(Question.engine_type == engine_type)
        if skill:
            stmt = stmt.where(Question.skill == skill)

        rows = list(self.db.scalars(stmt))
        if len(rows) > limit:
            rng = random.Random(f"{level}:{engine_type}:{skill}:{len(rows)}")  # noqa: S311
            rows = rng.sample(rows, limit)
        else:
            rows = rows[:limit]

        return [
            {
                "id": q.id,
                "engineType": q.engine_type,
                "skill": q.skill,
                "level": q.level,
                "levelBasis": q.level_basis,
                "prompt": q.prompt,
                "options": q.options,
                "reviewStatus": q.review_status,
                "reviewBadge": review_badge_for(q.review_status),
                "source": q.source,
                "license": q.license,
            }
            for q in rows
        ]

    def check_answer(self, *, question_id: str, answer: str) -> dict[str, object]:
        q = self.db.get(Question, question_id)
        if q is None:
            raise NotFoundError("Không tìm thấy câu hỏi cần chấm.")

        cleaned = answer.strip()
        is_correct = cleaned == q.correct_answer.strip()
        per_option = [
            {
                "option": opt,
                "isCorrect": opt == q.correct_answer,
                "explanation": (
                    q.option_explanations[idx]
                    if idx < len(q.option_explanations)
                    else (q.explanation_vi if opt == q.correct_answer else "Không phù hợp ngữ cảnh câu hỏi.")
                ),
            }
            for idx, opt in enumerate(q.options)
        ]

        return {
            "questionId": q.id,
            "isCorrect": is_correct,
            "correctAnswer": q.correct_answer,
            "explanationVi": q.explanation_vi,
            "optionFeedback": per_option,
            "reviewBadge": review_badge_for(q.review_status),
        }
