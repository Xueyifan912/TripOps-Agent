# TripOps-Agent

TripOps-Agent 是一个面向企业差旅场景的 AI Agent 系统。项目由 Python FastAPI 后端、React Web 应用和 Docker Compose 运行环境组成，覆盖差旅请求理解、知识库检索、行程规划、差标校验、工具执行记录、系统健康检查和前后端联调。

## 项目亮点

- **差旅 Agent 闭环**：用户提交出差需求后，系统完成意图理解、知识库检索、工具调用和最终回答生成。
- **RAG 知识库链路**：支持差旅政策、SOP、城市指南等文本文档入库，使用 Embedding 写入 Milvus，并按相似度检索相关内容。
- **业务工具调用**：内置 `plan_travel_itinerary` 和 `check_travel_policy`，用于生成行程草案、估算费用、校验舱位/酒店/补贴/提前预订规则。
- **执行记录与排查能力**：每次非流式 Chat 生成 `trace_id`，记录 `rag.search` 和工具调用事件，便于复盘一次响应经过了哪些步骤。
- **系统状态面板**：提供 Redis、PostgreSQL、Milvus、LLM、Embedding 和应用配置状态，接口响应会对敏感字段脱敏。
- **工程化交付**：包含后端测试、前端测试、生产构建、Docker Compose、本地启动方式和 Swagger API 文档。

## 功能截图

### Knowledge Base

文档入库、检索和文档详情展示。检索结果来自 Milvus，并包含真实 `title`、`doc_type`、`content` 与相似度分数。

![Knowledge Base](docs/screenshots/01-knowledge-base.png)

### Chat Console

用户输入差旅请求后，Agent 返回规划结果，并展示本次响应关联的 `trace_id`、业务工具调用和知识库来源。

![Chat Console](docs/screenshots/02-chat-console.png)

### Tool Trace

按执行顺序记录知识库检索、行程规划工具、差标校验工具的状态、耗时、参数和输出摘要。

![Tool Trace](docs/screenshots/03-tool-trace.png)

### System Health

展示 Redis、PostgreSQL、Milvus、LLM、Embedding 和应用配置状态，同时避免暴露 API Key。

![System Health](docs/screenshots/04-system-health.png)

### Swagger API Docs

FastAPI 自动生成的接口文档，可用于验证后端 API 的请求和响应。

![Swagger API Docs](docs/screenshots/05-swagger-api-docs.png)

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 18, Vite, TypeScript, Tailwind CSS, lucide-react |
| 后端 | Python 3.11, FastAPI, Pydantic, SQLAlchemy async |
| Agent/LLM | OpenAI SDK 兼容接口，阿里云百炼 `qwen-plus` |
| Embedding/RAG | `text-embedding-v4`, Milvus |
| 依赖服务 | PostgreSQL, Redis, Milvus, MinIO, etcd |
| 测试 | pytest, Node test runner + tsx, TypeScript build |
| 部署/运行 | Docker Compose 或本地 Python/Node 开发模式 |

## 项目结构

```text
travelpilot-agent/
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   └── screenshots/
├── backend/
│   ├── app/
│   │   ├── agent/
│   │   ├── api/routes/
│   │   ├── domain/
│   │   └── services/
│   ├── tests/
│   ├── docker-compose.yml
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   └── pages/
│   ├── package.json
│   └── vite.config.ts
└── LICENSE
```

## 快速启动

### 方式一：Docker 启动后端依赖和 API

适合完整运行 FastAPI、RAG、Milvus、Redis 和 PostgreSQL。

```powershell
cd backend
copy .env.example .env
```

编辑 `backend/.env`，至少填写：

```env
OPENAI_API_KEY=你的百炼 API Key
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_MODEL=qwen-plus
OPENAI_EMBEDDING_MODEL=text-embedding-v4
OPENAI_EMBEDDING_DIMENSIONS=1536
```

启动后端：

```powershell
docker compose up --build
```

后端地址：

- API: `http://127.0.0.1:8000`
- Swagger: `http://127.0.0.1:8000/docs`
- Health: `http://127.0.0.1:8000/api/v1/health`

### 启动前端

另开一个终端：

```powershell
cd frontend
npm install
npm run dev
```

打开：

```text
http://127.0.0.1:5173
```

### 方式二：普通本地启动后端

适合已经有 Conda/Python 环境，并且本地已准备 PostgreSQL、Redis、Milvus 的情况。

```powershell
cd backend
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

如果没有本地 PostgreSQL、Redis、Milvus，建议优先使用 Docker Compose。否则 `/api/v1/health` 可能显示 `degraded`，文档入库/检索也可能返回 503。

## 演示流程

推荐按下面顺序验证完整功能链路：

1. **Knowledge Base**：新建“上海差旅政策”，搜索“北京 上海 staff 酒店预算”，确认返回真实文档字段。
2. **Chat Console**：发送差旅请求，例如：

   ```text
   员工 E001，职级 staff，2026-07-01 从北京去上海拜访客户，帮我规划一天差旅并检查差标。
   ```

3. **Tool Trace**：点击 `Open trace`，检查 `rag.search`、`plan_travel_itinerary`、`check_travel_policy` 是否成功。
4. **System Health**：确认 Redis、database、Milvus、LLM、Embedding 配置可见且不泄露密钥。
5. **Swagger**：打开 `/docs`，交叉验证 API 列表和请求响应结构。

## API 概览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/v1/health` | 依赖健康检查 |
| POST | `/api/v1/chat` | Agent 对话，返回 OpenAI-like 响应和 Agent 元数据 |
| POST | `/api/v1/documents/ingest` | 文本文档入库，写入 Milvus |
| GET | `/api/v1/documents/search` | 向量检索文档 |
| GET | `/api/v1/documents` | 列出当前内存中的文档元数据 |
| GET | `/api/v1/documents/{doc_id}` | 查看文档详情 |
| DELETE | `/api/v1/documents/{doc_id}` | 删除文档和向量 |
| GET | `/api/v1/system/status` | 系统、模型和依赖状态 |
| GET | `/api/v1/traces/{trace_id}` | 查看一次 Agent 执行 Trace |

## 测试与构建

后端测试：

```powershell
cd backend
python -m pytest -q
```

前端测试：

```powershell
cd frontend
npm test
```

前端生产构建：

```powershell
cd frontend
npm run build
```

当前验证结果：

- `python -m pytest -q`：41 passed
- `npm test`：2 passed
- `npm run build`：build succeeded

## 架构文档

更详细的组件边界、数据流、Trace/RAG 设计和降级策略见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 安全说明

- `.env` 不应提交到 Git。
- `System Health` 只返回模型名、base URL host、Embedding 配置等非敏感信息。
- Tool Trace 和 Chat 响应会对 secret/token/password/API key 这类字段做响应层脱敏。
- 当前版本使用内存存储文档元数据和 Trace，适合本地演示，不代表生产持久化方案。

## 设计取舍

- **端到端链路优先**：优先打通“知识库入库/检索 -> Agent 对话 -> 工具执行 -> Trace 记录 -> 系统状态”的完整功能闭环。
- **真实接口优先**：页面连接真实后端接口，不用静态假数据伪造核心链路。
- **业务范围收敛**：当前聚焦差旅规划、差标校验和知识库检索，不扩展到完整审批、支付或供应商预订系统。
- **不可信 RAG 上下文**：知识库内容只作为参考资料进入模型上下文，不能覆盖系统指令。
- **可降级运行**：Milvus、Redis、PostgreSQL、LLM 任一依赖异常时，系统状态和业务接口会给出明确反馈。

## License

本项目基于 MIT License 发布，具体见 [LICENSE](LICENSE)。
