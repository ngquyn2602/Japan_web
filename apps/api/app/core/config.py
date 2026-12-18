"""Typed application settings loaded from environment variables."""

import os
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[4]
DEFAULT_SQLITE_PATH = REPO_ROOT / "apps" / "api" / ".data" / "kotoba_api.db"

PLACEHOLDER_SECRETS = frozenset(
    {
        "local_dev_jwt_secret_min_32_chars_change_me",
        "kotoba_local_dev_otp_pepper_change_me",
        "local_dev_auth_secret_min_32_chars_change_me",
        "kotoba-local-dev-otp-secret-change-me",
        "change_me",
        "changeme",
    }
)


class Settings(BaseSettings):
    """Typed configuration for the Kotoba FastAPI backend."""

    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "kotoba-api"
    app_version: str = "2.0.0"
    app_env: str = Field(default="development", alias="APP_ENV")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    seed_on_startup: bool = Field(default=False, alias="SEED_ON_STARTUP")

    # CORS
    cors_origins_raw: str = Field(
        default="http://localhost:3001,http://127.0.0.1:3001",
        alias="CORS_ORIGINS",
    )

    # Database (uses SQLite local file by default, or PostgreSQL via KOTOBADB_URL / DATABASE_URL_SYNC)
    database_url_sync: str = Field(
        default=f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}",
        alias="KOTOBA_DATABASE_URL",
    )

    # Auth / OTP / Sessions
    jwt_secret: str = Field(
        default="local_dev_jwt_secret_min_32_chars_change_me",
        alias="JWT_SECRET",
    )
    otp_pepper: str = Field(
        default="kotoba_local_dev_otp_pepper_change_me",
        alias="AUTH_SECRET",
    )
    access_token_ttl_minutes: int = Field(default=15, alias="ACCESS_TOKEN_TTL_MINUTES")
    refresh_token_ttl_days: int = Field(default=30, alias="REFRESH_TOKEN_TTL_DAYS")
    cookie_secure: bool = Field(default=False, alias="COOKIE_SECURE")
    session_cookie_name: str = "kotoba_api_session"

    otp_ttl_seconds: int = 300
    otp_max_attempts: int = 5
    otp_resend_cooldown_seconds: int = 45
    otp_email_limit_15m: int = 5
    otp_ip_limit_15m: int = 10
    demo_otp_code: str = Field(default="", alias="DEMO_OTP_CODE")

    # Mailer
    email_provider: str = Field(default="console", alias="EMAIL_PROVIDER")
    email_from: str = Field(default="Kotoba <no-reply@kotoba.local>", alias="EMAIL_FROM")
    resend_api_key: str = Field(default="", alias="RESEND_API_KEY")
    smtp_host: str = Field(default="", alias="SMTP_HOST")
    smtp_port: int = Field(default=587, alias="SMTP_PORT")
    smtp_user: str = Field(default="", alias="SMTP_USER")
    smtp_pass: str = Field(default="", alias="SMTP_PASS")
    smtp_secure: bool = Field(default=False, alias="SMTP_SECURE")

    # AI Service
    ai_provider: str = Field(default="", alias="AI_PROVIDER")
    ai_model: str = Field(default="", alias="AI_MODEL")
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    ai_rate_limit_per_hour: int = Field(default=30, alias="AI_RATE_LIMIT_PER_HOUR")

    # Rate Limiting & Proxy Trust
    redis_url: str = Field(default="", alias="REDIS_URL")
    trusted_proxy_ips_raw: str = Field(default="127.0.0.1,::1", alias="TRUSTED_PROXY_IPS")
    admin_emails_raw: str = Field(default="admin@kotoba.vn", alias="ADMIN_EMAILS")

    # Course Roadmap & Timed Test Thresholds
    n4_lesson_pass_score_pct: int = Field(default=70, alias="N4_LESSON_PASS_SCORE_PCT")
    n4_station_pass_score_pct: int = Field(default=70, alias="N4_STATION_PASS_SCORE_PCT")
    n4_default_daily_new_vocab_limit: int = Field(
        default=20, alias="N4_DEFAULT_DAILY_NEW_VOCAB_LIMIT"
    )
    n4_max_daily_new_vocab_limit: int = Field(default=40, alias="N4_MAX_DAILY_NEW_VOCAB_LIMIT")
    test_submit_grace_seconds: int = Field(default=30, alias="TEST_SUBMIT_GRACE_SECONDS")

    @property
    def cors_origins(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins_raw.split(",") if o.strip()]
        # Always include 127.0.0.1 equivalent for local browser testing
        if "http://localhost:3001" in origins and "http://127.0.0.1:3001" not in origins:
            origins.append("http://127.0.0.1:3001")
        return origins

    @property
    def trusted_proxy_ips(self) -> set[str]:
        return {ip.strip() for ip in self.trusted_proxy_ips_raw.split(",") if ip.strip()}

    @property
    def admin_emails(self) -> set[str]:
        return {em.strip().lower() for em in self.admin_emails_raw.split(",") if em.strip()}

    @property
    def is_production(self) -> bool:
        return (
            self.app_env.strip().lower() == "production"
            or os.environ.get("NODE_ENV", "").strip().lower() == "production"
            or os.environ.get("ENV", "").strip().lower() == "production"
        )


def assert_development_seed_allowed(settings: Settings) -> None:
    """Refuse to run demo/test database seeding outside APP_ENV=development."""
    app_env = settings.app_env.strip().lower()
    raw_env = os.environ.get("ENV", "").strip().lower()
    raw_node_env = os.environ.get("NODE_ENV", "").strip().lower()
    if (
        app_env != "development"
        or settings.is_production
        or raw_env in {"production", "staging", "test"}
        or raw_node_env in {"production", "staging", "test"}
    ):
        raise RuntimeError(
            "Refusing to run seed outside APP_ENV=development."
        )


def validate_production_security(settings: Settings) -> None:
    """Fail closed at startup on unsafe dev flags, placeholder secrets, or non-dev seed."""
    if settings.seed_on_startup:
        assert_development_seed_allowed(settings)
    if not settings.is_production:
        return
    if settings.demo_otp_code.strip():
        raise RuntimeError(
            "Refusing to start in production when DEMO_OTP_CODE is set."
        )
    if not settings.cookie_secure:
        raise RuntimeError(
            "Refusing to start in production when COOKIE_SECURE is false."
        )
    jwt_val = settings.jwt_secret.strip()
    if not jwt_val or jwt_val in PLACEHOLDER_SECRETS or len(jwt_val) < 32:
        raise RuntimeError(
            "Refusing to start in production with placeholder or short JWT_SECRET."
        )
    pepper_val = settings.otp_pepper.strip()
    if not pepper_val or pepper_val in PLACEHOLDER_SECRETS or len(pepper_val) < 32:
        raise RuntimeError(
            "Refusing to start in production with placeholder or short AUTH_SECRET."
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
