"""Auth controller handling cookies, OTP dispatch, verification, refresh, and logout."""

from __future__ import annotations

from fastapi import Request, Response
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.models import User
from app.middleware.rate_limit import get_rate_limiter, resolve_client_ip
from app.schemas.auth import (
    AuthSessionPayload,
    SendOtpRequest,
    UserPublic,
    VerifyOtpRequest,
)
from app.schemas.common import ok_response
from app.services.auth_service import AuthService
from app.services.mailer_service import MailerService


class AuthController:
    """Controller for passwordless OTP auth endpoints."""

    def __init__(self, db: Session, settings: Settings) -> None:
        self.settings = settings
        self.service = AuthService(
            db=db,
            settings=settings,
            limiter=get_rate_limiter(db=db, settings=settings),
            mailer=MailerService(settings),
        )

    def _set_auth_cookies(
        self, response: Response, *, access_token: str, refresh_token: str
    ) -> None:
        response.set_cookie(
            key="kotoba_api_access",
            value=access_token,
            httponly=True,
            secure=self.settings.cookie_secure,
            samesite="lax",
            path="/",
            max_age=self.settings.access_token_ttl_minutes * 60,
        )
        response.set_cookie(
            key=self.settings.session_cookie_name,
            value=refresh_token,
            httponly=True,
            secure=self.settings.cookie_secure,
            samesite="lax",
            path="/",
            max_age=self.settings.refresh_token_ttl_days * 86_400,
        )

    def _clear_auth_cookies(self, response: Response) -> None:
        response.delete_cookie("kotoba_api_access", path="/")
        response.delete_cookie(self.settings.session_cookie_name, path="/")
        response.delete_cookie("kotoba_session", path="/")

    def send_otp(self, body: SendOtpRequest, request: Request) -> dict[str, object]:
        self.service.send_otp(
            email=body.email,
            client_ip=resolve_client_ip(request, self.settings),
        )
        return ok_response(
            {
                "sent": True,
                "message": "Nếu email hợp lệ, mã xác nhận 6 số đã được gửi và có hiệu lực trong 5 phút.",
            }
        )

    def verify_otp(
        self, body: VerifyOtpRequest, response: Response
    ) -> dict[str, object]:
        user, is_new, access_token, refresh_token = self.service.verify_otp(
            email=body.email,
            code=body.code,
        )
        self._set_auth_cookies(
            response, access_token=access_token, refresh_token=refresh_token
        )
        payload = AuthSessionPayload(
            is_new=is_new,
            access_token=access_token,
            user=UserPublic.model_validate(user),
        )
        return ok_response(payload.model_dump(by_alias=True))

    def refresh(self, request: Request, response: Response) -> dict[str, object]:
        refresh_token = request.cookies.get(self.settings.session_cookie_name)
        user, access_token, next_refresh = self.service.refresh_session(refresh_token)
        self._set_auth_cookies(
            response, access_token=access_token, refresh_token=next_refresh
        )
        payload = AuthSessionPayload(
            is_new=not user.onboarding_completed,
            access_token=access_token,
            user=UserPublic.model_validate(user),
        )
        return ok_response(payload.model_dump(by_alias=True))

    def logout(self, request: Request, response: Response) -> dict[str, object]:
        refresh_token = request.cookies.get(self.settings.session_cookie_name)
        access_token = request.cookies.get("kotoba_api_access")
        if not access_token:
            auth_hdr = request.headers.get("authorization", "")
            if auth_hdr.lower().startswith("bearer "):
                access_token = auth_hdr[7:].strip()
        self.service.logout(refresh_token, access_token=access_token)
        self._clear_auth_cookies(response)
        return ok_response({"loggedOut": True})

    def me(self, user: User) -> dict[str, object]:
        return ok_response(UserPublic.model_validate(user).model_dump(by_alias=True))
