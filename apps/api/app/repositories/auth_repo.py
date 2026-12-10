"""Persistence operations for users, OTP challenges, and sessions."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.models import OtpChallenge, User, UserSession


class AuthRepository:
    """Repository encapsulating all auth-related SQL queries."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email)
        return self.db.scalar(stmt)

    def get_user_by_id(self, user_id: str) -> User | None:
        stmt = select(User).where(User.id == user_id)
        return self.db.scalar(stmt)

    def create_user(
        self,
        *,
        email: str,
        role: str = "learner",
        display_name: str | None = None,
        onboarding_completed: bool = False,
    ) -> User:
        user = User(
            email=email,
            role=role,
            display_name=display_name,
            onboarding_completed=onboarding_completed,
        )
        self.db.add(user)
        self.db.flush()
        return user

    def invalidate_active_otps(self, email: str, now: datetime) -> None:
        stmt = (
            update(OtpChallenge)
            .where(OtpChallenge.email == email, OtpChallenge.consumed_at.is_(None))
            .values(consumed_at=now)
        )
        self.db.execute(stmt)

    def create_otp_challenge(
        self,
        *,
        email: str,
        salt: str,
        code_hash: str,
        expires_at: datetime,
    ) -> OtpChallenge:
        challenge = OtpChallenge(
            email=email,
            salt=salt,
            code_hash=code_hash,
            expires_at=expires_at,
        )
        self.db.add(challenge)
        self.db.flush()
        return challenge

    def get_latest_active_otp(self, email: str) -> OtpChallenge | None:
        stmt = (
            select(OtpChallenge)
            .where(OtpChallenge.email == email, OtpChallenge.consumed_at.is_(None))
            .order_by(OtpChallenge.created_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def create_session(
        self,
        *,
        user_id: str,
        refresh_token_hash: str,
        expires_at: datetime,
    ) -> UserSession:
        session = UserSession(
            user_id=user_id,
            refresh_token_hash=refresh_token_hash,
            expires_at=expires_at,
        )
        self.db.add(session)
        self.db.flush()
        return session

    def get_active_session_by_hash(
        self, token_hash: str
    ) -> UserSession | None:
        stmt = select(UserSession).where(
            UserSession.refresh_token_hash == token_hash,
            UserSession.revoked_at.is_(None),
        )
        return self.db.scalar(stmt)

    def get_active_session_by_id(
        self, session_id: str
    ) -> UserSession | None:
        stmt = select(UserSession).where(
            UserSession.id == session_id,
            UserSession.revoked_at.is_(None),
        )
        return self.db.scalar(stmt)

    def revoke_session_by_hash(self, token_hash: str, now: datetime) -> None:
        stmt = (
            update(UserSession)
            .where(
                UserSession.refresh_token_hash == token_hash,
                UserSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        self.db.execute(stmt)

    def revoke_session_by_id(self, session_id: str, now: datetime) -> None:
        stmt = (
            update(UserSession)
            .where(
                UserSession.id == session_id,
                UserSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        self.db.execute(stmt)
