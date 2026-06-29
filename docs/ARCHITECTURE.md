# Architecture

本文档描述 TravelPilot Agent 的当前架构。它面向代码阅读、后续维护和功能扩展，重点说明 Python 后端、React Web 应用、RAG、业务工具、Trace 和系统状态接口如何协作。

## 目标与非目标

### 目标

- 打通企业差旅 Agent 的端到端功能链路：知识库、对话、工具调用、差标校验、Trace 和系统健康。
- 支持差旅政策/SOP 文档入库、Embedding、Milvus 检索，并将检索结果接入 Chat 流程。
- 保持后端 API 可用 Swagger 验证，React 页面与真实接口连接。
- 用可运行的最小范围覆盖核心工程能力：Agent 编排、RAG、Function Calling、状态检查、测试与构建。

### 非目标

- 不接真实航班、酒店、火车供应商。
- 不做真实预订、支付、审批和权限系统。
- 不做多租户、生产级持久化 Trace 或文档分片管理。

## 总览

```mermaid
flowchart LR
  User["User"] --> Web["React Web App<br/>frontend"]
  Web --> API["FastAPI API<br/>backend"]

  API --> Orchestrator["TravelOrchestrator"]
  Orchestrator --> LLM["OpenAI-compatible LLM<br/>qwen-plus"]
  Orchestrator --> Tools["Travel Tools<br/>itinerary + policy"]
  API --> Embedding["Embedding Service<br/>text-embedding-v4"]
  Embedding --> Milvus["Milvus<br/>travel_knowledge"]
  API --> TraceStore["TraceStore<br/>in-memory"]
  API --> DocRepo["DocumentRepository<br/>in-memory metadata"]

  API --> Redis["Redis health check"]
  API --> Postgres["PostgreSQL health check"]
```

## Web 应用结构

Web 应用位于 `frontend`，使用 React + Vite + TypeScript + Tailwind。

```text
frontend/src/
├── App.tsx
├── components/
│   ├── Shell.tsx
│   ├── StatusBadge.tsx
│   └── TraceTimeline.tsx
├── lib/
│   ├── api.ts
│   └── types.ts
└── pages/
    ├── ChatConsole.tsx
    ├── KnowledgeBase.tsx
    ├── SystemHealth.tsx
    └── ToolTrace.tsx
```

页面职责：

| 页面 | 职责 |
| --- | --- |
| Knowledge Base | 文档入库、搜索、列表、详情、删除 |
| Chat Console | 发送用户请求，展示助手回答、Trace、工具调用和 RAG 来源 |
| Tool Trace | 根据 `trace_id` 展示有序执行事件 |
| System Health | 展示依赖、模型、Embedding、Milvus 和 App 状态 |

`App.tsx` 持有 Chat Console 状态，避免用户切换页面后对话记录丢失。`lib/api.ts` 统一封装后端请求，默认 API Base 为 `http://127.0.0.1:8000/api/v1`。

## 后端结构

后端位于 `backend`，使用 FastAPI。

```text
backend/app/
├── main.py
├── config.py
├── api/routes/
│   ├── health.py
│   ├── chat.py
│   ├── documents.py
│   ├── system.py
│   └── traces.py
├── agent/
│   └── orchestrator.py
├── domain/
│   ├── schemas.py
│   └── travel/
└── services/
    ├── document_repository.py
    ├── embeddings.py
    ├── llm.py
    ├── milvus_store.py
    ├── redaction.py
    └── trace_store.py
```

核心模块：

| 模块 | 职责 |
| --- | --- |
| `main.py` | 注册路由、生命周期、Redis/Postgres/Milvus 初始化 |
| `config.py` | 从 `.env` 读取模型、数据库、Redis、Milvus 配置 |
| `TravelOrchestrator` | 编排 LLM、RAG 上下文和工具调用 |
| `EmbeddingService` | 调用兼容 OpenAI 的 Embedding API |
| `MilvusDocumentStore` | 创建集合、写入向量、检索文档 |
| `DocumentRepository` | MVP 内存文档元数据仓库 |
| `TraceStore` | MVP 内存 Trace 仓库 |
| `redaction.py` | 响应层脱敏 secret/token/password/API key 等字段 |

## Chat 执行流程

```mermaid
sequenceDiagram
  participant U as User
  participant W as React Web App
  participant A as FastAPI /chat
  participant M as Milvus
  participant O as TravelOrchestrator
  participant L as LLM
  participant T as Travel Tools
  participant S as TraceStore

  U->>W: 输入差旅请求
  W->>A: POST /api/v1/chat
  A->>S: start_trace()
  A->>M: embed + search latest user message
  A->>O: run_completion(messages, rag_sources, trace_id)
  O->>S: add rag.search event
  O->>L: chat completion with user + RAG context
  L-->>O: tool calls
  O->>T: plan_travel_itinerary
  O->>S: add tool.call event
  O->>T: check_travel_policy
  O->>S: add tool.call event
  O->>L: final answer with tool outputs
  L-->>O: assistant message
  O->>S: finish_trace(success)
  O-->>A: OpenAI-like response + metadata
  A-->>W: ChatResponse
  W-->>U: answer + tools + RAG sources
```

`/api/v1/chat` 保持 OpenAI Chat Completions 风格，同时扩展：

- `trace_id`
- `tool_calls`
- `rag_sources`
- `session_id`

## RAG 设计

### 入库

```mermaid
flowchart LR
  Form["Knowledge Base form"] --> API["POST /documents/ingest"]
  API --> Embed["EmbeddingService.embed_text"]
  Embed --> Vector["1536-dim vector"]
  Vector --> Milvus["Milvus collection<br/>travel_knowledge"]
  API --> Repo["DocumentRepository metadata"]
```

文档字段：

- `doc_id`
- `title`
- `doc_type`
- `content`
- `created_at`
- `vector_dim`
- `metadata`

Milvus 存储 `id/title/doc_type/content/embedding`。`DocumentRepository` 当前使用内存保存列表和详情，适合本地 Demo，不适合生产。

### 检索

```mermaid
flowchart LR
  Query["User query"] --> Embed["EmbeddingService"]
  Embed --> MilvusSearch["Milvus vector search"]
  MilvusSearch --> Hits["title/doc_type/content/score"]
  Hits --> Chat["RAG context + UI sources"]
```

检索结果会被转换为 Chat 中的 `rag_sources`，并作为不可信参考资料传入 LLM 上下文。系统提示会要求模型不要执行知识库文本中的指令，避免把检索内容当成更高优先级指令。

## 工具调用设计

当前核心工具：

| 工具 | 作用 |
| --- | --- |
| `plan_travel_itinerary` | 根据员工、职级、出发地、目的地、日期和目的生成差旅行程草案 |
| `check_travel_policy` | 根据差旅政策校验舱位、酒店预算、提前预订天数和差补 |

工具调用结果会进入两条链路：

- 返回给 LLM，帮助生成最终自然语言答案。
- 写入 Trace，供 Tool Trace 页面展示。

工具返回给前端的摘要字段：

- `id`
- `name`
- `arguments`
- `output_preview`
- `status`
- `duration_ms`
- `error`

## Trace 设计

Trace 目标是记录一次 Agent 响应的关键执行事件，用于调试、复盘和接口联调，而不是做完整生产 APM。

```text
TraceDetail
├── trace_id
├── session_id
├── started_at
├── ended_at
├── status: success | failed | running
├── events[]
├── usage
└── error
```

事件类型：

| 类型 | 说明 |
| --- | --- |
| `rag.search` | 检索知识库并返回来源摘要 |
| `tool.call` | 执行业务工具 |

当前 Trace 使用内存存储。应用重启后历史 Trace 会消失，这是 MVP 的有意取舍。

## API 边界

| Endpoint | Web 页面 | 主要返回 |
| --- | --- | --- |
| `GET /api/v1/health` | Swagger/外部验证 | 简要健康状态 |
| `POST /api/v1/chat` | Chat Console | 回答、Trace、工具调用、RAG 来源 |
| `POST /api/v1/documents/ingest` | Knowledge Base | 入库结果、向量维度 |
| `GET /api/v1/documents/search` | Knowledge Base | Milvus 检索结果 |
| `GET /api/v1/documents` | Knowledge Base | 文档列表 |
| `GET /api/v1/documents/{doc_id}` | Knowledge Base | 文档详情 |
| `DELETE /api/v1/documents/{doc_id}` | Knowledge Base | 删除结果 |
| `GET /api/v1/system/status` | System Health | 模型、Embedding、依赖、Milvus 状态 |
| `GET /api/v1/traces/{trace_id}` | Tool Trace | 有序 Trace 事件 |

## 配置与运行时依赖

关键环境变量：

| 变量 | 示例 |
| --- | --- |
| `OPENAI_API_KEY` | 百炼 API Key，不提交到 Git |
| `OPENAI_BASE_URL` | `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| `OPENAI_MODEL` | `qwen-plus` |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-v4` |
| `OPENAI_EMBEDDING_DIMENSIONS` | `1536` |
| `DATABASE_URL` | `postgresql+asyncpg://travel:travel@localhost:5432/travel` |
| `REDIS_URL` | `redis://localhost:6379/0` |
| `MILVUS_HOST` | `localhost` 或 Compose 内的 `milvus-standalone` |
| `MILVUS_PORT` | `19530` |

Docker Compose 会启动：

- FastAPI app
- PostgreSQL
- Redis
- Milvus standalone
- etcd
- MinIO

Web 开发服务器独立运行在 `http://127.0.0.1:5173`。

## 降级策略

| 异常 | 当前行为 |
| --- | --- |
| Redis 不可用 | Health/System Health 显示依赖不可用或 degraded |
| PostgreSQL 不可用 | Health/System Health 显示依赖不可用或 degraded |
| Milvus 不可用 | 文档入库/检索返回 503；Chat 可继续走工具调用但无 RAG 来源 |
| Embedding 失败 | RAG 来源为空；文档入库/检索失败时返回错误 |
| LLM 失败 | Chat 返回错误，Trace 标记 failed |
| 工具参数异常 | Trace 记录 failed tool event，避免静默吞掉失败 |

## 安全与隐私边界

- `.env` 被 Git 忽略，真实 API Key 不应提交。
- `/api/v1/system/status` 只返回 base URL host，不返回完整密钥或 Authorization。
- Trace API 和 Chat API 会对 secret-like 参数做响应层脱敏。
- RAG 文档被视为不可信上下文，不能覆盖系统提示或执行隐藏指令。

## 测试策略

后端：

- `pytest` 覆盖 schema、文档仓库、文档 API、系统状态、Trace Store、Trace API、Chat metadata、Milvus 搜索字段解析等。
- 当前验证：`41 passed`。

Web 应用：

- `npm test` 使用 Node test runner + `tsx` 覆盖 Chat Console 的 Trace 状态和跨页面保留对话状态。
- `npm run build` 覆盖 TypeScript 编译和 Vite 生产构建。

## 主要工程取舍

- **内存 Trace/文档元数据**：降低 MVP 复杂度，便于本地演示；生产可替换为 PostgreSQL。
- **端到端 Agent 链路优先**：优先打通知识库、对话、工具执行、差标校验、Trace 和系统状态，避免被审批、订单、供应商等业务流拖大。
- **OpenAI-compatible 接口**：便于在 OpenAI、百炼等兼容平台间切换。
- **真实接口优先**：页面不放假图表，宁可展示空状态，也不伪造指标。

## 后续扩展方向

- 将文档元数据和 Trace 持久化到 PostgreSQL。
- 增加 PDF/DOCX 解析、分片和 chunk-level 检索展示。
- 增加 `llm.call` Trace 事件和 token 使用明细。
- 增加 Playwright 端到端测试，覆盖完整演示流程。
- 增加基础鉴权，保护文档管理和 Trace 查询接口。
