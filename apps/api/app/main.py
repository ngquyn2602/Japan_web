"""FastAPI application entrypoint for the Kotoba Japanese-learning backend."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import Settings, get_settings, validate_production_security
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.middleware.csrf import CsrfProtectionMiddleware
from app.middleware.request_id import RequestIdMiddleware
from app.routes import (
    ai,
    auth,
    courses,
    curriculum,
    health,
    lessons,
    news,
    notebook,
    pon,
    profile,
    progress,
    reports,
    srs,
    streak,
    vocab,
)


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = settings_override or get_settings()
    validate_production_security(settings)
    configure_logging(settings.log_level)

    application = FastAPI(
        title="Kotoba API",
        description=(
            "Nền tảng API học tiếng Nhật N5-N1 cho người Việt: xác thực OTP không mật khẩu, "
            "lộ trình học tập, SM-2 SRS, sổ từ, phân tích điểm yếu và kho học liệu có kiểm duyệt."
        ),
        version=settings.app_version,
    )

    application.add_middleware(CsrfProtectionMiddleware, settings=settings)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=[
            "Content-Type",
            "Authorization",
            "X-Request-ID",
            "X-Kotoba-Client",
        ],
    )
    application.add_middleware(RequestIdMiddleware)

    register_exception_handlers(application)

    application.include_router(health.router)
    application.include_router(auth.router)
    application.include_router(news.router)
    application.include_router(profile.router)
    application.include_router(progress.router)
    application.include_router(srs.router)
    application.include_router(notebook.router)
    application.include_router(reports.router)
    application.include_router(ai.router)
    application.include_router(lessons.router)
    application.include_router(curriculum.router)
    application.include_router(streak.router)
    application.include_router(vocab.router)
    application.include_router(pon.router)
    application.include_router(courses.router)
    application.include_router(courses.admin_router)

    return application


app = create_app()
