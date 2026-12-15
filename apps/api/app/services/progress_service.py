"""Profile survey, attempt logging, streaks/XP/missions, and weak-area analytics."""

from __future__ import annotations

from collections import defaultdict
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.learning_models import ErrorReport, UserProfile, UserStreak
from app.db.models import User
from app.repositories.learning_repo import LearningRepository
from app.schemas.learning import (
    AttemptCreateRequest,
    DailyMissionPayload,
    ProfilePayload,
    StreakPonPayload,
    SurveyRequest,
)

VN_OFFSET = timedelta(hours=7)
MILESTONE_STREAKS = {3, 7, 14, 30, 60, 100}


def vn_today(now: datetime | None = None) -> date:
    ts = now or datetime.now(UTC)
    return (ts + VN_OFFSET).date()


def compute_unlocked_accessories(longest_streak: int) -> list[str]:
    accessories: list[str] = []
    if longest_streak >= 3:
        accessories.append("scarf")
    if longest_streak >= 7:
        accessories.append("bandana")
    if longest_streak >= 14:
        accessories.append("hat")
    if longest_streak >= 30:
        accessories.append("crown")
    return accessories


def compute_pon_state(
    *,
    streak_days: int,
    today_attempts: int,
    today_reviews: int,
    last_is_correct: bool | None = None,
) -> str:
    if streak_days in MILESTONE_STREAKS and (today_attempts + today_reviews) > 0:
        return "celebrate"
    if last_is_correct is False:
        return "sad"
    if (today_attempts + today_reviews) >= 5:
        return "celebrate"
    if (today_attempts + today_reviews) > 0:
        return "happy"
    return "sit"


def build_daily_missions(streak: UserStreak) -> list[DailyMissionPayload]:
    return [
        DailyMissionPayload(
            id="mission-attempts-5",
            title="Hoàn thành 5 câu luyện tập hôm nay",
            current=min(5, streak.today_attempts),
            target=5,
            completed=streak.today_attempts >= 5,
            xp_reward=25,
        ),
        DailyMissionPayload(
            id="mission-correct-3",
            title="Trả lời đúng ít nhất 3 câu",
            current=min(3, streak.today_correct),
            target=3,
            completed=streak.today_correct >= 3,
            xp_reward=20,
        ),
        DailyMissionPayload(
            id="mission-srs-3",
            title="Ôn tập 3 thẻ ghi nhớ SRS",
            current=min(3, streak.today_reviews),
            target=3,
            completed=streak.today_reviews >= 3,
            xp_reward=20,
        ),
    ]


class ProgressService:
    """Handles learner profiles, attempt tracking, streaks, XP, and weak-area analytics."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = LearningRepository(db)

    def get_profile(self, user: User) -> ProfilePayload:
        profile = self.repo.get_profile(user.id)
        if profile is None:
            return ProfilePayload(
                user_id=user.id,
                email=user.email,
                goals=[],
                target_level="N5",
                daily_goal_minutes=20,
                show_furigana=True,
                onboarding_completed=user.onboarding_completed,
            )
        return self._to_profile_payload(user, profile)

    def save_survey(self, user: User, body: SurveyRequest) -> ProfilePayload:
        profile = self.repo.upsert_profile(
            user_id=user.id,
            goals=body.goals,
            target_level=body.target_level,
            daily_goal_minutes=body.daily_goal_minutes,
        )
        user.onboarding_completed = True
        self.db.commit()
        return self._to_profile_payload(user, profile)

    def export_user_data(self, user: User, *, attempt_limit: int = 1000) -> dict[str, object]:
        """Export learner-owned profile, streak, SRS, notebook, and attempts scoped to user.id."""
        profile = self.get_profile(user).model_dump(by_alias=True)
        streak = self.get_streak_state(user).model_dump(by_alias=True)
        notebook = self.repo.list_notebook_words(user.id)
        srs_cards = self.repo.list_due_srs_cards(
            user.id, datetime.now(UTC) + timedelta(days=36500), limit=5000
        )
        attempts = self.repo.list_user_attempts(user.id, limit=attempt_limit)
        return {
            "exportedAt": datetime.now(UTC).isoformat(),
            "user": {
                "id": user.id,
                "email": user.email,
                "displayName": user.display_name,
                "role": user.role,
                "onboardingCompleted": user.onboarding_completed,
                "createdAt": user.created_at.isoformat(),
            },
            "profile": profile,
            "streak": streak,
            "notebookWords": [
                {
                    "id": w.id,
                    "word": w.word,
                    "reading": w.reading,
                    "hanViet": w.han_viet,
                    "meaning": w.meaning,
                    "level": w.level,
                    "notes": w.notes,
                    "isKnown": w.is_known,
                    "needsAttention": w.needs_attention,
                    "createdAt": w.created_at.isoformat(),
                }
                for w in notebook
            ],
            "srsCards": [
                {
                    "id": c.id,
                    "cardKey": c.card_key,
                    "itemType": c.item_type,
                    "level": c.level,
                    "prompt": c.prompt,
                    "reading": c.reading,
                    "meaning": c.meaning,
                    "ease": c.ease,
                    "intervalDays": c.interval_days,
                    "repetitions": c.repetitions,
                    "lapses": c.lapses,
                    "state": c.state,
                    "dueAt": c.due_at.isoformat(),
                }
                for c in srs_cards
            ],
            "attempts": [
                {
                    "id": a.id,
                    "questionId": a.question_id,
                    "skill": a.skill,
                    "level": a.level,
                    "isCorrect": a.is_correct,
                    "timeSpentMs": a.time_spent_ms,
                    "createdAt": a.created_at.isoformat(),
                }
                for a in attempts
            ],
        }

    def delete_user_account(self, user: User) -> None:
        """Delete user account + cascaded learner tables while anonymizing error reports."""
        self.db.execute(
            update(ErrorReport)
            .where(ErrorReport.user_id == user.id)
            .values(user_id=None)
        )
        db_user = self.db.scalar(select(User).where(User.id == user.id))
        if db_user is not None:
            self.db.delete(db_user)
        self.db.commit()

    @staticmethod
    def _to_profile_payload(user: User, profile: UserProfile) -> ProfilePayload:
        return ProfilePayload(
            user_id=user.id,
            email=user.email,
            goals=list(profile.goals),
            target_level=profile.target_level,
            daily_goal_minutes=profile.daily_goal_minutes,
            show_furigana=profile.show_furigana,
            onboarding_completed=user.onboarding_completed,
        )

    def _rollover_streak_day(self, streak: UserStreak, today: date) -> None:
        if streak.last_studied_date == today:
            return
        streak.today_attempts = 0
        streak.today_correct = 0
        streak.today_reviews = 0
        if streak.last_studied_date == today - timedelta(days=1):
            streak.streak_days += 1
        else:
            streak.streak_days = 1
        streak.last_studied_date = today
        streak.longest_streak = max(streak.longest_streak, streak.streak_days)

    def apply_study_activity(
        self,
        *,
        user_id: str,
        xp_earned: int,
        is_attempt: bool = False,
        is_correct: bool = False,
        is_srs_review: bool = False,
        now: datetime | None = None,
    ) -> UserStreak:
        today = vn_today(now)
        streak = self.repo.get_or_create_streak(user_id)
        self._rollover_streak_day(streak, today)
        streak.xp += max(0, xp_earned)
        if is_attempt:
            streak.today_attempts += 1
            if is_correct:
                streak.today_correct += 1
        if is_srs_review:
            streak.today_reviews += 1
        return streak

    def record_attempt(
        self, user: User, body: AttemptCreateRequest
    ) -> tuple[dict[str, object], StreakPonPayload]:
        attempt = self.repo.add_attempt(
            user_id=user.id,
            question_id=body.question_id,
            question_prompt=body.question_prompt,
            answer=body.answer,
            is_correct=body.is_correct,
            time_spent_ms=body.time_spent_ms,
            skill=body.skill,
            level=body.level,
            grammar_point_id=body.grammar_point_id,
            kanji_literal=body.kanji_literal,
        )
        xp_earned = 10 if body.is_correct else 3
        streak = self.apply_study_activity(
            user_id=user.id,
            xp_earned=xp_earned,
            is_attempt=True,
            is_correct=body.is_correct,
        )
        self.db.commit()

        attempt_data = {
            "id": attempt.id,
            "questionId": attempt.question_id,
            "skill": attempt.skill,
            "level": attempt.level,
            "isCorrect": attempt.is_correct,
            "timeSpentMs": attempt.time_spent_ms,
            "xpEarned": xp_earned,
            "createdAt": attempt.created_at.isoformat(),
        }
        streak_payload = self._build_streak_payload(streak, last_is_correct=body.is_correct)
        return attempt_data, streak_payload

    def get_streak_state(self, user: User, now: datetime | None = None) -> StreakPonPayload:
        streak = self.repo.get_or_create_streak(user.id)
        today = vn_today(now)
        if streak.last_studied_date is not None and streak.last_studied_date < today - timedelta(
            days=1
        ):
            streak.streak_days = 0
            streak.today_attempts = 0
            streak.today_correct = 0
            streak.today_reviews = 0
        elif streak.last_studied_date is not None and streak.last_studied_date < today:
            streak.today_attempts = 0
            streak.today_correct = 0
            streak.today_reviews = 0
        self.db.commit()
        return self._build_streak_payload(streak)

    @staticmethod
    def _build_streak_payload(
        streak: UserStreak, *, last_is_correct: bool | None = None
    ) -> StreakPonPayload:
        return StreakPonPayload(
            xp=streak.xp,
            streak_days=streak.streak_days,
            longest_streak=streak.longest_streak,
            today_attempts=streak.today_attempts,
            today_correct=streak.today_correct,
            today_reviews=streak.today_reviews,
            pon_state=compute_pon_state(
                streak_days=streak.streak_days,
                today_attempts=streak.today_attempts,
                today_reviews=streak.today_reviews,
                last_is_correct=last_is_correct,
            ),
            unlocked_accessories=compute_unlocked_accessories(streak.longest_streak),
            daily_missions=build_daily_missions(streak),
        )

    def analyze_weak_areas(self, user: User) -> dict[str, object]:
        attempts = self.repo.list_user_attempts(user.id, limit=500)
        by_skill: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "correct": 0, "timeMs": 0})
        by_grammar: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "correct": 0})
        by_kanji: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "correct": 0})

        for item in attempts:
            sb = by_skill[item.skill]
            sb["total"] += 1
            sb["correct"] += int(item.is_correct)
            sb["timeMs"] += item.time_spent_ms

            if item.grammar_point_id:
                gb = by_grammar[item.grammar_point_id]
                gb["total"] += 1
                gb["correct"] += int(item.is_correct)

            if item.kanji_literal:
                kb = by_kanji[item.kanji_literal]
                kb["total"] += 1
                kb["correct"] += int(item.is_correct)

        def _summarize(buckets: dict[str, dict[str, int]], key_name: str) -> list[dict[str, object]]:
            rows: list[dict[str, object]] = []
            for key, stats in buckets.items():
                total = stats["total"]
                correct = stats["correct"]
                accuracy = round((correct / total) * 100) if total > 0 else 0
                rows.append(
                    {
                        key_name: key,
                        "attempts": total,
                        "correct": correct,
                        "accuracy": accuracy,
                        "masteryScore": round(accuracy * min(1.0, total / 5), 1),
                    }
                )
            rows.sort(key=lambda r: (int(str(r["accuracy"])), -int(str(r["attempts"]))))
            return rows

        skill_rows = _summarize(by_skill, "skill")
        grammar_rows = _summarize(by_grammar, "grammarPointId")
        kanji_rows = _summarize(by_kanji, "kanjiLiteral")

        profile = self.repo.get_profile(user.id)
        target_level = profile.target_level if profile else "N5"
        if target_level == "Mới bắt đầu":
            target_level = "N5"

        recommendations: list[dict[str, object]] = []
        if skill_rows:
            weakest = skill_rows[0]
            recommendations.append(
                {
                    "type": "skill_practice",
                    "skill": weakest["skill"],
                    "level": target_level,
                    "reason": (
                        f"Kỹ năng {weakest['skill']} hiện đạt {weakest['accuracy']}% độ chính xác. "
                        "Nên luyện 10 câu trọng tâm ngay."
                    ),
                }
            )
        if grammar_rows:
            weak_g = grammar_rows[0]
            recommendations.append(
                {
                    "type": "grammar_review",
                    "grammarPointId": weak_g["grammarPointId"],
                    "level": target_level,
                    "reason": (
                        f"Mẫu ngữ pháp {weak_g['grammarPointId']} cần củng cố "
                        f"({weak_g['accuracy']}% đúng)."
                    ),
                }
            )
        if kanji_rows:
            weak_k = kanji_rows[0]
            recommendations.append(
                {
                    "type": "kanji_review",
                    "kanjiLiteral": weak_k["kanjiLiteral"],
                    "level": target_level,
                    "reason": f"Chữ Hán {weak_k['kanjiLiteral']} có tỷ lệ đúng {weak_k['accuracy']}%.",
                }
            )
        if not recommendations:
            recommendations.append(
                {
                    "type": "starter_session",
                    "skill": "vocab",
                    "level": target_level,
                    "reason": "Bạn chưa có lịch sử câu trả lời. Hãy bắt đầu phiên 10 câu đầu tiên nhé!",
                }
            )

        return {
            "totalAttempts": len(attempts),
            "skills": skill_rows,
            "grammarPoints": grammar_rows,
            "kanji": kanji_rows,
            "recommendations": recommendations,
        }
