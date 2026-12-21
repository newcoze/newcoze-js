# UniApp Coze API SDK

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[Coze](https://www.coze.com)（或[扣子](https://www.coze.cn)）API平台的官方[UniApp](https://uniapp.dcloud.net.cn/) SDK。

## 快速开始

### 1. 安装

```sh
npm install @coze/uniapp-api @coze/api axios reconnecting-websocket
# or
pnpm install @coze/uniapp-api @coze/api axios reconnecting-websocket
```

### 2. 基本用法

```javascript
import { COZE_COM_BASE_URL, WorkflowEventType } from '@coze/api';
import { CozeAPI } from '@coze/uniapp-api';

// 使用空间绑定的 API Key 初始化客户端
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL,
});

// 流式工作流示例
async function runWorkflow() {
  const stream = await client.workflows.runs.stream({
    workflow_id: 'your_workflow_id',
    parameters: { input: '你好！' },
  });

  for await (const event of stream) {
    if (event.event === WorkflowEventType.MESSAGE) {
      console.log(event.data);
    }
  }
}
```

## 主要特点

- 🌐 **一致性API**: 与[Coze-JS](../coze-js/README.md)保持一致的API
- 🔄 **流式支持**: 兼容字节跳动小程序/微信小程序/H5

## 高级用法

### 流式工作流对话

```javascript
import { ChatEventType, RoleType } from '@coze/api';
import { CozeAPI } from '@coze/uniapp-api';

async function streamWorkflowChat() {
  const stream = await client.workflows.chat.stream({
    workflow_id: 'your_workflow_id',
    additional_messages: [
      {
        role: RoleType.User,
        content: '你好！',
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
import { CozeAPI } from '@coze/uniapp-api';

const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL,
  onBeforeAPICall: () => {
    return { token: 'your_new_api_key' };
  },
});
```

### 中止流式工作流对话

```javascript
import { ChatEventType, RoleType } from '@coze/api';
import { CozeAPI, AbortController } from '@coze/uniapp-api';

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
          content: '你好！',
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

## 3. WebSocket 客户端

### 3.1 WsSpeechClient

`WsSpeechClient` 提供文本转语音功能，支持实时流式播放。

```typescript
import { WsSpeechClient } from '@coze/uniapp-api/ws-tools';

// 创建实例
const speechClient = new WsSpeechClient({
  token: 'your_api_key',
});

// 监听所有事件
speechClient.on('data', data => {
  console.log('收到数据', data);
});
speechClient.on('completed', () => {
  console.log('语音播放完成');
});
speechClient.on('error', error => {
  console.log('语音播放错误', error);
});

// 连接服务器并配置语音参数
await speechClient.connect({
  voiceId: 'voice_id_here', // 可选：指定语音 ID
  speechRate: 0, // 可选：语音速率，范围 -50 到 100，默认 0
});

// 添加文本并立即开始转换和播放
speechClient.appendAndComplete('你好，这是一段测试语音');

// 或者分步操作
speechClient.append('你好，');
speechClient.append('这是分段添加的文本。');
speechClient.complete(); // 完成添加并开始处理

// 控制播放
await speechClient.pause(); // 暂停
await speechClient.resume(); // 继续
await speechClient.togglePlay(); // 切换播放/暂停状态

// 检查播放状态
const isPlaying = speechClient.isPlaying();

// 中断当前播放
await speechClient.interrupt();

// 断开连接
await speechClient.disconnect();
```

### 3.2 WsTranscriptionClient

`WsTranscriptionClient` 提供语音转文本功能，支持实时转写。

```typescript
import {
  WebsocketsEventType,
  type CommonErrorEvent,
  type TranscriptionsMessageCompletedEvent,
  type TranscriptionsMessageUpdateEvent,
} from '@coze/api';
import { WsTranscriptionClient } from '@coze/uniapp-api/ws-tools';

// 创建实例
const transcriptionClient = new WsTranscriptionClient({
  token: 'your_api_key',
});

// 监听事件
transcriptionClient.on(
  WebsocketsEventType.TRANSCRIPTIONS_MESSAGE_UPDATE,
  data => {
    const event = data as TranscriptionsMessageUpdateEvent;
    console.log('实时转写结果', event.data.content);
  },
);
// 监听转写结束事件
transcriptionClient.on(
  WebsocketsEventType.TRANSCRIPTIONS_MESSAGE_COMPLETED,
  data => {
    const event = data as TranscriptionsMessageCompletedEvent;
    console.log('实时转写结束', event.data.content);
  },
);

// 监听错误事件
transcriptionClient.on(WebsocketsEventType.ERROR, data => {
  const event = data as CommonErrorEvent;
  console.log('转写错误', event.data.msg);
});

// 开始录音和转写
await transcriptionClient.start();

// 获取当前状态 ('recording', 'paused', 或 'ended')
const status = transcriptionClient.getStatus();

// 暂停录音（保持上下文）
transcriptionClient.pause();

// 恢复录音
transcriptionClient.resume();

// 停止录音并完成转写
transcriptionClient.stop();

// 清理资源并关闭连接
transcriptionClient.destroy();
```

## 尝试示例

```bash
cd examples/coze-js-uniapp
cp .env.development .env.local # 编辑 .env.local 填入你的凭证
npm run run-preinstall # 务必先执行
npm install
npm run dev:h5
npm run dev:mp-weixin # 微信小程序
```

## 文档

访问以下链接获取详细的API文档和指南：

- [API 概述](https://www.coze.com/docs/developer_guides/api_overview)
- [认证指南](https://www.coze.com/docs/developer_guides/authentication)
