# Taro Coze API SDK

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[English](./README.md) | 简体中文

[Coze](https://www.coze.com)（或[扣子](https://www.coze.cn)）API 平台的官方 [Taro](https://docs.taro.zone/docs/) SDK。

## 快速开始

### 1. 安装

```sh
npm install @coze/taro-api @coze/api
# 或
pnpm install @coze/taro-api @coze/api
```

### 2. 基本用法

```javascript
import { COZE_COM_BASE_URL, WorkflowEventType } from '@coze/api';
import { CozeAPI } from '@coze/taro-api';

// 使用空间绑定的 API Key 初始化客户端
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL,
});

// 流式工作流示例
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

## 主要特性

- 🌐 **一致的 API**：与 [Coze-JS](../coze-js/README.md) 保持一致的 API
- 🔄 **流式响应支持**：兼容字节小程序/微信小程序/H5

## 高级用法

### 流式工作流对话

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
      console.log(part.data.content); // 实时响应
    }
  }
}
```

### 刷新令牌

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

### 中断流式工作流对话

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
      console.log(part.data.content); // 实时响应
    }
  }
}
```

## 尝试示例

```bash
cd examples/coze-js-taro
cp .env.development .env.local # 编辑 .env.local 填入你的凭证
npm run dev:weapp
```

## 文档

详细的 API 文档和指南，请访问：

- [API 概览](https://www.coze.com/docs/developer_guides/api_overview)
- [认证指南](https://www.coze.com/docs/developer_guides/authentication)
