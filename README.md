# Newcoze JavaScript / TypeScript SDK (`@coze/api`)

JS/TS SDK aligned 1:1 with the Newcoze OpenAPI v1 specification (`docs/openapi.md`).

## Authentication

Only space-bound API Key authentication (`token`) is supported:

```ts
import { CozeAPI } from '@coze/api';

const client = new CozeAPI({
  token: process.env.NEWCOZE_API_TOKEN!,
  baseURL: 'http://localhost:8888',
});
```

## Supported Endpoints (11)

| Endpoint | Method |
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
