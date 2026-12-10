"""CSRF middleware validating X-Kotoba-Client, Origin/Referer, and SSR proxy peers."""

from __future__ import annotations

from urllib.parse import urlparse

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.core.config import Settings
from app.middleware.request_id import request_id_ctx

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _extract_origin(url: str) -> str:
    parsed = urlparse(url.strip())
    if not parsed.scheme or not parsed.netloc:
        return ""
    return f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"


def _csrf_error(message: str) -> JSONResponse:
    req_id = request_id_ctx.get("unknown")
    return JSONResponse(
        status_code=403,
        content={
            "ok": False,
            "data": None,
            "error": {"code": "CSRF_FAILED", "message": message},
            "meta": {"requestId": req_id},
        },
        headers={"X-Request-ID": req_id},
    )


class CsrfProtectionMiddleware(BaseHTTPMiddleware):
    """Require X-Kotoba-Client + valid Origin/Referer (or trusted SSR peer) on mutations."""

    def __init__(self, app: object, settings: Settings) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self.settings = settings

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        if request.method not in MUTATING_METHODS:
            return await call_next(request)
        if not request.url.path.startswith("/api/"):
            return await call_next(request)

        client_hdr = request.headers.get("x-kotoba-client", "").strip().lower()
        if client_hdr not in {"web", "web-ssr"}:
            return _csrf_error("Thiếu header xác thực X-Kotoba-Client hợp lệ.")

        allowed_origins = {o.rstrip("/").lower() for o in self.settings.cors_origins}
        peer_ip = request.client.host if request.client and request.client.host else ""

        if client_hdr == "web-ssr":
            trusted = self.settings.trusted_proxy_ips | (
                {"testclient"} if self.settings.app_env.lower() == "test" else set()
            )
            if peer_ip not in trusted:
                return _csrf_error("Không được phép giả mạo nguồn gọi máy chủ (web-ssr).")
            origin = _extract_origin(request.headers.get("origin", ""))
            if origin and origin not in allowed_origins:
                return _csrf_error("Nguồn Origin không nằm trong danh sách cho phép.")
            return await call_next(request)

        # client_hdr == "web": validate Origin or Referer if present, and require at least
        # one when session cookies are attached.
        origin = _extract_origin(request.headers.get("origin", ""))
        referer_origin = _extract_origin(request.headers.get("referer", ""))
        effective_origin = origin or referer_origin

        if effective_origin and effective_origin not in allowed_origins:
            return _csrf_error("Yêu cầu không khớp Origin/Referer hợp lệ.")

        has_auth_cookie = bool(
            request.cookies.get("kotoba_api_access")
            or request.cookies.get(self.settings.session_cookie_name)
        )
        if has_auth_cookie and not effective_origin:
            return _csrf_error("Thiếu Origin/Referer cho thao tác kèm cookie phiên đăng nhập.")

        return await call_next(request)
