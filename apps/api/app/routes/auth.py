"""Authentication routes (passwordless OTP, session refresh, logout, profile check)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.controllers.auth_controller import AuthController
from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user
from app.schemas.auth import (
    AuthSessionPayload,
    LogoutPayload,
    SendOtpPayload,
    SendOtpRequest,
    UserPublic,
    VerifyOtpRequest,
)
from app.schemas.common import ApiResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


def _controller(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthController:
    return AuthController(db=db, settings=settings)


@router.post(
    "/send-otp",
    summary="Gửi mã OTP 6 chữ số qua email",
    response_model=ApiResponse[SendOtpPayload],
)
def send_otp(
    body: SendOtpRequest,
    request: Request,
    ctrl: AuthController = Depends(_controller),
) -> dict[str, object]:
    return ctrl.send_otp(body, request)


@router.post(
    "/verify-otp",
    summary="Xác thực OTP và tạo phiên đăng nhập",
    response_model=ApiResponse[AuthSessionPayload],
)
def verify_otp(
    body: VerifyOtpRequest,
    response: Response,
    ctrl: AuthController = Depends(_controller),
) -> dict[str, object]:
    return ctrl.verify_otp(body, response)


@router.post(
    "/refresh",
    summary="Làm mới access token từ session cookie",
    response_model=ApiResponse[AuthSessionPayload],
)
def refresh_session(
    request: Request,
    response: Response,
    ctrl: AuthController = Depends(_controller),
) -> dict[str, object]:
    return ctrl.refresh(request, response)


@router.post(
    "/logout",
    summary="Đăng xuất và thu hồi phiên hiện tại",
    response_model=ApiResponse[LogoutPayload],
)
def logout(
    request: Request,
    response: Response,
    ctrl: AuthController = Depends(_controller),
) -> dict[str, object]:
    return ctrl.logout(request, response)


@router.get(
    "/me",
    summary="Lấy thông tin tài khoản hiện tại",
    response_model=ApiResponse[UserPublic],
)
def me(
    user: User = Depends(get_current_user),
    ctrl: AuthController = Depends(_controller),
) -> dict[str, object]:
    return ctrl.me(user)
