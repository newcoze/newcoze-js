# Coze API SDK
[![npm version](https://img.shields.io/npm/v/%40coze%2Fapi)](https://www.npmjs.com/package/@coze/api)
[![npm downloads](https://img.shields.io/npm/dm/%40coze%2Fapi)](https://www.npmjs.com/package/@coze/api)
[![bundle size](https://img.shields.io/bundlephobia/min/%40coze%2Fapi)](https://bundlephobia.com/package/@coze/api)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[English](./README.md) | 简体中文

[Coze](https://www.coze.com)（或[扣子](https://www.coze.cn)）API 平台的官方 Node.js 和浏览器 SDK，基于空间绑定 API Key 与 Workflow ID 调用。

## 快速开始

### 1. 安装

```sh
npm install @coze/api
# 或
pnpm install @coze/api
```

### 2. 基本用法

```javascript
import { CozeAPI, COZE_CN_BASE_URL, RoleType, ChatEventType } from '@coze/api';

// 使用空间绑定的 API Key 初始化客户端
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_CN_BASE_URL,
});

// 简单工作流对话示例
async function quickWorkflowChat() {
  const stream = await client.workflows.chat.stream({
    workflow_id: 'your_workflow_id',
    additional_messages: [{
      role: RoleType.User,
      content: 'Hello!',
      content_type: 'text',
    }],
  });

  for await (const part of stream) {
    if (part.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
      process.stdout.write(part.data.content);
    }
  }
}
```

## 更多示例

| 功能 | 描述 | 示例 |
|---------|-------------|----------|
| 工作流 | 执行工作流与工作流对话 | [workflow.ts](../../examples/coze-js-node/src/workflow.ts) |
| 会话 | 会话与消息管理 | [conversation.ts](../../examples/coze-js-node/src/conversation.ts) |
| 数据集 | 文档管理 | [datasets.ts](../../examples/coze-js-node/src/datasets.ts) |
| 变量 | 变量管理 | [variables.ts](../../examples/coze-js-node/src/variables.ts) |
| 用户 | 获取用户信息 | [users-me.ts](../../examples/coze-js-node/src/users-me.ts) |
| 声纹 | 声纹管理 | [voiceprint.ts](../../examples/coze-js-node/src/voiceprint.ts) |
| 语音 | 语音合成 | [voice.ts](../../examples/coze-js-node/src/voice.ts) |
| 语音合成（websocket） | 文本转语音 | [speech.ts](../../examples/coze-js-node/src/websockets/speech.ts) |
| 语音识别（websocket） | 语音转文本 | [transcriptions.ts](../../examples/coze-js-node/src/websockets/transcriptions.ts) |
[查看所有示例 →](../../examples/coze-js-node/src/)

## 主要特性

- 🌐 **聚焦工作流的 API 支持**：工作流（`runs` 与 `chat`）、会话、数据集/知识库、文件、变量、音频、用户、空间
- 🔐 **多种认证方式**：空间绑定 API Key / PAT、OAuth、JWT、OAuth PKCE
- 🔄 **流式响应支持**：工作流运行和工作流对话的实时响应
- 🔄 **Websocket 支持**：语音转文本、文本转语音、同声传译的实时响应
- 🌍 **跨平台**：支持 Node.js（≥18）和现代浏览器
- ⚙️ **可配置**：超时、请求头、信号、调试选项

## 认证选项

1. **API Key / 个人访问令牌（最简单）**
```javascript
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_CN_BASE_URL,
});
```

2. **其他认证方式**
- OAuth Web 应用
- OAuth PKCE
- JWT
- 设备码流程

[查看认证示例 →](../../examples/coze-js-node/src/auth/)

## 高级用法

### Proxy 示例
```ts
const client = new CozeAPI({
  token: '', // use proxy token in server
  baseURL: 'http://localhost:8080/api',
});
```

[查看代理示例 →](../../examples/coze-js-node/src/proxy/)

### 语音合成 SDK
```javascript
import { WebsocketsEventType } from '@coze/api';
import { WsSpeechClient } from '@coze/api/ws-tools';

const client = new WsSpeechClient({
  token: 'your_api_key',
  allowPersonalAccessTokenInBrowser: true, // optional
});

client.on('data', data => {
  console.log('[speech] ws data', data);
});

client.on(WebsocketsEventType.ERROR, data => {
  console.error('[speech] ws error', data);
});

client.on('completed', () => {
  console.log('[speech] playback completed');
});

await client.connect({ voiceId: 'your_voice_id' });
client.appendAndComplete('你好，Coze!');
await client.interrupt();
client.disconnect();
```

### 语音识别 SDK
```javascript
import { WsTranscriptionClient } from '@coze/api/ws-tools';
import { WebsocketsEventType } from '@coze/api';

const client = new WsTranscriptionClient({
  token: 'your_api_key',
  allowPersonalAccessTokenInBrowser: true, // 可选
});

client.on(WebsocketsEventType.ALL, data => {
  console.log('[transcription] ws data', data);
});

client.on(WebsocketsEventType.TRANSCRIPTIONS_MESSAGE_UPDATE, (event) => {
  console.log('[transcription] result', event.data.content);
});

await client.start();
client.stop();
client.destroy();
```

## 开发

```bash
# 安装依赖
rush update  # 如果未安装 `rush` 命令，请参见 ../../README.md

# 运行测试
npm run test
```

## 尝试示例

### Node.js
```bash
cd examples/coze-js-node
rush build
COZE_ENV=zh npx tsx ./src/workflow.ts
```

## 文档

详细的 API 文档和指南，请访问：
- [API 概览](https://www.coze.cn/docs/developer_guides/api_overview)
- [认证指南](https://www.coze.cn/docs/developer_guides/authentication)
