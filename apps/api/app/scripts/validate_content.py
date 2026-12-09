"""CLI content validation and coverage audit script."""

from __future__ import annotations

import json
import sys

from app.core.config import get_settings
from app.db.session import get_session_factory
from app.services.content_pipeline import ContentPipelineService


def main() -> int:
    settings = get_settings()
    factory = get_session_factory(settings)
    with factory() as db:
        pipeline = ContentPipelineService(db)
        issues = pipeline.validate_database_content()
        coverage = pipeline.get_coverage_report()

    print(json.dumps(coverage, indent=2, ensure_ascii=False))
    if issues:
        print(f"Found {len(issues)} validation issue(s):", file=sys.stderr)
        for item in issues[:30]:
            print(f" - {item}", file=sys.stderr)
        return 1

    print("All automated curriculum quality checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
