"""Curriculum knowledge layer tables with full provenance and editorial review tracking.

Revision ID: 0003_curriculum_knowledge_layer
Revises: 0002_phase2_learning_tables
Create Date: 2026-12-09 09:40:00
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0003_curriculum_knowledge_layer"
down_revision = "0002_phase2_learning_tables"
branch_labels = None
depends_on = None


def _provenance_columns() -> list[sa.Column[object]]:
    return [
        sa.Column("id", sa.String(length=80), primary_key=True),
        sa.Column("level", sa.String(length=10), nullable=False),
        sa.Column("level_basis", sa.String(length=255), nullable=False),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("source", sa.String(length=160), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=False, server_default=""),
        sa.Column("license", sa.String(length=160), nullable=False),
        sa.Column("attribution", sa.String(length=300), nullable=False, server_default=""),
        sa.Column("created_by", sa.String(length=24), nullable=False, server_default="human"),
        sa.Column("review_status", sa.String(length=24), nullable=False, server_default="draft"),
        sa.Column("reviewed_by", sa.String(length=160), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("report_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "kanji",
        *_provenance_columns(),
        sa.Column("literal", sa.String(length=8), nullable=False),
        sa.Column("han_viet_readings", sa.JSON(), nullable=False),
        sa.Column("onyomi", sa.JSON(), nullable=False),
        sa.Column("kunyomi", sa.JSON(), nullable=False),
        sa.Column("radical", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("strokes", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("mnemonic_vi", sa.Text(), nullable=False),
        sa.Column("meaning_vi", sa.String(length=300), nullable=False),
        sa.Column("visually_similar", sa.JSON(), nullable=False),
        sa.UniqueConstraint("literal"),
    )
    op.create_index("ix_kanji_level", "kanji", ["level"])
    op.create_index("ix_kanji_review_status", "kanji", ["review_status"])
    op.create_index("ix_kanji_literal", "kanji", ["literal"], unique=True)

    op.create_table(
        "words",
        *_provenance_columns(),
        sa.Column("lemma", sa.String(length=120), nullable=False),
        sa.Column("reading", sa.String(length=160), nullable=False),
        sa.Column("romaji", sa.String(length=160), nullable=False, server_default=""),
        sa.Column("part_of_speech", sa.String(length=40), nullable=False),
        sa.Column("han_viet_readings", sa.JSON(), nullable=False),
        sa.Column("mnemonic_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("meaning_vi", sa.String(length=400), nullable=False),
        sa.Column("semantic_group", sa.String(length=64), nullable=False, server_default="general"),
    )
    op.create_index("ix_words_level", "words", ["level"])
    op.create_index("ix_words_review_status", "words", ["review_status"])
    op.create_index("ix_words_lemma", "words", ["lemma"])
    op.create_index("ix_words_part_of_speech", "words", ["part_of_speech"])

    op.create_table(
        "grammar_points",
        *_provenance_columns(),
        sa.Column("pattern", sa.String(length=160), nullable=False),
        sa.Column("connection_rules", sa.Text(), nullable=False),
        sa.Column("meaning_vi", sa.String(length=400), nullable=False),
        sa.Column("nuance_vi", sa.Text(), nullable=False),
        sa.Column("common_mistakes_vi", sa.Text(), nullable=False, server_default=""),
        sa.Column("similar_contrasts", sa.JSON(), nullable=False),
    )
    op.create_index("ix_grammar_points_level", "grammar_points", ["level"])
    op.create_index("ix_grammar_points_review_status", "grammar_points", ["review_status"])
    op.create_index("ix_grammar_points_pattern", "grammar_points", ["pattern"])

    op.create_table(
        "example_sentences",
        *_provenance_columns(),
        sa.Column("japanese", sa.Text(), nullable=False),
        sa.Column("reading", sa.Text(), nullable=False),
        sa.Column("vietnamese", sa.Text(), nullable=False),
        sa.Column("word_id", sa.String(length=80), nullable=True),
        sa.Column("grammar_point_id", sa.String(length=80), nullable=True),
        sa.Column("kanji_literal", sa.String(length=8), nullable=True),
        sa.ForeignKeyConstraint(["word_id"], ["words.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["grammar_point_id"], ["grammar_points.id"], ondelete="SET NULL"),
    )
    op.create_index("ix_example_sentences_level", "example_sentences", ["level"])
    op.create_index("ix_example_sentences_review_status", "example_sentences", ["review_status"])
    op.create_index("ix_example_sentences_word_id", "example_sentences", ["word_id"])
    op.create_index(
        "ix_example_sentences_grammar_point_id", "example_sentences", ["grammar_point_id"]
    )

    op.create_table(
        "reading_passages",
        *_provenance_columns(),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("title_reading", sa.String(length=300), nullable=False),
        sa.Column("topic", sa.String(length=80), nullable=False),
        sa.Column("body_paragraphs", sa.JSON(), nullable=False),
        sa.Column("summary_vi", sa.Text(), nullable=False),
    )
    op.create_index("ix_reading_passages_level", "reading_passages", ["level"])
    op.create_index("ix_reading_passages_review_status", "reading_passages", ["review_status"])

    op.create_table(
        "audio_assets",
        *_provenance_columns(),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("transcript_ja", sa.Text(), nullable=False),
        sa.Column("transcript_reading", sa.Text(), nullable=False),
        sa.Column("transcript_vi", sa.Text(), nullable=False),
        sa.Column("audio_url", sa.String(length=500), nullable=False, server_default=""),
        sa.Column("speaker", sa.String(length=80), nullable=False, server_default="Kotoba Studio"),
        sa.Column("duration_sec", sa.Integer(), nullable=False, server_default="15"),
    )
    op.create_index("ix_audio_assets_level", "audio_assets", ["level"])
    op.create_index("ix_audio_assets_review_status", "audio_assets", ["review_status"])

    op.create_table(
        "questions",
        *_provenance_columns(),
        sa.Column("engine_type", sa.String(length=32), nullable=False),
        sa.Column("skill", sa.String(length=32), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("correct_answer", sa.Text(), nullable=False),
        sa.Column("options", sa.JSON(), nullable=False),
        sa.Column("option_explanations", sa.JSON(), nullable=False),
        sa.Column("explanation_vi", sa.Text(), nullable=False),
        sa.Column("word_id", sa.String(length=80), nullable=True),
        sa.Column("kanji_literal", sa.String(length=8), nullable=True),
        sa.Column("grammar_point_id", sa.String(length=80), nullable=True),
        sa.Column("passage_id", sa.String(length=80), nullable=True),
        sa.Column("audio_id", sa.String(length=80), nullable=True),
        sa.ForeignKeyConstraint(["word_id"], ["words.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["grammar_point_id"], ["grammar_points.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["passage_id"], ["reading_passages.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["audio_id"], ["audio_assets.id"], ondelete="SET NULL"),
    )
    op.create_index("ix_questions_level", "questions", ["level"])
    op.create_index("ix_questions_review_status", "questions", ["review_status"])
    op.create_index("ix_questions_engine_type", "questions", ["engine_type"])
    op.create_index("ix_questions_skill", "questions", ["skill"])

    op.create_table(
        "curricula",
        *_provenance_columns(),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("mode", sa.String(length=40), nullable=False, server_default="kotoba_path"),
        sa.Column("companion_book", sa.String(length=160), nullable=True),
        sa.Column("description_vi", sa.Text(), nullable=False),
        sa.UniqueConstraint("slug"),
    )
    op.create_index("ix_curricula_level", "curricula", ["level"])
    op.create_index("ix_curricula_slug", "curricula", ["slug"], unique=True)

    op.create_table(
        "units",
        *_provenance_columns(),
        sa.Column("curriculum_id", sa.String(length=80), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("topic", sa.String(length=120), nullable=False),
        sa.Column("is_public_sample", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.ForeignKeyConstraint(["curriculum_id"], ["curricula.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_units_curriculum_id", "units", ["curriculum_id"])
    op.create_index("ix_units_level", "units", ["level"])

    op.create_table(
        "unit_items",
        sa.Column("id", sa.String(length=80), primary_key=True),
        sa.Column("unit_id", sa.String(length=80), nullable=False),
        sa.Column("item_type", sa.String(length=32), nullable=False),
        sa.Column("item_id", sa.String(length=80), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="1"),
        sa.ForeignKeyConstraint(["unit_id"], ["units.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_unit_items_unit_id", "unit_items", ["unit_id"])
    op.create_index("ix_unit_items_unit_order", "unit_items", ["unit_id", "order_index"])


def downgrade() -> None:
    op.drop_index("ix_unit_items_unit_order", table_name="unit_items")
    op.drop_index("ix_unit_items_unit_id", table_name="unit_items")
    op.drop_table("unit_items")
    op.drop_index("ix_units_level", table_name="units")
    op.drop_index("ix_units_curriculum_id", table_name="units")
    op.drop_table("units")
    op.drop_index("ix_curricula_slug", table_name="curricula")
    op.drop_index("ix_curricula_level", table_name="curricula")
    op.drop_table("curricula")
    op.drop_index("ix_questions_skill", table_name="questions")
    op.drop_index("ix_questions_engine_type", table_name="questions")
    op.drop_index("ix_questions_review_status", table_name="questions")
    op.drop_index("ix_questions_level", table_name="questions")
    op.drop_table("questions")
    op.drop_index("ix_audio_assets_review_status", table_name="audio_assets")
    op.drop_index("ix_audio_assets_level", table_name="audio_assets")
    op.drop_table("audio_assets")
    op.drop_index("ix_reading_passages_review_status", table_name="reading_passages")
    op.drop_index("ix_reading_passages_level", table_name="reading_passages")
    op.drop_table("reading_passages")
    op.drop_index("ix_example_sentences_grammar_point_id", table_name="example_sentences")
    op.drop_index("ix_example_sentences_word_id", table_name="example_sentences")
    op.drop_index("ix_example_sentences_review_status", table_name="example_sentences")
    op.drop_index("ix_example_sentences_level", table_name="example_sentences")
    op.drop_table("example_sentences")
    op.drop_index("ix_grammar_points_pattern", table_name="grammar_points")
    op.drop_index("ix_grammar_points_review_status", table_name="grammar_points")
    op.drop_index("ix_grammar_points_level", table_name="grammar_points")
    op.drop_table("grammar_points")
    op.drop_index("ix_words_part_of_speech", table_name="words")
    op.drop_index("ix_words_lemma", table_name="words")
    op.drop_index("ix_words_review_status", table_name="words")
    op.drop_index("ix_words_level", table_name="words")
    op.drop_table("words")
    op.drop_index("ix_kanji_literal", table_name="kanji")
    op.drop_index("ix_kanji_review_status", table_name="kanji")
    op.drop_index("ix_kanji_level", table_name="kanji")
    op.drop_table("kanji")
