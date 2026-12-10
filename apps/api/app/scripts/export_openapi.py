"""Deterministically export the FastAPI OpenAPI schema to packages/api-client/openapi.json."""

from __future__ import annotations

import json
from pathlib import Path

from app.core.config import Settings
from app.main import create_app

REPO_ROOT = Path(__file__).resolve().parents[4]
OPENAPI_OUT = REPO_ROOT / "packages" / "api-client" / "openapi.json"


def export_openapi(out_path: Path = OPENAPI_OUT) -> Path:
    settings = Settings(
        APP_ENV="development",
        LOG_LEVEL="WARNING",
        KOTOBA_DATABASE_URL="sqlite:///:memory:",
        REDIS_URL="",
        JWT_SECRET="export_openapi_dummy_jwt_secret_min_32_chars",  # noqa: S106
        AUTH_SECRET="export_openapi_dummy_auth_secret_min_32_chars",  # noqa: S106
        DEMO_OTP_CODE="",
    )
    app = create_app(settings_override=settings)
    schema = app.openapi()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(schema, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return out_path


if __name__ == "__main__":
    written = export_openapi()
    print(f"Exported OpenAPI schema to {written}")
