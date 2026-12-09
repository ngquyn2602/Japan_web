"""Centralized domain exceptions and FastAPI error handlers."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.logging import get_logger, request_id_ctx

logger = get_logger("errors")


class AppError(Exception):
    """Base application error carrying HTTP status, machine code, and Vietnamese user message."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 400,
        code: str = "BAD_REQUEST",
        details: Any = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details
        self.headers = headers


class UnauthorizedError(AppError):
    def __init__(self, message: str = "Vui lòng đăng nhập để tiếp tục.") -> None:
        super().__init__(message, status_code=401, code="UNAUTHORIZED")


class ForbiddenError(AppError):
    def __init__(self, message: str = "Bạn không có quyền thực hiện thao tác này.") -> None:
        super().__init__(message, status_code=403, code="FORBIDDEN")


class NotFoundError(AppError):
    def __init__(self, message: str = "Không tìm thấy dữ liệu yêu cầu.") -> None:
        super().__init__(message, status_code=404, code="NOT_FOUND")


class RateLimitError(AppError):
    def __init__(
        self,
        message: str,
        *,
        retry_after_seconds: int = 45,
    ) -> None:
        super().__init__(
            message,
            status_code=429,
            code="RATE_LIMITED",
            details={"retryAfterSeconds": retry_after_seconds},
            headers={"Retry-After": str(retry_after_seconds)},
        )


class ConflictError(AppError):
    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=409, code="CONFLICT")


def error_envelope(
    *,
    code: str,
    message: str,
    details: Any = None,
) -> dict[str, Any]:
    """Build a consistent JSON error payload with requestId and timestamp."""
    error_body: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        error_body["details"] = details
    return {
        "ok": False,
        "error": error_body,
        "meta": {
            "requestId": request_id_ctx.get(),
            "timestamp": datetime.now(UTC).isoformat(),
        },
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Attach centralized exception handlers to the FastAPI application."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=error_envelope(code=exc.code, message=exc.message, details=exc.details),
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=error_envelope(
                code="VALIDATION_ERROR",
                message="Dữ liệu gửi lên chưa đúng định dạng. Vui lòng kiểm tra lại các trường bắt buộc.",
                details=exc.errors(),
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server exception", extra={"extra_fields": {"err": str(exc)}})
        return JSONResponse(
            status_code=500,
            content=error_envelope(
                code="INTERNAL_SERVER_ERROR",
                message="Máy chủ gặp sự cố ngoài ý muốn. Vui lòng thử lại sau.",
            ),
        )
