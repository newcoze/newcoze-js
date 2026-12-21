# Coze Node.js 示例

[English](./README.md) | 简体中文

本指南将帮助你快速设置和运行 Coze Node.js 示例。

## 快速开始

### 1. 安装依赖
```bash
npm run run-preinstall
npm install
```

### 2. 配置环境
1. 修改你的配置文件：

```bash
cd src/config/config.ts
```

2. 在 `config.ts` 中更新以下值：
- `COZE_WORKFLOW_ID`：你的工作流 ID
- `COZE_BASE_URL`：API 基础域名
- `auth.pat.COZE_API_KEY`：你的空间绑定 Coze API Key

### 3. 运行示例
根据你的 Base URL 选择以下命令之一：

```bash
# 国内 (api.coze.cn)
COZE_ENV=zh npx tsx ./src/workflow.ts            # macOS/Linux
set "COZE_ENV=zh" && npx tsx ./src/workflow.ts   # Windows CMD
$env:COZE_ENV="zh"; npx tsx ./src/workflow.ts    # Windows PowerShell

# 海外 (api.coze.com)
npx tsx ./src/workflow.ts
```
