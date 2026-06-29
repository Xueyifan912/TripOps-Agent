from __future__ import annotations

import copy
import threading
import uuid
from datetime import datetime, timezone
from typing import Any, Literal

from app.domain.schemas import TraceDetail, TraceEventInfo

TraceEventStatus = Literal["success", "failed", "skipped"]
TraceStatus = Literal["success", "failed", "running"]


class TraceStore:
    def __init__(self, max_traces: int = 200) -> None:
        self._max_traces = max_traces
        self._lock = threading.Lock()
        self._traces: dict[str, TraceDetail] = {}
        self._order: list[str] = []

    def start_trace(self, *, session_id: str | None = None) -> TraceDetail:
        trace_id = f"trace_{uuid.uuid4().hex}"
        detail = TraceDetail(
            trace_id=trace_id,
            session_id=session_id,
            started_at=datetime.now(timezone.utc),
            status="running",
        )
        with self._lock:
            self._traces[trace_id] = detail
            self._order.append(trace_id)
            self._trim_locked()
        return detail.model_copy(deep=True)

    def add_event(
        self,
        trace_id: str,
        *,
        event_type: str,
        name: str | None = None,
        status: TraceEventStatus = "success",
        duration_ms: float | None = None,
        summary: str | None = None,
        arguments: dict[str, Any] | None = None,
        output_preview: str | None = None,
        error: str | None = None,
    ) -> None:
        event = TraceEventInfo(
            type=event_type,
            name=name,
            status=status,
            duration_ms=duration_ms,
            summary=summary,
            arguments=copy.deepcopy(arguments) if arguments is not None else {},
            output_preview=output_preview,
            error=error,
        )
        with self._lock:
            detail = self._traces.get(trace_id)
            if detail is None:
                return
            detail.events.append(event)

    def finish_trace(
        self,
        trace_id: str,
        *,
        status: TraceStatus = "success",
        usage: dict[str, int] | None = None,
        error: str | None = None,
    ) -> None:
        with self._lock:
            detail = self._traces.get(trace_id)
            if detail is None:
                return
            detail.status = status
            detail.ended_at = datetime.now(timezone.utc)
            detail.usage = dict(usage) if usage is not None else {}
            detail.error = error

    def get_trace(self, trace_id: str) -> TraceDetail | None:
        with self._lock:
            detail = self._traces.get(trace_id)
            return detail.model_copy(deep=True) if detail is not None else None

    def _trim_locked(self) -> None:
        while len(self._order) > self._max_traces:
            old = self._order.pop(0)
            self._traces.pop(old, None)
