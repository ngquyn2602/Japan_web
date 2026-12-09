"""API contract tests for Kotoba News and core response envelope."""

from __future__ import annotations

from fastapi.testclient import TestClient

ARTICLE_ID = "0362e275d218967b0d7c8d591c8a9352"


def test_health_check_and_request_id(client: TestClient) -> None:
    resp = client.get("/health", headers={"X-Request-ID": "req-health-1"})
    assert resp.status_code == 200
    assert resp.headers["X-Request-ID"] == "req-health-1"
    body = resp.json()
    assert body["ok"] is True
    assert body["data"]["status"] == "ok"
    assert body["data"]["app"] == "kotoba-api"
    assert body["data"]["db"] == "ok"
    assert body["meta"]["requestId"] == "req-health-1"


def test_list_news_and_filters(client: TestClient) -> None:
    resp = client.get("/api/v1/news")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    articles = body["data"]
    assert len(articles) >= 1
    assert "answerIndex" not in articles[0]["quiz"]

    filtered = client.get("/api/v1/news", params={"level": "n3"})
    assert filtered.status_code == 200
    assert len(filtered.json()["data"]) >= 1

    empty = client.get("/api/v1/news", params={"level": "N1"})
    assert empty.status_code == 200
    assert empty.json()["data"] == []


def test_get_article_and_vocabulary(client: TestClient) -> None:
    resp = client.get(f"/api/v1/news/{ARTICLE_ID}")
    assert resp.status_code == 200
    assert resp.json()["data"]["id"] == ARTICLE_ID

    vocab_resp = client.get(f"/api/v1/news/{ARTICLE_ID}/vocabulary")
    assert vocab_resp.status_code == 200
    assert len(vocab_resp.json()["data"]) > 0

    not_found = client.get("/api/v1/news/does-not-exist")
    assert not_found.status_code == 404
    err_body = not_found.json()
    assert err_body["ok"] is False
    assert err_body["error"]["code"] == "NOT_FOUND"


def test_submit_quiz_answer(client: TestClient) -> None:
    correct = client.post(f"/api/v1/news/{ARTICLE_ID}/quiz", json={"answerIndex": 0})
    assert correct.status_code == 200
    assert correct.json()["data"]["isCorrect"] is True
    assert correct.json()["data"]["explanation"]

    wrong = client.post(f"/api/v1/news/{ARTICLE_ID}/quiz", json={"answerIndex": 1})
    assert wrong.status_code == 200
    assert wrong.json()["data"]["isCorrect"] is False

    invalid = client.post(f"/api/v1/news/{ARTICLE_ID}/quiz", json={"answerIndex": 99})
    assert invalid.status_code == 422
    assert invalid.json()["ok"] is False
