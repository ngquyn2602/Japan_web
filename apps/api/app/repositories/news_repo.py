"""Repository reading Kotoba News seed content."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from app.schemas.news import NewsArticleSeed

CONTENT_PATH = Path(__file__).resolve().parents[4] / "packages" / "content" / "news.json"


@lru_cache(maxsize=1)
def _load_seed_articles() -> dict[str, NewsArticleSeed]:
    raw_items = json.loads(CONTENT_PATH.read_text(encoding="utf-8"))
    return {
        article.id: article
        for article in (NewsArticleSeed.model_validate(item) for item in raw_items)
    }


class NewsRepository:
    """Provides access to reading articles and quiz answers."""

    def list_all(self) -> list[NewsArticleSeed]:
        return list(_load_seed_articles().values())

    def get_by_id(self, article_id: str) -> NewsArticleSeed | None:
        return _load_seed_articles().get(article_id)
