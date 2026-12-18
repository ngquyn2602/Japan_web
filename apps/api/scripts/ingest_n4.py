"""Standalone CLI wrapper delegating to app.scripts.ingest_n4."""

from __future__ import annotations

import sys
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.scripts.ingest_n4 import main  # noqa: E402

if __name__ == "__main__":
    raise SystemExit(main())
