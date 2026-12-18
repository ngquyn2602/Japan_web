"""Idempotent N4 90-day curriculum & Anki vocab ingest pipeline (dry-run, draft, publish)."""

from __future__ import annotations

import gzip
import hashlib
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

import nh3
import pykakasi
from bs4 import BeautifulSoup
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.data.kanji_catalog import KANJI_CATALOG
from app.data.words_catalog import WORDS_CATALOG
from app.db.course_models import (
    ContentIssue,
    Course,
    CourseTest,
    Exercise,
    KanjiItem,
    Lesson,
    LessonBlock,
    LessonGrammar,
    LessonKanji,
    LessonVocab,
    Station,
    TestQuestion,
)
from app.db.curriculum_models import GrammarPoint
from app.db.f3_models import VocabItem
from app.db.models import new_uuid, utc_now

ALLOWED_HTML_TAGS: set[str] = {
    "p",
    "ul",
    "ol",
    "li",
    "strong",
    "em",
    "ruby",
    "rt",
    "rp",
    "table",
    "tr",
    "td",
    "th",
    "br",
}

KANJI_RE = re.compile(r"[\u3400-\u9fff]")
WHITESPACE_RE = re.compile(r"[ \t\u3000]+")
MULTI_NEWLINE_RE = re.compile(r"\n{3,}")
SENSE_SPLIT_RE = re.compile(r"[,;/()]+")

COURSE_SLUG = "jlpt-n4-90d"
COURSE_TITLE = "JLPT N4 · Giáo trình 90 ngày"
COURSE_SOURCE = "author-n4-90d"
COURSE_LICENSE = "author-owned"

JLPT_KIND_NAMES: dict[int, str] = {
    0: "Nhớ nghĩa từ vựng",
    1: "Kanji: cách đọc",
    2: "Kanji: chọn mặt chữ",
    3: "Từ vựng theo ngữ cảnh",
    4: "Diễn đạt tương đương",
    5: "Cách dùng từ",
    6: "Chọn cấu trúc ngữ pháp",
    7: "Sắp xếp câu ★",
    8: "Ngữ pháp đoạn văn",
    9: "Đọc đoạn ngắn",
    10: "Đọc đoạn trung bình",
    11: "Tìm kiếm thông tin",
    12: "Nghe: xác định nhiệm vụ",
    13: "Nghe: thông tin cụ thể",
    14: "Nghe: lời nói phù hợp",
    15: "Nghe: phản xạ nhanh",
}

LOW_BANK_MOCK_SLOTS: dict[int, int] = {
    3: 4,
    4: 3,
    5: 3,
    7: 3,
    8: 3,
    10: 2,
    12: 2,
    14: 2,
    15: 2,
}

# Days 64..90 schedule matching source JS `last` array exactly.
DAYS_64_TO_90: list[tuple[str, int, str]] = [
    ("drill", 1, "Chuyên đề 1: Kanji: cách đọc"),
    ("drill", 2, "Chuyên đề 2: Kanji: chọn mặt chữ"),
    ("drill", 3, "Chuyên đề 3: Từ vựng theo ngữ cảnh"),
    ("drill", 4, "Chuyên đề 4: Diễn đạt tương đương"),
    ("drill", 5, "Chuyên đề 5: Cách dùng từ"),
    ("mock", 1, "Đề mô phỏng 1 (rút gọn)"),
    ("drill", 6, "Chuyên đề 6: Chọn cấu trúc ngữ pháp"),
    ("drill", 7, "Chuyên đề 7: Sắp xếp câu ★"),
    ("drill", 8, "Chuyên đề 8: Ngữ pháp đoạn văn"),
    ("mock", 2, "Đề mô phỏng 2 (rút gọn)"),
    ("drill", 9, "Chuyên đề 9: Đọc đoạn ngắn"),
    ("drill", 10, "Chuyên đề 10: Đọc đoạn trung bình"),
    ("drill", 11, "Chuyên đề 11: Tìm kiếm thông tin"),
    ("mock", 3, "Đề mô phỏng 3 (rút gọn)"),
    ("drill", 12, "Chuyên đề 12: Nghe: xác định nhiệm vụ"),
    ("drill", 13, "Chuyên đề 13: Nghe: thông tin cụ thể"),
    ("drill", 14, "Chuyên đề 14: Nghe: lời nói phù hợp"),
    ("drill", 15, "Chuyên đề 15: Nghe: phản xạ nhanh"),
    ("mock", 4, "Đề mô phỏng 4 (rút gọn)"),
    ("mock", 5, "Đề mô phỏng 5 (rút gọn)"),
    ("self_report", 1, "Đề chính thức 1 (tài liệu ngoài)"),
    ("repair", 1, "Khắc phục điểm yếu"),
    ("mock", 6, "Đề mô phỏng 6 (rút gọn)"),
    ("mock", 7, "Đề mô phỏng 7 (rút gọn)"),
    ("self_report", 2, "Đề chính thức 2 (tài liệu ngoài)"),
    ("mock", 8, "Đề mô phỏng 8 (rút gọn)"),
    ("final", 1, "Kiểm định cuối khóa"),
]

STATION_SPECS: list[dict[str, Any]] = [
    {
        "order": 1,
        "slug": "n4-s01",
        "title_vi": "Nền N5 - Tuần 1: Chữ viết, câu danh từ & động từ cơ bản",
        "summary_vi": "Ngày 1-7: Bài 01-05, kiểm tra Tuần 1 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "Nền N5 trong khóa N4",
        "day_start": 1,
        "day_end": 7,
        "gate_test_slug": "n4-t-w01",
        "gate_type": "pass_quiz",
    },
    {
        "order": 2,
        "slug": "n4-s02",
        "title_vi": "Nền N5 - Tuần 2: Tính từ, tồn tại, lượng từ & mong muốn",
        "summary_vi": "Ngày 8-14: Bài 06-10, kiểm tra Tuần 2 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "Nền N5 trong khóa N4",
        "day_start": 8,
        "day_end": 14,
        "gate_test_slug": "n4-t-w02",
        "gate_type": "pass_quiz",
    },
    {
        "order": 3,
        "slug": "n4-s03",
        "title_vi": "Nền N5 - Tuần 3: Các thể て / ない / từ điển / た & chốt N5",
        "summary_vi": "Ngày 15-21: Bài 11-15, kiểm tra tích lũy N5 (71 câu) và ôn giãn cách.",
        "phase_label": "Nền N5 trong khóa N4",
        "day_start": 15,
        "day_end": 21,
        "gate_test_slug": "n4-t-cum-d20",
        "gate_type": "pass_quiz",
    },
    {
        "order": 4,
        "slug": "n4-s04",
        "title_vi": "N4 - Tuần 4: Hoàn cảnh, khả năng, tự/tha động từ & chuẩn bị",
        "summary_vi": "Ngày 22-28: Bài 16-20, kiểm tra Tuần 4 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "N4 trọng tâm",
        "day_start": 22,
        "day_end": 28,
        "gate_test_slug": "n4-t-w04",
        "gate_type": "pass_quiz",
    },
    {
        "order": 5,
        "slug": "n4-s05",
        "title_vi": "N4 - Tuần 5: Ý chí, lời khuyên, mệnh lệnh & điều kiện ~と",
        "summary_vi": "Ngày 29-35: Bài 21-25, kiểm tra Tuần 5 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "N4 trọng tâm",
        "day_start": 29,
        "day_end": 35,
        "gate_test_slug": "n4-t-w05",
        "gate_type": "pass_quiz",
    },
    {
        "order": 6,
        "slug": "n4-s06",
        "title_vi": "N4 - Tuần 6: Điều kiện ~たら/~ば/~なら, mục đích & bị động",
        "summary_vi": "Ngày 36-42: Bài 26-30, kiểm tra Tuần 6 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "N4 trọng tâm",
        "day_start": 36,
        "day_end": 42,
        "gate_test_slug": "n4-t-w06",
        "gate_type": "pass_quiz",
    },
    {
        "order": 7,
        "slug": "n4-s07",
        "title_vi": "N4 - Tuần 7: Mệnh đề dài, câu hỏi gián tiếp, cho nhận & phỏng đoán",
        "summary_vi": "Ngày 43-49: Bài 31-35, kiểm tra Tuần 7 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "N4 trọng tâm",
        "day_start": 43,
        "day_end": 49,
        "gate_test_slug": "n4-t-w07",
        "gate_type": "pass_quiz",
    },
    {
        "order": 8,
        "slug": "n4-s08",
        "title_vi": "N4 - Tuần 8: Trích nguồn, mức độ, thời hạn & thể sai khiến",
        "summary_vi": "Ngày 50-56: Bài 36-40, kiểm tra Tuần 8 (cổng mở chặng) và ôn giãn cách.",
        "phase_label": "N4 trọng tâm",
        "day_start": 50,
        "day_end": 56,
        "gate_test_slug": "n4-t-w08",
        "gate_type": "pass_quiz",
    },
    {
        "order": 9,
        "slug": "n4-s09",
        "title_vi": "N4 - Tuần 9: Kính ngữ, ngữ pháp đoạn văn & tổng hợp N4",
        "summary_vi": "Ngày 57-63: Bài 41-45, kiểm tra tích lũy toàn khóa (71 câu) và ôn giãn cách.",
        "phase_label": "N4 trọng tâm",
        "day_start": 57,
        "day_end": 63,
        "gate_test_slug": "n4-t-cum-d62",
        "gate_type": "pass_quiz",
    },
    {
        "order": 10,
        "slug": "n4-s10",
        "title_vi": "Chuyên đề Từ vựng, Kanji, Ngữ pháp & Đọc hiểu",
        "summary_vi": "Ngày 64-77: Luyện 11 dạng đề đọc/ngôn ngữ và Đề mô phỏng 1-3.",
        "phase_label": "Luyện dạng đề & tổng hợp",
        "day_start": 64,
        "day_end": 77,
        "gate_test_slug": "n4-t-mock-03",
        "gate_type": "complete_mock",
    },
    {
        "order": 11,
        "slug": "n4-s11",
        "title_vi": "Chuyên đề Nghe, Đề tổng hợp & Kiểm định cuối khóa",
        "summary_vi": "Ngày 78-90: Luyện 4 dạng nghe, Đề mô phỏng 4-8, tự nhập 2 đề chính thức và Ngày 90 hoàn thành khóa.",
        "phase_label": "Luyện dạng đề & tổng hợp",
        "day_start": 78,
        "day_end": 90,
        "gate_test_slug": "n4-t-final",
        "gate_type": "complete_course",
    },
]

_KAKASI = pykakasi.kakasi()


def normalize_text(value: str) -> str:
    """Normalize Unicode to NFC and collapse horizontal whitespace while preserving newlines."""
    text = unicodedata.normalize("NFC", value or "")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [WHITESPACE_RE.sub(" ", line).strip() for line in text.split("\n")]
    joined = "\n".join(lines).strip()
    return MULTI_NEWLINE_RE.sub("\n\n", joined)


def sanitize_html(raw_html: str) -> str:
    """Sanitize HTML fragments using nh3 with strict tag allowlist and no attributes/scripts."""
    cleaned = nh3.clean(
        raw_html or "",
        tags=ALLOWED_HTML_TAGS,
        attributes={},
        clean_content_tags={"script", "style", "iframe"},
        strip_comments=True,
    )
    return normalize_text(cleaned)


def compute_content_hash(payload: Any) -> str:
    """Return deterministic SHA-256 hex digest of normalized JSON payload."""
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def compute_anki_guid(word: str, reading: str) -> str:
    """Return stable deterministic anki_guid hashed from NFC (word, reading)."""
    key = f"{normalize_text(word)}|{normalize_text(reading)}"
    digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:16]
    return f"n4-v-{digest}"


def build_draft_furigana(sentence_ja: str) -> dict[str, Any]:
    """Generate unreviewed draft furigana tokens via pykakasi for Japanese example sentences."""
    norm = normalize_text(sentence_ja)
    tokens: list[dict[str, str]] = []
    for tok in _KAKASI.convert(norm):
        surface = normalize_text(str(tok.get("orig", "")))
        reading = normalize_text(str(tok.get("hira", "")))
        if not surface:
            continue
        tokens.append({"surface": surface, "reading": reading})
    return {"tokens": tokens, "reviewed": False}


def _make_option_id(slug_prefix: str, value: str, index: int) -> str:
    digest = hashlib.sha256(f"{slug_prefix}|{index}|{value}".encode()).hexdigest()[:10]
    return f"opt_{digest}"


def _build_shuffled_choices(
    slug: str, raw_options: list[str]
) -> tuple[list[dict[str, str]], str, str]:
    """Assign deterministic IDs and sort by ID so correct answer is NOT fixed at index 0."""
    choices: list[dict[str, str]] = []
    correct_value = normalize_text(raw_options[0])
    correct_id = ""
    for idx, opt_raw in enumerate(raw_options):
        val = normalize_text(opt_raw)
        oid = _make_option_id(slug, val, idx)
        if idx == 0:
            correct_id = oid
        choices.append({"id": oid, "text": val})
    choices.sort(key=lambda c: c["id"])
    return choices, correct_id, correct_value


def _extract_kanji_chars(text: str) -> list[str]:
    seen: list[str] = []
    for ch in text:
        if KANJI_RE.match(ch) and ch not in seen:
            seen.append(ch)
    return seen


def _sense_tokens(meaning: str) -> set[str]:
    norm = normalize_text(meaning).lower()
    return {t.strip() for t in SENSE_SPLIT_RE.split(norm) if t.strip()}


def _is_meaning_missing_old_sense(old_meaning: str, new_meaning: str) -> bool:
    """Flag words where curriculum meaning drops a distinct sense from catalog/existing DB."""
    old_clauses = [p.strip().lower() for p in re.split(r"[,;]", normalize_text(old_meaning)) if p.strip()]
    new_norm = normalize_text(new_meaning).lower()
    if len(old_clauses) <= 1:
        return False
    # If any distinct clause's primary words are completely absent from the new meaning, flag for review.
    new_words = set(re.findall(r"[^\W\d_]+", new_norm))
    for clause in old_clauses:
        clause_words = [w for w in re.findall(r"[^\W\d_]+", clause) if len(w) >= 2]
        if clause_words and not any(w in new_words for w in clause_words):
            return True
    return False


@dataclass
class ParsedVocabRow:
    word: str
    reading: str
    meaning_vi: str
    group: str
    anki_guid: str
    lesson_number: int | None
    is_extra: bool
    is_review_word: bool = False
    topic_group: str | None = None
    deck: str = ""
    tags: list[str] = field(default_factory=list)


@dataclass
class IngestReport:
    source_dir: str
    html_file: str
    vocab_file: str
    dry_run: bool
    publish: bool
    kanjidic2_used: bool
    counts: dict[str, int] = field(default_factory=dict)
    exercises_by_type: dict[str, int] = field(default_factory=dict)
    exercises_by_jlpt_kind: dict[int, int] = field(default_factory=dict)
    lesson_kinds: dict[str, int] = field(default_factory=dict)
    test_kinds: dict[str, int] = field(default_factory=dict)
    upsert_stats: dict[str, dict[str, int]] = field(default_factory=dict)
    validation_errors: list[str] = field(default_factory=list)
    issues_summary: dict[str, int] = field(default_factory=dict)
    missing_sense_vocab: list[dict[str, str]] = field(default_factory=list)
    kanji_coverage: dict[str, int] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _locate_source_files(source_dir: Path) -> tuple[Path, Path]:
    if not source_dir.exists() or not source_dir.is_dir():
        raise FileNotFoundError(f"Thư mục nguồn không tồn tại: {source_dir}")

    html_candidate = source_dir / "curriculum.html"
    if not html_candidate.exists():
        html_files = sorted(source_dir.glob("*.html"))
        if not html_files:
            raise FileNotFoundError(f"Không tìm thấy tệp giáo trình HTML trong {source_dir}")
        html_candidate = html_files[0]

    vocab_candidate = source_dir / "vocab.txt"
    if not vocab_candidate.exists():
        vocab_files = sorted(
            [*source_dir.glob("*.tsv"), *source_dir.glob("*.txt"), *source_dir.glob("*.csv")]
        )
        vocab_files = [p for p in vocab_files if p.name.lower() != "readme.md"]
        if not vocab_files:
            raise FileNotFoundError(f"Không tìm thấy tệp từ vựng Anki trong {source_dir}")
        vocab_candidate = vocab_files[0]

    return html_candidate, vocab_candidate


def _parse_book_data(html_path: Path) -> tuple[dict[str, Any], list[str]]:
    raw = html_path.read_text(encoding="utf-8")
    soup = BeautifulSoup(raw, "lxml")

    missing_assets: list[str] = []
    for media in soup.find_all(["img", "audio", "source"]):
        src = str(media.get("src", "") or "").strip()
        if src and not src.startswith(("http://", "https://", "data:")):
            asset_path = (html_path.parent / src).resolve()
            if not asset_path.exists():
                missing_assets.append(src)

    script_tag = soup.find("script", id="book-data")
    if script_tag is None or not (script_tag.string or script_tag.get_text()):
        raise ValueError(f"Không tìm thấy <script id='book-data'> trong {html_path.name}")
    data = json.loads(script_tag.string or script_tag.get_text())
    return data, missing_assets


def _parse_vocab_tsv(
    vocab_path: Path, book_data: dict[str, Any]
) -> tuple[list[ParsedVocabRow], list[str]]:
    errors: list[str] = []
    raw_lines = vocab_path.read_text(encoding="utf-8-sig").splitlines()

    # Map extra topics & review flags from book_data
    extra_topic_by_pair: dict[tuple[str, str], str] = {}
    for ex_group in book_data.get("extra", []):
        topic = normalize_text(str(ex_group.get("title", "")))
        for w in ex_group.get("words", []):
            pair = (normalize_text(str(w.get("j", ""))), normalize_text(str(w.get("r", ""))))
            if pair not in extra_topic_by_pair:
                extra_topic_by_pair[pair] = topic

    lex_by_pair: dict[tuple[str, str], dict[str, Any]] = {}
    for item in book_data.get("lex", []):
        pair = (normalize_text(str(item.get("j", ""))), normalize_text(str(item.get("r", ""))))
        lex_by_pair[pair] = item

    rows: list[ParsedVocabRow] = []
    seen_pairs: set[tuple[str, str]] = set()
    header_checked = False

    for line_no, raw_line in enumerate(raw_lines, start=1):
        if not raw_line.strip() or raw_line.lstrip().startswith("#"):
            continue
        cols = [normalize_text(c) for c in raw_line.split("\t")]
        if not header_checked:
            header_checked = True
            if cols and cols[0].lower() in {"tiếng nhật", "word", "front", "japanese"}:
                continue

        if len(cols) < 3:
            errors.append(f"Vocab dòng {line_no}: thiếu cột ({len(cols)} cột)")
            continue

        word = cols[0]
        reading = cols[1]
        meaning_vi = cols[2]
        group = cols[3] if len(cols) >= 4 else ""
        explicit_guid = cols[4] if len(cols) >= 5 and cols[4] else ""

        if not word:
            errors.append(f"Vocab dòng {line_no}: thiếu từ tiếng Nhật")
            continue
        if not reading:
            errors.append(f"Vocab dòng {line_no} ({word}): thiếu cách đọc")
        if not meaning_vi:
            errors.append(f"Vocab dòng {line_no} ({word}): thiếu nghĩa tiếng Việt")

        pair = (word, reading)
        if pair in seen_pairs:
            errors.append(f"Vocab dòng {line_no}: trùng cặp (word, reading) {pair}")
            continue
        seen_pairs.add(pair)

        lesson_num: int | None = None
        is_extra = False
        match = re.match(r"^Bai_(\d+)$", group)
        if match:
            lesson_num = int(match.group(1))
        elif group == "Mo_rong":
            is_extra = True
        elif pair in lex_by_pair:
            lex_lesson = lex_by_pair[pair].get("lesson")
            if isinstance(lex_lesson, int) and lex_lesson > 0:
                lesson_num = lex_lesson
            else:
                is_extra = True

        if lesson_num is None and not is_extra:
            errors.append(f"Vocab dòng {line_no} ({word}): không thuộc bài học nào (group={group!r})")

        rows.append(
            ParsedVocabRow(
                word=word,
                reading=reading,
                meaning_vi=meaning_vi,
                group=group,
                anki_guid=explicit_guid or compute_anki_guid(word, reading),
                lesson_number=lesson_num,
                is_extra=is_extra,
                topic_group=extra_topic_by_pair.get(pair),
                tags=[group] if group else [],
            )
        )

    return rows, errors


def _parse_kanjidic2(path: Path) -> dict[str, dict[str, Any]]:
    """Parse optional local KANJIDIC2 XML/XML.GZ for onyomi, kunyomi, and vietnam readings."""
    opener = gzip.open if path.suffix == ".gz" else open
    parsed: dict[str, dict[str, Any]] = {}
    with opener(path, "rb") as fh:
        for _event, elem in ET.iterparse(fh, events=("end",)):  # noqa: S314
            if elem.tag != "character":
                continue
            lit_el = elem.find("literal")
            if lit_el is not None and lit_el.text:
                literal = normalize_text(lit_el.text)
                onyomi: list[str] = []
                kunyomi: list[str] = []
                vietnam: list[str] = []
                for reading_el in elem.findall("./reading_meaning/rmgroup/reading"):
                    r_type = reading_el.get("r_type", "")
                    txt = normalize_text(reading_el.text or "")
                    if not txt:
                        continue
                    if r_type == "ja_on":
                        onyomi.append(txt)
                    elif r_type == "ja_kun":
                        kunyomi.append(txt)
                    elif r_type == "vietnam":
                        vietnam.append(txt.upper())
                parsed[literal] = {
                    "onyomi": onyomi,
                    "kunyomi": kunyomi,
                    "han_viet": vietnam,
                }
            elem.clear()
    return parsed


def _station_for_day(day_number: int) -> dict[str, Any]:
    for spec in STATION_SPECS:
        if spec["day_start"] <= day_number <= spec["day_end"]:
            return spec
    raise ValueError(f"Day {day_number} out of 1..90 range")


def _skill_for_jlpt_kind(jlpt_kind: int) -> str:
    if jlpt_kind in {0, 1, 2, 3, 4, 5}:
        return "vocab" if jlpt_kind not in {1, 2} else "kanji"
    if jlpt_kind in {6, 7, 8}:
        return "grammar"
    if jlpt_kind in {9, 10, 11}:
        return "reading"
    return "listening"


def _build_lesson_day_schedule() -> list[dict[str, Any]]:
    days: list[dict[str, Any]] = []
    for idx in range(90):
        day = idx + 1
        if day <= 63:
            week = idx // 7 + 1
            pos = idx % 7
            if pos < 5:
                src_lesson_num = (week - 1) * 5 + pos + 1
                days.append(
                    {
                        "day_number": day,
                        "kind": "learn",
                        "is_optional": False,
                        "source_lesson_number": src_lesson_num,
                        "week": week,
                    }
                )
            elif pos == 5:
                is_cum = week in (3, 9)
                test_slug = f"n4-t-cum-d{day}" if is_cum else f"n4-t-w{week:02d}"
                days.append(
                    {
                        "day_number": day,
                        "kind": "cumulative_quiz" if is_cum else "weekly_quiz",
                        "is_optional": False,
                        "source_lesson_number": None,
                        "week": week,
                        "linked_test_slug": test_slug,
                    }
                )
            else:
                days.append(
                    {
                        "day_number": day,
                        "kind": "spaced",
                        "is_optional": True,
                        "source_lesson_number": None,
                        "week": week,
                    }
                )
        else:
            kind, num, title = DAYS_64_TO_90[day - 64]
            linked_test = (
                f"n4-t-mock-{num:02d}"
                if kind == "mock"
                else ("n4-t-final" if kind == "final" else None)
            )
            days.append(
                {
                    "day_number": day,
                    "kind": kind,
                    "is_optional": kind == "self_report",
                    "source_lesson_number": None,
                    "sub_number": num,
                    "title_override": title,
                    "linked_test_slug": linked_test,
                }
            )
    return days


def _upsert_by_key(
    db: Session,
    model: Any,
    lookup: dict[str, Any],
    values: dict[str, Any],
    bucket: dict[str, int],
    *,
    hash_field: str = "content_hash",
) -> Any:
    stmt = select(model).filter_by(**lookup)
    existing = db.execute(stmt).scalar_one_or_none()
    if existing is None:
        obj = model(**lookup, **values)
        db.add(obj)
        db.flush()
        bucket["created"] += 1
        return obj

    new_hash = values.get(hash_field)
    old_hash = getattr(existing, hash_field, None)
    if new_hash and old_hash == new_hash:
        changed = False
        for k, v in values.items():
            if k != hash_field and getattr(existing, k) != v:
                setattr(existing, k, v)
                changed = True
        if changed:
            bucket["updated"] += 1
        else:
            bucket["unchanged"] += 1
        return existing

    for k, v in values.items():
        setattr(existing, k, v)
    bucket["updated"] += 1
    return existing


def run_n4_ingest(
    *,
    source_dir: Path,
    db: Session | None = None,
    dry_run: bool = True,
    publish: bool = False,
    kanjidic2_path: Path | None = None,
    settings: Settings | None = None,
) -> IngestReport:
    """Parse, validate, audit, and optionally upsert N4 90-day course & 1,588 Anki vocab."""
    cfg = settings or get_settings()
    html_path, vocab_path = _locate_source_files(source_dir)
    book_data, missing_assets = _parse_book_data(html_path)
    vocab_rows, vocab_errors = _parse_vocab_tsv(vocab_path, book_data)

    kanjidic2_map = _parse_kanjidic2(kanjidic2_path) if kanjidic2_path else {}
    kanji_catalog_map = {item["literal"]: item for item in KANJI_CATALOG}
    words_catalog_map = {
        (normalize_text(w["lemma"]), normalize_text(w["reading"])): w for w in WORDS_CATALOG
    }

    report = IngestReport(
        source_dir=str(source_dir),
        html_file=html_path.name,
        vocab_file=vocab_path.name,
        dry_run=dry_run,
        publish=publish,
        kanjidic2_used=bool(kanjidic2_path),
    )
    report.validation_errors.extend(vocab_errors)
    for asset in missing_assets:
        report.validation_errors.append(f"Thiếu file tài nguyên cục bộ: {asset}")

    # Build extraPool slice matching JS extraFor(id)
    extra_rows_all = [r for r in vocab_rows if r.is_extra]
    extra_by_pair = {(r.word, r.reading): r for r in extra_rows_all}
    extra_pool_ordered: list[ParsedVocabRow] = []
    for ex_group in book_data.get("extra", []):
        for w in ex_group.get("words", []):
            if not w.get("new"):
                continue
            pair = (normalize_text(str(w.get("j", ""))), normalize_text(str(w.get("r", ""))))
            if pair in extra_by_pair:
                extra_pool_ordered.append(extra_by_pair[pair])

    extra_for_lesson: dict[int, list[ParsedVocabRow]] = {}
    total_ep = len(extra_pool_ordered)
    for lid in range(1, 46):
        start_i = (lid - 1) * total_ep // 45
        end_i = lid * total_ep // 45
        extra_for_lesson[lid] = extra_pool_ordered[start_i:end_i]

    lessons_raw: list[dict[str, Any]] = book_data.get("lessons", [])
    lesson_by_num = {int(lesson_item["id"]): lesson_item for lesson_item in lessons_raw}
    schedule = _build_lesson_day_schedule()

    # Build Kanji records (480)
    kanji_records: list[dict[str, Any]] = []
    kanji_covered_catalog = 0
    kanji_covered_kdic2 = 0
    kanji_uncovered = 0

    for k_item in book_data.get("kanji", []):
        lit = normalize_text(str(k_item.get("k", "")))
        is_core = bool(k_item.get("core", True))
        examples = [
            {
                "word": normalize_text(str(ex.get("j", ""))),
                "reading": normalize_text(str(ex.get("r", ""))),
                "meaning_vi": normalize_text(str(ex.get("v", ""))),
            }
            for ex in k_item.get("examples", [])
        ]
        if lit in kanji_catalog_map:
            cat = kanji_catalog_map[lit]
            onyomi = list(cat["onyomi"])
            kunyomi = list(cat["kunyomi"])
            han_viet = list(cat["han_viet"])
            meaning_vi: str | None = normalize_text(cat["meaning_vi"])
            source = "kanji_catalog"
            reviewed = True
            kanji_covered_catalog += 1
        elif lit in kanjidic2_map:
            kd = kanjidic2_map[lit]
            onyomi = list(kd["onyomi"])
            kunyomi = list(kd["kunyomi"])
            han_viet = list(kd["han_viet"])
            meaning_vi = None
            source = "kanjidic2"
            reviewed = False
            kanji_covered_kdic2 += 1
        else:
            onyomi = []
            kunyomi = []
            han_viet = []
            meaning_vi = None
            source = COURSE_SOURCE
            reviewed = False
            kanji_uncovered += 1

        payload = {
            "literal": lit,
            "is_core": is_core,
            "onyomi": onyomi,
            "kunyomi": kunyomi,
            "han_viet": han_viet,
            "meaning_vi": meaning_vi,
            "examples": examples,
            "source": source,
            "reviewed": reviewed,
        }
        payload["content_hash"] = compute_content_hash(payload)
        kanji_records.append(payload)

    report.kanji_coverage = {
        "total": len(kanji_records),
        "covered_catalog": kanji_covered_catalog,
        "covered_kanjidic2": kanji_covered_kdic2,
        "missing_metadata": kanji_uncovered,
    }

    # Build Grammar records (138) + Exercises (297 static)
    grammar_records: list[dict[str, Any]] = []
    exercise_records: list[dict[str, Any]] = []
    lesson_blocks_by_day: dict[int, list[dict[str, Any]]] = {}

    def _register_static_exercise(
        *,
        raw_id: str,
        lesson_day: int | None,
        source_lesson_num: int | None,
        order: int,
        jlpt_kind: int,
        prompt: str,
        raw_options: list[str],
        why: str,
        body_text: str | None = None,
        audio_transcript: str | None = None,
        translation_vi: str | None = None,
        sequence: str | None = None,
        audio_options: bool = False,
        extra_tags: list[str] | None = None,
    ) -> dict[str, Any]:
        slug = f"n4-ex-{raw_id}"
        norm_prompt = normalize_text(prompt)
        norm_opts = [normalize_text(o) for o in raw_options]
        norm_why = normalize_text(why)

        if not norm_prompt:
            report.validation_errors.append(f"Bài tập {slug}: thiếu đề bài (prompt)")
        if not norm_opts or not norm_opts[0]:
            report.validation_errors.append(f"Bài tập {slug}: thiếu đáp án đúng")
        if len(set(norm_opts)) != len(norm_opts):
            report.validation_errors.append(f"Bài tập {slug}: lựa chọn bị trùng")

        choices, correct_id, correct_val = _build_shuffled_choices(slug, norm_opts)
        if not any(c["id"] == correct_id and c["text"] == correct_val for c in choices):
            report.validation_errors.append(f"Bài tập {slug}: đáp án không nằm trong options")

        if jlpt_kind == 7:
            ex_type = "order"
            options_json: dict[str, Any] = {
                "pieces": choices,
                "star_position": 3,
            }
            answer_json: dict[str, Any] = {
                "answer_id": correct_id,
                "value": correct_val,
                "sequence": normalize_text(sequence or ""),
            }
        elif jlpt_kind in {12, 13, 14, 15}:
            ex_type = "listening"
            options_json = {"choices": choices, "audio_options": audio_options}
            answer_json = {"answer_id": correct_id, "value": correct_val}
        else:
            ex_type = "mcq"
            options_json = {"choices": choices}
            answer_json = {"answer_id": correct_id, "value": correct_val}

        tags = [f"jlpt:type{jlpt_kind}", f"skill:{_skill_for_jlpt_kind(jlpt_kind)}"]
        if source_lesson_num is not None:
            tags.append(f"lesson:{source_lesson_num:02d}")
        if extra_tags:
            tags.extend(extra_tags)
        for ch in _extract_kanji_chars(norm_prompt + "".join(norm_opts)):
            tag = f"kanji:{ch}"
            if tag not in tags:
                tags.append(tag)

        is_listening = jlpt_kind in {12, 13, 14, 15}
        rec: dict[str, Any] = {
            "slug": slug,
            "lesson_day": lesson_day,
            "order": order,
            "type": ex_type,
            "jlpt_kind": jlpt_kind,
            "prompt": norm_prompt,
            "body_text": normalize_text(body_text) if body_text else None,
            "audio_transcript": normalize_text(audio_transcript) if audio_transcript else None,
            "audio_url": None,
            "audio_mode": "tts" if is_listening else None,
            "options": options_json,
            "answer": answer_json,
            "explanation_vi": norm_why,
            "translation_vi": normalize_text(translation_vi) if translation_vi else None,
            "tags": tags,
            "difficulty": "N5" if (source_lesson_num or 99) <= 15 else "N4",
            "reviewed": True,
        }
        rec["content_hash"] = compute_content_hash(rec)
        exercise_records.append(rec)
        return rec

    # Process the 45 learn lessons
    for day_entry in schedule:
        day_num = int(day_entry["day_number"])
        kind = str(day_entry["kind"])
        blocks: list[dict[str, Any]] = []

        if kind == "learn":
            lid = int(day_entry["source_lesson_number"])
            raw_l = lesson_by_num[lid]
            order_idx = 1

            # Intro / objective block
            intro_html = sanitize_html(
                f"<p><strong>Mục tiêu:</strong> {raw_l.get('objective', '')}</p>"
                f"<p>{raw_l.get('note', '')}</p>"
            )
            blocks.append(
                {
                    "order": order_idx,
                    "type": "explanation",
                    "title_vi": normalize_text(raw_l["title"]),
                    "body_md": normalize_text(f"{raw_l.get('objective', '')}\n\n{raw_l.get('note', '')}"),
                    "body_html_sanitized": intro_html,
                    "audio_url": None,
                    "audio_mode": None,
                    "data": {"source_lesson": lid, "kanji_list": raw_l.get("kanji", [])},
                }
            )
            order_idx += 1

            # Grammar points + blocks + grammar quiz exercises
            ex_order = 1
            for g_idx, g in enumerate(raw_l.get("grammar", []), start=1):
                g_slug = f"n4-gp-{lid:02d}-{g_idx:02d}"
                ex_ja = normalize_text(str(g.get("example", "")))
                ex_vi = normalize_text(str(g.get("vi", "")))
                furi = build_draft_furigana(ex_ja)
                if not furi["tokens"]:
                    report.validation_errors.append(f"Ngữ pháp {g_slug}: furigana nháp rỗng")

                g_payload = {
                    "id": g_slug,
                    "slug": g_slug,
                    "level": "N5" if lid <= 15 else "N4",
                    "level_basis": "author-n4-90d",
                    "tags": [f"lesson:{lid:02d}", "n4-90d"],
                    "source": COURSE_SOURCE,
                    "source_url": "",
                    "license": COURSE_LICENSE,
                    "attribution": "Giáo trình tự biên soạn JLPT N4 90 ngày",
                    "created_by": "human",
                    "review_status": "draft",
                    "pattern": normalize_text(str(g["name"])),
                    "formula": normalize_text(str(g.get("formula", ""))),
                    "connection_rules": normalize_text(str(g.get("formula", ""))),
                    "meaning_vi": normalize_text(str(g.get("explain", ""))),
                    "nuance_vi": normalize_text(str(g.get("explain", ""))),
                    "common_mistakes_vi": "",
                    "example_ja": ex_ja,
                    "example_vi": ex_vi,
                    "example_furigana_json": furi,
                    "similar_contrasts": [],
                    "lesson_number": lid,
                    "order": g_idx,
                }
                g_payload["content_hash"] = compute_content_hash(g_payload)
                grammar_records.append(g_payload)

                blocks.append(
                    {
                        "order": order_idx,
                        "type": "grammar",
                        "title_vi": g_payload["pattern"],
                        "body_md": f"{g_payload['formula']}\n\n{g_payload['meaning_vi']}",
                        "body_html_sanitized": sanitize_html(
                            f"<p><strong>{g_payload['formula']}</strong></p>"
                            f"<p>{g_payload['meaning_vi']}</p>"
                            f"<p><em>{ex_ja}</em> — {ex_vi}</p>"
                        ),
                        "audio_url": None,
                        "audio_mode": None,
                        "data": {
                            "grammar_slug": g_slug,
                            "formula": g_payload["formula"],
                            "example_ja": ex_ja,
                            "example_vi": ex_vi,
                            "example_furigana": furi,
                        },
                    }
                )
                order_idx += 1

                quiz = g["quiz"]
                _register_static_exercise(
                    raw_id=str(quiz["id"]),
                    lesson_day=day_num,
                    source_lesson_num=lid,
                    order=ex_order,
                    jlpt_kind=int(quiz.get("type", 6)),
                    prompt=str(quiz["prompt"]),
                    raw_options=list(quiz["options"]),
                    why=str(quiz.get("why", "")),
                    extra_tags=[f"grammar:{g_slug}"],
                )
                ex_order += 1

            # Reading block + exercise
            rd = raw_l["reading"]
            blocks.append(
                {
                    "order": order_idx,
                    "type": "reading",
                    "title_vi": f"Đọc hiểu Bài {lid:02d}",
                    "body_md": normalize_text(str(rd.get("body", ""))),
                    "body_html_sanitized": sanitize_html(f"<p>{rd.get('body', '')}</p>"),
                    "audio_url": None,
                    "audio_mode": None,
                    "data": {"translation_vi": normalize_text(str(rd.get("vi", "")))},
                }
            )
            order_idx += 1
            rq = rd["quiz"]
            _register_static_exercise(
                raw_id=str(rq["id"]),
                lesson_day=day_num,
                source_lesson_num=lid,
                order=ex_order,
                jlpt_kind=int(rq.get("type", 9)),
                prompt=str(rq["prompt"]),
                raw_options=list(rq["options"]),
                why=str(rq.get("why", "")),
                body_text=str(rq.get("body") or rd.get("body") or ""),
                translation_vi=str(rq.get("vi") or rd.get("vi") or ""),
            )
            ex_order += 1

            # Listening block + exercise (explicit TTS note, audio_url=None)
            ls = raw_l["listening"]
            ls_body = normalize_text(str(ls.get("body", "")))
            blocks.append(
                {
                    "order": order_idx,
                    "type": "listening",
                    "title_vi": f"Nghe hiểu Bài {lid:02d}",
                    "body_md": ls_body,
                    "body_html_sanitized": sanitize_html(f"<p>{ls_body}</p>"),
                    "audio_url": None,
                    "audio_mode": "tts",
                    "data": {
                        "transcript_ja": ls_body,
                        "translation_vi": normalize_text(str(ls.get("vi", ""))),
                        "audio_notice_vi": (
                            "Bài nghe hiện dùng transcript và giọng đọc trình duyệt (Web Speech API ja-JP)."
                        ),
                    },
                }
            )
            lq = ls["quiz"]
            _register_static_exercise(
                raw_id=str(lq["id"]),
                lesson_day=day_num,
                source_lesson_num=lid,
                order=ex_order,
                jlpt_kind=int(lq.get("type", 13)),
                prompt=str(lq["prompt"]),
                raw_options=list(lq["options"]),
                why=str(lq.get("why", "")),
                audio_transcript=str(lq.get("audio") or ls_body),
                translation_vi=str(lq.get("vi") or ls.get("vi") or ""),
            )

        elif kind == "drill":
            t_num = int(day_entry["sub_number"])
            blocks.append(
                {
                    "order": 1,
                    "type": "tip",
                    "title_vi": str(day_entry["title_override"]),
                    "body_md": f"Chuyên đề luyện tập dạng {t_num}/15 JLPT N4.",
                    "body_html_sanitized": sanitize_html(
                        f"<p>Chuyên đề luyện tập <strong>Dạng {t_num}/15</strong> JLPT N4.</p>"
                    ),
                    "audio_url": None,
                    "audio_mode": "tts" if t_num >= 12 else None,
                    "data": {"jlpt_kind": t_num},
                }
            )
            for d_idx, item in enumerate(book_data.get("drills", {}).get(str(t_num), []), start=1):
                _register_static_exercise(
                    raw_id=str(item["id"]),
                    lesson_day=day_num,
                    source_lesson_num=None,
                    order=d_idx,
                    jlpt_kind=int(item.get("type", t_num)),
                    prompt=str(item["prompt"]),
                    raw_options=list(item["options"]),
                    why=str(item.get("why", "")),
                    body_text=str(item.get("body") or "") or None,
                    audio_transcript=str(item.get("audio") or "") or None,
                    translation_vi=str(item.get("vi") or "") or None,
                    sequence=str(item.get("sequence") or "") or None,
                    audio_options=bool(item.get("audioOptions", False)),
                )
        elif kind == "self_report":
            n_off = int(day_entry["sub_number"])
            blocks.append(
                {
                    "order": 1,
                    "type": "explanation",
                    "title_vi": str(day_entry["title_override"]),
                    "body_md": (
                        f"Làm bộ đề JLPT Official Practice Workbook (bộ {2012 if n_off == 1 else 2018}) "
                        "từ nguồn chính thức rồi tự nhập số câu đúng hoặc chọn Bỏ qua."
                    ),
                    "body_html_sanitized": sanitize_html(
                        "<p>Làm đề chính thức từ tài liệu ngoài rồi tự nhập điểm, hoặc bấm <strong>Bỏ qua</strong>.</p>"
                    ),
                    "audio_url": None,
                    "audio_mode": None,
                    "data": {"is_optional": True, "tag": "official"},
                }
            )
        elif kind == "spaced":
            week = int(day_entry["week"])
            blocks.append(
                {
                    "order": 1,
                    "type": "tip",
                    "title_vi": f"Ôn giãn cách Tuần {week}",
                    "body_md": f"Ôn tích lũy bài 1-{week * 5} trong 35 phút (khuyến khích, không chặn mở chặng sau).",
                    "body_html_sanitized": sanitize_html(
                        f"<p>Ôn tích lũy bài 1-{week * 5}. Bài này mang tính khuyến khích và không chặn mở chặng sau.</p>"
                    ),
                    "audio_url": None,
                    "audio_mode": None,
                    "data": {"week": week, "is_optional": True},
                }
            )
        elif kind == "repair":
            blocks.append(
                {
                    "order": 1,
                    "type": "tip",
                    "title_vi": "Khắc phục điểm yếu từ sổ lỗi",
                    "body_md": "Tập trung làm lại tối đa 30 câu đã từng trả lời sai.",
                    "body_html_sanitized": sanitize_html(
                        "<p>Tổng hợp và luyện lại các câu từng trả lời sai trong quá trình học.</p>"
                    ),
                    "audio_url": None,
                    "audio_mode": None,
                    "data": {"max_items": 30},
                }
            )
        elif kind == "final":
            blocks.append(
                {
                    "order": 1,
                    "type": "explanation",
                    "title_vi": "Kiểm định cuối khóa (Ngày 90)",
                    "body_md": "Hoàn thành kiểm định cuối khóa để đánh dấu tốt nghiệp lộ trình N4 90 ngày.",
                    "body_html_sanitized": sanitize_html(
                        "<p>Mốc hoàn thành khóa học N4 90 ngày. Hoàn tất bài kiểm định để tổng kết kết quả.</p>"
                    ),
                    "audio_url": None,
                    "audio_mode": None,
                    "data": {"completion_milestone": True},
                }
            )

        for blk in blocks:
            blk["content_hash"] = compute_content_hash(blk)
        lesson_blocks_by_day[day_num] = blocks

    # Build 18 Test records
    test_records: list[dict[str, Any]] = []
    for day_entry in schedule:
        day_num = int(day_entry["day_number"])
        kind = str(day_entry["kind"])
        st = _station_for_day(day_num)
        if kind in {"weekly_quiz", "cumulative_quiz"}:
            week = int(day_entry["week"])
            is_cum = kind == "cumulative_quiz"
            min_l = 1 if is_cum else (week - 1) * 5 + 1
            max_l = week * 5
            sections = [
                {"name": "vocab_recall", "jlpt_kind": 0, "count": 25 if is_cum else 15, "lesson_min": 1 if is_cum else min_l, "lesson_max": max_l},
                {"name": "kanji_reading", "jlpt_kind": 1, "count": 15 if is_cum else 10, "lesson_min": 1 if is_cum else min_l, "lesson_max": max_l},
                {"name": "grammar", "jlpt_kind": 6, "count": 25 if is_cum else 14, "lesson_min": 1 if is_cum else min_l, "lesson_max": max_l},
                {"name": "reading", "jlpt_kind": 9, "count": 3, "lesson_min": 1 if is_cum else min_l, "lesson_max": max_l},
                {"name": "listening", "jlpt_kind": 13, "count": 3, "lesson_min": 1 if is_cum else min_l, "lesson_max": max_l},
            ]
            t_slug = str(day_entry["linked_test_slug"])
            t_rec = {
                "slug": t_slug,
                "station_slug": st["slug"],
                "day_number": day_num,
                "title": (
                    f"Kiểm tra tích lũy {'N5 (Bài 01-15)' if week == 3 else 'toàn khóa (Bài 01-45)'}"
                    if is_cum
                    else f"Kiểm tra Tuần {week}"
                ),
                "kind": kind,
                "is_station_gate": True,
                "gate_mode": "score",
                "duration_minutes": 60,
                "pass_score": cfg.n4_station_pass_score_pct,
                "sections": sections,
            }
            t_rec["content_hash"] = compute_content_hash(t_rec)
            test_records.append(t_rec)
        elif kind == "mock":
            m_num = int(day_entry["sub_number"])
            t_slug = str(day_entry["linked_test_slug"])
            is_gate = m_num in {3, 8}
            sections = [
                {"name": "vocab_kanji", "jlpt_kind": 1, "count": 9, "lesson_min": 16, "lesson_max": 45},
                {"name": "vocab_orthography", "jlpt_kind": 2, "count": 6, "lesson_min": 16, "lesson_max": 45},
                {"name": "vocab_context", "jlpt_kind": 3, "count": 4},
                {"name": "vocab_paraphrase", "jlpt_kind": 4, "count": 3},
                {"name": "vocab_usage", "jlpt_kind": 5, "count": 3},
                {"name": "grammar_select", "jlpt_kind": 6, "count": 10, "lesson_min": 16, "lesson_max": 45},
                {"name": "grammar_order", "jlpt_kind": 7, "count": 3},
                {"name": "grammar_passage", "jlpt_kind": 8, "count": 3},
                {"name": "reading_short", "jlpt_kind": 9, "count": 2, "lesson_min": 16, "lesson_max": 45},
                {"name": "reading_medium", "jlpt_kind": 10, "count": 2},
                {"name": "reading_search", "jlpt_kind": 11, "count": 1},
                {"name": "listening_task", "jlpt_kind": 12, "count": 2},
                {"name": "listening_point", "jlpt_kind": 13, "count": 3, "lesson_min": 16, "lesson_max": 45},
                {"name": "listening_utterance", "jlpt_kind": 14, "count": 2},
                {"name": "listening_quick", "jlpt_kind": 15, "count": 2},
            ]
            t_rec = {
                "slug": t_slug,
                "station_slug": st["slug"],
                "day_number": day_num,
                "title": f"Đề mô phỏng {m_num} (rút gọn)",
                "kind": "mock",
                "is_station_gate": is_gate,
                "gate_mode": "complete" if is_gate else "none",
                "duration_minutes": 65,
                "pass_score": cfg.n4_station_pass_score_pct,
                "sections": sections,
            }
            t_rec["content_hash"] = compute_content_hash(t_rec)
            test_records.append(t_rec)
        elif kind == "final":
            t_rec = {
                "slug": "n4-t-final",
                "station_slug": st["slug"],
                "day_number": 90,
                "title": "Kiểm định cuối khóa JLPT N4",
                "kind": "final",
                "is_station_gate": True,
                "gate_mode": "complete",
                "duration_minutes": 60,
                "pass_score": cfg.n4_station_pass_score_pct,
                "sections": [
                    {"name": "vocab_kanji", "jlpt_kind": 1, "count": 6, "lesson_min": 16, "lesson_max": 45},
                    {"name": "grammar_select", "jlpt_kind": 6, "count": 10, "lesson_min": 16, "lesson_max": 45},
                    {"name": "reading_short", "jlpt_kind": 9, "count": 2, "lesson_min": 16, "lesson_max": 45},
                    {"name": "listening_point", "jlpt_kind": 13, "count": 2, "lesson_min": 16, "lesson_max": 45},
                ],
            }
            t_rec["content_hash"] = compute_content_hash(t_rec)
            test_records.append(t_rec)

    # Audit & Build Content Issues
    issues_to_record: list[dict[str, Any]] = []
    kind_counts = Counter(ex["jlpt_kind"] for ex in exercise_records)
    for k, per_mock in LOW_BANK_MOCK_SLOTS.items():
        cur_cnt = kind_counts.get(k, 0)
        rec_cnt = per_mock * 8
        issues_to_record.append(
            {
                "issue_key": f"n4:low-bank:type-{k}",
                "issue_type": "low_question_bank",
                "severity": "warning",
                "location": f"exercises.jlpt_kind={k} ({JLPT_KIND_NAMES[k]})",
                "message_vi": (
                    f"Dạng {k} ({JLPT_KIND_NAMES[k]}) hiện chỉ có {cur_cnt} câu soạn tĩnh; "
                    f"mỗi đề mock lấy {per_mock} câu nên cần tối thiểu {rec_cnt} câu để 8 đề không lặp lại "
                    f"(thiếu {max(0, rec_cnt - cur_cnt)} câu)."
                ),
                "payload": {
                    "jlpt_kind": k,
                    "current_count": cur_cnt,
                    "per_mock_count": per_mock,
                    "recommended_for_8_mocks": rec_cnt,
                    "deficit": max(0, rec_cnt - cur_cnt),
                },
            }
        )

    # Flag source anomaly like Bài 23 g23-1 without mutating Japanese text
    for ex in exercise_records:
        if ex["slug"] == "n4-ex-g23-1":
            issues_to_record.append(
                {
                    "issue_key": "n4:source-anomaly:g23-1",
                    "issue_type": "source_question_anomaly",
                    "severity": "warning",
                    "location": "Bài 23 / grammar[0] / g23-1",
                    "message_vi": (
                        "Câu g23-1 hỏi nghĩa tiếng Việt ('「急げ」は何の意味ですか。') "
                        "nhưng 4 lựa chọn lại là các thể chia động từ tiếng Nhật ['急げ', '急ぎ', '急ぐな', '急いだ']. "
                        "Giữ nguyên văn nguồn chờ biên tập viên duyệt."
                    ),
                    "payload": {
                        "exercise_slug": ex["slug"],
                        "prompt": ex["prompt"],
                        "options": [c["text"] for c in ex["options"].get("choices", [])],
                    },
                }
            )

    # Check overlapping words against existing DB (if available) + WORDS_CATALOG
    existing_db_vocab: dict[tuple[str, str], VocabItem] = {}
    if db is not None:
        stmt_v = select(VocabItem).where(
            VocabItem.owner_user_id.is_(None),
            VocabItem.source != COURSE_SOURCE,
        )
        for v_row in db.execute(stmt_v).scalars():
            existing_db_vocab[(normalize_text(v_row.word), normalize_text(v_row.reading))] = v_row

    for r in vocab_rows:
        pair = (r.word, r.reading)
        old_meaning: str | None = None
        old_source: str | None = None
        if pair in existing_db_vocab:
            old_meaning = normalize_text(existing_db_vocab[pair].meaning_vi)
            old_source = existing_db_vocab[pair].source
        elif pair in words_catalog_map:
            old_meaning = normalize_text(words_catalog_map[pair]["meaning_vi"])
            old_source = f"words_catalog:{words_catalog_map[pair]['level']}"

        if old_meaning and old_meaning.lower() != r.meaning_vi.lower():
            missing_old = _is_meaning_missing_old_sense(old_meaning, r.meaning_vi)
            if missing_old:
                report.missing_sense_vocab.append(
                    {
                        "word": r.word,
                        "reading": r.reading,
                        "group": r.group,
                        "old_meaning": old_meaning,
                        "new_meaning": r.meaning_vi,
                    }
                )
            issues_to_record.append(
                {
                    "issue_key": f"n4:vocab-overlap:{r.anki_guid}",
                    "issue_type": "vocab_meaning_missing" if missing_old else "vocab_meaning_diff",
                    "severity": "warning" if missing_old else "info",
                    "location": f"vocab/{r.group}/{r.word}",
                    "message_vi": (
                        f"Từ {r.word} ({r.reading}) trùng kho {old_source}: "
                        f"kho cũ='{old_meaning}' vs giáo trình='{r.meaning_vi}'. "
                        "Không ghi đè vocab_items; lưu nghĩa giáo trình tại lesson_vocab.meaning_vi."
                    ),
                    "payload": {
                        "word": r.word,
                        "reading": r.reading,
                        "group": r.group,
                        "old_source": old_source,
                        "old_meaning": old_meaning,
                        "new_meaning": r.meaning_vi,
                        "missing_old_sense": missing_old,
                    },
                }
            )

    if kanji_uncovered > 0:
        issues_to_record.append(
            {
                "issue_key": "n4:kanji-missing-metadata",
                "issue_type": "kanji_missing_metadata",
                "severity": "info",
                "location": "kanji_items",
                "message_vi": (
                    f"{kanji_uncovered}/{len(kanji_records)} chữ Kanji chưa có âm On/Kun, Hán-Việt hoặc nghĩa tiếng Việt "
                    "(đang gắn reviewed=false)."
                ),
                "payload": report.kanji_coverage,
            }
        )

    issues_to_record.append(
        {
            "issue_key": "n4:furigana-draft-unreviewed",
            "issue_type": "furigana_unreviewed",
            "severity": "info",
            "location": "grammar_points.example_furigana_json",
            "message_vi": (
                f"{len(grammar_records)} câu ví dụ ngữ pháp được sinh furigana nháp bằng pykakasi với reviewed=false."
            ),
            "payload": {"count": len(grammar_records), "reviewed": False},
        }
    )

    listening_count = sum(1 for ex in exercise_records if ex["type"] == "listening")
    issues_to_record.append(
        {
            "issue_key": "n4:audio-tts-only",
            "issue_type": "audio_tts_only",
            "severity": "info",
            "location": "lesson_blocks / exercises (listening)",
            "message_vi": (
                f"{listening_count} bài/câu nghe hiện chỉ có transcript và dùng giọng đọc trình duyệt (audio_mode='tts', audio_url=NULL)."
            ),
            "payload": {"listening_exercises": listening_count, "audio_mode": "tts"},
        }
    )

    # Populate report summary counts
    report.counts = {
        "courses": 1,
        "stations": len(STATION_SPECS),
        "days_total": len(schedule),
        "lesson_blocks": sum(len(v) for v in lesson_blocks_by_day.values()),
        "vocab_total": len(vocab_rows),
        "vocab_core": sum(1 for r in vocab_rows if not r.is_extra),
        "vocab_extra": sum(1 for r in vocab_rows if r.is_extra),
        "kanji": len(kanji_records),
        "grammar_points": len(grammar_records),
        "exercises_static": len(exercise_records),
        "tests": len(test_records),
        "content_issues": len(issues_to_record),
    }
    report.exercises_by_type = dict(sorted(Counter(ex["type"] for ex in exercise_records).items()))
    report.exercises_by_jlpt_kind = dict(sorted(kind_counts.items()))
    report.lesson_kinds = dict(sorted(Counter(str(d["kind"]) for d in schedule).items()))
    report.test_kinds = dict(sorted(Counter(str(t["kind"]) for t in test_records).items()))
    report.issues_summary = dict(
        sorted(Counter(i["issue_type"] for i in issues_to_record).items())
    )

    if dry_run:
        return report

    if db is None:
        raise ValueError("Cần SQLAlchemy Session khi chạy ingest không ở chế độ --dry-run.")

    stats: dict[str, dict[str, int]] = {
        name: {"created": 0, "updated": 0, "unchanged": 0}
        for name in (
            "courses",
            "stations",
            "lessons",
            "lesson_blocks",
            "kanji_items",
            "grammar_points",
            "vocab_items",
            "tests",
            "exercises",
            "content_issues",
        )
    }

    course_payload = {
        "level": "N4",
        "title": COURSE_TITLE,
        "description_vi": "Lộ trình tự học JLPT N4 trong 90 ngày gồm 11 chặng, 45 bài học, 1.588 từ vựng và 18 bài kiểm tra.",
        "version": "1.0",
        "status": "published" if publish else "draft",
        "source": COURSE_SOURCE,
        "license": COURSE_LICENSE,
        "default_daily_new_vocab_limit": cfg.n4_default_daily_new_vocab_limit,
        "max_daily_new_vocab_limit": cfg.n4_max_daily_new_vocab_limit,
    }
    course_payload["content_hash"] = compute_content_hash(course_payload)
    course_obj = _upsert_by_key(
        db, Course, {"slug": COURSE_SLUG}, course_payload, stats["courses"]
    )

    station_objs: dict[str, Station] = {}
    for st in STATION_SPECS:
        st_payload = {
            "course_id": course_obj.id,
            "order": st["order"],
            "title_vi": st["title_vi"],
            "summary_vi": st["summary_vi"],
            "phase_label": st["phase_label"],
            "unlock_rule": {
                "gate_type": st["gate_type"],
                "gate_test_slug": st["gate_test_slug"],
                "min_score_pct": cfg.n4_station_pass_score_pct,
            },
        }
        st_payload["content_hash"] = compute_content_hash(st_payload)
        station_objs[st["slug"]] = _upsert_by_key(
            db, Station, {"slug": st["slug"]}, st_payload, stats["stations"]
        )

    lesson_objs_by_day: dict[int, Lesson] = {}
    lesson_objs_by_src_num: dict[int, Lesson] = {}
    station_order_counters: Counter[str] = Counter()

    for day_entry in schedule:
        day_num = int(day_entry["day_number"])
        kind = str(day_entry["kind"])
        st_spec = _station_for_day(day_num)
        st_obj = station_objs[st_spec["slug"]]
        station_order_counters[st_spec["slug"]] += 1
        in_station_order = station_order_counters[st_spec["slug"]]
        src_num = day_entry.get("source_lesson_number")

        if kind == "learn" and src_num is not None:
            raw_l = lesson_by_num[int(src_num)]
            title_vi = normalize_text(str(raw_l["title"]))
            objective_vi = normalize_text(str(raw_l.get("objective", "")))
            est_mins = 60
        elif kind == "weekly_quiz":
            title_vi = f"Kiểm tra Tuần {day_entry['week']}"
            objective_vi = "Kiểm tra cuối tuần đạt ≥70% để mở chặng tiếp theo."
            est_mins = 60
        elif kind == "cumulative_quiz":
            title_vi = (
                "Kiểm tra tích lũy N5 (Bài 01-15)"
                if day_entry["week"] == 3
                else "Kiểm tra tích lũy toàn khóa (Bài 01-45)"
            )
            objective_vi = "Đánh giá tổng hợp làm căn cứ mở chặng và kiểm tra xếp chặng."
            est_mins = 60
        elif kind == "spaced":
            title_vi = f"Ôn giãn cách Tuần {day_entry['week']}"
            objective_vi = "Ôn tập tích lũy (khuyến khích, không chặn mở chặng)."
            est_mins = 35
        else:
            title_vi = str(day_entry.get("title_override", f"Ngày {day_num}"))
            objective_vi = "Luyện tập theo cấu trúc đề JLPT N4."
            est_mins = 65 if kind == "mock" else 30

        l_slug = f"n4-d{day_num:02d}"
        l_payload = {
            "station_id": st_obj.id,
            "order": in_station_order,
            "day_number": day_num,
            "title_vi": title_vi,
            "objective_vi": objective_vi,
            "estimated_minutes": est_mins,
            "kind": kind,
            "is_optional": bool(day_entry["is_optional"]),
            "source_lesson_number": int(src_num) if src_num is not None else None,
            "linked_test_slug": day_entry.get("linked_test_slug"),
        }
        l_payload["content_hash"] = compute_content_hash(l_payload)
        l_obj = _upsert_by_key(db, Lesson, {"slug": l_slug}, l_payload, stats["lessons"])
        lesson_objs_by_day[day_num] = l_obj
        if src_num is not None:
            lesson_objs_by_src_num[int(src_num)] = l_obj

        for blk in lesson_blocks_by_day.get(day_num, []):
            _upsert_by_key(
                db,
                LessonBlock,
                {"lesson_id": l_obj.id, "order": blk["order"]},
                {
                    "type": blk["type"],
                    "title_vi": blk["title_vi"],
                    "body_md": blk["body_md"],
                    "body_html_sanitized": blk["body_html_sanitized"],
                    "audio_url": blk["audio_url"],
                    "audio_mode": blk["audio_mode"],
                    "data": blk["data"],
                    "content_hash": blk["content_hash"],
                },
                stats["lesson_blocks"],
            )

    # Upsert Kanji & lesson_kanji links
    kanji_objs: dict[str, KanjiItem] = {}
    for k_rec in kanji_records:
        k_vals = {k: v for k, v in k_rec.items() if k != "literal"}
        kanji_objs[k_rec["literal"]] = _upsert_by_key(
            db, KanjiItem, {"literal": k_rec["literal"]}, k_vals, stats["kanji_items"]
        )

    for raw_l in lessons_raw:
        lid = int(raw_l["id"])
        l_obj = lesson_objs_by_src_num[lid]
        for k_order, lit in enumerate(raw_l.get("kanji", []), start=1):
            k_obj = kanji_objs[normalize_text(str(lit))]
            link = db.get(LessonKanji, (l_obj.id, k_obj.id))
            if link is None:
                db.add(LessonKanji(lesson_id=l_obj.id, kanji_id=k_obj.id, order=k_order))
            elif link.order != k_order:
                link.order = k_order

    # Upsert GrammarPoints & lesson_grammar links
    for g_rec in grammar_records:
        lid = int(g_rec["lesson_number"])
        g_order = int(g_rec["order"])
        g_vals = {
            k: v
            for k, v in g_rec.items()
            if k not in {"slug", "lesson_number", "order"}
        }
        gp_obj = _upsert_by_key(
            db, GrammarPoint, {"slug": g_rec["slug"]}, g_vals, stats["grammar_points"]
        )
        l_obj = lesson_objs_by_src_num[lid]
        g_link = db.get(LessonGrammar, (l_obj.id, gp_obj.id))
        if g_link is None:
            db.add(LessonGrammar(lesson_id=l_obj.id, grammar_point_id=gp_obj.id, order=g_order))
        elif g_link.order != g_order:
            g_link.order = g_order

    # Upsert VocabItems (preserve existing non-N4 records!) & lesson_vocab links
    vocab_objs_by_pair: dict[tuple[str, str], VocabItem] = {}
    for r in vocab_rows:
        pair = (r.word, r.reading)
        existing_v = db.execute(
            select(VocabItem).where(
                VocabItem.owner_user_id.is_(None),
                VocabItem.word == r.word,
                VocabItem.reading == r.reading,
            )
        ).scalar_one_or_none()

        if existing_v is None:
            v_obj = VocabItem(
                owner_user_id=None,
                word=r.word,
                reading=r.reading,
                meaning_vi=r.meaning_vi,
                jlpt_level="N5" if (r.lesson_number or 99) <= 15 else "N4",
                part_of_speech="noun",
                source=COURSE_SOURCE,
                anki_guid=r.anki_guid,
                tags_json=r.tags,
            )
            db.add(v_obj)
            db.flush()
            stats["vocab_items"]["created"] += 1
        else:
            v_obj = existing_v
            if v_obj.source == COURSE_SOURCE:
                changed = False
                if v_obj.meaning_vi != r.meaning_vi:
                    v_obj.meaning_vi = r.meaning_vi
                    changed = True
                if v_obj.anki_guid != r.anki_guid:
                    v_obj.anki_guid = r.anki_guid
                    changed = True
                stats["vocab_items"]["updated" if changed else "unchanged"] += 1
            else:
                # Never overwrite existing catalog/manual vocab meaning_vi or source; only backfill anki_guid if empty
                if not v_obj.anki_guid:
                    v_obj.anki_guid = r.anki_guid
                    stats["vocab_items"]["updated"] += 1
                else:
                    stats["vocab_items"]["unchanged"] += 1
        vocab_objs_by_pair[pair] = v_obj

    # Attach core + extra vocab to Lessons 1..45 with course meaning in lesson_vocab.meaning_vi
    for raw_l in lessons_raw:
        lid = int(raw_l["id"])
        l_obj = lesson_objs_by_src_num[lid]
        core_order = 1
        seen_vocab_in_lesson: set[str] = set()
        for w in raw_l.get("words", []):
            pair = (normalize_text(str(w["j"])), normalize_text(str(w["r"])))
            v_obj = vocab_objs_by_pair[pair]
            seen_vocab_in_lesson.add(v_obj.id)
            meaning = normalize_text(str(w["v"]))
            is_rev = not bool(w.get("new", True))
            lv = db.get(LessonVocab, (l_obj.id, v_obj.id))
            if lv is None:
                db.add(
                    LessonVocab(
                        lesson_id=l_obj.id,
                        vocab_id=v_obj.id,
                        order=core_order,
                        is_extra=False,
                        is_review_word=is_rev,
                        meaning_vi=meaning,
                    )
                )
            else:
                lv.order = core_order
                lv.is_extra = False
                lv.is_review_word = is_rev
                lv.meaning_vi = meaning
            core_order += 1

        extra_order = 1
        for er in extra_for_lesson.get(lid, []):
            v_obj = vocab_objs_by_pair[(er.word, er.reading)]
            if v_obj.id in seen_vocab_in_lesson:
                continue
            lv = db.get(LessonVocab, (l_obj.id, v_obj.id))
            if lv is None:
                db.add(
                    LessonVocab(
                        lesson_id=l_obj.id,
                        vocab_id=v_obj.id,
                        order=extra_order,
                        is_extra=True,
                        is_review_word=False,
                        meaning_vi=er.meaning_vi,
                        topic_group=er.topic_group,
                    )
                )
            else:
                lv.order = extra_order
                lv.is_extra = True
                lv.meaning_vi = er.meaning_vi
                lv.topic_group = er.topic_group
            extra_order += 1

    # Upsert Tests + TestQuestions blueprints
    test_objs: dict[str, CourseTest] = {}
    for t_rec in test_records:
        st_obj = station_objs[t_rec["station_slug"]]
        t_vals = {
            "course_id": course_obj.id,
            "station_id": st_obj.id,
            "day_number": t_rec["day_number"],
            "title": t_rec["title"],
            "kind": t_rec["kind"],
            "is_station_gate": t_rec["is_station_gate"],
            "gate_mode": t_rec["gate_mode"],
            "duration_minutes": t_rec["duration_minutes"],
            "pass_score": t_rec["pass_score"],
            "sections": t_rec["sections"],
            "content_hash": t_rec["content_hash"],
        }
        t_obj = _upsert_by_key(db, CourseTest, {"slug": t_rec["slug"]}, t_vals, stats["tests"])
        test_objs[t_rec["slug"]] = t_obj

        slot_order = 1
        for sec in t_rec["sections"]:
            for _i in range(int(sec["count"])):
                spec = {
                    "kind": "dynamic_pool" if sec["jlpt_kind"] in {0, 1, 2} else "static_pool",
                    "jlpt_kind": sec["jlpt_kind"],
                    "lesson_min": sec.get("lesson_min"),
                    "lesson_max": sec.get("lesson_max"),
                }
                existing_tq = db.execute(
                    select(TestQuestion).where(
                        TestQuestion.test_id == t_obj.id, TestQuestion.order == slot_order
                    )
                ).scalar_one_or_none()
                if existing_tq is None:
                    db.add(
                        TestQuestion(
                            test_id=t_obj.id,
                            section=str(sec["name"]),
                            order=slot_order,
                            exercise_id=None,
                            inline_spec=spec,
                            points=1,
                        )
                    )
                else:
                    existing_tq.section = str(sec["name"])
                    existing_tq.inline_spec = spec
                slot_order += 1

    # Upsert Static Exercises (297)
    for ex_rec in exercise_records:
        l_day = ex_rec["lesson_day"]
        l_id = lesson_objs_by_day[int(l_day)].id if l_day is not None else None
        ex_vals = {k: v for k, v in ex_rec.items() if k not in {"slug", "lesson_day"}}
        ex_vals["lesson_id"] = l_id
        _upsert_by_key(db, Exercise, {"slug": ex_rec["slug"]}, ex_vals, stats["exercises"])

    # Upsert ContentIssues
    now = utc_now()
    for iss in issues_to_record:
        existing_iss = db.execute(
            select(ContentIssue).where(ContentIssue.issue_key == iss["issue_key"])
        ).scalar_one_or_none()
        if existing_iss is None:
            db.add(
                ContentIssue(
                    id=new_uuid(),
                    course_id=course_obj.id,
                    issue_key=iss["issue_key"],
                    issue_type=iss["issue_type"],
                    severity=iss["severity"],
                    location=iss["location"],
                    message_vi=iss["message_vi"],
                    payload=iss["payload"],
                    status="open",
                    created_at=now,
                    updated_at=now,
                )
            )
            stats["content_issues"]["created"] += 1
        else:
            changed = (
                existing_iss.message_vi != iss["message_vi"]
                or existing_iss.payload != iss["payload"]
                or existing_iss.location != iss["location"]
            )
            if changed:
                existing_iss.message_vi = iss["message_vi"]
                existing_iss.payload = iss["payload"]
                existing_iss.location = iss["location"]
                existing_iss.updated_at = now
                stats["content_issues"]["updated"] += 1
            else:
                stats["content_issues"]["unchanged"] += 1

    db.commit()
    report.upsert_stats = stats
    return report
