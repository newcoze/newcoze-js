# Taro Coze API SDK

English | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Official [Taro](https://docs.taro.zone/docs/) SDK for [Coze](https://www.coze.com)（or [扣子](https://www.coze.cn)） API platform.

## Quick Start

### 1. Installation

```sh
npm install @coze/taro-api @coze/api
# or
pnpm install @coze/taro-api @coze/api
```

### 2. Basic Usage

```javascript
import { COZE_COM_BASE_URL, WorkflowEventType } from '@coze/api';
import { CozeAPI } from '@coze/taro-api';

// Initialize client with your Space-bound API Key
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL,
});

// Streaming workflow example
async function runWorkflow() {
  const stream = await client.workflows.runs.stream({
    workflow_id: 'your_workflow_id',
    parameters: { input: 'Hello!' },
  });

  for await (const event of stream) {
    if (event.event === WorkflowEventType.MESSAGE) {
      console.log(event.data);
    }
  }
}
```

## Key Features

- 🌐 **Consistent API**: Maintains consistent API with [Coze-JS](../coze-js/README.md)
- 🔄 **Streaming Support**: Compatible with ByteDance Mini Program/WeChat Mini Program/H5

## Advanced Usage

### Streaming Workflow Chat

```javascript
import { ChatEventType, RoleType } from '@coze/api';
import { CozeAPI } from '@coze/taro-api';

async function streamWorkflowChat() {
  const stream = await client.workflows.chat.stream({
    workflow_id: 'your_workflow_id',
    additional_messages: [
      {
        role: RoleType.User,
        content: 'Hello!',
        content_type: 'text',
      },
    ],
  });

  for await (const part of stream) {
    if (part.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
      console.log(part.data.content); // Real-time response
    }
  }
}
```

### Refresh token

```javascript
import { COZE_COM_BASE_URL } from '@coze/api';
import { CozeAPI } from '@coze/taro-api';

const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL,
  onBeforeAPICall: () => {
    return { token: 'your_new_api_key' };
  },
});
```

### Abort streaming workflow chat

```javascript
import { ChatEventType, RoleType } from '@coze/api';
import { CozeAPI, AbortController } from '@coze/taro-api';

async function streamWorkflowChat() {
  const controller = new AbortController();
  setTimeout(() => {
    controller.abort();
  }, 10);

  const stream = await client.workflows.chat.stream(
    {
      workflow_id: 'your_workflow_id',
      additional_messages: [
        {
          role: RoleType.User,
          content: 'Hello!',
          content_type: 'text',
        },
      ],
    },
    {
      signal: controller.signal,
    },
  );

  for await (const part of stream) {
    if (part.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
      console.log(part.data.content); // Real-time response
    }
  }
}
```

## Try Examples

```bash
cd examples/coze-js-taro
cp .env.development .env.local # Edit .env.local with your credentials
npm run dev:weapp
```

## Documentation

For detailed API documentation and guides, visit:

- [API Overview](https://www.coze.com/docs/developer_guides/api_overview)
- [Authentication Guide](https://www.coze.com/docs/developer_guides/authentication)
