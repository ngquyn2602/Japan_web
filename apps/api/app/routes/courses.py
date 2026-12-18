"""Unified course-slug-driven API routes (courses, map, stations, lessons, tests, placement, admin publish)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.models import User
from app.db.session import get_db
from app.middleware.auth import get_current_user, require_admin_user
from app.schemas.common import ApiResponse, ok_response
from app.schemas.courses import (
    CourseMapPayload,
    CoursePublishPayload,
    CourseSettingsPayload,
    CourseSettingsUpdateRequest,
    CourseSummaryPayload,
    LessonDetailPayload,
    LessonSubmitPayload,
    LessonSubmitRequest,
    PlacementReportPayload,
    PlacementStartPayload,
    PlacementSubmitRequest,
    StationDetailPayload,
    TestDraftSavePayload,
    TestDraftSaveRequest,
    TestOverviewPayload,
    TestReportPayload,
    TestStartPayload,
    TestSubmitRequest,
)
from app.services.course_service import CourseService

router = APIRouter(prefix="/api/v1/courses", tags=["Courses"])
admin_router = APIRouter(prefix="/api/v1/admin/courses", tags=["Admin Courses"])


@router.get(
    "",
    summary="Danh sách khóa học đã xuất bản (admin có thể dùng preview=true để xem bản draft)",
    response_model=ApiResponse[list[CourseSummaryPayload]],
)
def list_courses(
    preview: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    rows = CourseService(db, settings).list_courses(user, preview=preview)
    return ok_response([r.model_dump(by_alias=True) for r in rows])


@router.patch(
    "/{slug}/settings",
    summary="Cập nhật giới hạn thẻ từ mới mỗi ngày theo khóa học",
    response_model=ApiResponse[CourseSettingsPayload],
)
def update_course_settings(
    slug: str,
    body: CourseSettingsUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).update_course_settings(slug, user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.get(
    "/{slug}/map",
    summary="Bản đồ chặng đường và tiến độ từng ngày của khóa học",
    response_model=ApiResponse[CourseMapPayload],
)
def get_course_map(
    slug: str,
    preview: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).get_course_map(slug, user, preview=preview)
    return ok_response(payload.model_dump(by_alias=True))


@router.get(
    "/{slug}/stations/{station_slug}",
    summary="Chi tiết một chặng trong khóa học kèm danh sách bài và bài kiểm tra chốt chặng",
    response_model=ApiResponse[StationDetailPayload],
)
def get_station_detail(
    slug: str,
    station_slug: str,
    preview: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).get_station_detail(
        slug, station_slug, user, preview=preview
    )
    return ok_response(payload.model_dump(by_alias=True))


@router.get(
    "/{slug}/lessons/{lesson_slug}",
    summary="Nội dung bài học và bài tập đã xáo trộn lựa chọn (không kèm đáp án)",
    response_model=ApiResponse[LessonDetailPayload],
)
def get_lesson_detail(
    slug: str,
    lesson_slug: str,
    preview: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).get_lesson_detail(
        slug, lesson_slug, user, preview=preview
    )
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/{slug}/lessons/{lesson_slug}/submit",
    summary="Nộp bài học: chấm điểm ở server, mở khóa tuần tự, cộng XP/chuỗi ngày & nạp từ chính vào F3 SRS",
    response_model=ApiResponse[LessonSubmitPayload],
)
def submit_lesson(
    slug: str,
    lesson_slug: str,
    body: LessonSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).submit_lesson(slug, lesson_slug, user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.get(
    "/{slug}/tests/{test_slug}",
    summary="Thông tin tổng quan bài kiểm tra trong khóa học (không kèm câu hỏi/đáp án)",
    response_model=ApiResponse[TestOverviewPayload],
)
def get_test_overview(
    slug: str,
    test_slug: str,
    preview: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).get_test_overview(
        slug, test_slug, user, preview=preview
    )
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/{slug}/tests/{test_slug}/start",
    summary="Bắt đầu hoặc tiếp tục lượt thi tính giờ theo đồng hồ máy chủ (xáo trộn & sinh câu 0/1/2 động)",
    response_model=ApiResponse[TestStartPayload],
)
def start_test(
    slug: str,
    test_slug: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).start_test(slug, test_slug, user)
    return ok_response(payload.model_dump(by_alias=True))


@router.patch(
    "/{slug}/tests/{test_slug}/draft",
    summary="Lưu nháp đáp án đang chọn để không mất tiến độ khi thoát giữa chừng",
    response_model=ApiResponse[TestDraftSavePayload],
)
def save_test_draft(
    slug: str,
    test_slug: str,
    body: TestDraftSaveRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).save_test_draft(slug, test_slug, user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/{slug}/tests/{test_slug}/submit",
    summary="Nộp bài kiểm tra: kiểm tra hạn giờ server, chấm điểm, tách câu mới/đã gặp và mở khóa chặng",
    response_model=ApiResponse[TestReportPayload],
)
def submit_test(
    slug: str,
    test_slug: str,
    body: TestSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).submit_test(slug, test_slug, user, body)
    return ok_response(payload.model_dump(by_alias=True))


@router.get(
    "/{slug}/tests/{test_slug}/report",
    summary="Xem báo cáo điểm theo phần và tách câu mới/đã gặp sau khi đã nộp bài",
    response_model=ApiResponse[TestReportPayload],
)
def get_test_report(
    slug: str,
    test_slug: str,
    attempt_id: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).get_test_report(
        slug, test_slug, user, attempt_id=attempt_id
    )
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/{slug}/placement",
    summary="Bắt đầu bài đánh giá đầu vào rút gọn cho khóa học",
    response_model=ApiResponse[PlacementStartPayload],
)
def start_placement(
    slug: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).start_placement(slug, user)
    return ok_response(payload.model_dump(by_alias=True))


@router.post(
    "/{slug}/placement/submit",
    summary="Nộp bài placement để gợi ý và mở khóa chặng xuất phát phù hợp",
    response_model=ApiResponse[PlacementReportPayload],
)
def submit_placement(
    slug: str,
    body: PlacementSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).submit_placement(slug, user, body)
    return ok_response(payload.model_dump(by_alias=True))


@admin_router.post(
    "/{slug}/publish",
    summary="Xuất bản khóa học để hiển thị cho người học (Chỉ Admin)",
    response_model=ApiResponse[CoursePublishPayload],
)
def admin_publish_course(
    slug: str,
    admin: User = Depends(require_admin_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).publish_course(slug, admin, published=True)
    return ok_response(payload.model_dump(by_alias=True))


@admin_router.post(
    "/{slug}/unpublish",
    summary="Đưa khóa học về trạng thái nháp draft (Chỉ Admin)",
    response_model=ApiResponse[CoursePublishPayload],
)
def admin_unpublish_course(
    slug: str,
    admin: User = Depends(require_admin_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    payload = CourseService(db, settings).publish_course(slug, admin, published=False)
    return ok_response(payload.model_dump(by_alias=True))
