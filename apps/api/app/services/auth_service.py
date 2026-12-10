"""OTP authentication, session management, and security enforcement."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError, RateLimitError, UnauthorizedError
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_otp_code,
    generate_random_token,
    hash_otp_code,
    hash_token,
    normalize_email,
    verify_otp_hash,
)
from app.db.models import User
from app.middleware.rate_limit import RateLimiterBackend
from app.repositories.auth_repo import AuthRepository
from app.services.mailer_service import MailerService


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


class AuthService:
    """Implements passwordless email OTP authentication and session lifecycle."""

    def __init__(
        self,
        *,
        db: Session,
        settings: Settings,
        limiter: RateLimiterBackend,
        mailer: MailerService,
    ) -> None:
        self.db = db
        self.repo = AuthRepository(db)
        self.settings = settings
        self.limiter = limiter
        self.mailer = mailer

    def send_otp(self, *, email: str, client_ip: str) -> None:
        normalized = normalize_email(email)
        email_key = f"otp:email:{normalized}"
        ip_key = f"otp:ip:{client_ip}"

        # Enforce cooldown & per-email / per-IP windows before writing challenge.
        self.limiter.check_cooldown(
            email_key,
            cooldown_seconds=self.settings.otp_resend_cooldown_seconds,
            error_message="Bạn vừa yêu cầu mã gần đây. Vui lòng đợi {seconds} giây rồi bấm gửi lại.",
        )
        self.limiter.check(
            email_key,
            limit=self.settings.otp_email_limit_15m,
            window_seconds=900,
            error_message="Email này đã yêu cầu quá nhiều mã trong 15 phút qua. Vui lòng đợi ít phút.",
        )
        self.limiter.check(
            ip_key,
            limit=self.settings.otp_ip_limit_15m,
            window_seconds=900,
            error_message="Thiết bị hoặc mạng của bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
        )

        now = datetime.now(UTC)
        code = generate_otp_code()
        salt = generate_random_token()
        code_hash = hash_otp_code(normalized, code, salt, self.settings.otp_pepper)

        self.repo.invalidate_active_otps(normalized, now)
        self.repo.create_otp_challenge(
            email=normalized,
            salt=salt,
            code_hash=code_hash,
            expires_at=now + timedelta(seconds=self.settings.otp_ttl_seconds),
        )
        self.db.commit()

        # Deliver code without ever revealing whether email already exists.
        self.mailer.send_otp(email=normalized, code=code)

    def _dev_demo_code(self) -> str | None:
        if self.settings.is_production:
            return None
        candidate = self.settings.demo_otp_code.strip()
        if len(candidate) == 6 and candidate.isdigit():
            return candidate
        return None

    def verify_otp(
        self, *, email: str, code: str
    ) -> tuple[User, bool, str, str]:
        normalized = normalize_email(email)
        now = datetime.now(UTC)

        challenge = self.repo.get_latest_active_otp(normalized)
        if challenge is None:
            raise AppError(
                "Mã xác nhận không hợp lệ hoặc đã được sử dụng. Vui lòng yêu cầu mã mới.",
                status_code=400,
                code="OTP_INVALID_OR_USED",
            )

        if now > _as_utc(challenge.expires_at):
            challenge.consumed_at = now
            self.db.commit()
            raise AppError(
                "Mã xác nhận đã hết hạn sau 5 phút. Vui lòng bấm gửi lại mã mới.",
                status_code=400,
                code="OTP_EXPIRED",
            )

        if challenge.attempts >= self.settings.otp_max_attempts:
            challenge.consumed_at = now
            self.db.commit()
            raise RateLimitError(
                "Bạn đã nhập sai quá 5 lần cho mã này. Vui lòng bấm gửi lại mã mới.",
                retry_after_seconds=self.settings.otp_resend_cooldown_seconds,
            )

        demo_code = self._dev_demo_code()
        is_match = verify_otp_hash(
            normalized,
            code,
            challenge.salt,
            challenge.code_hash,
            self.settings.otp_pepper,
        ) or (demo_code is not None and normalized == "demo@kotoba.vn" and code == demo_code)

        if not is_match:
            challenge.attempts += 1
            remaining = self.settings.otp_max_attempts - challenge.attempts
            if remaining <= 0:
                challenge.consumed_at = now
                self.db.commit()
                raise RateLimitError(
                    "Mã xác nhận chưa đúng và bạn đã hết 5 lần thử. Vui lòng yêu cầu mã mới.",
                    retry_after_seconds=self.settings.otp_resend_cooldown_seconds,
                )
            self.db.commit()
            raise AppError(
                f"Mã xác nhận chưa đúng. Vui lòng kiểm tra lại email (còn {remaining} lần thử).",
                status_code=400,
                code="OTP_INCORRECT",
            )

        challenge.consumed_at = now

        user = self.repo.get_user_by_email(normalized)
        is_admin = normalized in self.settings.admin_emails
        if user is None:
            is_demo = demo_code is not None and normalized == "demo@kotoba.vn"
            user = self.repo.create_user(
                email=normalized,
                role="admin" if is_admin else "learner",
                display_name=normalized.split("@", 1)[0],
                onboarding_completed=is_demo,
            )
        elif is_admin and user.role != "admin":
            user.role = "admin"
        is_new = not user.onboarding_completed

        refresh_token = generate_random_token()
        session = self.repo.create_session(
            user_id=user.id,
            refresh_token_hash=hash_token(refresh_token),
            expires_at=now + timedelta(days=self.settings.refresh_token_ttl_days),
        )
        self.db.commit()

        access_token = create_access_token(
            user_id=user.id,
            email=user.email,
            role=user.role,
            session_id=session.id,
            settings=self.settings,
        )
        return user, is_new, access_token, refresh_token

    def refresh_session(self, refresh_token: str | None) -> tuple[User, str, str]:
        if not refresh_token:
            raise UnauthorizedError("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.")

        now = datetime.now(UTC)
        token_hash = hash_token(refresh_token)
        session = self.repo.get_active_session_by_hash(token_hash)
        if session is None or _as_utc(session.expires_at) <= now:
            if session is not None:
                session.revoked_at = now
                self.db.commit()
            raise UnauthorizedError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")

        user = self.repo.get_user_by_id(session.user_id)
        if user is None:
            raise UnauthorizedError("Tài khoản không tồn tại.")

        # Rotate refresh token on each refresh.
        session.revoked_at = now
        next_refresh = generate_random_token()
        next_session = self.repo.create_session(
            user_id=user.id,
            refresh_token_hash=hash_token(next_refresh),
            expires_at=now + timedelta(days=self.settings.refresh_token_ttl_days),
        )
        self.db.commit()

        access_token = create_access_token(
            user_id=user.id,
            email=user.email,
            role=user.role,
            session_id=next_session.id,
            settings=self.settings,
        )
        return user, access_token, next_refresh

    def logout(
        self, refresh_token: str | None, *, access_token: str | None = None
    ) -> None:
        now = datetime.now(UTC)
        revoked_any = False
        if refresh_token:
            self.repo.revoke_session_by_hash(hash_token(refresh_token), now)
            revoked_any = True
        if access_token:
            decoded = decode_access_token(access_token, self.settings)
            sid = decoded.get("sid") if decoded else None
            if isinstance(sid, str):
                self.repo.revoke_session_by_id(sid, now)
                revoked_any = True
        if revoked_any:
            self.db.commit()
