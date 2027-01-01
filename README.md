# Newcoze JavaScript / TypeScript SDK (`@newcoze/api`)

Official JavaScript / TypeScript SDK for **Newcoze OpenAPI v1** (`/v1/*`) — Node.js and browser (with caveats, see below). Covers workflows, chatflows, and knowledge datasets.

Package name: **`@newcoze/api`** · Version: **`1.0.0`** (`SDK_VERSION` export) · License: **MIT**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)

English | [简体中文](./README.zh-CN.md)

- Repository: <https://github.com/newcoze/newcoze-js> (default branch `main`, no Git tags)
- Official documentation (planned domain `docs.newcoze.com`, hosted on Cloudflare Pages once deployed — **not live yet**):
  - Quickstart: [English](https://docs.newcoze.com/en/sdk/js/quickstart) | [中文](https://docs.newcoze.com/sdk/js/quickstart)
  - SDK overview: [English](https://docs.newcoze.com/en/sdk/js/) | [中文](https://docs.newcoze.com/sdk/js/)
  - Topics (English / 中文): [Workflows](https://docs.newcoze.com/en/sdk/js/workflows) · [Chatflows](https://docs.newcoze.com/en/sdk/js/chatflows) · [Datasets](https://docs.newcoze.com/en/sdk/js/datasets) · [Errors](https://docs.newcoze.com/en/sdk/js/errors) (Chinese equivalents: `https://docs.newcoze.com/sdk/js/<topic>`)
  - Server deployment: [Installation (English)](https://docs.newcoze.com/en/guide/installation) | [安装部署 (中文)](https://docs.newcoze.com/guide/installation)
  - OpenAPI overview: [English](https://docs.newcoze.com/en/api/) | [中文](https://docs.newcoze.com/api/)

## Requirements

- **Node.js >= 18** (`package.json` `engines.node: ">=18"`; `.nvmrc` is `lts/hydrogen` = Node 18 LTS). Verified end-to-end on **Node.js 22**. Do not use Node 14 or older.
- **Peer dependency**: `axios@^1.7.1`. Streaming methods use axios's `fetch` adapter and explicitly check `axios >= 1.7.1`, throwing `NewcozeError` on older versions.

## Important: Not Published to npm Yet

> **`@newcoze/api` is NOT on the npm registry** (`npm view @newcoze/api version` returns **404**). Do not run `npm install @newcoze/api` expecting it to work today.

Also, **`npm install github:newcoze/newcoze-js#main` DOES NOT WORK** (verified failure):

- `package.json` has **no `prepare` or `prepack` script** to build on git install, and `files` only whitelists `dist` (plus `LICENSE`/READMEs).
- As a result, npm installs only `LICENSE`, `package.json`, `README.md`, `README.zh-CN.md` into `node_modules/@newcoze/api` — **no `dist/` and no `src/`** — and importing fails with:
  ```text
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../node_modules/@newcoze/api/dist/esm/index.mjs'
  ```

Use one of the source-build installation methods below.

### Option A (Recommended): Clone → Build → `npm pack` → Install tarball

Run in any working directory:

```bash
git clone https://github.com/newcoze/newcoze-js.git
cd newcoze-js

npm install
npm run build

# Generates newcoze-api-1.0.0.tgz (contains dist/esm, dist/cjs, dist/types, dist/umd)
npm pack
```

Then, in **your own application project directory**, install the generated tarball together with the peer dependency `axios`:

```bash
cd /path/to/your-app
npm install /absolute/path/to/newcoze-js/newcoze-api-1.0.0.tgz axios
```

This flow has been verified on a clean clone: ESM `import`, CommonJS `require`, and TypeScript type resolution all work after installation.

### Option B: Install from local source directory (`--install-links`)

After running `npm install` and `npm run build` inside `newcoze-js` (so `dist/` exists), run in your app directory:

```bash
# --install-links packs and copies the directory into node_modules instead of symlinking it
npm install /absolute/path/to/newcoze-js --install-links axios
```

### Future npm Registry Installation (planned — currently fails with 404)

```bash
# ⏳ Not yet available: returns 404 today. Will apply once officially published to npm:
npm install @newcoze/api axios
```

## Environment Variables and API Key Scopes

`baseURL` is **not** read from environment variables automatically by the SDK — pass it explicitly. Reading env vars in your code keeps secrets out of source control:

```bash
export NEWCOZE_API_BASE="http://localhost:8888"   # Root URL — do NOT append /v1 (trailing slashes are stripped)
export NEWCOZE_API_TOKEN="sk-your-api-key"
```

Create API keys in **Admin Console → API Keys (`/admin/api-keys`)** bound to a workspace. Only **published** workflows/chatflows and **enabled, published** datasets are visible to OpenAPI (drafts return HTTP 400 and are not listed). External datasets use version `'external'`; `'draft'` is rejected locally.

Scopes (least privilege):

| Scope | Methods covered |
| --- | --- |
| `workflows:read` | `workflows.list`, `workflows.retrieve`, `workflows.runs.history` |
| `workflows:run` | `workflows.runs.create`, `runs.stream`, `runs.resume`, `runs.streamResume`, `workflows.chat.stream`, `workflows.chat.clear` |
| `datasets:read` | `datasets.list`, `datasets.listVersions` (**does NOT include retrieval**) |
| `datasets:retrieve` | `datasets.retrieve` (**separate scope** — a key with only `datasets:read` fails with 403 `PermissionDeniedError`) |
| `"*"` | Wildcard for all of the above |

> Note: The current Admin Console create-key dialog does not expose a scope selector, so keys created there default to `["*"]`. For restricted least-privilege keys, create them through the admin API with explicit `scopes`.

## Quickstart (ESM)

Save as `demo.mjs` (or `.js` in a `"type": "module"` package). Replace `workflow_id` with an ID of a **published** workflow in your workspace whose Start node has a `query` input parameter:

```js
import { NewcozeAPI } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN,
});

// 1. List published workflows
const list = await client.workflows.list({
  workflow_mode: 'workflow',
  page_num: 1,
  page_size: 20,
});
console.log(`total: ${list.total_count}, page items: ${list.items.length}`);
for (const item of list.items) {
  console.log(`- ${item.workflow_id} ${item.workflow_name} (${item.latest_version})`);
}

// 2. Run a workflow synchronously
const runRes = await client.workflows.runs.create({
  workflow_id: 'your-published-workflow-id',
  parameters: { query: 'What is the warranty policy for headphones?' },
});

// NOTE: runs.create returns the full top-level envelope, and `data` is a JSON *string* -> JSON.parse again
const output = runRes.data ? JSON.parse(runRes.data) : null;
console.log('execute_id:', runRes.execute_id);
console.log('parsed output:', output);
console.log('token usage:', runRes.usage?.token_count);
```

Run:

```bash
node demo.mjs
```

CommonJS (`require`) also works out of the box (resolves `dist/cjs/index.js`):

```js
const { NewcozeAPI, APIError, WorkflowEventType } = require('@newcoze/api');
```

TypeScript resolves `./dist/types/index.d.ts` automatically (`bundler` and `NodeNext` module resolution verified with `tsc --strict --skipLibCheck false`).

## Scope: All 12 OpenAPI Endpoints

This SDK wraps **exactly the 12 `/v1/*` endpoints**. It does **not** wrap internal `/api/*` session-cookie endpoints (workspace/member management, publishing flows, document upload, MCP/Skills administration, bots, WebSocket speech, etc.) — use the Newcoze Studio console for those.

| # | HTTP endpoint | SDK method | Scope |
| --- | --- | --- | --- |
| 1 | `GET /v1/workflows` | `client.workflows.list(params?, options?)` | `workflows:read` |
| 2 | `GET /v1/workflows/{workflow_id}` | `client.workflows.retrieve(workflowId, params?, options?)` | `workflows:read` |
| 3 | `POST /v1/workflows/run` | `client.workflows.runs.create(params, options?)` | `workflows:run` |
| 4 | `POST /v1/workflows/stream_run` | `client.workflows.runs.stream(params, options?)` | `workflows:run` |
| 5 | `POST /v1/workflows/resume` | `client.workflows.runs.resume(params, options?)` | `workflows:run` |
| 6 | `POST /v1/workflows/stream_resume` | `client.workflows.runs.streamResume(params, options?)` | `workflows:run` |
| 7 | `GET /v1/workflows/{workflow_id}/run_histories/{execute_id}` | `client.workflows.runs.history(workflowId, executeId, options?)` | `workflows:read` |
| 8 | `POST /v1/workflows/chat` (**always SSE**) | `client.workflows.chat.stream(params, options?)` | `workflows:run` |
| 9 | `POST /v1/workflows/chat/clear` | `client.workflows.chat.clear(params, options?)` | `workflows:run` |
| 10 | `GET /v1/datasets` | `client.datasets.list(params?, options?)` | `datasets:read` |
| 11 | `POST /v1/datasets/retrieval` | `client.datasets.retrieve(params, options?)` | `datasets:retrieve` |
| 12 | `GET /v1/datasets/{dataset_id}/versions` | `client.datasets.listVersions(datasetId, params?, options?)` | `datasets:read` |

### Easily misremembered method names and return shapes

- Run history is **`client.workflows.runs.history(workflowId, executeId, options?)`** — **not** `runs.retrieve` and there is **no** `runs.run_histories` namespace. It returns a **`WorkflowExecuteHistory[]` array** directly (unwrapped from `data`). Note the URL path contains `{workflow_id}`.
- Stream resume is camelCase **`streamResume`** (not `stream_resume`). `runs.create` runs synchronously by default; pass `is_async: true` in params for async submission and poll `runs.history`.
- Dataset versions is **`datasets.listVersions(datasetId, { page_num, page_size })`** (pagination object as 2nd arg, `datasetId` must be a numeric string). Returns `{ versions, total_count, has_more }`.
- `datasets.list` returns **`{ dataset_list, total_count, has_more }`** — the array key is **`dataset_list`**, not `items`.
- Return unwrapping differs by method:
  - **Unwrapped inner `data` returned**: `workflows.list`, `workflows.retrieve`, `workflows.runs.history` (array), `workflows.chat.clear`, `datasets.list`, `datasets.listVersions`.
  - **Full top-level envelope returned**: `workflows.runs.create`, `workflows.runs.resume` (`{ code, msg, data, execute_id, debug_url, usage, interrupt_data, ... }`). The SDK checks `code` and throws `APIError` on non-2xx HTTP or non-zero numeric `code`, so a successful `await` has `code === 0`. **`data` is a JSON string** — call `JSON.parse(res.data)`.
  - **Flat JSON returned as-is**: `datasets.retrieve` returns `{ records, knowledge_id, version, release_id, manifest_hash }` (no outer `code`/`data` wrapper — use `res.records`, not `res.data.records`).
- **Chat is streaming-only**: `workflows.chat.stream` is the only chat method. There is no synchronous chat method in this or any other Newcoze SDK.

## Streaming Workflows and Interrupt Resume

`workflows.runs.stream` returns an async generator of `WorkflowEvent` instances (`ev.data` is already parsed). **Unlike Python, the JS SDK yields the `Done` event**:

```js
import { NewcozeAPI, WorkflowEventType } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN,
});

for await (const ev of client.workflows.runs.stream(
  {
    workflow_id: 'your-published-workflow-id',
    parameters: { query: 'Tell me the headphone warranty' },
  },
  { raiseOnError: false }, // optional, 2nd argument. Default is true (throws APIError on in-stream Error).
)) {
  if (ev.event === WorkflowEventType.MESSAGE) {
    console.log(`[${ev.data?.node_title}] ${ev.data?.content}`);
  } else if (ev.event === WorkflowEventType.INTERRUPT && ev.data && 'interrupt_data' in ev.data) {
    // Interrupt payload is at ev.data.interrupt_data (contains event_id, type, required_parameters)
    console.log('Interrupted, event_id =', ev.data.interrupt_data.event_id);
  } else if (ev.event === WorkflowEventType.ERROR) {
    // Only reached with raiseOnError: false (fields: error_code, error_message, debug_url, logid)
    console.error('In-stream error:', ev.data.error_code, ev.data.error_message);
  } else if (ev.event === WorkflowEventType.DONE) {
    console.log('Done! debug_url =', ev.data?.debug_url);
  }
}
```

TypeScript narrowing tip: `ev.data` on workflow events is a union (`WorkflowEventMessage | WorkflowEventInterrupt | WorkflowEventError | WorkflowEventDone | undefined`); TS does not narrow it from `ev.event` alone — use `'content' in ev.data` or type guards.

### Resume (`runs.resume` and `runs.streamResume`)

`ResumeWorkflowReq` fields: `workflow_id`, `event_id` (copy verbatim from `interrupt_data.event_id`, format `"<execute_id>/<record_id>"`), `resume_data` (**string** — use `JSON.stringify({...})` for form/input nodes), `interrupt_type` (number, e.g. `5` for input node, `2` for question node):

```js
// res = await client.workflows.runs.create(...) which triggered an interrupt (res.interrupt_data set)
const it = res.interrupt_data;
if (it) {
  const resumeRes = await client.workflows.runs.resume({
    workflow_id: 'your-published-workflow-id',
    event_id: it.event_id,
    resume_data: JSON.stringify({ reason: 'device not charging' }),
    interrupt_type: it.type,
  });
  const output = resumeRes.data ? JSON.parse(resumeRes.data) : null;
  console.log('resumed output:', output, 'execute_id:', resumeRes.execute_id);
}
```

For streaming resume, iterate `client.workflows.runs.streamResume({ workflow_id, event_id, resume_data, interrupt_type }, options?)` with `for await` just like `runs.stream`.

### Run history (`runs.history`)

```js
const histories = await client.workflows.runs.history('your-workflow-id', 'execute-id-from-run');
const latest = histories[0]; // array; execute_status: 'Running' | 'Success' | 'Fail' | 'Interrupted'
if (latest) {
  console.log(latest.execute_status, latest.output); // latest.output is a JSON string
}
```

## Chatflows (Streaming Only)

Only pass **published chatflow IDs** (`workflow_mode: 'chatflow'`). Passing a regular workflow ID throws `BadRequestError` (HTTP 400) before streaming — even with `raiseOnError: false`.

`chat.stream` yields plain `{ event, data }` objects (`StreamChatData`, discriminated union on `event` in TS — narrows automatically with `switch (ev.event)`):

```js
import { NewcozeAPI, ChatEventType } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN,
});
const chatflowId = 'your-published-chatflow-id';

// Turn 1
let conversationId;
for await (const ev of client.workflows.chat.stream({
  workflow_id: chatflowId,
  message: 'Hello, my name is Lin.', // string, or { content, content_type } / multimodal items
})) {
  if (ev.event === ChatEventType.CONVERSATION_CHAT_CREATED) {
    conversationId = ev.data.conversation_id;
  } else if (ev.event === ChatEventType.CONVERSATION_MESSAGE_DELTA) {
    if (ev.data.type === 'answer') process.stdout.write(ev.data.content);
  }
}
console.log('\nconversation_id =', conversationId);

// Turn 2: reuse conversation_id for context memory
for await (const ev of client.workflows.chat.stream({
  workflow_id: chatflowId,
  conversation_id: conversationId,
  message: 'What is my name?',
})) {
  if (ev.event === 'conversation.message.delta' && ev.data.type === 'answer') {
    process.stdout.write(ev.data.content);
  }
}

// Clear context: keeps conversation_id, generates a new section_id (returned as cleared.id)
const cleared = await client.workflows.chat.clear({
  conversation_id: conversationId,
  workflow_id: chatflowId, // optional
});
console.log('new section_id =', cleared.id);
```

- Server emits `done` (`ChatEventType.DONE`, value `'done'`) at the end; its `data` is `{ debug_url }` (or the string `'[DONE]'`). Concatenating `delta` chunks where `type === 'answer'` gives the full answer — do not also print `completed.content` or you will duplicate output.
- Multi-turn memory requires conversation history enabled on the LLM node in the chatflow canvas. The returned `content` may be a JSON string depending on End node output settings.

## Knowledge Datasets

Requires `datasets:read` for list/versions and **`datasets:retrieve`** for retrieval:

```js
// 1. List datasets (datasets:read) — note `dataset_list` key!
const dsPage = await client.datasets.list({ page_num: 1, page_size: 20 });
for (const ds of dsPage.dataset_list) {
  console.log(ds.dataset_id, ds.name, ds.latest_version, ds.doc_count, ds.slice_count);
}

const datasetId = dsPage.dataset_list[0]?.dataset_id || 'your-numeric-dataset-id';

// 2. List published versions (datasets:read)
const vers = await client.datasets.listVersions(datasetId, { page_num: 1, page_size: 10 });
for (const v of vers.versions) {
  console.log(v.version, v.release_id, v.doc_count);
}

// 3. Retrieve chunks (datasets:retrieve — NOT datasets:read!)
const ret = await client.datasets.retrieve({
  knowledge_id: datasetId,     // field name is knowledge_id, value is dataset_id
  query: 'headphone warranty',
  version: 'latest',           // 'latest' | 'vX.Y.Z' | 'external' — 'draft' throws a local Error
  retrieval_setting: {         // MUST be nested! Top-level top_k is ignored by the server and rejected by TS
    top_k: 3,                  // 1..50
    score_threshold: 0,        // 0..1
  },
  search_type: 'hybrid',       // 'semantic' | 'full_text' | 'hybrid'
  enable_rerank: false,
});

// Flat result shape: { records, knowledge_id, version, release_id, manifest_hash }
console.log('resolved version:', ret.version);
for (const r of ret.records) {
  console.log(r.score, r.title, r.content);
}
```

Retrieval rules verified live:
- **`top_k` and `score_threshold` must be nested in `retrieval_setting`**. Top-level `top_k` is silently ignored by the server (and flagged as an excess property by TypeScript). `top_k` range `1..50`, `score_threshold` range `0..1`.
- **`score_threshold > 0` constraint**: With explicit `search_type: 'hybrid'` and `enable_rerank` false/omitted, a non-zero `score_threshold` fails with HTTP 400 (`code = 105000000`). Use `search_type: 'semantic'` (or omit `search_type`) with a non-zero threshold, or enable `enable_rerank: true`. Hybrid RRF scores are typically small (~`0.03`), so keep `score_threshold` at `0` for hybrid unless reranking.
- Local validation before HTTP: empty `knowledge_id`/`query` or `version === 'draft'` throws plain `Error`; non-numeric `datasetId` in `listVersions` throws `Error('datasetId must be a numeric string')`.

## Client Options (`ClientOptions`) and Request Options

```ts
import { NewcozeAPI } from '@newcoze/api';

const client = new NewcozeAPI({
  baseURL: process.env.NEWCOZE_API_BASE || 'http://localhost:8888',
  token: process.env.NEWCOZE_API_TOKEN || '', // or a sync/async function: async () => fetchToken()
  axiosOptions: { timeout: 60_000 },
  // headers: { 'X-Custom': '1' },
  // allowApiKeyInBrowser: false,
  onApiError: (err) => {
    console.error('API error callback (still thrown afterwards):', err.code, err.logid);
  },
});
```

| `ClientOptions` field | Type / default | Notes (verified) |
| --- | --- | --- |
| `baseURL` | `string`, **required** | Root URL (no `/v1`). SDK embeds **no default**. Missing/empty throws `NewcozeError`. Trailing `/` stripped (`http://host///` -> `http://host`). |
| `token` | `string \| (() => Promise<string> \| string)`, **required** | `sk-...` key or sync/async token factory called per request to set `Authorization: Bearer ...`. |
| `axiosOptions` | `RequestOptions`, optional | Merged into axios config for each request (e.g. `{ timeout: 60_000 }`). |
| `axiosInstance` | `AxiosInstance`, optional | Bring your own axios instance (interceptors, proxy, etc.). |
| `headers` | `Headers \| Record<string, unknown>`, optional | Extra headers added to all requests. |
| `debug` | `boolean`, default `false` | Logs request URL/config/headers via `console.debug` — may include auth headers, avoid in prod. |
| `allowApiKeyInBrowser` | `boolean`, default `false` | Opt-in override to allow literal `sk-` token strings in browsers. |
| `onApiError` | `(error: APIError) => void`, optional | Invoked **before** throwing on `APIError` instances (exception is **still thrown**). |

Per-request `options?: RequestOptions` (last argument of all 12 methods):
- `timeout` (ms): throws `TimeoutError` (`status === 408`).
- `signal` (`AbortSignal`): cancels via `AbortController`, throwing `APIUserAbortError` (`name === 'UserAbortError'`).
- `headers`: extra headers for that request.
- `raiseOnError` (boolean, default `true`, **streaming methods only**): pass as the 2nd argument (`runs.stream(params, { raiseOnError: false })`). Stripped from axios config before sending — never sent to the server.
- `onApiError`: per-request override. **Priority is either/or, not chained**: if a request-level `onApiError` is provided, only it is called (client-level is skipped).

Package entry points: ESM `./dist/esm/index.mjs`, CJS `./dist/cjs/index.js`, types `./dist/types/index.d.ts`.

## Browser Usage and UMD Caveats

### Browser API key guard (`allowApiKeyInBrowser`)

In a browser environment (`typeof window !== 'undefined'`), if `token` is a **string literal starting with `sk-`** and `allowApiKeyInBrowser` is not `true`, the constructor throws `NewcozeError`:

```text
Browser environments do not allow embedding API keys by default. Set `allowApiKeyInBrowser: true` if explicitly intended.
```

```ts
const browserClient = new NewcozeAPI({
  baseURL: 'http://localhost:8888',
  token: 'sk-your-api-key',
  allowApiKeyInBrowser: true,
});
```

**Security warning**: Anyone viewing your web page can extract `sk-...` from network traffic or JS bundles.
- In production, **proxy requests through your own backend** which holds the long-lived key; let browsers call your backend only.
- If you must connect directly from a trusted, controlled intranet page, use **only short-lived (`expired_days`), least-privilege keys** (e.g. `workflows:run` only, never `["*"]`) that can be revoked at any time.
- The guard checks string `sk-` tokens only — passing a token function bypasses the check syntactically, **not** the risk. Cross-origin browser calls also require server-side CORS allowlisting.

### Do NOT rely on bare `<script>` UMD usage

Although `package.json` has `"unpkg": "./dist/umd/index.js"` (UMD global `NewcozeJs`), **`dist/umd/index.js` is NOT a zero-dependency standalone browser script**:
- It declares `axios` and `os` as externals (reads `root["axios"]` and `root["os"]` in browser globals), and its wrapper references Node's global `global`.
- Loading it via a bare `<script>` tag without pre-defining `window.global`, `window.axios`, and an `os` shim fails with `ReferenceError: global is not defined`.

**Recommended**: Use the installed package with ESM/CJS and a bundler (Vite, webpack, etc. — `"browser": { "os": false }` is configured in `package.json` for bundlers). `require('./dist/umd/index.js')` works in Node if `global`/`axios`/`os` are present, but bundler + ESM/CJS is the tested path.

## Error Handling — Errors ARE Thrown by Default

> Correction of stale docs: The SDK **throws errors by default**, including stream `Error` events (`raiseOnError` defaults to `true`). It does **not** merely yield errors without throwing.

Hierarchy (all named imports from `'@newcoze/api'`):

```text
Error
├── NewcozeError                     // Local config/environment errors (err.name === 'Error')
│   └── APIError                     // Base class for HTTP/business/stream API errors (err.name === 'Error')
│       ├── BadRequestError          // HTTP 400 or code 4000
│       ├── AuthenticationError      // HTTP 401 or code 4100
│       ├── PermissionDeniedError    // HTTP 403 or code 4101 (e.g. insufficient scope)
│       ├── NotFoundError            // HTTP 404 or code 4200
│       ├── RateLimitError           // HTTP 429 or code 4013
│       ├── TimeoutError             // timeout (status = 408)
│       ├── InternalServerError      // HTTP >= 500 (also many no-response network errors, see below)
│       ├── GatewayError             // HTTP 502
│       ├── APIConnectionError       // APIError subclass when status is falsy (name === 'Error')
│       └── APIUserAbortError        // name = 'UserAbortError' (named export is APIUserAbortError!)
└── JSONParseError                   // JSON parse failure with cause (extends Error)
```

- **Use `instanceof`, not `err.name`**: `APIError` base class, `APIConnectionError`, and `NewcozeError` instances all have `err.name === 'Error'`.
- **`UserAbortError` import name**: The named export is **`APIUserAbortError`** (`import { APIUserAbortError } from '@newcoze/api'`). Static aliases exist on the class (`NewcozeAPI.APIError`, `NewcozeAPI.AuthenticationError`, …, and `NewcozeAPI.UserAbortError` pointing to `APIUserAbortError`).
- Local parameter validation errors (e.g. empty `knowledge_id`, `version: 'draft'`, non-digit `datasetId`) throw **plain `Error`**, not `NewcozeError`/`APIError`.
- Network unreachable / connection refused with default axios `fetch` adapter: `src/fetcher.ts` falls back to `status = 500` when there is no `error.response`, so it surfaces as **`InternalServerError` (`status: 500`, `code`/`msg` undefined, socket error in `message`)** rather than `APIConnectionError`. If you see `status === 500` with `code === undefined`, check `baseURL` reachability first.

### `APIError` fields

| Field | Meaning |
| --- | --- |
| `status` | Real HTTP status (`200` for HTTP-200 business failures like `code=305000002` and in-stream Error events; `408` for `TimeoutError`; `undefined` for `APIUserAbortError`) |
| `code` | Numeric business code (from `code` or `error_code`; falls back to HTTP status on non-2xx without code; `-1` for in-stream error missing valid code; `undefined` on timeout/abort) |
| `msg` / `message` | `msg` is server message (or `undefined` on timeout/cancel/socket error); `message` is standard `Error.message` (formatted `code: ..., msg: ..., logid: ...` when body exists) |
| `logid` | Trace log ID (priority: `X-Log-ID` response header -> `detail.logid` -> top-level `logid`). **Log this for troubleshooting.** |
| `debug_url` | Debug trace URL when provided (present on run failures like `305000002`; `undefined` on auth/scope errors) |
| `rawError` | Full raw parsed error payload (retrieval errors also include Dify-compatible `error_code`/`error_msg` here) |
| `headers` / `detail` | Axios response headers / `error.detail.detail` string (`detail` is usually `undefined` — use `err.logid` for logid) |

### Three failure stages

| Stage | Default (`raiseOnError` omitted / `true`) | `{ raiseOnError: false }` (2nd arg of stream methods) |
| --- | --- | --- |
| **Non-stream methods** (`runs.create`, `list`, etc.) | Always throws `APIError` subclass on non-2xx **or HTTP 200 with non-zero `code`** (e.g. `305000002` node failure, `status === 200`) | N/A (`raiseOnError` only applies to streams) |
| **Stream pre-start failure** (bad key, 403 scope, unpublished flow, chat called with non-chatflow ID, HTTP 200 JSON error envelope before SSE) | Throws `APIError` subclass (`status` real HTTP code, e.g. 400/401/403/404) | **STILL throws `APIError` subclass** — `raiseOnError: false` never suppresses pre-stream errors. Always `try/catch` around `for await`! |
| **In-stream SSE error event** (`Error` on workflow runs, lowercase `error` on chat) | Throws `APIError` (`status: 200`, `code` = `error_code` e.g. `305000002` or chat `code`, `logid` from header/body, `debug_url`) | Yields event object: workflow `ev.event === 'Error'` with `{ error_code, error_message, debug_url, logid }`; chat `ev.event === 'error'` with `{ code, msg, ... }` (a preceding `conversation.chat.failed` event is also yielded normally) |

Malformed JSON in a non-error SSE frame throws `APIError` (`"Could not parse message into JSON..."`) even with `raiseOnError: false` (`raiseOnError` only covers error events, not protocol corruption).

### Common error codes and `try/catch` pattern

| Scenario | Thrown type | `status` | `code` | Typical `msg` / hint |
| --- | --- | --- | --- | --- |
| Missing/invalid/expired/disabled key | `AuthenticationError` | 401 | 401 | `invalid, disabled, or expired API key` |
| Missing scope (e.g. only `datasets:read` calling `retrieve`) | `PermissionDeniedError` | 403 | 403 | `insufficient API key scope: datasets:retrieve` (add `datasets:retrieve` scope) |
| Unpublished draft workflow | `BadRequestError` | 400 | 400 | `workflow is not published or no available release version` — publish in Studio first |
| Regular workflow ID passed to `chat.stream` | `BadRequestError` | 400 | 400 | `Invalid request parameters...` — use a chatflow ID (`workflow_mode: 'chatflow'`) |
| Node runtime failure (sync or default stream) | `APIError` (`instanceof APIError`) | 200 | 305000002 | Node error text; inspect `err.debug_url` and `err.logid` |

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
      console.error('Auth failed (401):', err.msg);
    } else if (err instanceof PermissionDeniedError) {
      console.error('Missing scope (403):', err.msg);
    } else if (err instanceof TimeoutError) {
      console.error('Timed out (408):', err.message);
    } else if (err instanceof APIError) {
      console.error(`API error: httpStatus=${err.status} bizCode=${err.code} logid=${err.logid} debug=${err.debug_url ?? '-'} msg=${err.msg ?? err.message}`);
    } else {
      throw err;
    }
  }
}
```

## Package Exports Quick Reference

From `'@newcoze/api'`:
- Client & config: `NewcozeAPI`, `ClientOptions`, `RequestOptions`, `GetToken`, `SDK_VERSION` (`'1.0.0'`)
- Workflow types/enums: `WorkflowEvent`, `WorkflowEventType` (`Message` / `Interrupt` / `Error` / `Done`), `RunWorkflowReq`, `RunWorkflowData`, `ResumeWorkflowReq`, `WorkflowEventMessage`, `WorkflowEventInterrupt`, `WorkflowEventError`, `WorkflowEventDone`, `WorkflowExecuteHistory`, `Usage`, `InterruptData`
- Chat types/enums: `ChatEventType`, `ChatStatus`, `RoleType` (`User = 'user'`, `Assistant = 'assistant'`), `ChatInputMessage`, `ChatMessage`, `CreateChatData`, `StreamChatData`, `normalizeChatInputMessage`
- Dataset types: `ListDatasetReq`, `Dataset`, `RetrieveDatasetReq`, `RetrievalSetting`, `RetrievedRecord`, `DatasetVersion`
- Errors: `NewcozeError`, `APIError`, `BadRequestError`, `AuthenticationError`, `PermissionDeniedError`, `NotFoundError`, `RateLimitError`, `InternalServerError`, `GatewayError`, `TimeoutError`, `APIConnectionError`, `APIUserAbortError`, `JSONParseError`

## License

MIT — see [`LICENSE`](./LICENSE).
