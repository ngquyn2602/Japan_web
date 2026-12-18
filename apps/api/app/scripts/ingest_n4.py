"""CLI entrypoint for ingesting JLPT N4 90-day curriculum & Anki vocab."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from app.core.config import get_settings
from app.db.session import get_session_factory
from app.services.n4_ingest_service import IngestReport, run_n4_ingest


def format_report_text(report: IngestReport) -> str:
    lines = [
        "=== BAO CAO INGEST JLPT N4 90 NGAY ===",
        f"Nguon       : {report.source_dir} ({report.html_file}, {report.vocab_file})",
        f"Che do      : {'DRY-RUN (chua ghi DB)' if report.dry_run else 'GHI DB'} | Trang thai: {'published' if report.publish else 'draft'}",
        f"KANJIDIC2   : {'co' if report.kanjidic2_used else 'chua dung'}",
        "--- So luong ---",
    ]
    for k, v in report.counts.items():
        lines.append(f"  {k}: {v}")
    lines.append(f"  exercises_by_type: {report.exercises_by_type}")
    lines.append(f"  exercises_by_jlpt_kind: {report.exercises_by_jlpt_kind}")
    lines.append(f"  lesson_kinds: {report.lesson_kinds}")
    lines.append(f"  test_kinds: {report.test_kinds}")
    lines.append(f"  kanji_coverage: {report.kanji_coverage}")
    lines.append(f"--- Loi kiem tra hop le ({len(report.validation_errors)}) ---")
    for err in report.validation_errors:
        lines.append(f"  [ERROR] {err}")
    lines.append(f"--- Canh bao / Content issues ({sum(report.issues_summary.values())}) ---")
    for k, v in report.issues_summary.items():
        lines.append(f"  {k}: {v}")
    lines.append(f"--- Tu trung thieu nghia cu ({len(report.missing_sense_vocab)}) ---")
    for item in report.missing_sense_vocab:
        lines.append(
            f"  {item['word']} ({item['reading']}) [{item['group']}]: "
            f"cu='{item['old_meaning']}' | moi='{item['new_meaning']}'"
        )
    if report.upsert_stats:
        lines.append("--- Ket qua upsert DB ---")
        for tbl, st in report.upsert_stats.items():
            lines.append(f"  {tbl}: {st}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Ingest JLPT N4 90-day curriculum and Anki vocab.")
    parser.add_argument("--source", type=Path, default=Path("../../content/n4"), help="Thu muc nguon N4")
    parser.add_argument("--dry-run", action="store_true", help="Kiem tra va bao cao, khong ghi DB")
    parser.add_argument("--publish", action="store_true", help="Xuat ban khoa hoc ngay (mac dinh draft)")
    parser.add_argument("--kanjidic2", type=Path, default=None, help="Duong dan file kanjidic2.xml(.gz) tuy chon")
    parser.add_argument("--json", action="store_true", help="In bao cao dang JSON")
    args = parser.parse_args(argv)

    settings = get_settings()
    if args.dry_run:
        report = run_n4_ingest(
            source_dir=args.source.resolve(),
            db=None,
            dry_run=True,
            publish=args.publish,
            kanjidic2_path=args.kanjidic2.resolve() if args.kanjidic2 else None,
            settings=settings,
        )
    else:
        factory = get_session_factory(settings)
        with factory() as db:
            report = run_n4_ingest(
                source_dir=args.source.resolve(),
                db=db,
                dry_run=False,
                publish=args.publish,
                kanjidic2_path=args.kanjidic2.resolve() if args.kanjidic2 else None,
                settings=settings,
            )

    if args.json:
        print(json.dumps(report.to_dict(), ensure_ascii=False, indent=2))
    else:
        print(format_report_text(report))
    return 1 if report.validation_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
