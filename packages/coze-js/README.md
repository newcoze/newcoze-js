# Coze API SDK
[![npm version](https://img.shields.io/npm/v/%40coze%2Fapi)](https://www.npmjs.com/package/@coze/api)
[![npm downloads](https://img.shields.io/npm/dm/%40coze%2Fapi)](https://www.npmjs.com/package/@coze/api)
[![bundle size](https://img.shields.io/bundlephobia/min/%40coze%2Fapi)](https://bundlephobia.com/package/@coze/api)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

English | [简体中文](./README.zh-CN.md)

Official Node.js and Browser SDK for [Coze](https://www.coze.com)（or [扣子](https://www.coze.cn)） API platform, scoped to Space-bound API Keys and Workflows.

## Quick Start

### 1. Installation

```sh
npm install @coze/api
# or
pnpm install @coze/api
```

### 2. Basic Usage

```javascript
import { CozeAPI, COZE_COM_BASE_URL, RoleType, ChatEventType } from '@coze/api';

// Initialize client with your Space-bound API Key
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL,
});

// Simple workflow chat example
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

## More Examples

| Feature | Description | Example |
|---------|-------------|----------|
| Workflow | Run & stream workflow / workflow chat | [workflow.ts](../../examples/coze-js-node/src/workflow.ts) |
| Conversation | Conversation & message management | [conversation.ts](../../examples/coze-js-node/src/conversation.ts) |
| Datasets | Document management | [datasets.ts](../../examples/coze-js-node/src/datasets.ts) |
| Variables | Variable management | [variables.ts](../../examples/coze-js-node/src/variables.ts) |
| Voice | Speech synthesis | [voice.ts](../../examples/coze-js-node/src/voice.ts) |
| Users | Get user info | [users-me.ts](../../examples/coze-js-node/src/users-me.ts) |
| Voiceprint | Voiceprint management | [voiceprint.ts](../../examples/coze-js-node/src/voiceprint.ts) |
| Speech（websocket） | Text to speech | [speech.ts](../../examples/coze-js-node/src/websockets/speech.ts) |
| Transcriptions（websocket） | Speech to text | [transcriptions.ts](../../examples/coze-js-node/src/websockets/transcriptions.ts) |
[View all examples →](../../examples/coze-js-node/src/)

## Key Features

- 🌐 **Workflow-focused API Support**: Workflows (`runs` & `chat`), Conversations, Datasets/Knowledge, Files, Variables, Audio, Users, Workspaces
- 🔐 **Multiple Auth Methods**: Space-bound API Key / PAT, OAuth, JWT, OAuth PKCE
- 🔄 **Streaming Support**: Real-time responses for workflow runs and workflow chat
- 🔄 **Websocket Support**: Real-time responses for speech, transcriptions, and simultaneous interpretation
- 🌍 **Cross-Platform**: Works in Node.js (≥18) and modern browsers
- ⚙️ **Configurable**: Timeout, headers, signal, debug options

## Authentication Options

1. **API Key / Personal Access Token (Simplest)**
```javascript
const client = new CozeAPI({
  token: 'your_api_key',
  baseURL: COZE_COM_BASE_URL, // Use COZE_CN_BASE_URL for China region
});
```

2. **Other Auth Methods**
- OAuth Web Application
- OAuth PKCE
- JWT
- Device Code Flow

[View authentication examples →](../../examples/coze-js-node/src/auth/)

## Advanced Usage

### Proxy Example
```ts
const client = new CozeAPI({
  token: '', // use proxy token in server
  baseURL: 'http://localhost:8080/api',
});
```
[View proxy example →](../../examples/coze-js-node/src/proxy/)

### Websocket Speech SDK
```javascript
import { WsSpeechClient } from '@coze/api/ws-tools';
import { WebsocketsEventType } from '@coze/api';
// Initialize
const client = new WsSpeechClient({
  token: 'your_api_key',
  baseWsURL: COZE_CN_BASE_WS_URL,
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
client.appendAndComplete('Hello, Coze!');
await client.interrupt();
client.disconnect();
```

### Websocket Transcriptions SDK
```javascript
import { WsTranscriptionClient } from '@coze/api/ws-tools';
import { WebsocketsEventType } from '@coze/api';
// Initialize
const client = new WsTranscriptionClient({
  token: 'your_api_key',
  allowPersonalAccessTokenInBrowser: true, // optional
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

## Development

```bash
# Install dependencies
rush update  # If `rush` command is not installed, see ../../README.md

# Run tests
npm run test
```

## Try Examples

### Node.js
```bash
cd examples/coze-js-node
npm run run-preinstall
npm install
npx tsx ./src/workflow.ts

# For China region (api.coze.cn)
COZE_ENV=zh npx tsx ./src/workflow.ts
```

## Documentation

For detailed API documentation and guides, visit:
- [API Overview](https://www.coze.com/docs/developer_guides/api_overview)
- [Authentication Guide](https://www.coze.com/docs/developer_guides/authentication)
