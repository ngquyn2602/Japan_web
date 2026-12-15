"""Pluggable Spaced Repetition Scheduler with SM-2 implementation (FSRS-ready interface)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal, Protocol

SrsRating = Literal["again", "hard", "good", "easy"] | int


@dataclass(frozen=True)
class SrsScheduleState:
    ease: float = 2.5
    interval_days: int = 0
    repetitions: int = 0
    lapses: int = 0
    state: str = "new"


@dataclass(frozen=True)
class SrsScheduleResult:
    ease: float
    interval_days: int
    repetitions: int
    lapses: int
    state: str
    due_at: datetime
    algorithm: str


class SrsScheduler(Protocol):
    """Protocol allowing SM-2 to be replaced cleanly by FSRS later."""

    algorithm_name: str

    def schedule(
        self,
        current: SrsScheduleState,
        rating: SrsRating,
        *,
        now: datetime | None = None,
    ) -> SrsScheduleResult:
        """Compute the next review state and due timestamp."""
        ...


def _rating_to_sm2_quality(rating: SrsRating) -> int:
    if isinstance(rating, int):
        return max(0, min(5, value := rating))  # noqa: F841
    mapping = {
        "again": 1,
        "hard": 3,
        "good": 4,
        "easy": 5,
    }
    return mapping[rating]


class Sm2Scheduler:
    """SuperMemo 2 (SM-2) scheduler with 1.3 ease floor and lapse tracking."""

    algorithm_name = "sm2"

    def schedule(
        self,
        current: SrsScheduleState,
        rating: SrsRating,
        *,
        now: datetime | None = None,
    ) -> SrsScheduleResult:
        timestamp = now or datetime.now(UTC)
        quality = _rating_to_sm2_quality(rating)

        ease = current.ease
        repetitions = current.repetitions
        lapses = current.lapses

        # Standard SM-2 ease factor update
        ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
        ease = round(max(1.3, ease), 2)

        if quality < 3:
            repetitions = 0
            interval_days = 1
            lapses += 1
            state = "relearning"
        else:
            repetitions += 1
            if repetitions == 1:
                interval_days = 1
            elif repetitions == 2:
                interval_days = 6
            else:
                interval_days = max(1, round(current.interval_days * ease))

            if quality == 3 and repetitions == 1:
                interval_days = 1
            elif quality == 5 and repetitions >= 2:
                interval_days = max(interval_days + 1, round(interval_days * 1.15))

            state = "review" if interval_days >= 6 else "learning"

        return SrsScheduleResult(
            ease=ease,
            interval_days=interval_days,
            repetitions=repetitions,
            lapses=lapses,
            state=state,
            due_at=timestamp + timedelta(days=interval_days),
            algorithm=self.algorithm_name,
        )


LEECH_LAPSE_THRESHOLD = 8


class SimplifiedSm2Scheduler:
    """F3 Simplified SM-2 scheduler implementing Again/Hard/Good/Easy (1d/3d/round*ease)."""

    algorithm_name = "simplified_sm2"

    def schedule(
        self,
        current: SrsScheduleState,
        rating: SrsRating,
        *,
        now: datetime | None = None,
        in_session: bool = True,
    ) -> SrsScheduleResult:
        timestamp = now or datetime.now(UTC)
        label = self._normalize_rating(rating)

        ease = current.ease
        repetitions = current.repetitions
        lapses = current.lapses

        if label == "again":
            lapses += 1
            ease = round(max(1.3, ease - 0.2), 2)
            repetitions = 0
            interval_days = 1
            state = "relearning"
            due_at = (
                timestamp + timedelta(minutes=10)
                if in_session
                else timestamp + timedelta(days=1)
            )
        elif label == "hard":
            ease = round(max(1.3, ease - 0.15), 2)
            repetitions += 1
            interval_days = max(1, round(current.interval_days * 1.2))
            state = "review" if interval_days >= 3 else "learning"
            due_at = timestamp + timedelta(days=interval_days)
        elif label == "good":
            ease = round(max(1.3, ease), 2)
            if repetitions == 0:
                interval_days = 1
            elif repetitions == 1:
                interval_days = 3
            else:
                interval_days = max(1, round(current.interval_days * ease))
            repetitions += 1
            state = "review" if interval_days >= 3 else "learning"
            due_at = timestamp + timedelta(days=interval_days)
        else:  # easy
            if repetitions == 0:
                good_interval = 1
            elif repetitions == 1:
                good_interval = 3
            else:
                good_interval = max(1, round(current.interval_days * ease))
            interval_days = max(1, round(good_interval * 1.3))
            ease = round(max(1.3, ease + 0.15), 2)
            repetitions += 1
            state = "review" if interval_days >= 3 else "learning"
            due_at = timestamp + timedelta(days=interval_days)

        return SrsScheduleResult(
            ease=ease,
            interval_days=interval_days,
            repetitions=repetitions,
            lapses=lapses,
            state=state,
            due_at=due_at,
            algorithm=self.algorithm_name,
        )

    @staticmethod
    def _normalize_rating(rating: SrsRating) -> Literal["again", "hard", "good", "easy"]:
        if isinstance(rating, str):
            return rating
        if rating <= 2:
            return "again"
        if rating == 3:
            return "hard"
        if rating == 4:
            return "good"
        return "easy"
