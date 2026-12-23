# Changelog

## 1.3.9

### Changed

- 品牌重命名：`@coze/api` → `@newcoze/api`，`CozeAPI` → `NewcozeAPI`，
  `CozeError` → `NewcozeError`。
- 遥测请求头 `X-Coze-Client-User-Agent` → `X-Newcoze-Client-User-Agent`；
  Node 端 UA 前缀 `coze-js/` → `newcoze-js/`。
- 移除全部内置域名，`baseURL` 改为构造期必填。
- 浏览器内嵌密钥开关 `allowPersonalAccessTokenInBrowser` → `allowApiKeyInBrowser`。
- 类型对齐 OpenAPI v1 契约：`ChatV3Message` → `ChatMessage`；
  `MessageType` 收敛为 `question | answer | follow_up`；
  `ContentType` 收敛为 `text | object_string`；移除 `card` / `audio` 等 v1 之外的类型。

### Removed

- 移除 `@coze/taro-api`、`@coze/uniapp-api` 两个独立包及全部示例工程。
- 移除 OAuth / JWT / PKCE / Device Code 相关示例与 WebSocket 语音能力。
- 移除 `agora-*`、`jsonwebtoken`、`opus-encdec`、`reconnecting-websocket`、`uuid`、`ws`、
  `node-fetch` 等未使用的依赖（Node 18+ 直接使用原生 `fetch`）。
- 移除 UniApp / 浏览器扩展专用的 UA 与运行时探测分支。
- 移除 Rush 单体仓工程化配置（`rush.json`、`common/`、`config/`、`infra/`），
  仓库根目录即 npm 包，`npm install` / `npm test` / `npm run build` 可直接运行。

### Added

- 新增 `npm run typecheck` 与独立可运行的 vitest 单测套件。
