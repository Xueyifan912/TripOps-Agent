from fastapi.testclient import TestClient

from app.main import create_app
from app.services.trace_store import TraceStore


def test_get_trace_returns_trace_detail():
    app = create_app()
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")
    store.add_event(trace.trace_id, event_type="chat.request", summary="received")
    store.finish_trace(trace.trace_id, status="success", usage={"llm_calls": 1})
    app.state.trace_store = store

    client = TestClient(app)
    response = client.get(f"/api/v1/traces/{trace.trace_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["trace_id"] == trace.trace_id
    assert body["events"][0]["type"] == "chat.request"


def test_get_trace_redacts_secret_like_event_arguments_without_mutating_store():
    app = create_app()
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")
    store.add_event(
        trace.trace_id,
        event_type="tool.call",
        arguments={
            "employee_id": "E001",
            "apiKey": "leak",
            "nested": {
                "token": "leak",
                "destination_city": "Shanghai",
            },
            "items": [
                {
                    "secret": "leak",
                    "city": "Beijing",
                }
            ],
        },
    )
    app.state.trace_store = store

    client = TestClient(app)
    response = client.get(f"/api/v1/traces/{trace.trace_id}")

    assert response.status_code == 200
    arguments = response.json()["events"][0]["arguments"]
    assert arguments["employee_id"] == "E001"
    assert arguments["nested"]["destination_city"] == "Shanghai"
    assert arguments["items"][0]["city"] == "Beijing"
    assert "apiKey" not in arguments
    assert "token" not in arguments["nested"]
    assert "secret" not in arguments["items"][0]

    stored_arguments = store.get_trace(trace.trace_id).events[0].arguments
    assert stored_arguments["apiKey"] == "leak"
    assert stored_arguments["nested"]["token"] == "leak"
    assert stored_arguments["items"][0]["secret"] == "leak"


def test_get_trace_returns_404_for_missing_trace():
    app = create_app()
    app.state.trace_store = TraceStore()

    client = TestClient(app)
    response = client.get("/api/v1/traces/missing")

    assert response.status_code == 404
