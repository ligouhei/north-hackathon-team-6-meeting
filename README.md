# 会序工程基线

本仓库实现 **会序**：一个由 Nex-N2-Pro Agent 驱动、可在本地复现运行的会议室查询与预订系统。

## 当前状态

- RFC-0001 定义总体架构、领域不变量、接口契约、视觉系统和演示验收场景。
- RFC-0002 正在建立工程基线：pnpm workspace、Next.js Web 骨架、共享 contracts、SQLite seed/migration 入口、Agent mock provider、测试与 CI 约定。
- 当前仓库尚处于骨架阶段，真实领域、Agent 和 UI 会在后续 child RFC 中继续落地。

## 目录

```text
apps/web                 # 唯一 Web 入口和 route adapters
packages/agent           # Agent Runtime 与 provider adapter
packages/contracts       # Zod DTO、错误码、事件、Agent action schema
packages/db              # SQLite schema、migration、seed
packages/domain          # 确定性领域引擎
packages/ui              # 设计 token 与产品组件
tests/e2e                # Playwright 业务与视觉验收
```

## 快速开始

```bash
corepack enable
corepack pnpm install --frozen-lockfile
corepack pnpm typecheck
corepack pnpm test
corepack pnpm --filter @hui-xu/web dev
```

> 当前骨架未接入真实 Nex API。未配置环境变量时，Web 和 Agent 必须明确显示未配置状态，不得伪造 Agent 成功。

## 环境变量

复制 `.env.example` 为 `.env.local`：

```bash
cp .env.example .env.local
```

| 变量 | 说明 |
| --- | --- |
| `APP_MODE` | 演示模式固定为 `demo`；非 demo 模式关闭 reset。 |
| `NEX_API_BASE_URL` | Nex OpenAI-compatible base URL。 |
| `NEX_API_KEY` | Nex API key，只允许服务端使用。 |
| `NEX_MODEL` | 默认模型 `nex-agi/Nex-N2-Pro`。 |

## 常用命令

```bash
corepack pnpm typecheck
corepack pnpm test
corepack pnpm --filter @hui-xu/domain test
corepack pnpm --filter @hui-xu/contracts test
corepack pnpm --filter @hui-xu/db test
corepack pnpm --filter @hui-xu/agent test
corepack pnpm --filter @hui-xu/web typecheck
```

## 演示数据

`packages/db` 的 seed 入口负责生成 RFC-0001 要求的初始空间、组合关系、保护规则和演示身份。后续实现会在此基础上新增真实 SQLite migration 与 `demo reset` 命令。
