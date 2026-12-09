"""Consistent API response envelope schemas."""

from __future__ import annotations

from datetime import UTC, datetime

from pydantic import Field

from app.core.logging import request_id_ctx
from app.schemas.base import ApiModel as _ApiModel


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class ApiModel(_ApiModel):
    """Base Pydantic model converting snake_case attributes to camelCase JSON."""


class ResponseMeta(ApiModel):
    request_id: str = Field(default_factory=lambda: request_id_ctx.get())
    timestamp: str = Field(default_factory=lambda: datetime.now(UTC).isoformat())


class ApiResponse[T](ApiModel):
    ok: bool = True
    data: T
    meta: ResponseMeta = Field(default_factory=ResponseMeta)


def ok_response[T](data: T) -> dict[str, object]:
    """Return serialized consistent success envelope."""
    envelope = ApiResponse[T](ok=True, data=data)
    return envelope.model_dump(by_alias=True)
