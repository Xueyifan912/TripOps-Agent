from __future__ import annotations

from app.services.trace_store import TraceStore


def test_trace_store_records_ordered_events() -> None:
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")

    store.add_event(
        trace.trace_id,
        event_type="tool.call",
        name="plan_travel_itinerary",
        status="success",
        duration_ms=10.0,
        summary="planned",
        arguments={"employee_id": "E001"},
        output_preview="ok",
    )
    store.add_event(
        trace.trace_id,
        event_type="tool.call",
        name="check_travel_policy",
        status="success",
        duration_ms=5.0,
        summary="policy checked",
        arguments={"destination": "Shanghai"},
        output_preview="allowed",
    )
    store.finish_trace(trace.trace_id, status="success", usage={"llm_calls": 2})

    detail = store.get_trace(trace.trace_id)
    assert detail is not None
    assert detail.session_id == "session-1"
    assert [event.name for event in detail.events] == [
        "plan_travel_itinerary",
        "check_travel_policy",
    ]
    assert detail.usage["llm_calls"] == 2
    assert detail.ended_at is not None


def test_trace_store_returns_none_for_unknown_trace() -> None:
    store = TraceStore()
    assert store.get_trace("missing") is None


def test_start_trace_return_value_does_not_mutate_stored_trace() -> None:
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")

    trace.session_id = "mutated"
    trace.usage["llm_calls"] = 99

    detail = store.get_trace(trace.trace_id)
    assert detail is not None
    assert detail.session_id == "session-1"
    assert detail.usage == {}


def test_get_trace_return_value_does_not_mutate_stored_trace() -> None:
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")

    detail = store.get_trace(trace.trace_id)
    assert detail is not None
    detail.session_id = "mutated"
    detail.usage["llm_calls"] = 99

    fresh_detail = store.get_trace(trace.trace_id)
    assert fresh_detail is not None
    assert fresh_detail.session_id == "session-1"
    assert fresh_detail.usage == {}


def test_finish_trace_copies_usage_from_caller() -> None:
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")
    usage = {"llm_calls": 2}

    store.finish_trace(trace.trace_id, status="success", usage=usage)
    usage["llm_calls"] = 99

    detail = store.get_trace(trace.trace_id)
    assert detail is not None
    assert detail.usage["llm_calls"] == 2


def test_add_event_copies_nested_arguments_from_caller() -> None:
    store = TraceStore()
    trace = store.start_trace(session_id="session-1")
    arguments = {"nested": {"city": "Shanghai"}}

    store.add_event(trace.trace_id, event_type="tool.call", arguments=arguments)
    arguments["nested"]["city"] = "Beijing"

    detail = store.get_trace(trace.trace_id)
    assert detail is not None
    assert detail.events[0].arguments["nested"]["city"] == "Shanghai"


def test_trace_store_evicts_oldest_trace_when_over_limit() -> None:
    store = TraceStore(max_traces=1)
    first = store.start_trace(session_id="first")
    second = store.start_trace(session_id="second")

    assert store.get_trace(first.trace_id) is None
    detail = store.get_trace(second.trace_id)
    assert detail is not None
    assert detail.session_id == "second"
