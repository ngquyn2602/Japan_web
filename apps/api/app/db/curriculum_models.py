"""Normalized curriculum & knowledge layer ORM models with full provenance."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.models import new_uuid, utc_now


class ProvenanceMixin:
    """Required provenance, licensing, and editorial review metadata on every content record."""

    id: Mapped[str] = mapped_column(String(80), primary_key=True, default=new_uuid)
    level: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    level_basis: Mapped[str] = mapped_column(String(255), nullable=False)
    tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    source: Mapped[str] = mapped_column(String(160), nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    license: Mapped[str] = mapped_column(String(160), nullable=False)
    attribution: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    created_by: Mapped[str] = mapped_column(String(24), nullable=False, default="human")
    review_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="draft", index=True
    )
    reviewed_by: Mapped[str | None] = mapped_column(String(160), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    report_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class Kanji(ProvenanceMixin, Base):
    __tablename__ = "kanji"

    literal: Mapped[str] = mapped_column(String(8), unique=True, nullable=False, index=True)
    han_viet_readings: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    onyomi: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    kunyomi: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    radical: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    strokes: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    mnemonic_vi: Mapped[str] = mapped_column(Text, nullable=False)
    meaning_vi: Mapped[str] = mapped_column(String(300), nullable=False)
    visually_similar: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)


class Word(ProvenanceMixin, Base):
    __tablename__ = "words"

    lemma: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    reading: Mapped[str] = mapped_column(String(160), nullable=False)
    romaji: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    part_of_speech: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    han_viet_readings: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    mnemonic_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    meaning_vi: Mapped[str] = mapped_column(String(400), nullable=False)
    semantic_group: Mapped[str] = mapped_column(String(64), nullable=False, default="general")


class GrammarPoint(ProvenanceMixin, Base):
    __tablename__ = "grammar_points"

    slug: Mapped[str | None] = mapped_column(String(80), nullable=True)
    pattern: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    formula: Mapped[str] = mapped_column(Text, nullable=False, default="")
    connection_rules: Mapped[str] = mapped_column(Text, nullable=False)
    meaning_vi: Mapped[str] = mapped_column(String(400), nullable=False)
    nuance_vi: Mapped[str] = mapped_column(Text, nullable=False)
    common_mistakes_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    example_ja: Mapped[str] = mapped_column(Text, nullable=False, default="")
    example_vi: Mapped[str] = mapped_column(Text, nullable=False, default="")
    example_furigana_json: Mapped[dict[str, object] | None] = mapped_column(JSON, nullable=True)
    content_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    similar_contrasts: Mapped[list[dict[str, str]]] = mapped_column(
        JSON, nullable=False, default=list
    )

    __table_args__ = (UniqueConstraint("slug", name="uq_grammar_points_slug"),)


class ExampleSentence(ProvenanceMixin, Base):
    __tablename__ = "example_sentences"

    japanese: Mapped[str] = mapped_column(Text, nullable=False)
    reading: Mapped[str] = mapped_column(Text, nullable=False)
    vietnamese: Mapped[str] = mapped_column(Text, nullable=False)
    word_id: Mapped[str | None] = mapped_column(
        String(80), ForeignKey("words.id", ondelete="SET NULL"), nullable=True, index=True
    )
    grammar_point_id: Mapped[str | None] = mapped_column(
        String(80), ForeignKey("grammar_points.id", ondelete="SET NULL"), nullable=True, index=True
    )
    kanji_literal: Mapped[str | None] = mapped_column(String(8), nullable=True, index=True)


class ReadingPassage(ProvenanceMixin, Base):
    __tablename__ = "reading_passages"

    title: Mapped[str] = mapped_column(String(300), nullable=False)
    title_reading: Mapped[str] = mapped_column(String(300), nullable=False)
    topic: Mapped[str] = mapped_column(String(80), nullable=False)
    body_paragraphs: Mapped[list[dict[str, object]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    summary_vi: Mapped[str] = mapped_column(Text, nullable=False)


class AudioAsset(ProvenanceMixin, Base):
    __tablename__ = "audio_assets"

    title: Mapped[str] = mapped_column(String(240), nullable=False)
    transcript_ja: Mapped[str] = mapped_column(Text, nullable=False)
    transcript_reading: Mapped[str] = mapped_column(Text, nullable=False)
    transcript_vi: Mapped[str] = mapped_column(Text, nullable=False)
    audio_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    speaker: Mapped[str] = mapped_column(String(80), nullable=False, default="Kotoba Studio")
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False, default=15)


class Question(ProvenanceMixin, Base):
    __tablename__ = "questions"

    engine_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    skill: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    correct_answer: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    option_explanations: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    explanation_vi: Mapped[str] = mapped_column(Text, nullable=False)
    word_id: Mapped[str | None] = mapped_column(
        String(80), ForeignKey("words.id", ondelete="SET NULL"), nullable=True, index=True
    )
    kanji_literal: Mapped[str | None] = mapped_column(String(8), nullable=True, index=True)
    grammar_point_id: Mapped[str | None] = mapped_column(
        String(80), ForeignKey("grammar_points.id", ondelete="SET NULL"), nullable=True, index=True
    )
    passage_id: Mapped[str | None] = mapped_column(
        String(80), ForeignKey("reading_passages.id", ondelete="SET NULL"), nullable=True
    )
    audio_id: Mapped[str | None] = mapped_column(
        String(80), ForeignKey("audio_assets.id", ondelete="SET NULL"), nullable=True
    )


class Curriculum(ProvenanceMixin, Base):
    __tablename__ = "curricula"

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    mode: Mapped[str] = mapped_column(String(40), nullable=False, default="kotoba_path")
    companion_book: Mapped[str | None] = mapped_column(String(160), nullable=True)
    description_vi: Mapped[str] = mapped_column(Text, nullable=False)


class CurriculumUnit(ProvenanceMixin, Base):
    __tablename__ = "units"

    curriculum_id: Mapped[str] = mapped_column(
        String(80), ForeignKey("curricula.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    topic: Mapped[str] = mapped_column(String(120), nullable=False)
    is_public_sample: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class UnitItem(Base):
    __tablename__ = "unit_items"

    id: Mapped[str] = mapped_column(String(80), primary_key=True, default=new_uuid)
    unit_id: Mapped[str] = mapped_column(
        String(80), ForeignKey("units.id", ondelete="CASCADE"), nullable=False, index=True
    )
    item_type: Mapped[str] = mapped_column(String(32), nullable=False)
    item_id: Mapped[str] = mapped_column(String(80), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    __table_args__ = (
        Index("ix_unit_items_unit_order", "unit_id", "order_index"),
    )
