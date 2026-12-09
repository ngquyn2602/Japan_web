"""Free-tier public sample lesson access vs login-gated curriculum lessons."""

from __future__ import annotations

from app.core.errors import NotFoundError, UnauthorizedError
from app.db.models import User

SAMPLE_LESSONS: list[dict[str, object]] = [
    {
        "id": "n5-1-1",
        "level": "N5",
        "title": "Bài 1: Giới thiệu bản thân & Trợ từ は・です",
        "titleJa": "自己紹介と「〜は〜です」",
        "durationMinutes": 15,
        "isPublicSample": True,
        "summary": "Làm quen trật tự câu S-O-V, trợ từ chủ đề は và đuôi lịch sự です.",
    },
    {
        "id": "n4-1-1",
        "level": "N4",
        "title": "Bài 1: Thể て & Yêu cầu lịch sự 〜てください",
        "titleJa": "て形と「〜てください」",
        "durationMinutes": 18,
        "isPublicSample": True,
        "summary": "Chia thể て các nhóm động từ và dùng 〜てください tự nhiên.",
    },
    {
        "id": "n3-1-1",
        "level": "N3",
        "title": "Bài 1: Thói quen & Biến đổi 〜ようにする・〜ようになる",
        "titleJa": "習慣と変化「〜ようにする・ようになる」",
        "durationMinutes": 20,
        "isPublicSample": True,
        "summary": "Phân biệt nỗ lực có chủ đích với sự thay đổi năng lực/trạng thái.",
    },
    {
        "id": "n2-1-1",
        "level": "N2",
        "title": "Bài 1: Nguyên nhân khách quan 〜につき・〜ことだし",
        "titleJa": "理由の表現「〜につき・ことだし」",
        "durationMinutes": 22,
        "isPublicSample": True,
        "summary": "Đọc hiểu thông báo công cộng và diễn đạt lý do trang trọng.",
    },
    {
        "id": "n1-1-1",
        "level": "N1",
        "title": "Bài 1: Bối cảnh trang trọng 〜を余儀なくされる",
        "titleJa": "硬い表現「〜を余儀なくされる」",
        "durationMinutes": 25,
        "isPublicSample": True,
        "summary": "Sắc thái buộc phải thực hiện hoàn cảnh bất khả kháng trong báo chí.",
    },
    {
        "id": "n3-1-2",
        "level": "N3",
        "title": "Bài 2: Bị động & Sai khiến trong email công việc",
        "titleJa": "受身と使役「〜られる・〜させる」",
        "durationMinutes": 22,
        "isPublicSample": False,
        "summary": "Bài học mở khóa sau khi đăng nhập tài khoản Kotoba.",
    },
]


class LessonAccessService:
    """Defines which lessons are public free samples and which require authentication."""

    def list_public_samples(self) -> list[dict[str, object]]:
        return [lesson for lesson in SAMPLE_LESSONS if bool(lesson["isPublicSample"])]

    def get_lesson(self, lesson_id: str, user: User | None) -> dict[str, object]:
        lesson = next((item for item in SAMPLE_LESSONS if item["id"] == lesson_id), None)
        if lesson is None:
            raise NotFoundError("Bài học không tồn tại.")
        if not bool(lesson["isPublicSample"]) and user is None:
            raise UnauthorizedError(
                "Bài học này dành cho thành viên Kotoba. Vui lòng đăng nhập bằng email để mở khóa miễn phí."
            )
        return {**lesson, "unlocked": True}
