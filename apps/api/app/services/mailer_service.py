"""Environment-configured OTP email delivery (console / Resend / SMTP)."""

from __future__ import annotations

import smtplib
from email.message import EmailMessage
from pathlib import Path

import httpx

from app.core.config import REPO_ROOT, Settings
from app.core.errors import AppError
from app.core.logging import get_logger, mask_email

logger = get_logger("mailer")


class MailerService:
    """Delivers passwordless OTP codes through the configured provider."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def _resolve_provider(self) -> str:
        configured = self.settings.email_provider.strip().lower()
        if configured in {"resend", "smtp", "console"}:
            return configured
        if self.settings.resend_api_key.strip():
            return "resend"
        if self.settings.smtp_host.strip():
            return "smtp"
        return "console"

    def send_otp(self, *, email: str, code: str) -> None:
        provider = self._resolve_provider()
        subject = f"[Kotoba] Mã xác nhận đăng nhập: {code}"
        text = (
            f"Mã xác nhận đăng nhập Kotoba của bạn là: {code}. "
            "Mã có hiệu lực trong 5 phút và chỉ sử dụng một lần."
        )

        if provider == "resend":
            api_key = self.settings.resend_api_key.strip()
            if not api_key:
                raise AppError(
                    "Máy chủ chưa cấu hình RESEND_API_KEY để gửi email.",
                    status_code=500,
                    code="MAILER_CONFIG_ERROR",
                )
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "from": self.settings.email_from,
                        "to": [email],
                        "subject": subject,
                        "text": text,
                    },
                )
            if resp.status_code >= 400:
                raise AppError(
                    "Không thể gửi email xác nhận lúc này. Vui lòng thử lại sau.",
                    status_code=502,
                    code="MAILER_DELIVERY_FAILED",
                )
            return

        if provider == "smtp":
            host = self.settings.smtp_host.strip()
            if not host:
                raise AppError(
                    "Máy chủ chưa cấu hình SMTP_HOST.",
                    status_code=500,
                    code="MAILER_CONFIG_ERROR",
                )
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = self.settings.email_from
            msg["To"] = email
            msg.set_content(text)
            try:
                if self.settings.smtp_secure or self.settings.smtp_port == 465:
                    with smtplib.SMTP_SSL(host, self.settings.smtp_port, timeout=10) as smtp:
                        if self.settings.smtp_user:
                            smtp.login(self.settings.smtp_user, self.settings.smtp_pass)
                        smtp.send_message(msg)
                else:
                    with smtplib.SMTP(host, self.settings.smtp_port, timeout=10) as smtp:
                        smtp.starttls()
                        if self.settings.smtp_user:
                            smtp.login(self.settings.smtp_user, self.settings.smtp_pass)
                        smtp.send_message(msg)
            except OSError as exc:
                logger.error("SMTP delivery failed", extra={"extra_fields": {"err": str(exc)}})
                raise AppError(
                    "Không thể gửi email xác nhận qua SMTP. Vui lòng thử lại sau.",
                    status_code=502,
                    code="MAILER_DELIVERY_FAILED",
                ) from exc
            return

        if self.settings.is_production:
            raise AppError(
                "Chưa cấu hình nhà cung cấp email trong môi trường production.",
                status_code=500,
                code="MAILER_CONFIG_ERROR",
            )

        # F17: Never log raw OTP codes or unmasked email addresses in logs.
        logger.info(
            "dev_otp_dispatched",
            extra={
                "extra_fields": {
                    "provider": "console",
                    "recipient": mask_email(email),
                }
            },
        )
        if (
            self.settings.app_env.strip().lower() == "development"
            and not self.settings.is_production
        ):
            hint_path = Path(REPO_ROOT) / "apps" / "api" / ".data" / "dev_otp_hint.txt"
            hint_path.parent.mkdir(parents=True, exist_ok=True)
            hint_path.write_text(f"{email}: {code}\n", encoding="utf-8")
