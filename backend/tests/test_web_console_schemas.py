from __future__ import annotations

from app.domain.schemas import (
    ChatResponse,
    RAGSourceInfo,
    SystemStatus,
    ToolCallInfo,
    TraceDetail,
    TraceEventInfo,
)


def test_chat_response_carries_agent_metadata() -> None:
    response = ChatResponse(
        id="chat-1",
        created=1,
        model="qwen-plus",
        choices=[{"index": 0, "message": {"role": "assistant", "content": "ok"}}],
        trace_id="trace-1",
        tool_calls=[
            ToolCallInfo(
                id="call-1",
                name="plan_travel_itinerary",
                arguments={"employee_id": "E001"},
                output_preview="itinerary summary",
                status="success",
                duration_ms=12.5,
            )
        ],
        rag_sources=[
            RAGSourceInfo(
                doc_id="doc-1",
                title="travel policy",
                doc_type="policy",
                score=0.88,
                content_preview="hotel standard",
            )
        ],
    )

    dumped = response.model_dump()
    assert dumped["trace_id"] == "trace-1"
    assert dumped["tool_calls"][0]["name"] == "plan_travel_itinerary"
    assert dumped["rag_sources"][0]["title"] == "travel policy"


def test_chat_response_defaults_agent_metadata() -> None:
    response = ChatResponse(
        id="chat-1",
        created=1,
        model="qwen-plus",
        choices=[{"index": 0, "message": {"role": "assistant", "content": "ok"}}],
    )

    dumped = response.model_dump()
    assert dumped["trace_id"] is None
    assert dumped["tool_calls"] == []
    assert dumped["rag_sources"] == []


def test_trace_detail_shape() -> None:
    detail = TraceDetail(
        trace_id="trace-1",
        session_id="session-1",
        status="success",
        events=[
            TraceEventInfo(
                type="tool.call",
                name="check_travel_policy",
                status="success",
                duration_ms=4.0,
                summary="checked",
            )
        ],
        usage={"llm_calls": 2, "total_tokens": 100},
    )

    assert detail.events[0].type == "tool.call"
    assert detail.usage["llm_calls"] == 2


def test_system_status_shape_hides_secrets() -> None:
    status = SystemStatus(
        app={"name": "TravelPilot Agent", "version": "0.1.0", "environment": "dev"},
        llm={"model": "qwen-plus", "base_url_host": "dashscope.aliyuncs.com", "api_key": "secret"},
        embedding={"model": "text-embedding-v4", "dimensions": 1536},
        dependencies={"redis": True, "database": True, "milvus": True},
        milvus={"collection": "travel_knowledge"},
    )

    dumped = status.model_dump()
    assert "api_key" not in str(dumped).lower()
    assert "secret" not in str(dumped).lower()
    assert dumped["embedding"]["dimensions"] == 1536


def test_system_status_hides_llm_sensitive_key_fragments() -> None:
    status = SystemStatus(
        app={"name": "TravelPilot Agent", "version": "0.1.0", "environment": "dev"},
        llm={
            "model": "qwen-plus",
            "base_url_host": "dashscope.aliyuncs.com",
            "token": "token-value",
            "client_secret": "client-secret-value",
            "access_token": "access-token-value",
            "authorization": "Bearer leaked",
            "apiKey": "camel-api-key-value",
            "apikey": "plain-api-key-value",
            "auth": "auth-value",
        },
        embedding={"model": "text-embedding-v4", "dimensions": 1536},
        dependencies={"redis": True, "database": True, "milvus": True},
        milvus={"collection": "travel_knowledge"},
    )

    dumped = status.model_dump()
    assert dumped["llm"] == {
        "model": "qwen-plus",
        "base_url_host": "dashscope.aliyuncs.com",
    }
    serialized = str(dumped).lower()
    assert "token-value" not in serialized
    assert "client-secret-value" not in serialized
    assert "access-token-value" not in serialized
    assert "bearer leaked" not in serialized
    assert "camel-api-key-value" not in serialized
    assert "plain-api-key-value" not in serialized
    assert "auth-value" not in serialized
