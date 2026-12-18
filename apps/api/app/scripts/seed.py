"""Idempotent seed script for initial Kotoba users, Pon accessories, and Sprint 1 demo accounts."""

from __future__ import annotations

import os
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, assert_development_seed_allowed, get_settings
from app.db.f1_models import DailyActivity
from app.db.f2_models import PonItem
from app.db.f3_models import UserVocab, VocabItem
from app.db.learning_models import UserProfile, UserStreak
from app.db.models import User
from app.db.session import get_session_factory
from app.repositories.auth_repo import AuthRepository
from app.services.pon_service import PonService

DEFAULT_PON_CATALOG = [
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f201")),
        "slug": "red-scarf",
        "slot": "neck",
        "name_vi": "Khăn quàng ấm áp",
        "unlock_type": "streak",
        "unlock_value": 3,
        "asset_url": "/pon/accessories/red-scarf.svg",
        "rarity": "common",
        "sort_order": 1,
    },
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f202")),
        "slug": "sakura-ear",
        "slot": "ear",
        "name_vi": "Hoa anh đào cài tai",
        "unlock_type": "streak",
        "unlock_value": 7,
        "asset_url": "/pon/accessories/sakura-ear.svg",
        "rarity": "rare",
        "sort_order": 2,
    },
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f203")),
        "slug": "round-glasses",
        "slot": "eyes",
        "name_vi": "Kính tròn học giả",
        "unlock_type": "streak",
        "unlock_value": 14,
        "asset_url": "/pon/accessories/round-glasses.svg",
        "rarity": "epic",
        "sort_order": 3,
    },
    {
        "id": str(uuid.UUID("00000000-0000-4000-8000-00000000f204")),
        "slug": "hachimaki",
        "slot": "head",
        "name_vi": "Băng đô Hachimaki",
        "unlock_type": "streak",
        "unlock_value": 30,
        "asset_url": "/pon/accessories/hachimaki.svg",
        "rarity": "legendary",
        "sort_order": 4,
    },
]

SAMPLE_VOCAB = [
    ("桜", "さくら", "hoa anh đào", "ANH ĐÀO", "N5", "Mùa xuân hoa anh đào nở.", "Mùa xuân hoa anh đào nở."),
    ("習慣", "しゅうかん", "thói quen", "TẬP QUÁN", "N3", "早起きの習慣をつける。", "Tạo thói quen dậy sớm."),
    ("努力", "どりょく", "nỗ lực", "NỖ LỰC", "N3", "毎日少しずつ努力する。", "Mỗi ngày nỗ lực từng chút một."),
    ("挨拶", "あいさつ", "chào hỏi", "AI TÁT", "N4", "朝の挨拶をする。", "Chào hỏi buổi sáng."),
    ("継続", "けいぞく", "duy trì liên tục", "KẾ TỤC", "N2", "学習を継続することが大切だ。", "Điều quan trọng là duy trì việc học."),
]


def _ensure_pon_items(db: Session) -> None:
    for row in DEFAULT_PON_CATALOG:
        existing = db.scalar(select(PonItem).where(PonItem.slug == row["slug"]))
        if existing is None:
            db.add(PonItem(**row))
    db.flush()


def _seed_sample_vocab_for_user(db: Session, user: User) -> None:
    existing_count = len(list(db.scalars(select(UserVocab).where(UserVocab.user_id == user.id))))
    if existing_count > 0:
        return
    now = datetime.now(UTC)
    for word, reading, meaning_vi, han_viet, level, ex_ja, ex_vi in SAMPLE_VOCAB:
        item = VocabItem(
            owner_user_id=user.id,
            word=word,
            reading=reading,
            meaning_vi=meaning_vi,
            han_viet=han_viet,
            jlpt_level=level,
            example_ja=ex_ja,
            example_vi=ex_vi,
            source="seed",
            tags_json=["starter", level.lower()],
        )
        db.add(item)
        db.flush()
        db.add(
            UserVocab(
                user_id=user.id,
                vocab_id=item.id,
                ease=2.5,
                interval_days=0,
                reps=0,
                lapses=0,
                due_at=now,
                state="new",
            )
        )


def _seed_test_persona(
    db: Session,
    *,
    email: str,
    display_name: str,
    target_level: str,
    streak_days: int,
    freezes: int,
    xp: int,
) -> None:
    repo = AuthRepository(db)
    user = repo.get_user_by_email(email)
    if user is None:
        user = repo.create_user(
            email=email,
            role="learner",
            display_name=display_name,
            onboarding_completed=True,
        )
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    if profile is None:
        db.add(
            UserProfile(
                user_id=user.id,
                goals=["exam"],
                target_level=target_level,
                daily_goal_minutes=15,
                timezone="Asia/Ho_Chi_Minh",
            )
        )

    streak = db.scalar(select(UserStreak).where(UserStreak.user_id == user.id))
    yesterday = (datetime.now(UTC) + timedelta(hours=7) - timedelta(days=1)).date()
    if streak is None:
        streak = UserStreak(
            user_id=user.id,
            xp=xp,
            streak_days=streak_days,
            longest_streak=streak_days,
            last_studied_date=yesterday if streak_days > 0 else None,
            freezes=freezes,
        )
        db.add(streak)
    if streak_days > 0:
        yesterday_row = db.scalar(
            select(DailyActivity).where(
                DailyActivity.user_id == user.id,
                DailyActivity.date == yesterday,
            )
        )
        if yesterday_row is None:
            db.add(
                DailyActivity(
                    user_id=user.id,
                    date=yesterday,
                    xp=30,
                    cards=5,
                    goal_met=True,
                    checked_in_at=datetime.now(UTC) - timedelta(days=1),
                )
            )
    _seed_sample_vocab_for_user(db, user)
    PonService.sync_streak_unlocks(db, user_id=user.id, streak_days=streak_days)


def run_seed(settings_override: Settings | None = None) -> None:
    """Seed admin, demo learner, and Sprint 1 personas strictly in APP_ENV=development."""
    settings = settings_override or get_settings()
    assert_development_seed_allowed(settings)
    session_factory = get_session_factory(settings)
    admin_email = os.environ.get("SEED_ADMIN_EMAIL", "admin@kotoba.vn").strip().lower()
    learner_email = os.environ.get("SEED_LEARNER_EMAIL", "demo@kotoba.vn").strip().lower()

    with session_factory() as db:
        _ensure_pon_items(db)
        repo = AuthRepository(db)
        if repo.get_user_by_email(admin_email) is None:
            repo.create_user(
                email=admin_email,
                role="admin",
                display_name="Kotoba Admin",
                onboarding_completed=True,
            )
        if repo.get_user_by_email(learner_email) is None:
            demo_user = repo.create_user(
                email=learner_email,
                role="learner",
                display_name="Demo Learner",
                onboarding_completed=True,
            )
            _seed_sample_vocab_for_user(db, demo_user)

        # Spec Section 22: 3 Sprint-1 test users (newcomer, 6-day before sakura, 29-day before hachimaki)
        _seed_test_persona(
            db,
            email="newcomer@kotoba.vn",
            display_name="Người mới",
            target_level="N5",
            streak_days=0,
            freezes=0,
            xp=0,
        )
        _seed_test_persona(
            db,
            email="streak6@kotoba.vn",
            display_name="Minh (6 ngày)",
            target_level="N4",
            streak_days=6,
            freezes=0,
            xp=180,
        )
        _seed_test_persona(
            db,
            email="streak29@kotoba.vn",
            display_name="Linh (29 ngày)",
            target_level="N3",
            streak_days=29,
            freezes=2,
            xp=940,
        )
        db.commit()


if __name__ == "__main__":
    run_seed()
    print("Seed completed successfully.")
