# Newcoze API SDK

[![npm version](https://img.shields.io/npm/v/%40newcoze%2Fapi)](https://www.npmjs.com/package/@newcoze/api)
[![npm downloads](https://img.shields.io/npm/dm/%40newcoze%2Fapi)](https://www.npmjs.com/package/@newcoze/api)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

English | [简体中文](./README.zh-CN.md)

Node.js and browser SDK for the **Newcoze OpenAPI v1**, covering workflows, chatflows and
knowledge datasets.

> The SDK embeds no endpoint. `baseURL` is required and must point at your own Newcoze
> deployment, for example `https://your-newcoze-host`.

## Scope

This package implements exactly the 11 RESTful endpoints of the OpenAPI v1 contract:

| # | Method | Path | SDK |
|---|--------|------|-----|
| 1 | GET | `/v1/workflows` | `client.workflows.list()` |
| 2 | GET | `/v1/workflows/{workflow_id}` | `client.workflows.retrieve()` |
| 3 | POST | `/v1/workflows/run` | `client.workflows.runs.create()` |
| 4 | POST | `/v1/workflows/stream_run` | `client.workflows.runs.stream()` |
| 5 | POST | `/v1/workflows/resume` | `client.workflows.runs.resume()` |
| 6 | POST | `/v1/workflows/stream_resume` | `client.workflows.runs.streamResume()` |
| 7 | GET | `/v1/workflows/{workflow_id}/run_histories/{execute_id}` | `client.workflows.runs.history()` |
| 8 | POST | `/v1/workflows/chat` | `client.workflows.chat.stream()` |
| 9 | POST | `/v1/workflows/chat/clear` | `client.workflows.chat.clear()` |
| 10 | GET | `/v1/datasets` | `client.datasets.list()` |
| 11 | POST | `/v1/datasets/retrieval` | `client.datasets.retrieve()` |

Everything outside this contract (OAuth, JWT, WebSocket speech, file upload, knowledge-base
management, workspaces, variables, bots, apps, templates) is intentionally **not** part of this
package.

## Installation

```sh
npm install @newcoze/api
```

`axios >= 1.7.1` is a peer dependency and must be installed alongside.

## Quick start

```ts
import { NewcozeAPI, ChatEventType, type ChatMessage } from '@newcoze/api';

const client = new NewcozeAPI({
  token: 'your_api_key',
  baseURL: 'https://your-newcoze-host',
});

// Run a workflow and stream its events
for await (const event of client.workflows.runs.stream({
  workflow_id: 'your_workflow_id',
  parameters: { input: 'hello' },
})) {
  console.log(event.event, event.data);
}

// Talk to a chatflow
for await (const event of client.workflows.chat.stream({
  workflow_id: 'your_chatflow_id',
  message: 'Hello!',
})) {
  if (event.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
    process.stdout.write((event.data as ChatMessage).content);
  }
}
```

## Authentication

The SDK authenticates with a Space-bound API key sent as a bearer token.

```ts
const client = new NewcozeAPI({
  token: 'your_api_key',
  baseURL: 'https://your-newcoze-host',
});
```

Browser bundles refuse to embed API keys by default. Opt in explicitly when that is really
what you want:

```ts
const client = new NewcozeAPI({
  token: 'your_api_key',
  baseURL: 'https://your-newcoze-host',
  allowApiKeyInBrowser: true,
});
```

The token may also be a function, which is handy when it is refreshed at runtime:

```ts
const client = new NewcozeAPI({
  token: async () => await fetchToken(),
  baseURL: 'https://your-newcoze-host',
});
```

## Error handling

Server errors follow the OpenAPI v1 envelope `{"code": ..., "msg": ..., "detail": {...}}` and
are surfaced as typed exceptions:

```ts
import { APIError, NotFoundError } from '@newcoze/api';

try {
  await client.workflows.retrieve('missing-id');
} catch (error) {
  if (error instanceof NotFoundError) {
    console.error(error.status, error.code, error.msg, error.logid);
  } else if (error instanceof APIError) {
    console.error(error.message);
  }
}
```

Streaming failures arrive as an `error` event in the SSE stream; the SDK yields it instead of
throwing, so inspect `event.event === 'error'` while iterating.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

## Documentation

The authoritative contract is the OpenAPI v1 specification in `newcoze/docs/openapi.md` of
this workspace.
