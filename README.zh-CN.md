# Newcoze JavaScript / TypeScript SDK (`@coze/api`)

与 Newcoze OpenAPI v1 规范（`docs/openapi.md`）1:1 对齐的 JS/TS SDK。

## 鉴权

仅支持空间绑定 API Key（`token`）：

```ts
import { CozeAPI } from '@coze/api';

const client = new CozeAPI({
  token: process.env.NEWCOZE_API_TOKEN!,
  baseURL: 'http://localhost:8888',
});
```

## 支持的全部 11 个端点

| 端点 | SDK 方法 |
|---|---|
| `GET /v1/workflows` | `client.workflows.list` |
| `GET /v1/workflows/:workflow_id` | `client.workflows.retrieve` |
| `POST /v1/workflows/run` | `client.workflows.runs.create` |
| `POST /v1/workflows/stream_run` | `client.workflows.runs.stream` |
| `POST /v1/workflows/resume` | `client.workflows.runs.resume` |
| `POST /v1/workflows/stream_resume` | `client.workflows.runs.streamResume` |
| `GET /v1/workflows/:workflow_id/run_histories/:execute_id` | `client.workflows.runs.history` |
| `POST /v1/workflows/chat` | `client.workflows.chat.stream` |
| `POST /v1/workflows/chat/clear` | `client.workflows.chat.clear` |
| `GET /v1/datasets` | `client.datasets.list` |
| `POST /v1/datasets/retrieve` | `client.datasets.retrieve` |
