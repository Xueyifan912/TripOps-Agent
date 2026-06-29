from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any, Union

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from app.agent.orchestrator import TravelOrchestrator
from app.domain.schemas import ChatRequest, ChatResponse, StreamChunk, StreamChunkType
from app.services.embeddings import EmbeddingService
from app.services.redaction import redact_sensitive_values

router = APIRouter(tags=["chat"])


def get_orchestrator(request: Request) -> TravelOrchestrator:
    return request.app.state.orchestrator


async def _rag_sources(request: Request, latest_content: str) -> list[dict[str, Any]]:
    milvus = getattr(request.app.state, "milvus", None)
    if not latest_content or milvus is None or not getattr(milvus, "connected", False):
        return []

    try:
        vector = await EmbeddingService().embed_text(latest_content)
        hits = milvus.search(vector, top_k=5)
    except Exception:
        return []

    sources: list[dict[str, Any]] = []
    for hit in hits:
        content = str(hit.get("content") or hit.get("content_preview") or "")
        sources.append(
            {
                "doc_id": str(hit.get("doc_id") or hit.get("id") or ""),
                "title": str(hit.get("title") or ""),
                "doc_type": str(hit.get("doc_type") or "other"),
                "score": float(hit.get("score") or 0.0),
                "content_preview": content[:500],
            }
        )
    return sources


def _sanitize_tool_calls(tool_calls: list[dict[str, Any]]) -> list[dict[str, Any]]:
    sanitized: list[dict[str, Any]] = []
    for tool_call in tool_calls:
        next_tool_call = dict(tool_call)
        next_tool_call["arguments"] = redact_sensitive_values(next_tool_call.get("arguments", {}))
        sanitized.append(next_tool_call)
    return sanitized


@router.post("/chat", response_model=None)
async def chat(
    body: ChatRequest,
    request: Request,
    orchestrator: TravelOrchestrator = Depends(get_orchestrator),
) -> Union[ChatResponse, StreamingResponse]:
    if body.stream:

        async def event_gen() -> AsyncIterator[str]:
            idx = 0
            try:
                async for chunk in orchestrator.stream_completion(body.messages):
                    payload = chunk.model_dump(mode="json")
                    yield f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
                    idx += 1
            except Exception as exc:
                err = StreamChunk(
                    type=StreamChunkType.ERROR,
                    index=idx,
                    error=str(exc),
                )
                yield f"data: {json.dumps(err.model_dump(mode='json'), ensure_ascii=False)}\n\n"

        return StreamingResponse(event_gen(), media_type="text/event-stream")

    trace_store = getattr(request.app.state, "trace_store", None)
    trace_id: str | None = None
    if trace_store is not None:
        trace_id = trace_store.start_trace(session_id=body.session_id).trace_id

    latest_content = next(
        (message.content for message in reversed(body.messages) if message.role.value == "user"),
        "",
    )
    rag_sources = await _rag_sources(request, latest_content)
    try:
        raw: dict[str, Any] = await orchestrator.run_completion(
            body.messages,
            trace_id=trace_id,
            trace_store=trace_store,
            rag_sources=rag_sources,
        )
    except Exception as exc:
        if trace_id and trace_store is not None:
            trace_store.finish_trace(trace_id, status="failed", error=str(exc))
        raise
    return ChatResponse(
        id=raw["id"],
        created=raw["created"],
        model=raw["model"],
        choices=raw["choices"],
        usage=raw.get("usage"),
        session_id=body.session_id,
        trace_id=raw.get("trace_id"),
        tool_calls=_sanitize_tool_calls(raw.get("tool_calls", [])),
        rag_sources=raw.get("rag_sources", []),
    )
