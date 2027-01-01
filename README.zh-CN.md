# Newcoze JavaScript / TypeScript SDK（`@newcoze/api`）

**Newcoze OpenAPI v1**（`/v1/*`）的官方 JavaScript / TypeScript SDK，适用于 Node.js 与浏览器环境（浏览器使用限制见下文）。覆盖工作流、对话流与知识库检索。

包名：**`@newcoze/api`** · 当前版本：**`1.0.0`**（运行时可读取导出常量 `SDK_VERSION`，值为 `'1.0.0'`）· 开源协议：**MIT**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)

[English](./README.md) | 简体中文

- 代码仓库：<https://github.com/newcoze/newcoze-js>（默认分支 `main`，暂无 Git Tag）
- 官方文档站（域名 `docs.newcoze.com` 规划中，计划托管于 Cloudflare Pages，**当前尚未正式部署上线**）：
  - 快速开始：[中文](https://docs.newcoze.com/sdk/js/quickstart) | [English](https://docs.newcoze.com/en/sdk/js/quickstart)
  - SDK 概览：[中文](https://docs.newcoze.com/sdk/js/) | [English](https://docs.newcoze.com/en/sdk/js/)
  - 分主题文档（中文，英文版将 `/sdk/` 替换为 `/en/sdk/`）：[工作流](https://docs.newcoze.com/sdk/js/workflows) · [对话流](https://docs.newcoze.com/sdk/js/chatflows) · [知识库](https://docs.newcoze.com/sdk/js/datasets) · [错误处理](https://docs.newcoze.com/sdk/js/errors)
  - 服务端部署：[安装与部署](https://docs.newcoze.com/guide/installation) | [Installation](https://docs.newcoze.com/en/guide/installation)
  - OpenAPI 概览：[中文](https://docs.newcoze.com/api/) | [English](https://docs.newcoze.com/en/api/)

## 环境要求

- **Node.js >= 18**（`package.json` 中 `engines.node: ">=18"`；`.nvmrc` 为 `lts/hydrogen`，即 Node 18 LTS）。全部接口与示例已在 **Node.js 22** 下对真实服务实测通过。请勿使用 Node 14 等过旧版本。
- **对等依赖（peer dependency）**：`axios@^1.7.1`。流式方法使用 axios 的 `fetch` 适配器，并显式检查 axios 版本不低于 `1.7.1`，版本过低会直接抛出 `NewcozeError`。

## 重要提示：尚未发布到 npm 官方仓库

> **`@newcoze/api` 目前未发布到 npm registry**（实测 `npm view @newcoze/api version` 返回 **404**）。直接执行 `npm install @newcoze/api` 当前无法成功安装。

同时，**`npm install github:newcoze/newcoze-js#main` 也无法得到可用包**（已实测失败）：

- `package.json` **没有配置 `prepare` 或 `prepack` 脚本**，在 git 依赖安装阶段不会自动执行构建；而 `files` 白名单只放行 `dist`（以及 `LICENSE` 和 README）。
- 实测 npm 安装到 `node_modules/@newcoze/api` 里的只有 `LICENSE`、`package.json`、`README.md`、`README.zh-CN.md`——**既没有 `dist/` 也没有 `src/`**，导入时直接报错：
  ```text
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../node_modules/@newcoze/api/dist/esm/index.mjs'
  ```

请按下面经过完整验证的「源码克隆 → 构建 → 安装」流程操作。

### 方式 A（推荐）：克隆源码 → 构建 → `npm pack` 打包 → 安装 tarball

在任意工作目录执行：

```bash
git clone https://github.com/newcoze/newcoze-js.git
cd newcoze-js

npm install
npm run build

# 生成 newcoze-api-1.0.0.tgz（包含 dist/esm、dist/cjs、dist/types、dist/umd）
npm pack
```

然后在**你自己的业务项目目录**中安装生成的 tarball 和对等依赖 `axios`：

```bash
cd /path/to/your-app
npm install /absolute/path/to/newcoze-js/newcoze-api-1.0.0.tgz axios
```

该流程已在全新干净克隆的目录中完整验证：安装后 ESM `import`、CommonJS `require` 与 TypeScript 类型解析全部正常。

### 方式 B：从本地源码目录安装（加 `--install-links`）

先在 `newcoze-js` 目录内执行 `npm install` 和 `npm run build`（确保 `dist/` 已生成），然后在你的业务项目中执行：

```bash
# --install-links 会把目录打包复制进 node_modules（而非符号链接），行为更接近正式包安装
npm install /absolute/path/to/newcoze-js --install-links axios
```

### 未来发布到 npm registry 之后（规划说明，当前尚不可用）

```bash
# ⏳ 尚未发布：现在执行会返回 404。待官方正式发布到 npm 后才可使用：
npm install @newcoze/api axios
```

## 环境变量与 API Key 权限范围（Scopes）

SDK **不会自动读取环境变量**来补全 `baseURL` 或 `token`，必须显式传入。推荐在你自己的代码中读取环境变量，避免把 `sk-...` 硬编码进仓库：

```bash
export NEWCOZE_API_BASE="http://localhost:8888"   # 服务根地址，末尾不要带 /v1（末尾多余的 / 会被自动去掉）
export NEWCOZE_API_TOKEN="sk-your-api-key"
```

在控制台 **管理 → API Key（`/admin/api-keys`）** 中为工作空间创建 API Key。OpenAPI 只能访问**已发布**的工作流/对话流（未发布草稿返回 HTTP 400，也不会出现在 `workflows.list` 中）以及**已启用且有已发布版本**的自建知识库（外部知识库版本为 `'external'`，禁止传 `'draft'`）。

建议按最小权限授予 Scope：

| Scope | 覆盖的方法 |
| --- | --- |
| `workflows:read` | `workflows.list`、`workflows.retrieve`、`workflows.runs.history` |
| `workflows:run` | `workflows.runs.create`、`runs.stream`、`runs.resume`、`runs.streamResume`、`workflows.chat.stream`、`workflows.chat.clear` |
| `datasets:read` | `datasets.list`、`datasets.listVersions`（**不包含知识库检索！**） |
| `datasets:retrieve` | `datasets.retrieve`（**独立权限**：仅有 `datasets:read` 的 Key 调检索返回 403 `PermissionDeniedError`） |
| `"*"` | 通配以上全部权限 |

> 说明：当前控制台创建 Key 的弹窗未提供 Scope 勾选（默认创建为 `["*"]`）。如需最小权限的受限 Key，请通过支持显式传入 `scopes` 的管理接口创建。

## 快速开始（ESM）

保存为 `demo.mjs`（或在 `"type": "module"` 项目中保存为 `.js`）。将 `workflow_id` 替换为你工作空间中**已发布**的工作流 ID（示例假设开始节点有字符串入参 `query`）：

```js
import { NewcozeAPI } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN,
});

// 1. 列出已发布的工作流
const list = await client.workflows.list({
  workflow_mode: 'workflow',
  page_num: 1,
  page_size: 20,
});
console.log(`共 ${list.total_count} 个匹配项，本页 ${list.items.length} 条`);
for (const item of list.items) {
  console.log(`- ${item.workflow_id} ${item.workflow_name} (${item.latest_version})`);
}

// 2. 同步运行工作流
const runRes = await client.workflows.runs.create({
  workflow_id: '你的已发布工作流ID',
  parameters: { query: '耳机保修政策是什么？' },
});

// 注意：runs.create 返回完整顶层信封，且 data 是 JSON 字符串，需要再次 JSON.parse
const output = runRes.data ? JSON.parse(runRes.data) : null;
console.log('execute_id:', runRes.execute_id);
console.log('解析后的出参:', output);
console.log('token 消耗:', runRes.usage?.token_count);
```

运行：

```bash
node demo.mjs
```

CommonJS 同样开箱即用（指向 `dist/cjs/index.js`）：

```js
const { NewcozeAPI, APIError, WorkflowEventType } = require('@newcoze/api');
```

TypeScript 自动解析 `./dist/types/index.d.ts`，已在 `tsc --strict --skipLibCheck false` 下用 `bundler` 和 `NodeNext` 两种模块解析验证通过。

## 功能范围：全部 12 个 OpenAPI 接口

本 SDK 严格封装 **12 个 `/v1/*` 开放接口**，**不包含** Studio 网页控制台内部使用的 `/api/*` 会话 Cookie 接口（工作空间/成员管理、发布工作流、上传知识库文档、MCP/Skills 管理、Bot 管理、WebSocket 语音等）——这些请在控制台操作。

| # | HTTP 接口 | SDK 调用方式 | 所需 Scope |
| --- | --- | --- | --- |
| 1 | `GET /v1/workflows` | `client.workflows.list(params?, options?)` | `workflows:read` |
| 2 | `GET /v1/workflows/{workflow_id}` | `client.workflows.retrieve(workflowId, params?, options?)` | `workflows:read` |
| 3 | `POST /v1/workflows/run` | `client.workflows.runs.create(params, options?)` | `workflows:run` |
| 4 | `POST /v1/workflows/stream_run` | `client.workflows.runs.stream(params, options?)` | `workflows:run` |
| 5 | `POST /v1/workflows/resume` | `client.workflows.runs.resume(params, options?)` | `workflows:run` |
| 6 | `POST /v1/workflows/stream_resume` | `client.workflows.runs.streamResume(params, options?)` | `workflows:run` |
| 7 | `GET /v1/workflows/{workflow_id}/run_histories/{execute_id}` | `client.workflows.runs.history(workflowId, executeId, options?)` | `workflows:read` |
| 8 | `POST /v1/workflows/chat`（**始终 SSE**） | `client.workflows.chat.stream(params, options?)` | `workflows:run` |
| 9 | `POST /v1/workflows/chat/clear` | `client.workflows.chat.clear(params, options?)` | `workflows:run` |
| 10 | `GET /v1/datasets` | `client.datasets.list(params?, options?)` | `datasets:read` |
| 11 | `POST /v1/datasets/retrieval` | `client.datasets.retrieve(params, options?)` | `datasets:retrieve` |
| 12 | `GET /v1/datasets/{dataset_id}/versions` | `client.datasets.listVersions(datasetId, params?, options?)` | `datasets:read` |

### 容易写错的命名与返回层级

- 运行历史查询方法是 **`client.workflows.runs.history(workflowId, executeId, options?)`**——**没有** `runs.retrieve`，也**没有** `runs.run_histories` 子对象（URL 路径中才有 `run_histories` 和 `{workflow_id}`）。返回值是已解包的 **`WorkflowExecuteHistory[]` 数组**。
- 流式恢复是驼峰 **`streamResume`**（不是 `stream_resume`）。`runs.create` 默认同步执行；在参数中传 `is_async: true` 则提交后台异步执行，再用 `runs.history` 轮询结果。
- 知识库版本列表是 **`datasets.listVersions(datasetId, { page_num, page_size })`**（第二个参数是分页对象；`datasetId` 必须是纯数字字符串）。返回 `{ versions, total_count, has_more }`。
- `datasets.list` 返回的列表键名是 **`dataset_list`**（`{ dataset_list, total_count, has_more }`），**不是 `items`**。
- 返回值解包层级（均已对照源码与线上核实）：
  - **返回内层 `data` 内容**：`workflows.list`、`workflows.retrieve`、`workflows.runs.history`（数组）、`workflows.chat.clear`、`datasets.list`、`datasets.listVersions`。
  - **返回完整顶层信封**：`workflows.runs.create`、`workflows.runs.resume`（`{ code, msg, data, execute_id, debug_url, usage, interrupt_data, ... }`）。SDK 会检查 `code`（非 2xx 或 `code` 为非零数值时抛 `APIError`），正常 `await` 拿到时 `code === 0`；其中 **`data` 是 JSON 字符串**，需 `JSON.parse(res.data)`。
  - **原样返回扁平 JSON**：`datasets.retrieve` 返回 `{ records, knowledge_id, version, release_id, manifest_hash }`（没有外层 `code`/`data` 包装——用 `res.records`，不要写 `res.data.records`）。
- **对话仅有流式接口**：只有 `workflows.chat.stream`，**没有同步对话方法**（全部 5 种语言的 Newcoze SDK 均是如此）。如需完整回复，请拼接 `delta` 或读取 `completed` 事件。

## 流式运行工作流与中断恢复

`workflows.runs.stream` 返回异步生成器，元素为 `WorkflowEvent` 实例（`ev.data` 已解析为对象）。**与 Python SDK 不同，JS SDK 会正常产出（yield）`Done` 事件**：

```js
import { NewcozeAPI, WorkflowEventType } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN,
});

for await (const ev of client.workflows.runs.stream(
  {
    workflow_id: '你的已发布工作流ID',
    parameters: { query: '介绍一下耳机保修政策' },
  },
  { raiseOnError: false }, // 可选，第 2 个参数。默认是 true（遇到流内 Error 事件抛 APIError）
)) {
  if (ev.event === WorkflowEventType.MESSAGE) {
    console.log(`[${ev.data?.node_title}] ${ev.data?.content}`);
  } else if (ev.event === WorkflowEventType.INTERRUPT && ev.data && 'interrupt_data' in ev.data) {
    // 中断数据位于 ev.data.interrupt_data（含 event_id、type、required_parameters 等）
    console.log('流程中断，event_id =', ev.data.interrupt_data.event_id);
  } else if (ev.event === WorkflowEventType.ERROR) {
    // 仅在 raiseOnError: false 时会走到这里（字段为 error_code、error_message、debug_url、logid）
    console.error('流内错误:', ev.data.error_code, ev.data.error_message);
  } else if (ev.event === WorkflowEventType.DONE) {
    console.log('运行完成，debug_url =', ev.data?.debug_url);
  }
}
```

TypeScript 收窄提示：`workflows.runs.stream` 的 `ev.data` 在类型上是联合类型，TS 不会仅凭 `ev.event` 自动收窄 `ev.data`，请用 `'content' in ev.data` 或显式类型收窄处理。

### 中断恢复（`runs.resume` 与 `runs.streamResume`）

`ResumeWorkflowReq` 字段：`workflow_id`、`event_id`（原样取 `interrupt_data.event_id`，形如 `"<execute_id>/<记录ID>"`，不要自行拼接）、`resume_data`（**字符串**——表单/输入节点参数用 `JSON.stringify({...})`）、`interrupt_type`（数值，如 `5` 表示输入节点中断、`2` 表示问答节点中断）：

```js
// 假设前面的 create 返回了 res，且触发了中断（res.interrupt_data 非空，此时 res.data 通常为空）
const it = res.interrupt_data;
if (it) {
  const resumeRes = await client.workflows.runs.resume({
    workflow_id: '你的已发布工作流ID',
    event_id: it.event_id,
    resume_data: JSON.stringify({ reason: '耳机无法充电' }),
    interrupt_type: it.type,
  });
  const output = resumeRes.data ? JSON.parse(resumeRes.data) : null;
  console.log('恢复后输出:', output, 'execute_id（与中断前相同）:', resumeRes.execute_id);
}
```

流式恢复使用 `client.workflows.runs.streamResume({ workflow_id, event_id, resume_data, interrupt_type }, options?)`，同样用 `for await` 消费。

### 查询运行历史（`runs.history`）

```js
const histories = await client.workflows.runs.history('你的工作流ID', '执行ID');
const latest = histories[0]; // 数组；execute_status 取值 'Running' | 'Success' | 'Fail' | 'Interrupted'
if (latest) {
  console.log(latest.execute_status, latest.output); // latest.output 也是 JSON 字符串
}
```

## 对话流（仅流式）

`workflows.chat` 只接受**已发布的对话流 ID**（`workflow_mode` 为 `'chatflow'`）。传入普通工作流 ID 会在流开始前返回 HTTP 400 并抛出 `BadRequestError`——**即使传了 `{ raiseOnError: false }` 也一样抛异常**。

`chat.stream` 产出普通对象 `{ event, data }`（类型 `StreamChatData` 在 TS 中是以 `event` 为判别字段的联合类型，`switch (ev.event)` 后 `ev.data` 自动收窄）：

```js
import { NewcozeAPI, ChatEventType } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN,
});
const chatflowId = '你的已发布对话流ID';

// 第 1 轮（不传 conversation_id，服务端自动创建会话）
let conversationId;
for await (const ev of client.workflows.chat.stream({
  workflow_id: chatflowId,
  message: '你好，我叫小明。', // 可直接传字符串，也可传 { content, content_type } 或多模态条目数组
})) {
  if (ev.event === ChatEventType.CONVERSATION_CHAT_CREATED) {
    conversationId = ev.data.conversation_id;
  } else if (ev.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
    if (ev.data.type === 'answer') process.stdout.write(ev.data.content);
  }
}
console.log('\n第一轮 conversation_id =', conversationId);

// 第 2 轮（携带 conversation_id 延续上下文记忆）
for await (const ev of client.workflows.chat.stream({
  workflow_id: chatflowId,
  conversation_id: conversationId,
  message: '你还记得我的名字吗？',
})) {
  if (ev.event === 'conversation.message.delta' && ev.data.type === 'answer') {
    process.stdout.write(ev.data.content);
  }
}

// 清除上下文：conversation_id 不变，生成新的 section_id（返回值中的 id 即新 section_id）
const cleared = await client.workflows.chat.clear({
  conversation_id: conversationId,
  workflow_id: chatflowId, // 可选
});
console.log('新 section_id =', cleared.id);
```

- 服务端结束时会推送 `done`（`ChatEventType.DONE`，值为 `'done'`），其 `data` 为 `{ debug_url }`（若服务端发字面量 `[DONE]` 或空内容则归一化为字符串 `'[DONE]'`）。将 `type === 'answer'` 的 `delta` 增量拼接即为完整回复——不要同时再把 `completed.content` 打印一遍，否则会重复输出。
- 多轮上下文记忆需要对话流画布中的大模型节点开启对话历史。若 End 节点按变量结构输出，拼接出的 `content` 本身可能是 JSON 字符串，可按需 `JSON.parse`。

## 知识库调用

列表与版本查询需要 `datasets:read`，检索需要单独的 **`datasets:retrieve`**：

```js
// 1. 知识库列表（datasets:read）——注意返回键名是 dataset_list！
const dsPage = await client.datasets.list({ page_num: 1, page_size: 20 });
for (const ds of dsPage.dataset_list) {
  console.log(ds.dataset_id, ds.name, ds.latest_version, ds.doc_count, ds.slice_count);
}

const datasetId = dsPage.dataset_list[0]?.dataset_id || '你的纯数字知识库ID';

// 2. 发布版本列表（datasets:read）
const vers = await client.datasets.listVersions(datasetId, { page_num: 1, page_size: 10 });
for (const v of vers.versions) {
  console.log(v.version, v.release_id, v.doc_count);
}

// 3. 知识库检索（需要 datasets:retrieve，仅有 datasets:read 会 403！）
const ret = await client.datasets.retrieve({
  knowledge_id: datasetId,     // 参数名叫 knowledge_id，值填知识库 dataset_id
  query: '耳机保修政策',
  version: 'latest',           // 'latest' | 'vX.Y.Z' | 'external'；'draft' 会在本地直接抛错
  retrieval_setting: {         // 必须嵌套在这里！顶层 top_k 服务端不识别且 TS 会报多余属性
    top_k: 3,                  // 范围 1..50
    score_threshold: 0,        // 范围 0..1
  },
  search_type: 'hybrid',       // 'semantic'（语义）| 'full_text'（全文）| 'hybrid'（混合）
  enable_rerank: false,
});

// 扁平结构：{ records, knowledge_id, version, release_id, manifest_hash }
console.log('实际命中的版本:', ret.version);
for (const r of ret.records) {
  console.log(r.score, r.title, r.content);
}
```

实测确认的规则：
- **`top_k` 和 `score_threshold` 必须放在 `retrieval_setting` 对象内**：服务端只读 `retrieval_setting.top_k`，写在请求 JSON 顶层的 `top_k` 会被静默忽略（TypeScript 中写对象字面量顶层 `top_k` 也会报 excess property 错误）。
- **`score_threshold` 与 `search_type` 的约束**：显式传 `search_type: 'hybrid'` 且未开启 `enable_rerank` 时，非零 `score_threshold` 会导致 HTTP 400（`code = 105000000`）。使用非零阈值时请配合 `search_type: 'semantic'`（或省略 `search_type`）或开启 `enable_rerank: true`。混合检索 RRF 融合分数通常很小（约 `0.03`），混合检索建议将 `score_threshold` 保持为 `0`。
- 发请求前的本地校验（抛原生 `Error`）：`knowledge_id`/`query` 为空、`version === 'draft'` 会被本地拦截；`listVersions` 的 `datasetId` 非纯数字字符串会抛 `Error('datasetId must be a numeric string')`。

## 客户端构造参数与单次请求选项

```ts
import { NewcozeAPI } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN || '', // 也可传同步/异步函数：async () => fetchToken()
  axiosOptions: { timeout: 60_000 },
  // headers: { 'X-Custom': '1' },
  // allowApiKeyInBrowser: false,
  onApiError: (err) => {
    console.error('API 错误回调（回调后异常仍会继续抛出）:', err.code, err.logid);
  },
});
```

`ClientOptions` 字段（均已实测核实）：

| 字段 | 类型 / 默认值 | 说明 |
| --- | --- | --- |
| `baseURL` | `string`，**必填** | 服务根地址（不带 `/v1`）。SDK 不内置任何默认地址，缺省或空字符串立即抛 `NewcozeError`。末尾 `/` 自动去除。 |
| `token` | `string \| (() => Promise<string> \| string)`，**必填** | `sk-...` Key 字符串，或同步/异步返回 Key 的函数（每次请求都会调用以设置 `Authorization: Bearer ...`）。 |
| `axiosOptions` | `RequestOptions`，可选 | 合并进每次请求的 axios 配置（如 `{ timeout: 60_000 }`）。 |
| `axiosInstance` | `AxiosInstance`，可选 | 自定义 axios 实例（自带拦截器、代理等）。 |
| `headers` | `Headers \| Record<string, unknown>`，可选 | 追加到所有请求的自定义请求头。 |
| `debug` | `boolean`，默认 `false` | 通过 `console.debug` 打印请求与响应信息（可能包含鉴权头，生产慎用）。 |
| `allowApiKeyInBrowser` | `boolean`，默认 `false` | 显式允许在浏览器环境嵌入 `sk-` 字符串 Key。 |
| `onApiError` | `(error: APIError) => void`，可选 | 在抛出 `APIError` 之前调用（**错误仍会继续抛出**）。 |

单次请求最后一个可选参数 `options?: RequestOptions`（12 个方法均支持）：
- `timeout`（毫秒）：超时抛出 `TimeoutError`（`status` 为 `408`）。
- `signal`（`AbortSignal`）：配合 `AbortController` 主动取消，抛 `APIUserAbortError`（`name` 为 `'UserAbortError'`）。
- `headers`：本次请求额外请求头。
- `raiseOnError`（布尔值，默认 `true`，**仅对流式方法生效**）：作为第二个参数传入（如 `runs.stream(params, { raiseOnError: false })`）。SDK 在发请求前会把它从 axios 配置中剔除，不会发给服务端。
- `onApiError`：单次请求级回调，优先级高于客户端级（**二选一而非链式**：请求级传了则只调请求级的）。

包入口文件：ESM `./dist/esm/index.mjs`、CJS `./dist/cjs/index.js`、TS 类型 `./dist/types/index.d.ts`。

## 浏览器使用限制与 UMD 注意事项

### 浏览器 API Key 防护（`allowApiKeyInBrowser`）

在浏览器环境中（`typeof window !== 'undefined'`），如果 `token` 是**以 `sk-` 开头的字符串字面量**且未设 `allowApiKeyInBrowser: true`，构造函数会直接抛出 `NewcozeError`：

```text
Browser environments do not allow embedding API keys by default. Set `allowApiKeyInBrowser: true` if explicitly intended.
```

显式开启写法：

```ts
const browserClient = new NewcozeAPI({
  baseURL: 'http://localhost:8888',
  token: 'sk-your-api-key',
  allowApiKeyInBrowser: true,
});
```

**安全警告**：开启后，任何打开你网页的人都能从网络请求或前端源码中提取该 Key。
- 生产环境**强烈建议**由你自己的后端服务持有长期 Key 并代理调用 Newcoze，浏览器只访问你的后端。
- 若必须在受控内网页面临时直连，**只能使用短期有效（`expired_days`）、最小权限（如仅 `workflows:run`，绝不使用 `["*"]`）、可随时吊销的受限 Key**。
- 该防护只拦截「字符串形式的 `sk-` token」，传函数形式 `token` 虽然能绕过检测，但不等于安全。浏览器跨域直连还需要服务端 CORS 放行你的域名。

### 不要裸用 `<script>` 标签引入 UMD 包

虽然 `package.json` 配置了 `"unpkg": "./dist/umd/index.js"`（UMD 全局名 `NewcozeJs`），但 **`dist/umd/index.js` 不是零依赖的单文件浏览器脚本**：
- 它把 `axios` 和 `os` 声明为外部依赖（浏览器分支读取 `root["axios"]` 和 `root["os"]`），且包装函数外层引用了 Node 的全局变量 `global`。
- 实测直接用浏览器 `<script>` 裸引入而不提前提供 `window.global`、`window.axios` 与 `os` 兼容垫片，会报 `ReferenceError: global is not defined`。

**推荐方式**：通过上面安装好的 npm 包配合 ESM/CJS 与打包器（如 Vite、webpack）使用（`package.json` 已带 `"browser": { "os": false }"` 兼容打包器）。在 Node 下 `require('./dist/umd/index.js')` 可以正常运行，但业务接入首选打包器 + ESM/CJS。

## 错误处理——默认会抛出异常！

> **纠正旧版 README 的错误说法**：JS SDK **默认会抛出异常**（包括流内收到 `Error` / `error` 错误事件，`raiseOnError` 默认为 `true`），**并不是**「流错误只 yield 事件不抛出」。只有显式给流式方法传第二个参数 `{ raiseOnError: false }` 时，流内错误事件才会作为普通事件 yield 出来。

错误类继承体系（均可从 `'@newcoze/api'` 命名导入）：

```text
Error
├── NewcozeError                     // SDK 本地配置/环境错误（err.name === 'Error'）
│   └── APIError                     // 服务端 / HTTP / 业务码 / 流内错误的基类（err.name === 'Error'）
│       ├── BadRequestError          // HTTP 400 或 code 4000
│       ├── AuthenticationError      // HTTP 401 或 code 4100
│       ├── PermissionDeniedError    // HTTP 403 或 code 4101（如 Scope 不足）
│       ├── NotFoundError            // HTTP 404 或 code 4200
│       ├── RateLimitError           // HTTP 429 或 code 4013
│       ├── TimeoutError             // 超时（status 固定为 408）
│       ├── InternalServerError      // HTTP >= 500（默认 axios 无响应体的网络错误也归到这里，见下）
│       ├── GatewayError             // HTTP 502
│       ├── APIConnectionError       // 无有效 status 时的 APIError 子类（name === 'Error'）
│       └── APIUserAbortError        // name = 'UserAbortError'（命名导出是 APIUserAbortError！）
└── JSONParseError                   // 独立的 JSON 解析异常（extends Error，带 cause）
```

重要细节：
- **用 `instanceof` 判断类型，不要看 `err.name`**：`APIError` 基类、`APIConnectionError` 与 `NewcozeError` 实例的 `name` 实测都是 `'Error'`。
- **取消错误的导出名是 `APIUserAbortError`**（`import { APIUserAbortError } from '@newcoze/api'`），命名导出里**没有** `UserAbortError` 这个名字（类上静态属性 `NewcozeAPI.UserAbortError` 是它的别名，`NewcozeAPI.APIError` 等静态引用也可用）。
- 本地参数校验错误（如 `knowledge_id` 为空、`version: 'draft'`、`datasetId` 非数字字符串）抛出**原生 `Error`**，不属于 `NewcozeError` 或 `APIError`。
- **网络不可达 / 端口未监听**：默认 axios `fetch` 适配器下，`src/fetcher.ts` 对没有 `error.response` 的错误回退填 `status = 500`，因此实测抛出的是 **`InternalServerError`（`status = 500`，`code`/`msg` 为 `undefined`，`message` 含 `connect ECONNREFUSED ...`）**，而不是 `APIConnectionError`。遇到 `status === 500` 但 `code` 为 `undefined` 且 `message` 含 socket 错误时，优先检查 `baseURL` 是否可达。

### `APIError` 字段

| 字段 | 含义（实测） |
| --- | --- |
| `status` | 真实 HTTP 状态码。注意 HTTP 200 业务失败（如 `code=305000002`）和流内 `Error`/`error` 事件的 `status` **也是 `200`**；`TimeoutError` 为 `408`；`APIUserAbortError` 为 `undefined` |
| `code` | 业务错误码（取自 `code` 或流事件的 `error_code`/`code`；非 2xx 无有效 `code` 时回退为 HTTP status；流内错误缺失有效 code 时归一为 `-1`；超时/取消时为 `undefined`） |
| `msg` / `message` | `msg` 为服务端错误说明（超时/取消/纯网络错误无响应体时可能为 `undefined`）；`message` 为标准 `Error.message`（有错误体时为 `"code: ..., msg: ..., logid: ..."` 格式） |
| `logid` | 链路追踪日志 ID（优先级：响应头 `X-Log-ID` → body `detail.logid` → body 顶层 `logid`）。提问题排查时请提供它 |
| `debug_url` | 调试链路 URL（运行节点失败如 `305000002` 时通常有值；鉴权/权限类错误为 `undefined`） |
| `rawError` | 原始解析后的错误响应对象（检索接口的 Dify 兼容 `error_code` / `error_msg` 也保留在其中） |
| `headers` / `detail` | axios 响应头 / `error.detail.detail` 字符串（`detail` 多数情况下是 `undefined`——拿 logid 请用 `err.logid`） |

### 三个失败阶段的真实行为

| 阶段 | 默认（`raiseOnError` 省略或 `true`） | `{ raiseOnError: false }`（流式方法第 2 个参数） |
| --- | --- | --- |
| **非流式方法**（`runs.create`、`list` 等） | 非 2xx **或 HTTP 200 且 `code` 非零**（如节点失败 `305000002`）一律抛 `APIError` 子类 | 不适用（`raiseOnError` 仅对流式方法生效） |
| **流开始前失败**（Key 无效 401、Scope 不足 403、未发布/参数错误 400、推流前返回 JSON 错误信封） | 抛对应 `APIError` 子类（`status` 为真实 HTTP 状态码） | **照样抛异常！** `raiseOnError: false` 对流前错误**完全无效**。因此无论如何都必须用 `try/catch` 包住 `for await`！ |
| **SSE 流内错误事件**（工作流 `Error`，对话流小写 `error`） | 抛出 `APIError`：`status: 200`，`code` 取 `error_code`（如 `305000002`）或对话 `code`，`msg` 取 `error_message`/`msg`，`logid` 取自响应头/body，`debug_url` 保留 | 不抛异常，改为 yield 事件：工作流产出 `ev.event === 'Error'`、`ev.data` 为 `{ error_code, error_message, debug_url, logid }`；对话流产出 `ev.event === 'error'`、`ev.data` 为 `{ code, msg, ... }`（此前还会先正常产出 `conversation.chat.failed` 事件） |

补充：若 SSE 非 Error 事件的 `data` 不是合法 JSON，SDK 会抛 `APIError`（`"Could not parse message into JSON..."`），此时**不受 `raiseOnError: false` 豁免**。

### 常见错误场景速查与捕获模板

| 场景 | 抛出类型 | `status` | `code` | 说明与处理建议 |
| --- | --- | --- | --- | --- |
| Key 缺失、无效、禁用或过期 | `AuthenticationError` | 401 | 401 | `invalid, disabled, or expired API key`——检查 `NEWCOZE_API_TOKEN` |
| Scope 不足（如只有 `datasets:read` 调检索） | `PermissionDeniedError` | 403 | 403 | `insufficient API key scope: datasets:retrieve`——补齐对应 Scope |
| 运行未发布的草稿工作流 | `BadRequestError` | 400 | 400 | `workflow is not published or no available release version`——先在 Studio 发布 |
| 给 `chat.stream` 传普通工作流 ID | `BadRequestError` | 400 | 400 | 请换用对话流 ID（`workflow_mode` 为 `'chatflow'`） |
| 节点运行期失败（同步默认或流式默认） | `APIError` 基类实例（`err instanceof APIError`） | 200 | 305000002 | 用 `err.logid` 查服务端日志，打开 `err.debug_url` 看节点输入输出 |

```ts
import { NewcozeAPI, APIError, AuthenticationError, PermissionDeniedError, TimeoutError } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN || '',
});

async function runSafe(workflowId: string, query: string) {
  try {
    const res = await client.workflows.runs.create({
      workflow_id: workflowId,
      parameters: { query },
    });
    return res.data ? JSON.parse(res.data) : null;
  } catch (err) {
    if (err instanceof AuthenticationError) {
      console.error('鉴权失败 (401):', err.msg);
    } else if (err instanceof PermissionDeniedError) {
      console.error('权限不足 (403):', err.msg);
    } else if (err instanceof TimeoutError) {
      console.error('请求超时 (408):', err.message);
    } else if (err instanceof APIError) {
      console.error(`API 错误: httpStatus=${err.status} bizCode=${err.code} logid=${err.logid} debug=${err.debug_url ?? '-'} msg=${err.msg ?? err.message}`);
    } else {
      throw err;
    }
  }
}
```

## 常用导出速查

均可直接从 `'@newcoze/api'` 导入：
- 客户端与配置：`NewcozeAPI`、`ClientOptions`、`RequestOptions`、`GetToken`、`SDK_VERSION`（`'1.0.0'`）
- 工作流类型与枚举：`WorkflowEvent`、`WorkflowEventType`（`Message` / `Interrupt` / `Error` / `Done`）、`RunWorkflowReq`、`RunWorkflowData`、`ResumeWorkflowReq`、`WorkflowEventMessage`、`WorkflowEventInterrupt`、`WorkflowEventError`、`WorkflowEventDone`、`WorkflowExecuteHistory`、`Usage`、`InterruptData`
- 对话流类型与枚举：`ChatEventType`、`ChatStatus`、`RoleType`（`User='user'`、`Assistant='assistant'`）、`ChatInputMessage`、`ChatMessage`、`CreateChatData`、`StreamChatData`、`normalizeChatInputMessage`
- 知识库类型：`ListDatasetReq`、`Dataset`、`RetrieveDatasetReq`、`RetrievalSetting`、`RetrievedRecord`、`DatasetVersion`
- 错误类：`NewcozeError`、`APIError`、`BadRequestError`、`AuthenticationError`、`PermissionDeniedError`、`NotFoundError`、`RateLimitError`、`InternalServerError`、`GatewayError`、`TimeoutError`、`APIConnectionError`、`APIUserAbortError`、`JSONParseError`

## 开源协议

MIT — 见 [`LICENSE`](./LICENSE)。
