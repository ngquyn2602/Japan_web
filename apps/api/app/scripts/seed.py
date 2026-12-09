"""Idempotent seed script for initial Kotoba users."""

from __future__ import annotations

import os

from app.core.config import get_settings
from app.db.session import get_session_factory
from app.repositories.auth_repo import AuthRepository


def run_seed() -> None:
    """Seed default admin and learner accounts if absent."""
    settings = get_settings()
    session_factory = get_session_factory(settings)
    admin_email = os.environ.get("SEED_ADMIN_EMAIL", "admin@kotoba.vn").strip().lower()
    learner_email = os.environ.get("SEED_LEARNER_EMAIL", "demo@kotoba.vn").strip().lower()

    with session_factory() as db:
        repo = AuthRepository(db)
        if repo.get_user_by_email(admin_email) is None:
            repo.create_user(
                email=admin_email,
                role="admin",
                display_name="Kotoba Admin",
                onboarding_completed=True,
            )
        if repo.get_user_by_email(learner_email) is None:
            repo.create_user(
                email=learner_email,
                role="learner",
                display_name="Demo Learner",
                onboarding_completed=True,
            )
        db.commit()


if __name__ == "__main__":
    run_seed()
    print("Seed completed successfully.")
