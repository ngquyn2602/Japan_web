"""F3 Vocabulary & Simplified SM-2 Spaced Repetition Service."""

from __future__ import annotations

import csv
import io
from datetime import UTC, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.errors import AppError, NotFoundError
from app.db.f3_models import ReviewLog, UserVocab, VocabItem
from app.db.learning_models import UserProfile
from app.db.models import User
from app.schemas.learning import JlptLevelCode
from app.schemas.streak import ActivityEventRequest
from app.schemas.vocab_srs import (
    ReviewBatchRequest,
    ReviewBatchResultPayload,
    ReviewItemResultPayload,
    SrsLimitsPayload,
    SrsQueuePayload,
    VocabCreateRequest,
    VocabEntryPayload,
    VocabImportRequest,
    VocabImportResultPayload,
)
from app.services.srs_scheduler import (
    LEECH_LAPSE_THRESHOLD,
    SimplifiedSm2Scheduler,
    SrsScheduleState,
)
from app.services.streak_service import StreakService

VALID_LEVELS: dict[str, JlptLevelCode] = {
    "N5": "N5",
    "N4": "N4",
    "N3": "N3",
    "N2": "N2",
    "N1": "N1",
}


def _coerce_level(raw: str, fallback: JlptLevelCode) -> JlptLevelCode:
    return VALID_LEVELS.get(raw.strip().upper(), fallback)


def _ensure_utc(ts: datetime | None) -> datetime:
    if ts is None:
        return datetime.now(UTC)
    return ts.replace(tzinfo=UTC) if ts.tzinfo is None else ts.astimezone(UTC)


def _leech_hint_for(entry: UserVocab) -> str | None:
    if not entry.is_leech:
        return None
    item = entry.vocab_item
    if item.mnemonic_vi.strip():
        return f"Từ khó nhớ ({entry.lapses} lần quên) · Mẹo nhớ: {item.mnemonic_vi.strip()}"
    if item.han_viet and item.han_viet.strip():
        return (
            f"Từ khó nhớ ({entry.lapses} lần quên) · Hãy liên kết âm Hán-Việt: {item.han_viet.strip()}"
        )
    return f"Từ khó nhớ ({entry.lapses} lần quên) · Hãy đặt thêm câu ví dụ ngắn trong ghi chú."


def _to_vocab_payload(
    entry: UserVocab, *, choices: list[str] | None = None
) -> VocabEntryPayload:
    item = entry.vocab_item
    return VocabEntryPayload(
        id=entry.id,
        vocab_id=item.id,
        word=item.word,
        reading=item.reading,
        meaning_vi=item.meaning_vi,
        han_viet=item.han_viet,
        jlpt_level=item.jlpt_level,
        part_of_speech=item.part_of_speech,
        example_ja=item.example_ja,
        example_vi=item.example_vi,
        audio_url=item.audio_url,
        source=item.source,
        tags=list(item.tags_json or []),
        notes=entry.notes,
        mnemonic_vi=item.mnemonic_vi,
        ease=entry.ease,
        interval_days=entry.interval_days,
        reps=entry.reps,
        lapses=entry.lapses,
        state=entry.state,
        is_leech=entry.is_leech,
        leech_hint=_leech_hint_for(entry),
        due_at=entry.due_at,
        last_reviewed_at=entry.last_reviewed_at,
        choices=choices or [],
    )


class VocabSrsService:
    """Manages user vocabulary entries, CSV/Anki imports, SM-2 queue/reviews, and undo."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.scheduler = SimplifiedSm2Scheduler()
        self.streaks = StreakService(db)

    def _get_or_create_profile(self, user_id: str) -> UserProfile:
        profile = self.db.scalar(
            select(UserProfile).where(UserProfile.user_id == user_id)
        )
        if profile is None:
            profile = UserProfile(user_id=user_id, goals=[], target_level="N5")
            self.db.add(profile)
            self.db.flush()
        return profile

    def create_or_get_vocab(
        self, user: User, body: VocabCreateRequest, *, commit: bool = True
    ) -> VocabEntryPayload:
        word = body.word.strip()
        reading = body.reading.strip()

        existing = self.db.scalar(
            select(UserVocab)
            .join(VocabItem, VocabItem.id == UserVocab.vocab_id)
            .options(joinedload(UserVocab.vocab_item))
            .where(
                UserVocab.user_id == user.id,
                VocabItem.word == word,
                VocabItem.reading == reading,
            )
        )
        if existing is not None:
            if body.notes.strip():
                existing.notes = body.notes.strip()
            if body.tags:
                merged = list(dict.fromkeys([*(existing.vocab_item.tags_json or []), *body.tags]))
                existing.vocab_item.tags_json = merged
            if commit:
                self.db.commit()
            return _to_vocab_payload(existing)

        vocab = VocabItem(
            owner_user_id=user.id,
            word=word,
            reading=reading,
            meaning_vi=body.meaning_vi.strip(),
            han_viet=body.han_viet.strip() if body.han_viet else None,
            jlpt_level=body.jlpt_level,
            part_of_speech=body.part_of_speech.strip() or "noun",
            example_ja=body.example_ja.strip(),
            example_vi=body.example_vi.strip(),
            audio_url=body.audio_url.strip() if body.audio_url else None,
            source=body.source.strip() or "manual",
            tags_json=[t.strip() for t in body.tags if t.strip()],
            mnemonic_vi=body.mnemonic_vi.strip(),
        )
        self.db.add(vocab)
        self.db.flush()

        entry = UserVocab(
            user_id=user.id,
            vocab_id=vocab.id,
            ease=2.5,
            interval_days=0,
            reps=0,
            lapses=0,
            due_at=datetime.now(UTC),
            state="new",
            notes=body.notes.strip(),
            is_leech=False,
        )
        self.db.add(entry)
        self.db.flush()
        entry.vocab_item = vocab
        if commit:
            self.db.commit()
        return _to_vocab_payload(entry)

    def list_vocab(
        self,
        user: User,
        *,
        tag: str | None = None,
        level: str | None = None,
        q: str | None = None,
        state: str | None = None,
    ) -> list[VocabEntryPayload]:
        stmt = (
            select(UserVocab)
            .join(VocabItem, VocabItem.id == UserVocab.vocab_id)
            .options(joinedload(UserVocab.vocab_item))
            .where(UserVocab.user_id == user.id)
            .order_by(UserVocab.created_at.desc())
        )
        if level:
            stmt = stmt.where(VocabItem.jlpt_level == level.strip().upper())
        if state:
            stmt = stmt.where(UserVocab.state == state.strip().lower())

        entries = list(self.db.scalars(stmt))
        query_norm = q.strip().lower() if q else ""
        tag_norm = tag.strip().lower() if tag else ""

        filtered: list[VocabEntryPayload] = []
        for entry in entries:
            item = entry.vocab_item
            if tag_norm and not any(t.lower() == tag_norm for t in (item.tags_json or [])):
                continue
            if query_norm:
                haystack = " ".join(
                    [
                        item.word,
                        item.reading,
                        item.meaning_vi,
                        item.han_viet or "",
                        entry.notes,
                    ]
                ).lower()
                if query_norm not in haystack:
                    continue
            filtered.append(_to_vocab_payload(entry))
        return filtered

    def import_vocab(
        self, user: User, body: VocabImportRequest
    ) -> VocabImportResultPayload:
        lines = [ln for ln in body.content.splitlines() if ln.strip() and not ln.strip().startswith("#")]
        if not lines:
            raise AppError(
                "Nội dung import trống. Vui lòng nhập dữ liệu CSV hoặc Anki TSV.",
                status_code=400,
                code="EMPTY_IMPORT",
            )

        detected_format = body.format
        if detected_format == "auto":
            detected_format = "anki" if "\t" in lines[0] else "csv"

        imported: list[VocabEntryPayload] = []
        skipped = 0

        if detected_format == "anki":
            for raw_line in lines:
                cols = [c.strip() for c in raw_line.split("\t")]
                if len(cols) < 2 or not cols[0]:
                    skipped += 1
                    continue
                word = cols[0]
                if len(cols) == 2:
                    reading, meaning_vi, han_viet = "", cols[1], None
                    raw_level = ""
                    extra_tags: list[str] = []
                else:
                    reading = cols[1]
                    meaning_vi = cols[2] or cols[1]
                    han_viet = cols[3] if len(cols) > 3 and cols[3] else None
                    raw_level = cols[4] if len(cols) > 4 and cols[4] else ""
                    extra_tags = (
                        [t.strip() for t in cols[5].split(",") if t.strip()]
                        if len(cols) > 5 and cols[5]
                        else []
                    )
                if not meaning_vi:
                    skipped += 1
                    continue
                level_val = _coerce_level(raw_level, body.default_level)
                entry = self.create_or_get_vocab(
                    user,
                    VocabCreateRequest(
                        word=word,
                        reading=reading,
                        meaning_vi=meaning_vi,
                        han_viet=han_viet,
                        level=level_val,
                        source="anki",
                        tags=list(dict.fromkeys([*body.default_tags, *extra_tags])),
                    ),
                    commit=False,
                )
                imported.append(entry)
        else:
            reader = csv.DictReader(io.StringIO("\n".join(lines)))
            fieldnames = {f.strip().lower() for f in (reader.fieldnames or [])}
            if "word" not in fieldnames or not (
                {"meaning_vi", "meaning", "nghia"} & fieldnames
            ):
                raise AppError(
                    "File CSV cần ít nhất 2 cột 'word' và 'meaning_vi' (hoặc 'meaning').",
                    status_code=400,
                    code="INVALID_CSV_HEADER",
                )
            for row in reader:
                norm_row = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
                word = norm_row.get("word", "")
                meaning_vi = (
                    norm_row.get("meaning_vi")
                    or norm_row.get("meaning")
                    or norm_row.get("nghia")
                    or ""
                )
                if not word or not meaning_vi:
                    skipped += 1
                    continue
                raw_lvl = norm_row.get("jlpt_level") or norm_row.get("level") or ""
                level_val = _coerce_level(raw_lvl, body.default_level)
                raw_tags = norm_row.get("tags", "")
                row_tags = [
                    t.strip()
                    for t in raw_tags.split("|" if "|" in raw_tags else ",")
                    if t.strip()
                ]
                entry = self.create_or_get_vocab(
                    user,
                    VocabCreateRequest(
                        word=word,
                        reading=norm_row.get("reading", ""),
                        meaning_vi=meaning_vi,
                        han_viet=norm_row.get("han_viet") or None,
                        level=level_val,
                        part_of_speech=norm_row.get("part_of_speech") or "noun",
                        example_ja=norm_row.get("example_ja") or "",
                        example_vi=norm_row.get("example_vi") or "",
                        source="csv",
                        tags=list(dict.fromkeys([*body.default_tags, *row_tags])),
                        notes=norm_row.get("notes") or "",
                        mnemonic_vi=norm_row.get("mnemonic_vi") or "",
                    ),
                    commit=False,
                )
                imported.append(entry)

        self.db.commit()
        return VocabImportResultPayload(
            imported_count=len(imported),
            skipped_count=skipped,
            items=imported,
        )

    def update_limits(
        self, user: User, *, daily_new_limit: int, daily_review_limit: int
    ) -> SrsLimitsPayload:
        profile = self._get_or_create_profile(user.id)
        profile.daily_new_limit = daily_new_limit
        profile.daily_review_limit = daily_review_limit
        self.db.commit()
        new_done, review_done = self._count_done_today(user.id, datetime.now(UTC))
        return SrsLimitsPayload(
            new_limit=daily_new_limit,
            review_limit=daily_review_limit,
            new_done_today=new_done,
            review_done_today=review_done,
        )

    def _count_done_today(self, user_id: str, now: datetime) -> tuple[int, int]:
        tz_name = self.streaks.get_user_timezone(user_id)
        tz = ZoneInfo(tz_name)
        local_today = now.astimezone(tz).date()
        start_local = datetime.combine(local_today, time.min, tzinfo=tz)
        end_local = start_local + timedelta(days=1)
        start_utc = start_local.astimezone(UTC)
        end_utc = end_local.astimezone(UTC)

        logs = list(
            self.db.scalars(
                select(ReviewLog).where(
                    ReviewLog.user_id == user_id,
                    ReviewLog.undone_at.is_(None),
                    ReviewLog.reviewed_at >= start_utc,
                    ReviewLog.reviewed_at < end_utc,
                )
            )
        )
        new_done = 0
        review_done = 0
        for log in logs:
            prev_state = (log.prev_state_json or {}).get("state")
            if prev_state == "new":
                new_done += 1
            else:
                review_done += 1
        return new_done, review_done

    def get_queue(
        self,
        user: User,
        *,
        new_limit: int | None = None,
        review_limit: int | None = None,
        now: datetime | None = None,
    ) -> SrsQueuePayload:
        ts = _ensure_utc(now)
        profile = self._get_or_create_profile(user.id)
        effective_new_limit = new_limit if new_limit is not None else profile.daily_new_limit
        effective_review_limit = (
            review_limit if review_limit is not None else profile.daily_review_limit
        )
        new_done, review_done = self._count_done_today(user.id, ts)

        due_budget = max(0, effective_review_limit - review_done)
        new_budget = max(0, effective_new_limit - new_done)

        due_entries: list[UserVocab] = []
        if due_budget > 0:
            due_entries = list(
                self.db.scalars(
                    select(UserVocab)
                    .options(joinedload(UserVocab.vocab_item))
                    .where(
                        UserVocab.user_id == user.id,
                        UserVocab.state != "new",
                        UserVocab.due_at <= ts,
                    )
                    .order_by(UserVocab.due_at.asc())
                    .limit(due_budget)
                )
            )

        new_entries: list[UserVocab] = []
        if new_budget > 0:
            new_entries = list(
                self.db.scalars(
                    select(UserVocab)
                    .options(joinedload(UserVocab.vocab_item))
                    .where(
                        UserVocab.user_id == user.id,
                        UserVocab.state == "new",
                    )
                    .order_by(UserVocab.created_at.asc())
                    .limit(new_budget)
                )
            )

        combined = [*due_entries, *new_entries]
        distractor_pool = [e.vocab_item.meaning_vi for e in combined]
        queue_payload: list[VocabEntryPayload] = []
        for idx, entry in enumerate(combined):
            correct = entry.vocab_item.meaning_vi
            others = [m for i, m in enumerate(distractor_pool) if i != idx and m != correct][:3]
            choices = [correct, *others]
            queue_payload.append(_to_vocab_payload(entry, choices=choices))

        self.db.commit()
        return SrsQueuePayload(
            queue=queue_payload,
            due_count=len(due_entries),
            new_count=len(new_entries),
            limits=SrsLimitsPayload(
                new_limit=effective_new_limit,
                review_limit=effective_review_limit,
                new_done_today=new_done,
                review_done_today=review_done,
            ),
            review_modes=["flashcard", "type_reading", "mcq_4", "listening_mcq"],
        )

    def submit_reviews_batch(
        self,
        user: User,
        body: ReviewBatchRequest,
        *,
        now: datetime | None = None,
    ) -> ReviewBatchResultPayload:
        server_now = _ensure_utc(now)
        results: list[ReviewItemResultPayload] = []
        dedup_count = 0
        new_logs_count = 0
        recent_logs_count = 0
        stale_logs_count = 0
        total_duration_ms = 0
        recent_duration_ms = 0
        stale_duration_ms = 0
        first_recent_event_id: str | None = None
        first_recent_ts: datetime | None = None
        first_stale_event_id: str | None = None
        first_stale_ts: datetime | None = None
        cutoff_48h = server_now - timedelta(hours=48)

        for idx, item in enumerate(body.items):
            existing_log = self.db.scalar(
                select(ReviewLog).where(
                    ReviewLog.user_id == user.id,
                    ReviewLog.client_event_id == item.client_event_id,
                )
            )
            entry = self.db.scalar(
                select(UserVocab)
                .options(joinedload(UserVocab.vocab_item))
                .where(
                    UserVocab.id == item.user_vocab_id,
                    UserVocab.user_id == user.id,
                )
            )
            if entry is None:
                raise NotFoundError("Không tìm thấy từ vựng SRS trong tài khoản của bạn.")

            if existing_log is not None:
                dedup_count += 1
                results.append(
                    ReviewItemResultPayload(
                        user_vocab_id=entry.id,
                        client_event_id=existing_log.client_event_id,
                        deduplicated=True,
                        grade=existing_log.grade,
                        ease=entry.ease,
                        interval_days=entry.interval_days,
                        reps=entry.reps,
                        lapses=entry.lapses,
                        state=entry.state,
                        is_leech=entry.is_leech,
                        due_at=entry.due_at,
                    )
                )
                continue

            reviewed_ts = (
                _ensure_utc(item.reviewed_at)
                if item.reviewed_at
                else server_now + timedelta(microseconds=idx)
            )
            prev_snapshot: dict[str, object] = {
                "ease": entry.ease,
                "interval_days": entry.interval_days,
                "reps": entry.reps,
                "lapses": entry.lapses,
                "state": entry.state,
                "is_leech": entry.is_leech,
                "due_at": entry.due_at.isoformat(),
                "last_reviewed_at": (
                    entry.last_reviewed_at.isoformat() if entry.last_reviewed_at else None
                ),
            }

            scheduled = self.scheduler.schedule(
                SrsScheduleState(
                    ease=entry.ease,
                    interval_days=entry.interval_days,
                    repetitions=entry.reps,
                    lapses=entry.lapses,
                    state=entry.state,
                ),
                item.grade,
                now=reviewed_ts,
                in_session=body.in_session,
            )

            entry.ease = scheduled.ease
            entry.interval_days = scheduled.interval_days
            entry.reps = scheduled.repetitions
            entry.lapses = scheduled.lapses
            entry.state = scheduled.state
            entry.due_at = scheduled.due_at
            entry.last_reviewed_at = reviewed_ts
            entry.is_leech = scheduled.lapses >= LEECH_LAPSE_THRESHOLD

            log = ReviewLog(
                user_id=user.id,
                vocab_id=entry.vocab_id,
                user_vocab_id=entry.id,
                grade=item.grade,
                duration_ms=item.duration_ms,
                mode=item.mode,
                reviewed_at=reviewed_ts,
                client_event_id=item.client_event_id,
                prev_state_json=prev_snapshot,
            )
            self.db.add(log)
            new_logs_count += 1
            total_duration_ms += item.duration_ms
            if reviewed_ts >= cutoff_48h:
                recent_logs_count += 1
                recent_duration_ms += item.duration_ms
                if first_recent_event_id is None:
                    first_recent_event_id = item.client_event_id
                    first_recent_ts = reviewed_ts
            else:
                stale_logs_count += 1
                stale_duration_ms += item.duration_ms
                if first_stale_event_id is None:
                    first_stale_event_id = item.client_event_id
                    first_stale_ts = reviewed_ts

            results.append(
                ReviewItemResultPayload(
                    user_vocab_id=entry.id,
                    client_event_id=item.client_event_id,
                    deduplicated=False,
                    grade=item.grade,
                    ease=entry.ease,
                    interval_days=entry.interval_days,
                    reps=entry.reps,
                    lapses=entry.lapses,
                    state=entry.state,
                    is_leech=entry.is_leech,
                    due_at=entry.due_at,
                )
            )

        self.db.flush()

        streak_summary = self.streaks.get_streak(user, now=server_now)
        if stale_logs_count > 0 and first_stale_event_id is not None:
            event_res = self.streaks.record_internal_activity_event(
                user,
                ActivityEventRequest(
                    client_event_id=f"srs-reviews-stale:{first_stale_event_id}",
                    event_type="card_review",
                    occurred_at=first_stale_ts,
                    count=stale_logs_count,
                    duration_seconds=round(stale_duration_ms / 1000),
                ),
                now=server_now,
            )
            streak_summary = event_res.streak
        if recent_logs_count > 0 and first_recent_event_id is not None:
            event_res = self.streaks.record_internal_activity_event(
                user,
                ActivityEventRequest(
                    client_event_id=f"srs-reviews:{first_recent_event_id}",
                    event_type="card_review",
                    occurred_at=first_recent_ts,
                    count=recent_logs_count,
                    duration_seconds=round(recent_duration_ms / 1000),
                ),
                now=server_now,
            )
            streak_summary = event_res.streak

        return ReviewBatchResultPayload(
            processed=new_logs_count,
            deduplicated_count=dedup_count,
            results=results,
            streak=streak_summary,
        )

    def undo_last_review(self, user: User) -> VocabEntryPayload:
        last_log = self.db.scalar(
            select(ReviewLog)
            .where(ReviewLog.user_id == user.id, ReviewLog.undone_at.is_(None))
            .order_by(ReviewLog.reviewed_at.desc(), ReviewLog.id.desc())
            .limit(1)
        )
        if last_log is None or not last_log.prev_state_json:
            raise NotFoundError("Không có lượt ôn tập nào gần đây để hoàn tác.")

        entry = self.db.scalar(
            select(UserVocab)
            .options(joinedload(UserVocab.vocab_item))
            .where(
                UserVocab.id == last_log.user_vocab_id,
                UserVocab.user_id == user.id,
            )
        )
        if entry is None:
            raise NotFoundError("Không tìm thấy thẻ từ vựng cần hoàn tác.")

        prev = last_log.prev_state_json
        entry.ease = float(str(prev.get("ease", 2.5)))
        entry.interval_days = int(str(prev.get("interval_days", 0)))
        entry.reps = int(str(prev.get("reps", 0)))
        entry.lapses = int(str(prev.get("lapses", 0)))
        entry.state = str(prev.get("state", "new"))
        entry.is_leech = bool(prev.get("is_leech", False))
        due_iso = prev.get("due_at")
        if isinstance(due_iso, str):
            entry.due_at = datetime.fromisoformat(due_iso)
        last_iso = prev.get("last_reviewed_at")
        entry.last_reviewed_at = datetime.fromisoformat(last_iso) if isinstance(last_iso, str) else None
        last_log.undone_at = datetime.now(UTC)

        self.db.commit()
        return _to_vocab_payload(entry)

    def delete_vocab(self, user: User, user_vocab_id: str) -> dict[str, object]:
        entry = self.db.scalar(
            select(UserVocab)
            .options(joinedload(UserVocab.vocab_item))
            .where(
                UserVocab.id == user_vocab_id,
                UserVocab.user_id == user.id,
            )
        )
        if entry is None:
            raise NotFoundError("Không tìm thấy từ vựng trong sổ từ của bạn.")

        vocab_item = entry.vocab_item
        for log in list(
            self.db.scalars(
                select(ReviewLog).where(ReviewLog.user_vocab_id == entry.id)
            ).all()
        ):
            self.db.delete(log)
        self.db.delete(entry)
        self.db.flush()

        if vocab_item is not None and vocab_item.owner_user_id == user.id:
            remaining = self.db.scalar(
                select(UserVocab.id).where(UserVocab.vocab_id == vocab_item.id).limit(1)
            )
            if remaining is None:
                self.db.delete(vocab_item)

        self.db.commit()
        return {"deletedId": user_vocab_id}
