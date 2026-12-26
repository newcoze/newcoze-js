# Newcoze API SDK

[![npm version](https://img.shields.io/npm/v/%40newcoze%2Fapi)](https://www.npmjs.com/package/@newcoze/api)
[![npm downloads](https://img.shields.io/npm/dm/%40newcoze%2Fapi)](https://www.npmjs.com/package/@newcoze/api)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[English](./README.md) | 简体中文

**Newcoze OpenAPI v1** 的 Node.js 与浏览器 SDK，覆盖工作流、对话流与知识库。

> SDK 不内置任何域名。`baseURL` 为必填项，必须指向你自己的 Newcoze 部署，例如
> `https://your-newcoze-host`。

## 能力范围

本包严格对应 OpenAPI v1 契约中的 11 个 RESTful 端点：

| # | 方法 | 路径 | SDK 方法 |
|---|------|------|----------|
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

契约之外的能力（OAuth、JWT、WebSocket 语音、文件上传、知识库管理、工作空间、变量、机器人、
应用、模板等）**不在**本包范围内。

## 安装

```sh
npm install @newcoze/api
```

`axios >= 1.7.1` 为 peer dependency，需要一并安装。

## 快速开始

```ts
import { NewcozeAPI, ChatEventType, type ChatMessage } from '@newcoze/api';

const client = new NewcozeAPI({
  token: 'your_api_key',
  baseURL: 'https://your-newcoze-host',
});

// 运行工作流并流式接收事件
for await (const event of client.workflows.runs.stream({
  workflow_id: 'your_workflow_id',
  parameters: { input: '你好' },
})) {
  console.log(event.event, event.data);
}

// 调用对话流
for await (const event of client.workflows.chat.stream({
  workflow_id: 'your_chatflow_id',
  message: '你好！',
})) {
  if (event.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
    process.stdout.write((event.data as ChatMessage).content);
  }
}
```

## 鉴权

SDK 使用空间级 API Key，以 Bearer Token 形式发送。

```ts
const client = new NewcozeAPI({
  token: 'your_api_key',
  baseURL: 'https://your-newcoze-host',
});
```

浏览器环境默认禁止内嵌 API Key。确有需要时显式开启：

```ts
const client = new NewcozeAPI({
  token: 'your_api_key',
  baseURL: 'https://your-newcoze-host',
  allowApiKeyInBrowser: true,
});
```

Token 也可以传函数，便于运行时刷新：

```ts
const client = new NewcozeAPI({
  token: async () => await fetchToken(),
  baseURL: 'https://your-newcoze-host',
});
```

## 错误处理

服务端错误遵循 OpenAPI v1 的错误信封 `{"code": ..., "msg": ..., "detail": {...}}`，SDK 会抛出
对应类型的异常：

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

流式请求的失败会以 SSE 的 `error` 事件返回，SDK 采取「产出事件」而非抛异常的方式处理，
遍历时请判断 `event.event === 'error'`。

## 开发

```bash
npm install
npm run typecheck
npm test
npm run build
```

## 文档

权威契约见本工作区的 `newcoze/docs/openapi.md`。
