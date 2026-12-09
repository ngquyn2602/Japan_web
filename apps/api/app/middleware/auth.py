"""Authentication dependencies reading httpOnly session cookies or Bearer JWT."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token, hash_token
from app.db.models import User
from app.db.session import get_db
from app.repositories.auth_repo import AuthRepository


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


def get_optional_user(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User | None:
    """Resolve the current authenticated user from Bearer JWT or httpOnly refresh cookie."""
    repo = AuthRepository(db)

    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        decoded = decode_access_token(token, settings)
        if decoded and isinstance(decoded.get("sub"), str):
            return repo.get_user_by_id(decoded["sub"])

    access_cookie = request.cookies.get("kotoba_api_access")
    if access_cookie:
        decoded = decode_access_token(access_cookie, settings)
        if decoded and isinstance(decoded.get("sub"), str):
            return repo.get_user_by_id(decoded["sub"])

    refresh_cookie = request.cookies.get(settings.session_cookie_name)
    if refresh_cookie:
        session = repo.get_active_session_by_hash(hash_token(refresh_cookie))
        if session and _as_utc(session.expires_at) > datetime.now(UTC):
            return repo.get_user_by_id(session.user_id)

    return None


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    """Require an authenticated learner/admin session."""
    if user is None:
        raise UnauthorizedError("Vui lòng đăng nhập để sử dụng tính năng này.")
    return user


def require_admin_user(user: User = Depends(get_current_user)) -> User:
    """Require an authenticated admin session."""
    if user.role != "admin":
        raise ForbiddenError("Chỉ quản trị viên mới có quyền thực hiện thao tác này.")
    return user
