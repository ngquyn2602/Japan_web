"""Course-slug-driven roadmap, sequential gating, dynamic drills, server grading, and placement service."""

from __future__ import annotations

import hashlib
import random
import re
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError, ConflictError, ForbiddenError, NotFoundError
from app.db.course_models import (
    Course,
    CourseTest,
    Exercise,
    ExerciseAttempt,
    KanjiItem,
    Lesson,
    LessonBlock,
    LessonGrammar,
    LessonKanji,
    LessonSubmission,
    LessonVocab,
    PlacementAttempt,
    Station,
    TestAttempt,
    TestQuestion,
    UserCourseSetting,
    UserLessonProgress,
    UserSeenQuestion,
    UserStationProgress,
)
from app.db.curriculum_models import GrammarPoint
from app.db.f3_models import UserVocab, VocabItem
from app.db.models import User, new_uuid
from app.schemas.courses import (
    CourseMapPayload,
    CoursePublishPayload,
    CourseSettingsPayload,
    CourseSettingsUpdateRequest,
    CourseSummaryPayload,
    ExerciseAnswerSubmission,
    GradedQuestionResult,
    LessonBlockPayload,
    LessonDetailPayload,
    LessonGrammarItemPayload,
    LessonKanjiItemPayload,
    LessonStatus,
    LessonSubmitPayload,
    LessonSubmitRequest,
    LessonVocabItemPayload,
    MapStationLessonPayload,
    MapStationPayload,
    PlacementReportPayload,
    PlacementStartPayload,
    PlacementSubmitRequest,
    PublicExerciseChoice,
    PublicExercisePayload,
    SectionScorePayload,
    StationDetailPayload,
    StationStatus,
    TestDraftSavePayload,
    TestDraftSaveRequest,
    TestOverviewPayload,
    TestQuestionPublicPayload,
    TestReportPayload,
    TestStartPayload,
    TestSubmitRequest,
)
from app.schemas.streak import ActivityEventRequest, StreakSummaryPayload
from app.services.streak_service import StreakService

KANJI_CHAR_RE = re.compile(r"[\u3400-\u9fff]")


def _ensure_utc(ts: datetime | None) -> datetime:
    if ts is None:
        return datetime.now(UTC)
    return ts.replace(tzinfo=UTC) if ts.tzinfo is None else ts.astimezone(UTC)


def _normalize_order_seq(value: str) -> str:
    return "".join(value.split()).strip()


def _make_dyn_choice_id(prefix: str, value: str, index: int) -> str:
    digest = hashlib.sha256(f"{prefix}|{index}|{value}".encode()).hexdigest()[:10]
    return f"opt_{digest}"


class CourseService:
    """Authoritative server logic for courses keyed by course_slug."""

    def __init__(self, db: Session, settings: Settings | None = None) -> None:
        self.db = db
        self.settings = settings or get_settings()
        self.streaks = StreakService(db)

    # ------------------------------------------------------------------
    # Visibility, Publishing & Initialization
    # ------------------------------------------------------------------
    def _assert_preview_allowed(self, user: User, preview: bool) -> None:
        if preview and user.role != "admin":
            raise ForbiddenError(
                "Chỉ quản trị viên mới có quyền xem trước nội dung khóa học ở trạng thái nháp."
            )

    def _get_course(
        self, slug: str, user: User, *, preview: bool = False
    ) -> Course:
        self._assert_preview_allowed(user, preview)
        course = self.db.scalar(select(Course).where(Course.slug == slug))
        if course is None:
            raise NotFoundError("Không tìm thấy khóa học theo mã yêu cầu.")
        if course.status != "published" and not (preview and user.role == "admin"):
            raise NotFoundError("Khóa học chưa được xuất bản hoặc không tồn tại.")
        return course

    def publish_course(
        self, slug: str, admin: User, *, published: bool = True, now: datetime | None = None
    ) -> CoursePublishPayload:
        if admin.role != "admin":
            raise ForbiddenError("Chỉ quản trị viên mới có quyền xuất bản khóa học.")
        course = self.db.scalar(select(Course).where(Course.slug == slug))
        if course is None:
            raise NotFoundError("Không tìm thấy khóa học cần cập nhật trạng thái.")
        ts = _ensure_utc(now)
        if published:
            course.status = "published"
            course.published_at = ts
            course.published_by_user_id = admin.id
        else:
            course.status = "draft"
        self.db.commit()
        return CoursePublishPayload(
            slug=course.slug,
            status=course.status,
            published_at=course.published_at,
            published_by_user_id=course.published_by_user_id,
        )

    def _ordered_stations(self, course_id: str) -> list[Station]:
        return list(
            self.db.scalars(
                select(Station)
                .where(Station.course_id == course_id)
                .order_by(Station.order.asc())
            ).all()
        )

    def _ordered_lessons_for_station(self, station_id: str) -> list[Lesson]:
        return list(
            self.db.scalars(
                select(Lesson)
                .where(Lesson.station_id == station_id)
                .order_by(Lesson.order.asc())
            ).all()
        )

    def _get_or_create_course_setting(
        self, user_id: str, course: Course
    ) -> UserCourseSetting:
        setting = self.db.scalar(
            select(UserCourseSetting).where(
                UserCourseSetting.user_id == user_id,
                UserCourseSetting.course_id == course.id,
            )
        )
        if setting is None:
            setting = UserCourseSetting(
                user_id=user_id,
                course_id=course.id,
                daily_new_vocab_limit=course.default_daily_new_vocab_limit,
            )
            self.db.add(setting)
            self.db.flush()
        return setting

    def _unlock_initial_lessons_in_station(
        self,
        *,
        user_id: str,
        station_id: str,
        lesson_prog_map: dict[str, UserLessonProgress],
    ) -> list[str]:
        """Unlock the first required lesson (plus any preceding optional lessons)."""
        unlocked_slugs: list[str] = []
        lessons = self._ordered_lessons_for_station(station_id)
        for lesson in lessons:
            lp = lesson_prog_map.get(lesson.id)
            if lp is None:
                lp = UserLessonProgress(
                    user_id=user_id,
                    lesson_id=lesson.id,
                    status="unlocked",
                )
                self.db.add(lp)
                lesson_prog_map[lesson.id] = lp
                unlocked_slugs.append(lesson.slug)
            elif lp.status == "locked":
                lp.status = "unlocked"
                unlocked_slugs.append(lesson.slug)
            # Keep walking past optional lessons until the first required lesson is unlocked
            if not lesson.is_optional:
                break
        self.db.flush()
        return unlocked_slugs

    def _apply_n5_to_n4_exemption_if_eligible(
        self,
        *,
        user_id: str,
        n4_course: Course,
        setting: UserCourseSetting,
        station_prog_map: dict[str, UserStationProgress],
        lesson_prog_map: dict[str, UserLessonProgress],
        now: datetime,
    ) -> bool:
        """If learner completed any N5 course, auto-complete N4 stations 1..3 without extra XP."""
        if n4_course.level.upper() != "N4":
            return False

        completed_n5 = self.db.scalar(
            select(UserCourseSetting.id)
            .join(Course, Course.id == UserCourseSetting.course_id)
            .where(
                UserCourseSetting.user_id == user_id,
                Course.level == "N5",
                UserCourseSetting.course_completed_at.is_not(None),
            )
            .limit(1)
        )
        if completed_n5 is None:
            return False

        stations = self._ordered_stations(n4_course.id)
        if not stations:
            return False

        changed = False
        target_station: Station | None = None
        for st in stations:
            sp = station_prog_map.get(st.id)
            if st.order in {1, 2, 3}:
                if sp is None:
                    sp = UserStationProgress(
                        user_id=user_id,
                        station_id=st.id,
                        status="completed",
                        unlocked_via="n5_exempt",
                        completed_at=now,
                    )
                    self.db.add(sp)
                    station_prog_map[st.id] = sp
                    changed = True
                elif sp.status != "completed":
                    sp.status = "completed"
                    sp.unlocked_via = "n5_exempt"
                    sp.completed_at = sp.completed_at or now
                    changed = True

                for lesson in self._ordered_lessons_for_station(st.id):
                    lp = lesson_prog_map.get(lesson.id)
                    if lp is None:
                        lp = UserLessonProgress(
                            user_id=user_id,
                            lesson_id=lesson.id,
                            status="completed",
                            completed_at=now,
                        )
                        self.db.add(lp)
                        lesson_prog_map[lesson.id] = lp
                        changed = True
                    elif lp.status != "completed":
                        lp.status = "completed"
                        lp.completed_at = lp.completed_at or now
                        changed = True
            elif st.order == 4:
                target_station = st

        if target_station is not None:
            sp4 = station_prog_map.get(target_station.id)
            if sp4 is None:
                sp4 = UserStationProgress(
                    user_id=user_id,
                    station_id=target_station.id,
                    status="current",
                    unlocked_via="n5_exempt",
                )
                self.db.add(sp4)
                station_prog_map[target_station.id] = sp4
                changed = True
            elif sp4.status == "locked":
                sp4.status = "current"
                sp4.unlocked_via = "n5_exempt"
                changed = True

            self._unlock_initial_lessons_in_station(
                user_id=user_id,
                station_id=target_station.id,
                lesson_prog_map=lesson_prog_map,
            )
            if setting.current_station_id is None:
                setting.current_station_id = target_station.id
            else:
                cur_sp = station_prog_map.get(setting.current_station_id)
                if cur_sp is not None and cur_sp.status == "completed":
                    setting.current_station_id = target_station.id

        if changed:
            self.db.flush()
        return changed

    def _propagate_n5_completion_to_n4(self, user_id: str, now: datetime) -> None:
        """Whenever an N5 course completes, auto-exempt stations 1..3 on all N4 courses."""
        n4_courses = list(
            self.db.scalars(select(Course).where(Course.level == "N4")).all()
        )
        for n4 in n4_courses:
            setting = self._get_or_create_course_setting(user_id, n4)
            stations = self._ordered_stations(n4.id)
            station_ids = [s.id for s in stations]
            lessons = (
                list(
                    self.db.scalars(
                        select(Lesson).where(Lesson.station_id.in_(station_ids))
                    ).all()
                )
                if station_ids
                else []
            )
            lesson_ids = [ls.id for ls in lessons]

            sp_map = {
                row.station_id: row
                for row in self.db.scalars(
                    select(UserStationProgress).where(
                        UserStationProgress.user_id == user_id,
                        UserStationProgress.station_id.in_(station_ids),
                    )
                ).all()
            } if station_ids else {}
            lp_map = {
                row.lesson_id: row
                for row in self.db.scalars(
                    select(UserLessonProgress).where(
                        UserLessonProgress.user_id == user_id,
                        UserLessonProgress.lesson_id.in_(lesson_ids),
                    )
                ).all()
            } if lesson_ids else {}

            self._apply_n5_to_n4_exemption_if_eligible(
                user_id=user_id,
                n4_course=n4,
                setting=setting,
                station_prog_map=sp_map,
                lesson_prog_map=lp_map,
                now=now,
            )

    def _ensure_course_progress(
        self, user_id: str, course: Course, *, now: datetime
    ) -> tuple[
        UserCourseSetting,
        list[Station],
        dict[str, UserStationProgress],
        dict[str, UserLessonProgress],
    ]:
        setting = self._get_or_create_course_setting(user_id, course)
        stations = self._ordered_stations(course.id)
        station_ids = [s.id for s in stations]

        sp_map: dict[str, UserStationProgress] = (
            {
                row.station_id: row
                for row in self.db.scalars(
                    select(UserStationProgress).where(
                        UserStationProgress.user_id == user_id,
                        UserStationProgress.station_id.in_(station_ids),
                    )
                ).all()
            }
            if station_ids
            else {}
        )

        all_lessons = (
            list(
                self.db.scalars(
                    select(Lesson).where(Lesson.station_id.in_(station_ids))
                ).all()
            )
            if station_ids
            else []
        )
        lesson_ids = [ls.id for ls in all_lessons]
        lp_map: dict[str, UserLessonProgress] = (
            {
                row.lesson_id: row
                for row in self.db.scalars(
                    select(UserLessonProgress).where(
                        UserLessonProgress.user_id == user_id,
                        UserLessonProgress.lesson_id.in_(lesson_ids),
                    )
                ).all()
            }
            if lesson_ids
            else {}
        )

        # Initialize Station 1 on first visit (or apply N5 -> N4 stations 1..3 exemption)
        exempted = self._apply_n5_to_n4_exemption_if_eligible(
            user_id=user_id,
            n4_course=course,
            setting=setting,
            station_prog_map=sp_map,
            lesson_prog_map=lp_map,
            now=now,
        )

        if stations and not sp_map and not exempted:
            first_st = stations[0]
            first_sp = UserStationProgress(
                user_id=user_id,
                station_id=first_st.id,
                status="current",
                unlocked_via="initial",
            )
            self.db.add(first_sp)
            sp_map[first_st.id] = first_sp
            setting.current_station_id = first_st.id
            self._unlock_initial_lessons_in_station(
                user_id=user_id,
                station_id=first_st.id,
                lesson_prog_map=lp_map,
            )
        elif stations and setting.current_station_id is None:
            cur = next(
                (st for st in stations if sp_map.get(st.id) and sp_map[st.id].status == "current"),
                stations[0],
            )
            setting.current_station_id = cur.id

        # Guarantee unlocked stations always have at least their initial required lesson unlocked
        for st in stations:
            sp = sp_map.get(st.id)
            if sp is not None and sp.status in {"current", "completed"}:
                has_any_unlocked = any(
                    lp_map.get(ls.id) is not None and lp_map[ls.id].status != "locked"
                    for ls in all_lessons
                    if ls.station_id == st.id
                )
                if not has_any_unlocked and sp.status == "current":
                    self._unlock_initial_lessons_in_station(
                        user_id=user_id,
                        station_id=st.id,
                        lesson_prog_map=lp_map,
                    )

        self.db.flush()
        return setting, stations, sp_map, lp_map

    # ------------------------------------------------------------------
    # Catalog, Map, Station, Lesson Read Endpoints
    # ------------------------------------------------------------------
    def list_courses(
        self, user: User, *, preview: bool = False
    ) -> list[CourseSummaryPayload]:
        self._assert_preview_allowed(user, preview)
        stmt = select(Course).order_by(Course.level.asc(), Course.slug.asc())
        if not (preview and user.role == "admin"):
            stmt = stmt.where(Course.status == "published")

        courses = list(self.db.scalars(stmt).all())
        summaries: list[CourseSummaryPayload] = []
        for course in courses:
            stations = self._ordered_stations(course.id)
            station_ids = [s.id for s in stations]
            lessons_count = (
                int(
                    self.db.scalar(
                        select(func.count())
                        .select_from(Lesson)
                        .where(Lesson.station_id.in_(station_ids))
                    )
                    or 0
                )
                if station_ids
                else 0
            )
            setting = self.db.scalar(
                select(UserCourseSetting).where(
                    UserCourseSetting.user_id == user.id,
                    UserCourseSetting.course_id == course.id,
                )
            )
            completed_days = 0
            cur_station_order: int | None = 1 if stations else None
            if station_ids:
                completed_days = int(
                    self.db.scalar(
                        select(func.count())
                        .select_from(UserLessonProgress)
                        .join(Lesson, Lesson.id == UserLessonProgress.lesson_id)
                        .where(
                            UserLessonProgress.user_id == user.id,
                            Lesson.station_id.in_(station_ids),
                            UserLessonProgress.status == "completed",
                        )
                    )
                    or 0
                )
            if setting and setting.current_station_id:
                cur_st = next((s for s in stations if s.id == setting.current_station_id), None)
                if cur_st is not None:
                    cur_station_order = cur_st.order

            summaries.append(
                CourseSummaryPayload(
                    id=course.id,
                    slug=course.slug,
                    level=course.level,
                    title=course.title,
                    description_vi=course.description_vi,
                    version=course.version,
                    status=course.status,
                    station_count=len(stations),
                    total_days=lessons_count,
                    default_daily_new_vocab_limit=course.default_daily_new_vocab_limit,
                    max_daily_new_vocab_limit=course.max_daily_new_vocab_limit,
                    published_at=course.published_at,
                    daily_new_vocab_limit=(
                        setting.daily_new_vocab_limit
                        if setting
                        else course.default_daily_new_vocab_limit
                    ),
                    current_station_order=cur_station_order,
                    placement_station_order=setting.placement_station_order if setting else None,
                    completed_days_count=completed_days,
                    course_completed_at=setting.course_completed_at if setting else None,
                )
            )
        return summaries

    def update_course_settings(
        self, slug: str, user: User, body: CourseSettingsUpdateRequest
    ) -> CourseSettingsPayload:
        course = self._get_course(slug, user, preview=False)
        if body.daily_new_vocab_limit > course.max_daily_new_vocab_limit:
            raise AppError(
                f"Giới hạn từ mới tối đa của khóa {course.title} là {course.max_daily_new_vocab_limit} từ/ngày.",
                status_code=400,
                code="DAILY_VOCAB_LIMIT_EXCEEDED",
            )
        setting = self._get_or_create_course_setting(user.id, course)
        setting.daily_new_vocab_limit = body.daily_new_vocab_limit
        self.db.commit()
        return CourseSettingsPayload(
            course_slug=course.slug,
            daily_new_vocab_limit=setting.daily_new_vocab_limit,
            max_daily_new_vocab_limit=course.max_daily_new_vocab_limit,
        )

    def _build_station_payloads(
        self,
        *,
        course: Course,
        stations: list[Station],
        sp_map: dict[str, UserStationProgress],
        lp_map: dict[str, UserLessonProgress],
        admin_preview: bool,
    ) -> list[MapStationPayload]:
        station_ids = [s.id for s in stations]
        lessons_all = (
            list(
                self.db.scalars(
                    select(Lesson)
                    .where(Lesson.station_id.in_(station_ids))
                    .order_by(Lesson.order.asc())
                ).all()
            )
            if station_ids
            else []
        )
        lessons_by_station: dict[str, list[Lesson]] = {}
        for ls in lessons_all:
            lessons_by_station.setdefault(ls.station_id, []).append(ls)

        tests_by_slug: dict[str, CourseTest] = {
            t.slug: t
            for t in self.db.scalars(
                select(CourseTest).where(CourseTest.course_id == course.id)
            ).all()
        }

        # Find highest completed/current order to classify the next locked station as "upcoming"
        highest_active_order = 0
        for st in stations:
            sp = sp_map.get(st.id)
            if sp is not None and sp.status in {"completed", "current"}:
                highest_active_order = max(highest_active_order, st.order)

        payloads: list[MapStationPayload] = []
        for st in stations:
            sp = sp_map.get(st.id)
            raw_status = sp.status if sp is not None else "locked"
            if admin_preview and raw_status == "locked":
                st_status: StationStatus = "current" if st.order == 1 else "upcoming"
            elif raw_status == "completed":
                st_status = "completed"
            elif raw_status == "current":
                st_status = "current"
            elif st.order == highest_active_order + 1:
                st_status = "upcoming"
            else:
                st_status = "locked"

            st_lessons = lessons_by_station.get(st.id, [])
            lesson_payloads: list[MapStationLessonPayload] = []
            completed_count = 0
            for ls in st_lessons:
                lp = lp_map.get(ls.id)
                if admin_preview:
                    ls_status: LessonStatus = (
                        "completed" if (lp and lp.status == "completed") else "unlocked"
                    )
                else:
                    ls_status = (
                        "completed"
                        if (lp and lp.status == "completed")
                        else ("unlocked" if (lp and lp.status == "unlocked") else "locked")
                    )
                if ls_status == "completed":
                    completed_count += 1
                lesson_payloads.append(
                    MapStationLessonPayload(
                        id=ls.id,
                        slug=ls.slug,
                        order=ls.order,
                        day_number=ls.day_number,
                        title_vi=ls.title_vi,
                        kind=ls.kind,
                        is_optional=ls.is_optional,
                        status=ls_status,
                        score=lp.score if lp else None,
                        linked_test_slug=ls.linked_test_slug,
                        estimated_minutes=ls.estimated_minutes,
                    )
                )

            gate_slug = str(st.unlock_rule.get("gate_test_slug") or "") or None
            gate_test = tests_by_slug.get(gate_slug) if gate_slug else None
            payloads.append(
                MapStationPayload(
                    id=st.id,
                    slug=st.slug,
                    order=st.order,
                    title_vi=st.title_vi,
                    summary_vi=st.summary_vi,
                    phase_label=st.phase_label,
                    status=st_status,
                    unlocked_via=sp.unlocked_via if sp else None,
                    best_quiz_score=sp.best_quiz_score if sp else None,
                    gate_test_slug=gate_slug,
                    gate_mode=gate_test.gate_mode if gate_test else "score",
                    pass_score=gate_test.pass_score if gate_test else self.settings.n4_station_pass_score_pct,
                    completed_lessons_count=completed_count,
                    total_lessons_count=len(st_lessons),
                    lessons=lesson_payloads,
                )
            )
        return payloads

    def get_course_map(
        self, slug: str, user: User, *, preview: bool = False
    ) -> CourseMapPayload:
        course = self._get_course(slug, user, preview=preview)
        now = datetime.now(UTC)
        admin_preview = preview and user.role == "admin"

        setting, stations, sp_map, lp_map = self._ensure_course_progress(
            user.id, course, now=now
        )
        self.db.commit()

        station_payloads = self._build_station_payloads(
            course=course,
            stations=stations,
            sp_map=sp_map,
            lp_map=lp_map,
            admin_preview=admin_preview,
        )
        total_days = sum(st.total_lessons_count for st in station_payloads)
        completed_days = sum(st.completed_lessons_count for st in station_payloads)
        cur_order = 1
        for st in station_payloads:
            if st.status == "current":
                cur_order = st.order
                break
        progress_pct = round(completed_days * 100 / total_days) if total_days > 0 else 0

        summary = CourseSummaryPayload(
            id=course.id,
            slug=course.slug,
            level=course.level,
            title=course.title,
            description_vi=course.description_vi,
            version=course.version,
            status=course.status,
            station_count=len(station_payloads),
            total_days=total_days,
            default_daily_new_vocab_limit=course.default_daily_new_vocab_limit,
            max_daily_new_vocab_limit=course.max_daily_new_vocab_limit,
            published_at=course.published_at,
            daily_new_vocab_limit=setting.daily_new_vocab_limit,
            current_station_order=cur_order,
            placement_station_order=setting.placement_station_order,
            completed_days_count=completed_days,
            course_completed_at=setting.course_completed_at,
        )
        return CourseMapPayload(
            course=summary,
            daily_new_vocab_limit=setting.daily_new_vocab_limit,
            current_station_order=cur_order,
            placement_station_order=setting.placement_station_order,
            course_completed_at=setting.course_completed_at,
            progress_percent=progress_pct,
            stations=station_payloads,
        )

    def get_station_detail(
        self, slug: str, station_slug: str, user: User, *, preview: bool = False
    ) -> StationDetailPayload:
        course = self._get_course(slug, user, preview=preview)
        now = datetime.now(UTC)
        admin_preview = preview and user.role == "admin"
        _, stations, sp_map, lp_map = self._ensure_course_progress(user.id, course, now=now)
        self.db.commit()

        station_payloads = self._build_station_payloads(
            course=course,
            stations=stations,
            sp_map=sp_map,
            lp_map=lp_map,
            admin_preview=admin_preview,
        )
        target = next((s for s in station_payloads if s.slug == station_slug), None)
        if target is None:
            raise NotFoundError("Không tìm thấy chặng học này trong khóa.")

        gate_test: TestOverviewPayload | None = None
        if target.gate_test_slug:
            gate_test = self.get_test_overview(
                slug, target.gate_test_slug, user, preview=preview
            )
        return StationDetailPayload(
            course_slug=course.slug,
            station=target,
            gate_test=gate_test,
        )

    def _publicize_exercise(
        self, exercise: Exercise, *, seed: str
    ) -> PublicExercisePayload:
        """Shuffle options/pieces deterministically or per seed and strip all answers."""
        rng = random.Random(seed)  # noqa: S311 - non-crypto seeded option shuffling
        opts = exercise.options or {}
        if exercise.type == "order":
            raw_pieces = [
                PublicExerciseChoice(id=str(p["id"]), text=str(p["text"]))
                for p in opts.get("pieces", [])
            ]
            rng.shuffle(raw_pieces)
            return PublicExercisePayload(
                id=exercise.id,
                slug=exercise.slug,
                order=exercise.order,
                type=exercise.type,
                jlpt_kind=exercise.jlpt_kind,
                prompt=exercise.prompt,
                body_text=exercise.body_text,
                audio_transcript=exercise.audio_transcript,
                audio_url=exercise.audio_url,
                audio_mode=exercise.audio_mode,
                choices=[],
                pieces=raw_pieces,
                star_position=int(opts.get("star_position", 3)),
                difficulty=exercise.difficulty,
                tags=list(exercise.tags or []),
            )

        raw_choices = [
            PublicExerciseChoice(id=str(c["id"]), text=str(c["text"]))
            for c in opts.get("choices", [])
        ]
        rng.shuffle(raw_choices)
        return PublicExercisePayload(
            id=exercise.id,
            slug=exercise.slug,
            order=exercise.order,
            type=exercise.type,
            jlpt_kind=exercise.jlpt_kind,
            prompt=exercise.prompt,
            body_text=exercise.body_text,
            audio_transcript=exercise.audio_transcript,
            audio_url=exercise.audio_url,
            audio_mode=exercise.audio_mode,
            choices=raw_choices,
            pieces=[],
            star_position=None,
            difficulty=exercise.difficulty,
            tags=list(exercise.tags or []),
        )

    def get_lesson_detail(
        self, slug: str, lesson_slug: str, user: User, *, preview: bool = False
    ) -> LessonDetailPayload:
        course = self._get_course(slug, user, preview=preview)
        now = datetime.now(UTC)
        admin_preview = preview and user.role == "admin"
        _, stations, _, lp_map = self._ensure_course_progress(user.id, course, now=now)
        self.db.commit()

        station_by_id = {s.id: s for s in stations}
        lesson = self.db.scalar(
            select(Lesson)
            .where(
                Lesson.slug == lesson_slug,
                Lesson.station_id.in_(list(station_by_id.keys())),
            )
        )
        if lesson is None:
            raise NotFoundError("Không tìm thấy bài học này trong khóa.")

        lp = lp_map.get(lesson.id)
        if lp is not None and lp.status == "completed":
            status: LessonStatus = "completed"
        elif lp is not None and lp.status == "unlocked":
            status = "unlocked"
        else:
            status = "locked"

        if status == "locked" and not admin_preview:
            raise ForbiddenError(
                "Bài học này đang khóa. Vui lòng hoàn thành các bài học trước đó để mở khóa."
            )

        station = station_by_id[lesson.station_id]
        blocks = list(
            self.db.scalars(
                select(LessonBlock)
                .where(LessonBlock.lesson_id == lesson.id)
                .order_by(LessonBlock.order.asc())
            ).all()
        )
        vocab_rows = list(
            self.db.execute(
                select(LessonVocab, VocabItem)
                .join(VocabItem, VocabItem.id == LessonVocab.vocab_id)
                .where(LessonVocab.lesson_id == lesson.id)
                .order_by(LessonVocab.is_extra.asc(), LessonVocab.order.asc())
            ).all()
        )
        vocab_ids = [vi.id for _, vi in vocab_rows]
        existing_user_vocab_ids = (
            set(
                self.db.scalars(
                    select(UserVocab.vocab_id).where(
                        UserVocab.user_id == user.id,
                        UserVocab.vocab_id.in_(vocab_ids),
                    )
                ).all()
            )
            if vocab_ids
            else set()
        )

        kanji_rows = list(
            self.db.scalars(
                select(KanjiItem)
                .join(LessonKanji, LessonKanji.kanji_id == KanjiItem.id)
                .where(LessonKanji.lesson_id == lesson.id)
                .order_by(LessonKanji.order.asc())
            ).all()
        )
        grammar_rows = list(
            self.db.scalars(
                select(GrammarPoint)
                .join(LessonGrammar, LessonGrammar.grammar_point_id == GrammarPoint.id)
                .where(LessonGrammar.lesson_id == lesson.id)
                .order_by(LessonGrammar.order.asc())
            ).all()
        )
        exercises = list(
            self.db.scalars(
                select(Exercise)
                .where(Exercise.lesson_id == lesson.id)
                .order_by(Exercise.order.asc())
            ).all()
        )

        shuffle_token = new_uuid()
        public_exercises = [
            self._publicize_exercise(ex, seed=f"{shuffle_token}:{ex.id}")
            for ex in exercises
        ]

        return LessonDetailPayload(
            course_slug=course.slug,
            station_slug=station.slug,
            station_order=station.order,
            id=lesson.id,
            slug=lesson.slug,
            day_number=lesson.day_number,
            order=lesson.order,
            title_vi=lesson.title_vi,
            objective_vi=lesson.objective_vi,
            estimated_minutes=lesson.estimated_minutes,
            kind=lesson.kind,
            is_optional=lesson.is_optional,
            status="unlocked" if (admin_preview and status == "locked") else status,
            score=lp.score if lp else None,
            linked_test_slug=lesson.linked_test_slug,
            blocks=[
                LessonBlockPayload(
                    id=b.id,
                    order=b.order,
                    type=b.type,
                    title_vi=b.title_vi,
                    body_md=b.body_md,
                    body_html_sanitized=b.body_html_sanitized,
                    audio_url=b.audio_url,
                    audio_mode=b.audio_mode,
                    data=dict(b.data or {}),
                )
                for b in blocks
            ],
            vocabulary=[
                LessonVocabItemPayload(
                    vocab_id=vi.id,
                    word=vi.word,
                    reading=vi.reading,
                    meaning_vi=lv.meaning_vi or vi.meaning_vi,
                    han_viet=vi.han_viet,
                    jlpt_level=vi.jlpt_level,
                    part_of_speech=vi.part_of_speech,
                    example_ja=vi.example_ja,
                    example_vi=vi.example_vi,
                    is_extra=lv.is_extra,
                    is_review_word=lv.is_review_word,
                    topic_group=lv.topic_group,
                    in_srs_queue=vi.id in existing_user_vocab_ids,
                )
                for lv, vi in vocab_rows
            ],
            kanji=[
                LessonKanjiItemPayload(
                    id=k.id,
                    literal=k.literal,
                    is_core=k.is_core,
                    onyomi=list(k.onyomi or []),
                    kunyomi=list(k.kunyomi or []),
                    han_viet=list(k.han_viet or []),
                    meaning_vi=k.meaning_vi,
                    examples=list(k.examples or []),
                    reviewed=k.reviewed,
                )
                for k in kanji_rows
            ],
            grammar=[
                LessonGrammarItemPayload(
                    id=g.id,
                    slug=g.slug,
                    pattern=g.pattern,
                    formula=g.formula,
                    meaning_vi=g.meaning_vi,
                    connection_rules=g.connection_rules,
                    nuance_vi=g.nuance_vi,
                    common_mistakes_vi=g.common_mistakes_vi,
                    example_ja=g.example_ja,
                    example_vi=g.example_vi,
                    example_furigana_json=g.example_furigana_json,
                )
                for g in grammar_rows
            ],
            exercises=public_exercises,
        )

    # ------------------------------------------------------------------
    # Lesson Submission, Core Vocab Enqueue & Sequential Progression
    # ------------------------------------------------------------------
    def _grade_single_item(
        self,
        *,
        question_key: str,
        exercise_id: str | None,
        section: str,
        ex_type: str,
        options: dict[str, Any],
        answer: dict[str, Any],
        explanation_vi: str,
        translation_vi: str | None,
        was_seen_before: bool,
        submission: ExerciseAnswerSubmission | None,
    ) -> GradedQuestionResult:
        expected_id = str(answer.get("answer_id") or "")
        expected_val = str(answer.get("value") or "")
        selected_id = submission.answer_id if submission else None

        is_correct = False
        if submission is not None:
            if ex_type == "order" and submission.sequence is not None:
                pieces = options.get("pieces", [])
                piece_text_by_id = {str(p["id"]): str(p["text"]) for p in pieces}
                if isinstance(submission.sequence, list):
                    seq_ids = [str(s) for s in submission.sequence]
                    joined_text = _normalize_order_seq(
                        "".join(piece_text_by_id.get(sid, sid) for sid in seq_ids)
                    )
                    star_pos = int(options.get("star_position", 3))
                    star_idx = star_pos - 1
                    star_choice = seq_ids[star_idx] if 0 <= star_idx < len(seq_ids) else ""
                    expected_seq = _normalize_order_seq(str(answer.get("sequence") or ""))
                    if (expected_seq and joined_text == expected_seq) or (
                        expected_id and star_choice == expected_id
                    ):
                        is_correct = True
                    selected_id = star_choice or selected_id
                else:
                    expected_seq = _normalize_order_seq(str(answer.get("sequence") or ""))
                    is_correct = bool(
                        expected_seq
                        and _normalize_order_seq(submission.sequence) == expected_seq
                    )
            elif expected_id and submission.answer_id == expected_id:
                is_correct = True

        return GradedQuestionResult(
            question_key=question_key,
            exercise_id=exercise_id,
            section=section,
            is_correct=is_correct,
            selected_answer_id=selected_id,
            correct_answer_id=expected_id or None,
            correct_value=expected_val or None,
            explanation_vi=explanation_vi,
            translation_vi=translation_vi,
            was_seen_before=was_seen_before,
        )

    def _enqueue_core_vocab_to_srs(
        self,
        *,
        user_id: str,
        lesson_id: str,
        daily_limit: int,
        now: datetime,
    ) -> tuple[int, int]:
        """Enqueue lesson's core vocab (is_extra=False) into F3 user_vocab respecting daily cap."""
        tz_name = self.streaks.get_user_timezone(user_id)
        tz = ZoneInfo(tz_name)
        local_now = now.astimezone(tz)
        day_start_utc = local_now.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(UTC)
        day_end_utc = day_start_utc + timedelta(days=1)

        created_today = int(
            self.db.scalar(
                select(func.count())
                .select_from(UserVocab)
                .where(
                    UserVocab.user_id == user_id,
                    UserVocab.created_at >= day_start_utc,
                    UserVocab.created_at < day_end_utc,
                )
            )
            or 0
        )
        remaining_slots = max(0, daily_limit - created_today)

        core_rows = list(
            self.db.scalars(
                select(LessonVocab)
                .where(
                    LessonVocab.lesson_id == lesson_id,
                    LessonVocab.is_extra.is_(False),
                )
                .order_by(LessonVocab.order.asc())
            ).all()
        )
        if not core_rows:
            return 0, 0

        vocab_ids = [r.vocab_id for r in core_rows]
        existing_ids = set(
            self.db.scalars(
                select(UserVocab.vocab_id).where(
                    UserVocab.user_id == user_id,
                    UserVocab.vocab_id.in_(vocab_ids),
                )
            ).all()
        )

        enqueued = 0
        skipped_by_limit = 0
        for lv in core_rows:
            if lv.vocab_id in existing_ids:
                continue
            if enqueued >= remaining_slots:
                skipped_by_limit += 1
                continue
            self.db.add(
                UserVocab(
                    user_id=user_id,
                    vocab_id=lv.vocab_id,
                    ease=2.5,
                    interval_days=0,
                    reps=0,
                    lapses=0,
                    due_at=now,
                    state="new",
                    created_at=now,
                )
            )
            existing_ids.add(lv.vocab_id)
            enqueued += 1

        self.db.flush()
        return enqueued, skipped_by_limit

    def _unlock_next_sequential_lessons(
        self,
        *,
        user_id: str,
        completed_lesson: Lesson,
        station_lessons: list[Lesson],
        lp_map: dict[str, UserLessonProgress],
    ) -> list[str]:
        """Unlock lesson immediately after completed_lesson, walking through optional lessons."""
        unlocked_slugs: list[str] = []
        after = [ls for ls in station_lessons if ls.order > completed_lesson.order]
        for next_ls in after:
            lp = lp_map.get(next_ls.id)
            if lp is None:
                lp = UserLessonProgress(
                    user_id=user_id,
                    lesson_id=next_ls.id,
                    status="unlocked",
                )
                self.db.add(lp)
                lp_map[next_ls.id] = lp
                unlocked_slugs.append(next_ls.slug)
            elif lp.status == "locked":
                lp.status = "unlocked"
                unlocked_slugs.append(next_ls.slug)
            if not next_ls.is_optional:
                break
        self.db.flush()
        return unlocked_slugs

    def _mark_seen_questions(
        self, user_id: str, question_keys: list[str], now: datetime
    ) -> None:
        unique_keys = list(dict.fromkeys(k for k in question_keys if k))
        if not unique_keys:
            return
        existing = {
            row.question_id: row
            for row in self.db.scalars(
                select(UserSeenQuestion).where(
                    UserSeenQuestion.user_id == user_id,
                    UserSeenQuestion.question_id.in_(unique_keys),
                )
            ).all()
        }
        for qk in unique_keys:
            row = existing.get(qk)
            if row is None:
                self.db.add(
                    UserSeenQuestion(
                        user_id=user_id,
                        question_id=qk,
                        times_seen=1,
                        first_seen_at=now,
                        last_seen_at=now,
                    )
                )
            else:
                row.times_seen += 1
                row.last_seen_at = now
        self.db.flush()

    def _check_course_completion_on_day90(
        self,
        *,
        user_id: str,
        course: Course,
        setting: UserCourseSetting,
        lesson: Lesson | None,
        stations: list[Station],
        now: datetime,
    ) -> bool:
        """Mark course completed when Day 90 (or final station last lesson) finishes."""
        is_day_90 = lesson is not None and (
            lesson.day_number == 90 or lesson.kind == "final"
        )
        max_day = max(
            (
                int(d)
                for st in stations
                for d in [
                    self.db.scalar(
                        select(func.max(Lesson.day_number)).where(Lesson.station_id == st.id)
                    )
                    or 0
                ]
            ),
            default=0,
        )
        if not is_day_90 and (lesson is None or max_day == 0 or lesson.day_number < max_day):
            return False

        already = setting.course_completed_at is not None
        if not already:
            setting.course_completed_at = now
            self.db.flush()
        if course.level.upper() == "N5":
            self._propagate_n5_completion_to_n4(user_id, now)
        return True

    def submit_lesson(
        self,
        slug: str,
        lesson_slug: str,
        user: User,
        body: LessonSubmitRequest,
        *,
        now: datetime | None = None,
    ) -> LessonSubmitPayload:
        server_now = _ensure_utc(now)
        course = self._get_course(slug, user, preview=False)
        setting, stations, sp_map, lp_map = self._ensure_course_progress(
            user.id, course, now=server_now
        )
        station_by_id = {s.id: s for s in stations}
        lesson = self.db.scalar(
            select(Lesson).where(
                Lesson.slug == lesson_slug,
                Lesson.station_id.in_(list(station_by_id.keys())),
            )
        )
        if lesson is None:
            raise NotFoundError("Không tìm thấy bài học này trong khóa.")

        # Idempotent replay check
        existing_sub = self.db.scalar(
            select(LessonSubmission).where(
                LessonSubmission.user_id == user.id,
                LessonSubmission.client_event_id == body.client_event_id,
            )
        )
        if existing_sub is not None:
            streak_now = self.streaks.get_streak(user, now=server_now)
            payload_data = dict(existing_sub.result_json)
            payload_data["deduplicated"] = True
            payload_data["streak"] = streak_now.model_dump(by_alias=True)
            return LessonSubmitPayload.model_validate(payload_data)

        lp = lp_map.get(lesson.id)
        if lp is None or lp.status == "locked":
            raise ForbiddenError(
                "Bài học này đang khóa. Hãy hoàn thành bài học trước đó để mở khóa."
            )

        exercises = list(
            self.db.scalars(
                select(Exercise)
                .where(Exercise.lesson_id == lesson.id)
                .order_by(Exercise.order.asc())
            ).all()
        )
        answer_lookup: dict[str, ExerciseAnswerSubmission] = {
            item.question_key: item for item in body.answers
        }

        seen_keys = set(
            self.db.scalars(
                select(UserSeenQuestion.question_id).where(
                    UserSeenQuestion.user_id == user.id,
                    UserSeenQuestion.question_id.in_([ex.slug for ex in exercises]),
                )
            ).all()
        ) if exercises else set()

        results: list[GradedQuestionResult] = []
        correct_count = 0
        for idx, ex in enumerate(exercises):
            sub_item = answer_lookup.get(ex.slug) or answer_lookup.get(ex.id)
            graded = self._grade_single_item(
                question_key=ex.slug,
                exercise_id=ex.id,
                section=f"lesson_{lesson.day_number}",
                ex_type=ex.type,
                options=ex.options or {},
                answer=ex.answer or {},
                explanation_vi=ex.explanation_vi,
                translation_vi=ex.translation_vi,
                was_seen_before=ex.slug in seen_keys,
                submission=sub_item,
            )
            results.append(graded)
            if graded.is_correct:
                correct_count += 1

            self.db.add(
                ExerciseAttempt(
                    user_id=user.id,
                    exercise_id=ex.id,
                    question_key=ex.slug,
                    lesson_id=lesson.id,
                    answer={
                        "answerId": sub_item.answer_id if sub_item else None,
                        "sequence": sub_item.sequence if sub_item else None,
                    },
                    is_correct=graded.is_correct,
                    was_seen_before=graded.was_seen_before,
                    duration_ms=max(0, round(body.duration_seconds * 1000 / max(1, len(exercises)))),
                    client_event_id=f"{body.client_event_id}:q{idx}:{ex.slug}",
                    created_at=server_now,
                )
            )

        self._mark_seen_questions(user.id, [ex.slug for ex in exercises], server_now)

        total_count = len(exercises)
        threshold_pct = self.settings.n4_lesson_pass_score_pct
        if total_count == 0:
            score_pct = 100.0
            passed = True
        else:
            score_pct = round(correct_count * 100.0 / total_count, 2)
            passed = True if lesson.is_optional else score_pct >= threshold_pct

        if body.self_report_data is not None:
            lp.self_report_data = dict(body.self_report_data)

        if lp.score is None or score_pct > lp.score:
            lp.score = score_pct

        unlocked_lesson_slugs: list[str] = []
        unlocked_station_slugs: list[str] = []
        xp_awarded = 0
        srs_enqueued = 0
        srs_skipped = 0
        course_completed = setting.course_completed_at is not None

        if passed:
            first_completion = lp.status != "completed"
            lp.status = "completed"
            lp.completed_at = lp.completed_at or server_now

            station_lessons = self._ordered_lessons_for_station(lesson.station_id)
            unlocked_lesson_slugs = self._unlock_next_sequential_lessons(
                user_id=user.id,
                completed_lesson=lesson,
                station_lessons=station_lessons,
                lp_map=lp_map,
            )

            if lp.srs_enqueued_at is None:
                srs_enqueued, srs_skipped = self._enqueue_core_vocab_to_srs(
                    user_id=user.id,
                    lesson_id=lesson.id,
                    daily_limit=setting.daily_new_vocab_limit,
                    now=server_now,
                )
                lp.srs_enqueued_at = server_now

            # If this lesson had no gate test (or station has no gate test) and all required lessons completed
            st = station_by_id[lesson.station_id]
            gate_slug = str(st.unlock_rule.get("gate_test_slug") or "")
            if not gate_slug:
                all_req_done = all(
                    ls.is_optional
                    or (lp_map.get(ls.id) is not None and lp_map[ls.id].status == "completed")
                    for ls in station_lessons
                )
                if all_req_done:
                    sp = sp_map.get(st.id)
                    if sp is not None and sp.status != "completed":
                        sp.status = "completed"
                        sp.completed_at = server_now
                    next_st = next((s for s in stations if s.order == st.order + 1), None)
                    if next_st is not None:
                        next_sp = sp_map.get(next_st.id)
                        if next_sp is None:
                            next_sp = UserStationProgress(
                                user_id=user.id,
                                station_id=next_st.id,
                                status="current",
                                unlocked_via="lesson_complete",
                            )
                            self.db.add(next_sp)
                            sp_map[next_st.id] = next_sp
                        elif next_sp.status == "locked":
                            next_sp.status = "current"
                            next_sp.unlocked_via = "lesson_complete"
                        setting.current_station_id = next_st.id
                        unlocked_station_slugs.append(next_st.slug)
                        unlocked_lesson_slugs.extend(
                            self._unlock_initial_lessons_in_station(
                                user_id=user.id,
                                station_id=next_st.id,
                                lesson_prog_map=lp_map,
                            )
                        )

            course_completed = self._check_course_completion_on_day90(
                user_id=user.id,
                course=course,
                setting=setting,
                lesson=lesson,
                stations=stations,
                now=server_now,
            )

            # Award XP & streak internally (once per lesson completion using stable key)
            if first_completion:
                ev = self.streaks.record_internal_activity_event(
                    user,
                    ActivityEventRequest(
                        client_event_id=f"course-lesson:{lesson.id}:{user.id}",
                        event_type="lesson_complete",
                        occurred_at=server_now,
                        count=1,
                        duration_seconds=body.duration_seconds,
                        target_id=lesson.slug,
                    ),
                    now=server_now,
                )
                xp_awarded = ev.xp_awarded
                streak_summary = ev.streak
            else:
                streak_summary = self.streaks.get_streak(user, now=server_now)
        else:
            streak_summary = self.streaks.get_streak(user, now=server_now)

        result_payload = LessonSubmitPayload(
            deduplicated=False,
            lesson_slug=lesson.slug,
            status="completed" if lp.status == "completed" else "unlocked",
            score_pct=score_pct,
            passed=passed,
            pass_threshold_pct=threshold_pct,
            correct_count=correct_count,
            total_count=total_count,
            xp_awarded=xp_awarded,
            srs_enqueued_count=srs_enqueued,
            srs_skipped_by_limit=srs_skipped,
            course_completed=course_completed,
            unlocked_lesson_slugs=unlocked_lesson_slugs,
            unlocked_station_slugs=unlocked_station_slugs,
            results=results,
            streak=streak_summary,
        )
        self.db.add(
            LessonSubmission(
                user_id=user.id,
                lesson_id=lesson.id,
                client_event_id=body.client_event_id,
                score_pct=score_pct,
                passed=passed,
                xp_awarded=xp_awarded,
                result_json=result_payload.model_dump(mode="json", by_alias=True),
                created_at=server_now,
            )
        )
        self.db.commit()
        return result_payload

    # ------------------------------------------------------------------
    # Timed Tests: Dynamic Pool Generator (Modes 0/1/2), Start, Draft, Submit, Report
    # ------------------------------------------------------------------
    def _build_dynamic_question_snapshot(
        self,
        *,
        course: Course,
        jlpt_kind: int,
        slot_order: int,
        section: str,
        lesson_min: int | None,
        lesson_max: int | None,
        attempt_seed: str,
        used_vocab_ids: set[str],
        points: int,
    ) -> dict[str, Any] | None:
        """Synthesize a mode 0/1/2 drill on the server from core course VocabItem records."""
        rng = random.Random(f"{attempt_seed}:{slot_order}:{jlpt_kind}")  # noqa: S311

        base_stmt = (
            select(VocabItem)
            .join(LessonVocab, LessonVocab.vocab_id == VocabItem.id)
            .join(Lesson, Lesson.id == LessonVocab.lesson_id)
            .join(Station, Station.id == Lesson.station_id)
            .where(
                Station.course_id == course.id,
                LessonVocab.is_extra.is_(False),
            )
        )
        scoped_stmt = base_stmt
        if lesson_min is not None and lesson_max is not None:
            scoped_stmt = scoped_stmt.where(
                Lesson.source_lesson_number >= lesson_min,
                Lesson.source_lesson_number <= lesson_max,
            )

        candidates = list(self.db.scalars(scoped_stmt).all())
        all_course_vocab = list(self.db.scalars(base_stmt).all())
        if len(candidates) < 4:
            candidates = all_course_vocab
        if not candidates:
            return None

        # Deduplicate candidates by id
        by_id: dict[str, VocabItem] = {v.id: v for v in candidates}
        pool = list(by_id.values())
        if jlpt_kind in {1, 2}:
            kanji_pool = [v for v in pool if KANJI_CHAR_RE.search(v.word) and v.reading]
            if len(kanji_pool) >= 4:
                pool = kanji_pool

        unused = [v for v in pool if v.id not in used_vocab_ids]
        target = rng.choice(unused or pool)
        used_vocab_ids.add(target.id)

        distractor_pool = list({v.id: v for v in all_course_vocab}.values())
        if len(distractor_pool) < 4:
            distractor_pool = pool

        def _field_for(v: VocabItem) -> str:
            if jlpt_kind == 0:
                return v.meaning_vi
            if jlpt_kind == 1:
                return v.reading or v.word
            return v.word

        correct_val = _field_for(target)
        distractors: list[str] = []
        shuffled_pool = list(distractor_pool)
        rng.shuffle(shuffled_pool)
        for dv in shuffled_pool:
            if dv.id == target.id:
                continue
            cand_val = _field_for(dv)
            if cand_val and cand_val != correct_val and cand_val not in distractors:
                distractors.append(cand_val)
            if len(distractors) == 3:
                break

        fallback_idx = 1
        while len(distractors) < 3:
            synth = (
                f"Phương án khác {fallback_idx}"
                if jlpt_kind == 0
                else (f"よみ{fallback_idx}" if jlpt_kind == 1 else f"語{fallback_idx}")
            )
            if synth != correct_val and synth not in distractors:
                distractors.append(synth)
            fallback_idx += 1

        raw_options = [correct_val, *distractors[:3]]
        choice_objs = [
            {
                "id": _make_dyn_choice_id(f"{attempt_seed}:{slot_order}", val, idx),
                "text": val,
            }
            for idx, val in enumerate(raw_options)
        ]
        correct_id = choice_objs[0]["id"]
        rng.shuffle(choice_objs)

        if jlpt_kind == 0:
            ex_type = "mcq"
            prompt = (
                f"Nghĩa tiếng Việt của từ 「{target.word}」"
                + (f" ({target.reading})" if target.reading else "")
                + " là gì?"
            )
            explanation = f"「{target.word}」 ({target.reading}) có nghĩa là: {target.meaning_vi}."
        elif jlpt_kind == 1:
            ex_type = "mcq"
            prompt = f"Chọn cách đọc đúng của từ 「{target.word}」:"
            explanation = f"「{target.word}」 đọc là {target.reading} ({target.meaning_vi})."
        else:
            ex_type = "mcq"
            prompt = (
                f"Chọn chữ viết đúng cho từ có cách đọc 「{target.reading}」 "
                f"(nghĩa: {target.meaning_vi}):"
            )
            explanation = f"「{target.reading}」 ({target.meaning_vi}) được viết là {target.word}."

        return {
            "order": slot_order,
            "section": section,
            "question_key": f"dyn:kind{jlpt_kind}:{target.id}",
            "exercise_id": None,
            "type": ex_type,
            "jlpt_kind": jlpt_kind,
            "prompt": prompt,
            "body_text": None,
            "audio_transcript": None,
            "audio_url": None,
            "audio_mode": None,
            "options": {"choices": choice_objs},
            "answer": {"answer_id": correct_id, "value": correct_val},
            "explanation_vi": explanation,
            "translation_vi": target.meaning_vi,
            "points": points,
        }

    def _build_snapshot_from_test(
        self,
        *,
        course: Course,
        test: CourseTest,
        attempt_seed: str,
        seen_keys: set[str],
    ) -> list[dict[str, Any]]:
        tqs = list(
            self.db.scalars(
                select(TestQuestion)
                .where(TestQuestion.test_id == test.id)
                .order_by(TestQuestion.order.asc())
            ).all()
        )
        rng = random.Random(attempt_seed)  # noqa: S311 - deterministic per-attempt sampling
        used_static_ids: set[str] = set()
        used_vocab_ids: set[str] = set()
        snapshot: list[dict[str, Any]] = []

        # Cache static exercise pools by jlpt_kind for static_pool slots
        all_course_exercises = list(
            self.db.scalars(
                select(Exercise)
                .outerjoin(Lesson, Lesson.id == Exercise.lesson_id)
                .outerjoin(Station, Station.id == Lesson.station_id)
                .where((Station.course_id == course.id) | (Exercise.test_id == test.id))
            ).all()
        )

        for tq in tqs:
            item_dict: dict[str, Any] | None = None
            if tq.exercise_id:
                ex = self.db.get(Exercise, tq.exercise_id)
                if ex is not None:
                    item_dict = self._exercise_to_snapshot_dict(
                        ex=ex,
                        order=tq.order,
                        section=tq.section,
                        seed=f"{attempt_seed}:{tq.order}",
                        points=tq.points,
                    )
                    used_static_ids.add(ex.id)
            elif tq.inline_spec:
                spec = tq.inline_spec
                spec_kind = str(spec.get("kind") or "dynamic_pool")
                jlpt_kind = int(spec.get("jlpt_kind") or 0)
                lesson_min = spec.get("lesson_min")
                lesson_max = spec.get("lesson_max")

                if spec_kind == "dynamic_pool" and jlpt_kind in {0, 1, 2}:
                    item_dict = self._build_dynamic_question_snapshot(
                        course=course,
                        jlpt_kind=jlpt_kind,
                        slot_order=tq.order,
                        section=tq.section,
                        lesson_min=int(lesson_min) if lesson_min is not None else None,
                        lesson_max=int(lesson_max) if lesson_max is not None else None,
                        attempt_seed=attempt_seed,
                        used_vocab_ids=used_vocab_ids,
                        points=tq.points,
                    )
                if item_dict is None:
                    # Static pool pick matching jlpt_kind (+ lesson range if specified)
                    pool = [
                        ex
                        for ex in all_course_exercises
                        if ex.jlpt_kind == jlpt_kind and ex.id not in used_static_ids
                    ]
                    if lesson_min is not None and lesson_max is not None:
                        filtered_tag = [
                            ex
                            for ex in pool
                            if any(
                                t.startswith("lesson:")
                                and lesson_min <= int(t.split(":")[1]) <= lesson_max
                                for t in (ex.tags or [])
                            )
                        ]
                        if filtered_tag:
                            pool = filtered_tag
                    if not pool:
                        pool = [ex for ex in all_course_exercises if ex.jlpt_kind == jlpt_kind]
                    if pool:
                        chosen = rng.choice(pool)
                        used_static_ids.add(chosen.id)
                        item_dict = self._exercise_to_snapshot_dict(
                            ex=chosen,
                            order=tq.order,
                            section=tq.section,
                            seed=f"{attempt_seed}:{tq.order}",
                            points=tq.points,
                        )
                    elif jlpt_kind in {0, 1, 2}:
                        item_dict = self._build_dynamic_question_snapshot(
                            course=course,
                            jlpt_kind=jlpt_kind,
                            slot_order=tq.order,
                            section=tq.section,
                            lesson_min=None,
                            lesson_max=None,
                            attempt_seed=attempt_seed,
                            used_vocab_ids=used_vocab_ids,
                            points=tq.points,
                        )

            if item_dict is not None:
                item_dict["was_seen_before"] = item_dict["question_key"] in seen_keys
                snapshot.append(item_dict)

        return snapshot

    def _exercise_to_snapshot_dict(
        self,
        *,
        ex: Exercise,
        order: int,
        section: str,
        seed: str,
        points: int,
    ) -> dict[str, Any]:
        rng = random.Random(seed)  # noqa: S311 - deterministic choice shuffle
        opts = dict(ex.options or {})
        if ex.type == "order":
            pieces = [dict(p) for p in opts.get("pieces", [])]
            rng.shuffle(pieces)
            opts["pieces"] = pieces
        else:
            choices = [dict(c) for c in opts.get("choices", [])]
            rng.shuffle(choices)
            opts["choices"] = choices

        return {
            "order": order,
            "section": section,
            "question_key": ex.slug,
            "exercise_id": ex.id,
            "type": ex.type,
            "jlpt_kind": ex.jlpt_kind,
            "prompt": ex.prompt,
            "body_text": ex.body_text,
            "audio_transcript": ex.audio_transcript,
            "audio_url": ex.audio_url,
            "audio_mode": ex.audio_mode,
            "options": opts,
            "answer": dict(ex.answer or {}),
            "explanation_vi": ex.explanation_vi,
            "translation_vi": ex.translation_vi,
            "points": points,
        }

    def _snapshot_to_public_question(self, item: dict[str, Any]) -> TestQuestionPublicPayload:
        opts = item.get("options") or {}
        if item["type"] == "order":
            pieces = [
                PublicExerciseChoice(id=str(p["id"]), text=str(p["text"]))
                for p in opts.get("pieces", [])
            ]
            choices: list[PublicExerciseChoice] = []
            star_pos: int | None = int(opts.get("star_position", 3))
        else:
            choices = [
                PublicExerciseChoice(id=str(c["id"]), text=str(c["text"]))
                for c in opts.get("choices", [])
            ]
            pieces = []
            star_pos = None

        return TestQuestionPublicPayload(
            order=int(item["order"]),
            section=str(item.get("section") or "general"),
            question_key=str(item["question_key"]),
            exercise_id=item.get("exercise_id"),
            type=str(item["type"]),
            jlpt_kind=item.get("jlpt_kind"),
            prompt=str(item["prompt"]),
            body_text=item.get("body_text"),
            audio_transcript=item.get("audio_transcript"),
            audio_url=item.get("audio_url"),
            audio_mode=item.get("audio_mode"),
            choices=choices,
            pieces=pieces,
            star_position=star_pos,
            points=int(item.get("points", 1)),
            was_seen_before=bool(item.get("was_seen_before", False)),
        )

    def _get_course_test(
        self, course: Course, test_slug: str, user: User, *, preview: bool
    ) -> tuple[CourseTest, Station | None]:
        test = self.db.scalar(
            select(CourseTest).where(
                CourseTest.course_id == course.id,
                CourseTest.slug == test_slug,
            )
        )
        if test is None:
            raise NotFoundError("Không tìm thấy bài kiểm tra trong khóa học này.")
        station = self.db.get(Station, test.station_id) if test.station_id else None
        if station is not None and not (preview and user.role == "admin"):
            sp = self.db.scalar(
                select(UserStationProgress).where(
                    UserStationProgress.user_id == user.id,
                    UserStationProgress.station_id == station.id,
                )
            )
            if sp is None or sp.status == "locked":
                raise ForbiddenError(
                    "Chặng chứa bài kiểm tra này đang khóa. Vui lòng hoàn thành chặng trước đó."
                )
        return test, station

    def get_test_overview(
        self, slug: str, test_slug: str, user: User, *, preview: bool = False
    ) -> TestOverviewPayload:
        course = self._get_course(slug, user, preview=preview)
        now = datetime.now(UTC)
        self._ensure_course_progress(user.id, course, now=now)
        test, station = self._get_course_test(course, test_slug, user, preview=preview)

        q_count = int(
            self.db.scalar(
                select(func.count())
                .select_from(TestQuestion)
                .where(TestQuestion.test_id == test.id)
            )
            or 0
        )
        attempts = list(
            self.db.scalars(
                select(TestAttempt)
                .where(
                    TestAttempt.user_id == user.id,
                    TestAttempt.test_id == test.id,
                )
                .order_by(TestAttempt.started_at.desc())
            ).all()
        )
        active = next(
            (
                a
                for a in attempts
                if a.status == "in_progress" and _ensure_utc(a.expires_at) > now
            ),
            None,
        )
        submitted = [a for a in attempts if a.status == "submitted"]
        best_score = max((a.score for a in submitted if a.score is not None), default=None)
        latest_sub = submitted[0] if submitted else None
        self.db.commit()

        return TestOverviewPayload(
            id=test.id,
            slug=test.slug,
            title=test.title,
            kind=test.kind,
            station_slug=station.slug if station else None,
            day_number=test.day_number,
            is_station_gate=test.is_station_gate,
            gate_mode=test.gate_mode,
            duration_minutes=test.duration_minutes,
            pass_score=test.pass_score,
            sections=list(test.sections or []),
            question_count=q_count,
            active_attempt_id=active.id if active else None,
            active_expires_at=active.expires_at if active else None,
            best_score=best_score,
            latest_attempt_id=latest_sub.id if latest_sub else None,
            latest_passed=latest_sub.passed if latest_sub else None,
            attempt_count=len(submitted),
        )

    def start_test(
        self, slug: str, test_slug: str, user: User, *, now: datetime | None = None
    ) -> TestStartPayload:
        server_now = _ensure_utc(now)
        course = self._get_course(slug, user, preview=False)
        self._ensure_course_progress(user.id, course, now=server_now)
        test, _ = self._get_course_test(course, test_slug, user, preview=False)

        existing_in_prog = self.db.scalar(
            select(TestAttempt)
            .where(
                TestAttempt.user_id == user.id,
                TestAttempt.test_id == test.id,
                TestAttempt.status == "in_progress",
            )
            .order_by(TestAttempt.started_at.desc())
            .limit(1)
        )
        if existing_in_prog is not None:
            exp = _ensure_utc(existing_in_prog.expires_at)
            if server_now <= exp:
                remaining = max(0, int((exp - server_now).total_seconds()))
                return TestStartPayload(
                    attempt_id=existing_in_prog.id,
                    course_slug=course.slug,
                    test_slug=test.slug,
                    title=test.title,
                    kind=test.kind,
                    gate_mode=test.gate_mode,
                    pass_score=test.pass_score,
                    duration_minutes=test.duration_minutes,
                    started_at=existing_in_prog.started_at,
                    expires_at=existing_in_prog.expires_at,
                    remaining_seconds=remaining,
                    server_now=server_now,
                    resumed=True,
                    draft_answers=dict(existing_in_prog.draft_answers_json or {}),
                    questions=[
                        self._snapshot_to_public_question(q)
                        for q in (existing_in_prog.questions_snapshot or [])
                    ],
                )
            existing_in_prog.status = "expired"
            self.db.flush()

        seed = new_uuid()
        seen_keys = set(
            self.db.scalars(
                select(UserSeenQuestion.question_id).where(
                    UserSeenQuestion.user_id == user.id
                )
            ).all()
        )
        snapshot = self._build_snapshot_from_test(
            course=course,
            test=test,
            attempt_seed=seed,
            seen_keys=seen_keys,
        )
        expires_at = server_now + timedelta(minutes=max(1, test.duration_minutes))

        attempt = TestAttempt(
            user_id=user.id,
            test_id=test.id,
            attempt_seed=seed,
            questions_snapshot=snapshot,
            started_at=server_now,
            expires_at=expires_at,
            status="in_progress",
            draft_answers_json={},
            graded_results_json=[],
        )
        self.db.add(attempt)
        self.db.commit()

        return TestStartPayload(
            attempt_id=attempt.id,
            course_slug=course.slug,
            test_slug=test.slug,
            title=test.title,
            kind=test.kind,
            gate_mode=test.gate_mode,
            pass_score=test.pass_score,
            duration_minutes=test.duration_minutes,
            started_at=attempt.started_at,
            expires_at=attempt.expires_at,
            remaining_seconds=max(0, int((expires_at - server_now).total_seconds())),
            server_now=server_now,
            resumed=False,
            draft_answers={},
            questions=[self._snapshot_to_public_question(q) for q in snapshot],
        )

    def save_test_draft(
        self,
        slug: str,
        test_slug: str,
        user: User,
        body: TestDraftSaveRequest,
        *,
        now: datetime | None = None,
    ) -> TestDraftSavePayload:
        server_now = _ensure_utc(now)
        course = self._get_course(slug, user, preview=False)
        self._ensure_course_progress(user.id, course, now=server_now)
        test, _ = self._get_course_test(course, test_slug, user, preview=False)
        attempt = self.db.scalar(
            select(TestAttempt).where(
                TestAttempt.id == body.attempt_id,
                TestAttempt.test_id == test.id,
                TestAttempt.user_id == user.id,
            )
        )
        if attempt is None:
            raise NotFoundError("Không tìm thấy lượt làm bài kiểm tra của bạn.")
        if attempt.status != "in_progress":
            raise ConflictError("Bài kiểm tra này đã nộp hoặc đã hết hạn.")

        exp = _ensure_utc(attempt.expires_at)
        deadline = exp + timedelta(seconds=self.settings.test_submit_grace_seconds)
        if server_now > deadline:
            attempt.status = "expired"
            self.db.commit()
            raise AppError(
                "Đã hết thời gian làm bài kiểm tra theo đồng hồ máy chủ.",
                status_code=400,
                code="TEST_TIME_EXPIRED",
            )

        cleaned = {str(k): v for k, v in body.answers.items() if isinstance(k, str)}
        attempt.draft_answers_json = cleaned
        self.db.commit()
        return TestDraftSavePayload(
            attempt_id=attempt.id,
            saved_count=len(cleaned),
            remaining_seconds=max(0, int((exp - server_now).total_seconds())),
        )

    def _attempt_to_report(
        self,
        *,
        course: Course,
        test: CourseTest,
        attempt: TestAttempt,
        deduplicated: bool,
        xp_awarded: int = 0,
        course_completed: bool = False,
        unlocked_station_slugs: list[str] | None = None,
        streak: StreakSummaryPayload | None = None,
    ) -> TestReportPayload:
        results = [
            GradedQuestionResult.model_validate(item)
            for item in (attempt.graded_results_json or [])
        ]
        new_count = sum(1 for r in results if not r.was_seen_before)
        seen_count = sum(1 for r in results if r.was_seen_before)
        correct_count = sum(1 for r in results if r.is_correct)
        total_count = len(results)

        sec_payloads: list[SectionScorePayload] = []
        raw_secs = attempt.section_scores or {}
        if isinstance(raw_secs, dict):
            for sec_name, info in raw_secs.items():
                if isinstance(info, dict):
                    raw_sec_pct = info.get("scorePct", info.get("score_pct"))
                    sec_payloads.append(
                        SectionScorePayload(
                            section=str(sec_name),
                            correct=int(info.get("correct", 0)),
                            total=int(info.get("total", 0)),
                            score_pct=float(raw_sec_pct) if raw_sec_pct is not None else 0.0,
                        )
                    )

        return TestReportPayload(
            attempt_id=attempt.id,
            course_slug=course.slug,
            test_slug=test.slug,
            title=test.title,
            kind=test.kind,
            gate_mode=test.gate_mode,
            status=attempt.status,
            passed=bool(attempt.passed),
            deduplicated=deduplicated,
            score_pct=float(attempt.score or 0.0),
            pass_score=test.pass_score,
            new_questions_score=attempt.new_questions_score,
            seen_questions_score=attempt.seen_questions_score,
            new_questions_count=new_count,
            seen_questions_count=seen_count,
            correct_count=correct_count,
            total_count=total_count,
            started_at=attempt.started_at,
            submitted_at=attempt.submitted_at,
            xp_awarded=xp_awarded,
            course_completed=course_completed,
            unlocked_station_slugs=unlocked_station_slugs or [],
            section_scores=sec_payloads,
            results=results,
            streak=streak,
        )

    def submit_test(
        self,
        slug: str,
        test_slug: str,
        user: User,
        body: TestSubmitRequest,
        *,
        now: datetime | None = None,
    ) -> TestReportPayload:
        server_now = _ensure_utc(now)
        course = self._get_course(slug, user, preview=False)
        setting, stations, sp_map, lp_map = self._ensure_course_progress(
            user.id, course, now=server_now
        )
        test, station = self._get_course_test(course, test_slug, user, preview=False)

        # Idempotent replay check across user's test attempts
        dup_attempt = self.db.scalar(
            select(TestAttempt).where(
                TestAttempt.user_id == user.id,
                TestAttempt.test_id == test.id,
                TestAttempt.client_event_id == body.client_event_id,
            )
        )
        if dup_attempt is not None:
            streak_now = self.streaks.get_streak(user, now=server_now)
            return self._attempt_to_report(
                course=course,
                test=test,
                attempt=dup_attempt,
                deduplicated=True,
                xp_awarded=0,
                course_completed=setting.course_completed_at is not None,
                streak=streak_now,
            )

        attempt = self.db.scalar(
            select(TestAttempt).where(
                TestAttempt.id == body.attempt_id,
                TestAttempt.test_id == test.id,
                TestAttempt.user_id == user.id,
            )
        )
        if attempt is None:
            raise NotFoundError("Không tìm thấy lượt làm bài kiểm tra trong tài khoản của bạn.")
        if attempt.status != "in_progress":
            raise ConflictError("Lượt làm bài kiểm tra này đã được nộp hoặc đã hết hạn.")

        exp = _ensure_utc(attempt.expires_at)
        deadline = exp + timedelta(seconds=self.settings.test_submit_grace_seconds)
        if server_now > deadline:
            attempt.status = "expired"
            self.db.commit()
            raise AppError(
                "Đã quá thời gian quy định theo đồng hồ máy chủ nên bài thi không được chấp nhận.",
                status_code=400,
                code="TEST_TIME_EXPIRED",
            )

        sub_by_key = {a.question_key: a for a in body.answers}
        snapshot = list(attempt.questions_snapshot or [])
        graded_results: list[GradedQuestionResult] = []
        sec_stats: dict[str, dict[str, int]] = {}
        new_correct = 0
        new_total = 0
        seen_correct = 0
        seen_total = 0
        seen_to_mark: list[str] = []

        for idx, q in enumerate(snapshot):
            q_key = str(q["question_key"])
            ex_id = q.get("exercise_id")
            sec = str(q.get("section") or "general")
            was_seen = bool(q.get("was_seen_before", False))
            sub = sub_by_key.get(q_key)

            graded = self._grade_single_item(
                question_key=q_key,
                exercise_id=str(ex_id) if ex_id else None,
                section=sec,
                ex_type=str(q["type"]),
                options=dict(q.get("options") or {}),
                answer=dict(q.get("answer") or {}),
                explanation_vi=str(q.get("explanation_vi") or ""),
                translation_vi=q.get("translation_vi"),
                was_seen_before=was_seen,
                submission=sub,
            )
            graded_results.append(graded)
            seen_to_mark.append(q_key)

            bucket = sec_stats.setdefault(sec, {"correct": 0, "total": 0})
            bucket["total"] += 1
            if graded.is_correct:
                bucket["correct"] += 1

            if was_seen:
                seen_total += 1
                if graded.is_correct:
                    seen_correct += 1
            else:
                new_total += 1
                if graded.is_correct:
                    new_correct += 1

            self.db.add(
                ExerciseAttempt(
                    user_id=user.id,
                    exercise_id=str(ex_id) if ex_id else None,
                    question_key=q_key,
                    test_attempt_id=attempt.id,
                    answer={
                        "answerId": sub.answer_id if sub else None,
                        "sequence": sub.sequence if sub else None,
                    },
                    is_correct=graded.is_correct,
                    was_seen_before=was_seen,
                    duration_ms=max(0, round(body.duration_seconds * 1000 / max(1, len(snapshot)))),
                    client_event_id=f"{body.client_event_id}:q{idx}:{q_key}",
                    created_at=server_now,
                )
            )

        self._mark_seen_questions(user.id, seen_to_mark, server_now)

        total_q = len(graded_results)
        total_correct = sum(1 for r in graded_results if r.is_correct)
        score_pct = round(total_correct * 100.0 / total_q, 2) if total_q > 0 else 100.0
        new_score = round(new_correct * 100.0 / new_total, 2) if new_total > 0 else None
        seen_score = round(seen_correct * 100.0 / seen_total, 2) if seen_total > 0 else None

        section_scores_json = {
            sec: {
                "correct": st["correct"],
                "total": st["total"],
                "scorePct": round(st["correct"] * 100.0 / st["total"], 2) if st["total"] else 0.0,
            }
            for sec, st in sec_stats.items()
        }

        passed = True if test.gate_mode == "complete" else score_pct >= test.pass_score

        attempt.submitted_at = server_now
        attempt.status = "submitted"
        attempt.score = score_pct
        attempt.new_questions_score = new_score
        attempt.seen_questions_score = seen_score
        attempt.section_scores = section_scores_json
        attempt.graded_results_json = [
            r.model_dump(mode="json", by_alias=True) for r in graded_results
        ]
        attempt.passed = passed
        attempt.client_event_id = body.client_event_id

        unlocked_station_slugs: list[str] = []
        course_completed = setting.course_completed_at is not None
        xp_awarded = 0

        if passed:
            if station is not None:
                sp = sp_map.get(station.id)
                if sp is not None:
                    if sp.best_quiz_score is None or score_pct > sp.best_quiz_score:
                        sp.best_quiz_score = score_pct
                    if test.is_station_gate:
                        sp.status = "completed"
                        sp.completed_at = sp.completed_at or server_now

                # Complete any lesson inside this station linked to this test
                st_lessons = self._ordered_lessons_for_station(station.id)
                linked_lesson = next(
                    (ls for ls in st_lessons if ls.linked_test_slug == test.slug), None
                )
                if linked_lesson is not None:
                    lp = lp_map.get(linked_lesson.id)
                    if lp is None:
                        lp = UserLessonProgress(
                            user_id=user.id,
                            lesson_id=linked_lesson.id,
                            status="completed",
                            score=score_pct,
                            completed_at=server_now,
                        )
                        self.db.add(lp)
                        lp_map[linked_lesson.id] = lp
                    else:
                        lp.status = "completed"
                        if lp.score is None or score_pct > lp.score:
                            lp.score = score_pct
                        lp.completed_at = lp.completed_at or server_now

                    self._unlock_next_sequential_lessons(
                        user_id=user.id,
                        completed_lesson=linked_lesson,
                        station_lessons=st_lessons,
                        lp_map=lp_map,
                    )

                if test.is_station_gate:
                    next_st = next(
                        (s for s in stations if s.order == station.order + 1), None
                    )
                    if next_st is not None:
                        next_sp = sp_map.get(next_st.id)
                        if next_sp is None:
                            next_sp = UserStationProgress(
                                user_id=user.id,
                                station_id=next_st.id,
                                status="current",
                                unlocked_via="gate_pass",
                            )
                            self.db.add(next_sp)
                            sp_map[next_st.id] = next_sp
                        elif next_sp.status == "locked":
                            next_sp.status = "current"
                            next_sp.unlocked_via = "gate_pass"
                        setting.current_station_id = next_st.id
                        unlocked_station_slugs.append(next_st.slug)
                        self._unlock_initial_lessons_in_station(
                            user_id=user.id,
                            station_id=next_st.id,
                            lesson_prog_map=lp_map,
                        )

                if test.kind == "final" or (
                    linked_lesson is not None and linked_lesson.day_number == 90
                ):
                    course_completed = self._check_course_completion_on_day90(
                        user_id=user.id,
                        course=course,
                        setting=setting,
                        lesson=linked_lesson,
                        stations=stations,
                        now=server_now,
                    )

            ev = self.streaks.record_internal_activity_event(
                user,
                ActivityEventRequest(
                    client_event_id=f"course-test-pass:{attempt.id}",
                    event_type="test_pass",
                    occurred_at=server_now,
                    count=1,
                    duration_seconds=body.duration_seconds,
                    target_id=test.slug,
                ),
                now=server_now,
            )
            xp_awarded = ev.xp_awarded
            streak_summary = ev.streak
        else:
            if station is not None:
                sp = sp_map.get(station.id)
                if sp is not None and (sp.best_quiz_score is None or score_pct > sp.best_quiz_score):
                    sp.best_quiz_score = score_pct
            streak_summary = self.streaks.get_streak(user, now=server_now)

        self.db.commit()
        return self._attempt_to_report(
            course=course,
            test=test,
            attempt=attempt,
            deduplicated=False,
            xp_awarded=xp_awarded,
            course_completed=course_completed,
            unlocked_station_slugs=unlocked_station_slugs,
            streak=streak_summary,
        )

    def get_test_report(
        self,
        slug: str,
        test_slug: str,
        user: User,
        *,
        attempt_id: str | None = None,
    ) -> TestReportPayload:
        course = self._get_course(slug, user, preview=False)
        setting, _, _, _ = self._ensure_course_progress(
            user.id, course, now=datetime.now(UTC)
        )
        test, _ = self._get_course_test(course, test_slug, user, preview=False)

        stmt = select(TestAttempt).where(
            TestAttempt.user_id == user.id,
            TestAttempt.test_id == test.id,
            TestAttempt.status == "submitted",
        )
        if attempt_id:
            stmt = stmt.where(TestAttempt.id == attempt_id)
        stmt = stmt.order_by(TestAttempt.submitted_at.desc()).limit(1)
        attempt = self.db.scalar(stmt)
        if attempt is None:
            raise NotFoundError("Chưa có kết quả bài kiểm tra đã nộp cho tài khoản của bạn.")

        return self._attempt_to_report(
            course=course,
            test=test,
            attempt=attempt,
            deduplicated=False,
            xp_awarded=0,
            course_completed=setting.course_completed_at is not None,
        )

    # ------------------------------------------------------------------
    # Compact Course Placement Diagnostic
    # ------------------------------------------------------------------
    def start_placement(
        self, slug: str, user: User, *, now: datetime | None = None
    ) -> PlacementStartPayload:
        server_now = _ensure_utc(now)
        course = self._get_course(slug, user, preview=False)
        stations = self._ordered_stations(course.id)
        if not stations:
            raise NotFoundError("Khóa học chưa có chặng nào để đánh giá đầu vào.")

        # Draw compact diagnostic (~12 questions) primarily from cumulative quizzes, then fallback tests/lessons
        tests = list(
            self.db.scalars(
                select(CourseTest)
                .where(CourseTest.course_id == course.id)
                .order_by(CourseTest.day_number.asc())
            ).all()
        )
        cum_tests = [t for t in tests if t.kind == "cumulative_quiz"]
        source_tests = cum_tests[:2] if cum_tests else [t for t in tests if t.kind in {"weekly_quiz", "mock"}][:2]

        seed = new_uuid()
        used_vocab_ids: set[str] = set()
        questions: list[dict[str, Any]] = []
        order_idx = 1

        if source_tests:
            per_test = max(4, 12 // len(source_tests))
            for t in source_tests:
                snap = self._build_snapshot_from_test(
                    course=course,
                    test=t,
                    attempt_seed=f"{seed}:{t.slug}",
                    seen_keys=set(),
                )
                # Sample evenly across sections
                step = max(1, len(snap) // per_test)
                picked = snap[::step][:per_test]
                for item in picked:
                    item_copy = dict(item)
                    item_copy["order"] = order_idx
                    item_copy["question_key"] = f"place:{order_idx}:{item_copy['question_key']}"
                    questions.append(item_copy)
                    order_idx += 1

        if len(questions) < 6:
            # Synthesize from core vocab across course lessons or static exercises
            for kind in (0, 1, 2):
                for _ in range(3):
                    dyn = self._build_dynamic_question_snapshot(
                        course=course,
                        jlpt_kind=kind,
                        slot_order=order_idx,
                        section=f"placement_kind_{kind}",
                        lesson_min=None,
                        lesson_max=None,
                        attempt_seed=seed,
                        used_vocab_ids=used_vocab_ids,
                        points=1,
                    )
                    if dyn is not None:
                        dyn["question_key"] = f"place:{order_idx}:{dyn['question_key']}"
                        questions.append(dyn)
                        order_idx += 1

        expires_at = server_now + timedelta(minutes=25)
        attempt = PlacementAttempt(
            user_id=user.id,
            course_id=course.id,
            questions_snapshot=questions,
            started_at=server_now,
            expires_at=expires_at,
            status="in_progress",
        )
        self.db.add(attempt)
        self.db.commit()

        return PlacementStartPayload(
            placement_attempt_id=attempt.id,
            course_slug=course.slug,
            started_at=attempt.started_at,
            expires_at=attempt.expires_at,
            remaining_seconds=max(0, int((expires_at - server_now).total_seconds())),
            question_count=len(questions),
            questions=[self._snapshot_to_public_question(q) for q in questions],
        )

    def submit_placement(
        self,
        slug: str,
        user: User,
        body: PlacementSubmitRequest,
        *,
        now: datetime | None = None,
    ) -> PlacementReportPayload:
        server_now = _ensure_utc(now)
        course = self._get_course(slug, user, preview=False)
        setting, stations, sp_map, lp_map = self._ensure_course_progress(
            user.id, course, now=server_now
        )

        dup = self.db.scalar(
            select(PlacementAttempt).where(
                PlacementAttempt.user_id == user.id,
                PlacementAttempt.course_id == course.id,
                PlacementAttempt.client_event_id == body.client_event_id,
            )
        )
        if dup is not None:
            payload = dict(dup.result_json)
            payload["deduplicated"] = True
            return PlacementReportPayload.model_validate(payload)

        attempt = self.db.scalar(
            select(PlacementAttempt).where(
                PlacementAttempt.id == body.placement_attempt_id,
                PlacementAttempt.course_id == course.id,
                PlacementAttempt.user_id == user.id,
            )
        )
        if attempt is None:
            raise NotFoundError("Không tìm thấy bài đánh giá đầu vào của bạn.")
        if attempt.status != "in_progress":
            raise ConflictError("Bài đánh giá đầu vào này đã được nộp.")

        exp = _ensure_utc(attempt.expires_at)
        if server_now > exp + timedelta(seconds=self.settings.test_submit_grace_seconds):
            attempt.status = "expired"
            self.db.commit()
            raise AppError(
                "Đã quá thời gian làm bài đánh giá đầu vào.",
                status_code=400,
                code="PLACEMENT_TIME_EXPIRED",
            )

        sub_by_key = {a.question_key: a for a in body.answers}
        snapshot = list(attempt.questions_snapshot or [])
        results: list[GradedQuestionResult] = []
        correct_count = 0
        for q in snapshot:
            qk = str(q["question_key"])
            sub = sub_by_key.get(qk)
            graded = self._grade_single_item(
                question_key=qk,
                exercise_id=q.get("exercise_id"),
                section=str(q.get("section") or "placement"),
                ex_type=str(q["type"]),
                options=dict(q.get("options") or {}),
                answer=dict(q.get("answer") or {}),
                explanation_vi=str(q.get("explanation_vi") or ""),
                translation_vi=q.get("translation_vi"),
                was_seen_before=False,
                submission=sub,
            )
            results.append(graded)
            if graded.is_correct:
                correct_count += 1

        total_count = len(results)
        score_pct = round(correct_count * 100.0 / total_count, 2) if total_count > 0 else 0.0

        total_stations = len(stations)
        if total_stations <= 1 or score_pct < 35.0:
            rec_order = 1
        elif score_pct < 55.0:
            rec_order = min(total_stations, max(2, round(total_stations * 0.25)))
        elif score_pct < 75.0:
            rec_order = min(total_stations, max(2, round(total_stations * 0.5)))
        elif score_pct < 90.0:
            rec_order = min(total_stations, max(2, round(total_stations * 0.75)))
        else:
            rec_order = max(1, total_stations - 1)

        unlocked_orders: list[int] = []
        for st in stations:
            sp = sp_map.get(st.id)
            if st.order < rec_order:
                if sp is None:
                    sp = UserStationProgress(
                        user_id=user.id,
                        station_id=st.id,
                        status="completed",
                        unlocked_via="placement",
                        completed_at=server_now,
                    )
                    self.db.add(sp)
                    sp_map[st.id] = sp
                elif sp.status == "locked":
                    sp.status = "completed"
                    sp.unlocked_via = "placement"
                    sp.completed_at = server_now
                unlocked_orders.append(st.order)
            elif st.order == rec_order:
                if sp is None:
                    sp = UserStationProgress(
                        user_id=user.id,
                        station_id=st.id,
                        status="current",
                        unlocked_via="placement",
                    )
                    self.db.add(sp)
                    sp_map[st.id] = sp
                elif sp.status == "locked":
                    sp.status = "current"
                    sp.unlocked_via = "placement"
                setting.current_station_id = st.id
                self._unlock_initial_lessons_in_station(
                    user_id=user.id,
                    station_id=st.id,
                    lesson_prog_map=lp_map,
                )
                unlocked_orders.append(st.order)

        setting.placement_station_order = rec_order
        setting.placement_completed_at = server_now

        report = PlacementReportPayload(
            placement_attempt_id=attempt.id,
            course_slug=course.slug,
            deduplicated=False,
            score_pct=score_pct,
            correct_count=correct_count,
            total_count=total_count,
            recommended_station_order=rec_order,
            unlocked_station_orders=unlocked_orders,
            results=results,
        )
        attempt.submitted_at = server_now
        attempt.status = "submitted"
        attempt.score_pct = score_pct
        attempt.recommended_station_order = rec_order
        attempt.unlocked_station_orders = unlocked_orders
        attempt.client_event_id = body.client_event_id
        attempt.result_json = report.model_dump(mode="json", by_alias=True)

        self.db.commit()
        return report
