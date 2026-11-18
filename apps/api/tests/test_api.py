"""API contract tests for Kotoba News FastAPI service."""

from app.main import app
from fastapi.testclient import TestClient

client = TestClient(app)

ARTICLE_ID = "0362e275d218967b0d7c8d591c8a9352"


def test_health_check() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["app"] == "kotoba-news-api"


def test_list_news_and_filters() -> None:
    resp = client.get("/api/v1/news")
    assert resp.status_code == 200
    articles = resp.json()
    assert len(articles) >= 1
    # Quiz answerIndex must not be leaked in public article payload
    assert "answerIndex" not in articles[0]["quiz"]

    filtered = client.get("/api/v1/news", params={"level": "n3"})
    assert filtered.status_code == 200
    assert len(filtered.json()) >= 1

    empty = client.get("/api/v1/news", params={"level": "N1"})
    assert empty.status_code == 200
    assert empty.json() == []


def test_get_article_and_vocabulary() -> None:
    resp = client.get(f"/api/v1/news/{ARTICLE_ID}")
    assert resp.status_code == 200
    assert resp.json()["id"] == ARTICLE_ID

    vocab_resp = client.get(f"/api/v1/news/{ARTICLE_ID}/vocabulary")
    assert vocab_resp.status_code == 200
    assert len(vocab_resp.json()) > 0

    not_found = client.get("/api/v1/news/does-not-exist")
    assert not_found.status_code == 404


def test_submit_quiz_answer() -> None:
    correct = client.post(f"/api/v1/news/{ARTICLE_ID}/quiz", json={"answerIndex": 0})
    assert correct.status_code == 200
    assert correct.json()["isCorrect"] is True
    assert correct.json()["explanation"]

    wrong = client.post(f"/api/v1/news/{ARTICLE_ID}/quiz", json={"answerIndex": 1})
    assert wrong.status_code == 200
    assert wrong.json()["isCorrect"] is False

    invalid = client.post(f"/api/v1/news/{ARTICLE_ID}/quiz", json={"answerIndex": 99})
    assert invalid.status_code == 422
