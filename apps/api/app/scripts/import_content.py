"""CLI content import pipeline validating JSON/CSV provenance and upserting into DB."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.session import get_session_factory
from app.services.content_pipeline import ContentPipelineService


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Import and validate Kotoba JSON/CSV curriculum content."
    )
    parser.add_argument("--file", required=True, help="Path to JSON or CSV file.")
    parser.add_argument(
        "--format",
        choices=("json", "csv"),
        required=True,
        help="Input file format.",
    )
    args = parser.parse_args(argv)

    file_path = Path(args.file)
    if not file_path.is_file():
        print(f"Error: file not found: {file_path}", file=sys.stderr)
        return 1

    settings = get_settings()
    factory = get_session_factory(settings)
    with factory() as db:
        pipeline = ContentPipelineService(db)
        try:
            counts = pipeline.import_from_file(file_path, args.format)
        except AppError as exc:
            print(f"Rejected import ({exc.code}): {exc.message}", file=sys.stderr)
            return 2

    print("Import completed:", counts)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
