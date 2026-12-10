"""Isolated AI service module with provider interface, caching, rate limiting, and unreviewed stamp."""

from __future__ import annotations

import hashlib
import json
from typing import Any, Protocol

import httpx
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.db.models import User
from app.middleware.rate_limit import SlidingWindowLimiter
from app.repositories.learning_repo import LearningRepository
from app.services.progress_service import ProgressService


class AiProvider(Protocol):
    """Interface isolating external LLM providers from Kotoba business logic."""

    provider_name: str

    def complete_json(self, *, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        """Execute prompt and return structured JSON dictionary."""
        ...


class HttpAiProvider:
    """HTTP provider supporting Gemini and OpenAI configured via environment variables."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        preferred = settings.ai_provider.strip().lower()
        if preferred == "openai" and settings.openai_api_key.strip():
            self.provider_name = "openai"
        elif settings.gemini_api_key.strip():
            self.provider_name = "gemini"
        elif settings.openai_api_key.strip():
            self.provider_name = "openai"
        else:
            raise AppError(
                "Dịch vụ AI chưa được cấu hình GEMINI_API_KEY hoặc OPENAI_API_KEY.",
                status_code=503,
                code="AI_NOT_CONFIGURED",
            )

    def complete_json(self, *, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        if self.provider_name == "gemini":
            model = self.settings.ai_model.strip() or "gemini-2.0-flash"
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}"
                ":generateContent"
            )
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    url,
                    headers={"x-goog-api-key": self.settings.gemini_api_key.strip()},
                    json={
                        "systemInstruction": {"parts": [{"text": system_prompt}]},
                        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                        "generationConfig": {"temperature": 0.4},
                    },
                )
            if resp.status_code >= 400:
                raise AppError(
                    "Dịch vụ AI tạm thời không phản hồi. Vui lòng thử lại sau.",
                    status_code=502,
                    code="AI_UPSTREAM_ERROR",
                )
            data = resp.json()
            raw_text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "{}")
            )
        else:
            model = self.settings.ai_model.strip() or "gpt-4o-mini"
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {self.settings.openai_api_key.strip()}"},
                    json={
                        "model": model,
                        "temperature": 0.4,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
            if resp.status_code >= 400:
                raise AppError(
                    "Dịch vụ AI tạm thời không phản hồi. Vui lòng thử lại sau.",
                    status_code=502,
                    code="AI_UPSTREAM_ERROR",
                )
            data = resp.json()
            raw_text = (
                data.get("choices", [{}])[0].get("message", {}).get("content", "{}")
            )

        cleaned = str(raw_text).strip().removeprefix("```json").removesuffix("```").strip()
        try:
            parsed = json.loads(cleaned)
            return parsed if isinstance(parsed, dict) else {"text": cleaned}
        except json.JSONDecodeError:
            return {"text": cleaned}


class AiService:
    """Orchestrates AI question drafts, answer explanations, and practice recommendations."""

    def __init__(
        self,
        *,
        db: Session,
        settings: Settings,
        limiter: SlidingWindowLimiter,
        provider: AiProvider | None = None,
    ) -> None:
        self.db = db
        self.repo = LearningRepository(db)
        self.settings = settings
        self.limiter = limiter
        self._injected_provider = provider

    def _get_provider(self) -> AiProvider:
        if self._injected_provider is not None:
            return self._injected_provider
        return HttpAiProvider(self.settings)

    @staticmethod
    def _cache_key(task_type: str, params: dict[str, Any]) -> str:
        raw = json.dumps({"task": task_type, "params": params}, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def _execute_cached(
        self,
        *,
        user: User,
        task_type: str,
        params: dict[str, Any],
        system_prompt: str,
        user_prompt: str,
    ) -> dict[str, object]:
        key = self._cache_key(task_type, params)
        cached = self.repo.get_ai_cache(key)
        if cached is not None:
            return {
                "cached": True,
                "provider": cached.provider,
                "createdBy": "ai",
                "reviewStatus": "unreviewed",
                "result": cached.payload,
            }

        self.limiter.check(
            f"ai:user:{user.id}",
            limit=self.settings.ai_rate_limit_per_hour,
            window_seconds=3600,
            error_message="Bạn đã dùng hết lượt gọi AI trong giờ này. Vui lòng thử lại sau.",
        )

        provider = self._get_provider()
        generated = provider.complete_json(system_prompt=system_prompt, user_prompt=user_prompt)
        stamped: dict[str, object] = {
            **generated,
            "createdBy": "ai",
            "reviewStatus": "unreviewed",
        }

        self.repo.save_ai_cache(
            cache_key=key,
            task_type=task_type,
            provider=provider.provider_name,
            payload=stamped,
        )
        self.db.commit()

        return {
            "cached": False,
            "provider": provider.provider_name,
            "createdBy": "ai",
            "reviewStatus": "unreviewed",
            "result": stamped,
        }

    def generate_question_draft(
        self, user: User, *, level: str, skill: str, topic: str
    ) -> dict[str, object]:
        return self._execute_cached(
            user=user,
            task_type="question_draft",
            params={"level": level, "skill": skill, "topic": topic},
            system_prompt=(
                "Bạn là chuyên gia soạn câu hỏi tiếng Nhật JLPT cho người Việt. "
                "Trả về JSON hợp lệ gồm prompt, options (4 lựa chọn đồng cấp độ), answerIndex, explanationVi."
            ),
            user_prompt=f"Tạo 1 câu hỏi bản nháp (chưa kiểm duyệt) cấp độ {level}, kỹ năng {skill}, chủ đề {topic}.",
        )

    def explain_answer(
        self,
        user: User,
        *,
        question_prompt: str,
        user_answer: str,
        correct_answer: str,
        level: str,
    ) -> dict[str, object]:
        return self._execute_cached(
            user=user,
            task_type="explain_answer",
            params={
                "question_prompt": question_prompt,
                "user_answer": user_answer,
                "correct_answer": correct_answer,
                "level": level,
            },
            system_prompt=(
                "Giải thích ngắn gọn, rõ ràng bằng tiếng Việt vì sao đáp án đúng chính xác "
                "và vì sao đáp án người học chọn bị nhầm. Trả về JSON gồm summaryVi và tipVi."
            ),
            user_prompt=(
                f"Trình độ {level}. Câu hỏi: {question_prompt}. "
                f"Người học chọn: {user_answer}. Đáp án đúng: {correct_answer}."
            ),
        )

    def recommend_practice(self, user: User) -> dict[str, object]:
        weak = ProgressService(self.db).analyze_weak_areas(user)
        return self._execute_cached(
            user=user,
            task_type="recommend_practice",
            params={"userId": user.id, "weak": weak["skills"], "grammar": weak["grammarPoints"]},
            system_prompt=(
                "Đề xuất lộ trình luyện tập tiếp theo bằng tiếng Việt dựa trên điểm yếu. "
                "Trả về JSON gồm focusSkill, nextStepVi, estimatedMinutes."
            ),
            user_prompt=f"Dữ liệu điểm yếu của học viên: {json.dumps(weak, ensure_ascii=False)}",
        )
