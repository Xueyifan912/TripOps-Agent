from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator


class MessageRole(str, Enum):
    SYSTEM = "system"
    USER = "user"
    ASSISTANT = "assistant"
    TOOL = "tool"


class ChatMessage(BaseModel):
    role: MessageRole
    content: str
    name: Optional[str] = None
    tool_call_id: Optional[str] = None


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(..., min_length=1, description="对话消息列表")
    stream: bool = False
    session_id: Optional[str] = Field(None, description="会话 ID，用于记忆与审计")
    user_id: Optional[str] = Field(None, description="企业用户标识")
    locale: str = Field("zh-CN", description="语言区域")


class ToolCallInfo(BaseModel):
    id: str
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)
    output_preview: Optional[str] = None
    status: Literal["success", "failed"] = "success"
    duration_ms: Optional[float] = None
    error: Optional[str] = None


class RAGSourceInfo(BaseModel):
    doc_id: str
    title: str
    doc_type: str
    score: float
    content_preview: str


class TraceEventInfo(BaseModel):
    type: str
    name: Optional[str] = None
    status: Literal["success", "failed", "skipped"] = "success"
    duration_ms: Optional[float] = None
    summary: Optional[str] = None
    arguments: dict[str, Any] = Field(default_factory=dict)
    output_preview: Optional[str] = None
    error: Optional[str] = None


class TraceDetail(BaseModel):
    trace_id: str
    session_id: Optional[str] = None
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None
    status: Literal["success", "failed", "running"] = "success"
    events: list[TraceEventInfo] = Field(default_factory=list)
    usage: dict[str, int] = Field(default_factory=dict)
    error: Optional[str] = None


class DocumentRecord(BaseModel):
    doc_id: str
    title: str
    doc_type: Literal["policy", "sop", "city_guide", "other"]
    content: str
    created_at: datetime
    vector_dim: Optional[int] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class DocumentListResponse(BaseModel):
    documents: list[DocumentRecord] = Field(default_factory=list)


class SystemStatus(BaseModel):
    app: dict[str, Any]
    llm: dict[str, Any]
    embedding: dict[str, Any]
    dependencies: dict[str, bool]
    milvus: dict[str, Any]

    @field_validator("llm", mode="before")
    @classmethod
    def hide_llm_secrets(cls, value: dict[str, Any]) -> dict[str, Any]:
        sensitive_fragments = (
            "apikey",
            "token",
            "secret",
            "password",
            "credential",
            "authorization",
            "auth",
        )
        return {
            key: val
            for key, val in value.items()
            if not any(
                fragment in "".join(char for char in key.lower() if char.isalnum())
                for fragment in sensitive_fragments
            )
        }


class ChatResponse(BaseModel):
    id: str
    object: Literal["chat.completion"] = "chat.completion"
    created: int
    model: str
    choices: list[dict[str, Any]]
    usage: Optional[dict[str, int]] = None
    session_id: Optional[str] = None
    trace_id: Optional[str] = None
    tool_calls: list[ToolCallInfo] = Field(default_factory=list)
    rag_sources: list[RAGSourceInfo] = Field(default_factory=list)


class StreamChunkType(str, Enum):
    CONTENT = "content"
    TOOL_CALL = "tool_call"
    DONE = "done"
    ERROR = "error"


class StreamChunk(BaseModel):
    type: StreamChunkType
    index: int = 0
    delta: Optional[str] = None
    tool_name: Optional[str] = None
    tool_args: Optional[dict[str, Any]] = None
    finish_reason: Optional[str] = None
    error: Optional[str] = None


class DocumentIngestRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=512)
    content: str = Field(..., min_length=1, description="纯文本正文，用于向量检索")
    doc_type: Literal["policy", "sop", "city_guide", "other"] = "policy"
    metadata: dict[str, Any] = Field(default_factory=dict)


class DocumentIngestResponse(BaseModel):
    doc_id: str
    collection: str
    inserted_at: datetime
    vector_dim: Optional[int] = None


class HealthStatus(BaseModel):
    status: Literal["ok", "degraded", "unhealthy"]
    version: str = "0.1.0"
    checks: dict[str, bool] = Field(default_factory=dict)
    detail: Optional[str] = None
