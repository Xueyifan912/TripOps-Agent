from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from app.domain.schemas import TraceDetail
from app.services.redaction import redact_sensitive_values

router = APIRouter(tags=["traces"])


def _sanitize_trace(detail: TraceDetail) -> TraceDetail:
    sanitized = detail.model_copy(deep=True)
    for event in sanitized.events:
        event.arguments = redact_sensitive_values(event.arguments)
    return sanitized


@router.get("/traces/{trace_id}", response_model=TraceDetail)
async def get_trace(trace_id: str, request: Request) -> TraceDetail:
    store = getattr(request.app.state, "trace_store", None)
    detail = store.get_trace(trace_id) if store is not None else None
    if detail is None:
        raise HTTPException(status_code=404, detail="Trace not found")
    return _sanitize_trace(detail)
