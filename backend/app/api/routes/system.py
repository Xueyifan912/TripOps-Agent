from __future__ import annotations

from urllib.parse import urlparse

from fastapi import APIRouter, Request

from app.config import settings
from app.domain.schemas import SystemStatus

router = APIRouter(tags=["system"])


def _host(url: str) -> str:
    try:
        parsed = urlparse(url)
    except ValueError:
        return ""
    host = parsed.hostname
    if not host:
        try:
            schemeless = urlparse(f"//{url}")
        except ValueError:
            return ""
        host = schemeless.hostname
    if not host:
        authority = (parsed.netloc or parsed.path).split("/", 1)[0]
        host = authority.rsplit("@", 1)[-1].split(":", 1)[0]
    if not host:
        return ""
    if "@" in host or ":" in host:
        return ""
    return host


@router.get("/system/status", response_model=SystemStatus)
async def system_status(request: Request) -> SystemStatus:
    milvus = getattr(request.app.state, "milvus", None)
    redis = getattr(request.app.state, "redis", None)
    db_connected = getattr(request.app.state, "db_connected", False)
    milvus_connected = bool(getattr(milvus, "connected", False))

    return SystemStatus(
        app={
            "name": settings.app_name,
            "version": "0.1.0",
            "environment": settings.environment,
        },
        llm={
            "model": settings.openai_model,
            "base_url_host": _host(settings.openai_base_url),
        },
        embedding={
            "model": settings.openai_embedding_model,
            "dimensions": settings.openai_embedding_dimensions,
        },
        dependencies={
            "redis": redis is not None,
            "database": bool(db_connected),
            "milvus": milvus_connected,
        },
        milvus={
            "collection": getattr(milvus, "collection_name", "travel_knowledge"),
            "status": "connected" if milvus_connected else "unavailable",
        },
    )
