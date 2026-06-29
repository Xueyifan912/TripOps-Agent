from __future__ import annotations

from fastapi.testclient import TestClient

from app.config import settings
from app.main import create_app


def test_system_status_response_shape() -> None:
    app = create_app()
    app.state.redis = None
    app.state.db_engine = None
    app.state.milvus = None
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    body = response.json()
    assert body["app"]["version"] == "0.1.0"
    assert "model" in body["llm"]
    assert "base_url_host" in body["llm"]
    assert "api_key" not in str(body).lower()
    assert "embedding" in body
    assert "dependencies" in body


def test_system_status_base_url_host_omits_userinfo(monkeypatch) -> None:
    monkeypatch.setattr(settings, "openai_base_url", "https://user:token@example.com/v1")
    app = create_app()
    app.state.redis = None
    app.state.db_engine = None
    app.state.milvus = None
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    body = response.json()
    assert body["llm"]["base_url_host"] == "example.com"
    assert "user" not in str(body)
    assert "token" not in str(body)


def test_system_status_schemeless_base_url_host_omits_userinfo(monkeypatch) -> None:
    monkeypatch.setattr(settings, "openai_base_url", "user:token@example.com/v1")
    app = create_app()
    app.state.redis = None
    app.state.db_engine = None
    app.state.milvus = None
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    body = response.json()
    assert body["llm"]["base_url_host"] in {"example.com", ""}
    assert "user" not in str(body)
    assert "token" not in str(body)


def test_system_status_malformed_base_url_returns_empty_host(monkeypatch) -> None:
    monkeypatch.setattr(settings, "openai_base_url", "https://[not-valid/v1")
    app = create_app()
    app.state.redis = None
    app.state.db_engine = None
    app.state.milvus = None
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    assert response.json()["llm"]["base_url_host"] == ""


def test_system_status_database_false_without_verified_connectivity() -> None:
    app = create_app()
    app.state.redis = None
    app.state.db_engine = object()
    app.state.milvus = None
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    assert response.json()["dependencies"]["database"] is False


def test_system_status_environment_comes_from_settings(monkeypatch) -> None:
    monkeypatch.setattr(settings, "environment", "test-suite")
    app = create_app()
    app.state.redis = None
    app.state.db_engine = None
    app.state.milvus = None
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    assert response.json()["app"]["environment"] == "test-suite"


def test_system_status_milvus_panel_includes_status() -> None:
    class FakeMilvus:
        connected = True
        collection_name = "travel_knowledge"

    app = create_app()
    app.state.redis = None
    app.state.db_engine = None
    app.state.milvus = FakeMilvus()
    client = TestClient(app)

    response = client.get("/api/v1/system/status")

    assert response.status_code == 200
    assert response.json()["milvus"]["status"] == "connected"
