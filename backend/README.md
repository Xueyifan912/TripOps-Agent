# TravelPilot Agent Backend

TravelPilot Agent 的 Python 后端服务：基于 FastAPI 提供对话、行程规划、差标校验、知识库向量检索、Trace 查询和系统健康检查能力，适用于企业差旅智能助手场景。

## 功能概览

- **对话与工具调用**：ReAct 风格多轮推理，内置「行程草稿」「差标校验」工具。
- **健康检查**：探测 Redis、PostgreSQL、Milvus 可用性，返回 `ok` / `degraded`。
- **文档入库与检索**：文本嵌入（OpenAI Embeddings）写入 Milvus，支持相似度检索。
- **执行记录**：非流式 Chat 会生成 `trace_id`，记录知识库检索和工具执行事件。

## 架构说明

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│  Client/UI  │────▶│  FastAPI         │────▶│ TravelOrchestrator │
└─────────────┘     │  /api/v1/chat    │     │  + LLM + Tools     │
                    │  /health         │     └─────────────┘
                    │  /documents/*    │            │
                    └────────┬─────────┘            ▼
                             │              ┌───────────────┐
                    ┌────────┴────────┐     │ itinerary /  │
                    │ Redis │ PG │ Milvus│     │ policy 领域  │
                    └─────────────────┘     └───────────────┘
```

- **应用层**：`app/main.py` 注册路由与生命周期（连接池、向量库）。
- **编排层**：`app/agent/orchestrator.py` 汇总消息窗口、摘要长对话、调用 LLM 与差旅工具。
- **领域层**：`app/domain/travel/` 行程构建、差标规则与校验。
- **基础设施**：`app/services/`（LLM、嵌入、Milvus）、`app/infrastructure/`（可选扩展）。

## 环境要求

- Python 3.11+
- PostgreSQL（异步 URL）、Redis、Milvus 2.x（可选；未启动时健康检查为 degraded，文档接口可能返回 503）
- 兼容 OpenAI API 的密钥与 `base_url`（含国内兼容网关）

## 安装与运行

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # 编辑 OPENAI_API_KEY 等
```

启动开发服务：

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Swagger UI：<http://127.0.0.1:8000/docs>
- ReDoc：<http://127.0.0.1:8000/redoc>

## API 摘要

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 服务名与文档链接 |
| GET | `/api/v1/health` | 依赖健康状态 |
| POST | `/api/v1/chat` | 对话；`stream: true` 时返回 SSE |
| POST | `/api/v1/documents/ingest` | 文档入库（需 Milvus） |
| GET | `/api/v1/documents/search` | 向量检索 |

### POST `/api/v1/chat`

请求体（节选）：

```json
{
  "messages": [
    { "role": "user", "content": "下周从北京去上海出差一天，帮我估费用并看差标。" }
  ],
  "stream": false,
  "session_id": "optional-session-id"
}
```

- `stream: false`：返回 JSON，结构与 OpenAI Chat Completions 类似（`choices[0].message.content`）。
- `stream: true`：`text/event-stream`，每行 `data: {JSON}`，含 `StreamChunk`（`content` / `done` / `error`）。

### GET `/api/v1/health`

返回 `status`、`checks`（redis / database / milvus）、可选 `detail`。

## 配置项

见 `.env.example`。主要变量：`OPENAI_*`、`DATABASE_URL`、`REDIS_URL`、`MILVUS_*`、`LOG_LEVEL`。Agent 相关阈值（窗口、摘要、熔断）在 `app/config.py` 中定义。

## 测试

```bash
pytest
```

（可在 `tests/` 下补充用例。）

## 许可证

本项目基于 MIT License 发布，具体以仓库根目录 `LICENSE` 为准。

## Web 应用联调

Web 应用位于 `../frontend`，用于联调和验证后端核心能力：

1. Knowledge Base: ingest and search travel policy text.
2. Chat Console: send a travel request.
3. Tool Trace: inspect RAG retrieval and tool calls for the response.
4. System Health: verify Redis, Postgres, Milvus, LLM, and embedding configuration.

Backend:

```bash
cd backend
docker compose up -d --build
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Browser demo checklist:

1. Open the Knowledge Base view and confirm policy ingestion/search works.
2. Send a request in the Chat Console and review the response.
3. Inspect the Tool Trace for retrieval/tool-call evidence.
4. Check System Health for backend dependency status.
