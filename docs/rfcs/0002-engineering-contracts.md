# RFC-0002: 工程基线与共享契约

## 摘要

RFC-0002 为「会序」建立可并行开发的工程基线：单一 `pnpm` workspace、Next.js Web 入口、共享 contracts、SQLite migration/seed 入口、Agent mock provider、测试框架、环境变量约定和基础 CI。它不实现完整领域算法、真实 LLM 编排或正式产品页面，而是冻结三条工作线都能依赖的目录边界、类型契约、错误 envelope、事件 schema、Agent action schema、seed 数据和可复现命令。

## 动机

RFC-0001 已经定义了产品、领域、Agent、API 和视觉契约，但当前仓库只有 `packages/domain` 的早期实现，缺少可让开发者 A/B/C 同时工作的工程骨架。没有共享 contracts 和统一脚本时，领域、Agent、UI 会各自复制模型和错误码，后续集成阶段必然出现分叉。本 RFC 先把最小可运行、可测试、可扩展的工程底座固定下来，使三条线在 mock 边界上独立推进，最终能接入同一真实状态。

## 设计

### 概述

本 RFC 采用单一 TypeScript 技术栈和单一 Web 入口。`apps/web` 是唯一 Next.js App Router 应用；`packages/contracts` 是跨模块契约来源；`packages/domain`、`packages/db`、`packages/agent`、`packages/ui` 分别拥有领域、数据、Agent Runtime 和视觉组件边界；`tests/e2e` 只负责浏览器级验收。所有包都通过 workspace 依赖连接，根命令负责统一 `test`、`typecheck`、`lint`、`build` 和 `dev`。

```mermaid
flowchart LR
    Web["apps/web\n唯一 Next.js 入口"]
    Contracts["packages/contracts\nZod DTO / errors / events / actions"]
    Domain["packages/domain\n确定性领域引擎"]
    Db["packages/db\nSQLite schema / migrations / seed"]
    Agent["packages/agent\nprovider adapter / session / mock tools"]
    UI["packages/ui\ntokens / primitives / product components"]
    E2E["tests/e2e\nPlaywright 验收"]

    Web --> Contracts
    Web --> Domain
    Web --> Db
    Web --> Agent
    Web --> UI
    Domain --> Contracts
    Db --> Contracts
    Agent --> Contracts
    UI --> Contracts
    E2E --> Web
```

### 关键设计决策

1. **单一 Web 入口**：只创建 `apps/web`，避免前端、Agent 面板或管理后台分叉成多个应用。
2. **contracts 作为共享类型来源**：错误码、事件、Agent action、API response 和基础领域 DTO 只定义一次，其他包导入而不复制。
3. **先 mock 后真实**：Agent provider 和 Web route 先支持本地 mock，真实 Nex API 只在服务端环境变量存在时启用，避免未配置 key 时伪造成功。
4. **SQLite 入口先于完整迁移**：本 RFC 固化 migration/seed 目录、demo reset 边界和 seed 数据契约；真实 schema 与 repository 在 RFC-0003 细化。
5. **严格 TypeScript 与 Vitest 基线**：所有 package 都必须能独立 `typecheck` 和 `test`，根命令能在未安装真实浏览器依赖时完成非 E2E 验证。

### 接口契约

#### 根工作区命令

| 命令 | 用途 |
| --- | --- |
| `pnpm install --frozen-lockfile` | 安装 workspace 依赖 |
| `pnpm typecheck` | 对所有包执行 TypeScript 检查 |
| `pnpm test` | 执行非 E2E 单元测试 |
| `pnpm lint` | 执行基础 lint |
| `pnpm build` | 构建所有可构建包和 Web |
| `pnpm --filter @hui-xu/web dev` | 启动本地 Web 骨架 |
| `pnpm --filter @hui-xu/web start` | 启动生产构建后的 Web 骨架 |

#### 包命名与边界

| 包 | 名称 | 责任 |
| --- | --- | --- |
| Web | `@hui-xu/web` | Next.js App Router、route adapters、页面占位、Agent UI shell |
| Contracts | `@hui-xu/contracts` | Zod schemas、错误码、事件 schema、Agent action schema、公共 DTO |
| Domain | `@hui-xu/domain` | 确定性领域逻辑，当前保留并迁移到 contracts 契约 |
| DB | `@hui-xu/db` | SQLite schema、migration、seed、demo reset 入口 |
| Agent | `@hui-xu/agent` | Provider adapter、session、tool loop 骨架、mock provider |
| UI | `@hui-xu/ui` | 设计 token、primitive、产品组件占位 |
| E2E | `@hui-xu/e2e` | Playwright 配置和后续场景测试 |

#### 错误响应 envelope

所有 HTTP 错误必须使用稳定 envelope：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "字段或时间区间非法",
    "details": {}
  },
  "meta": {
    "requestId": "req_01HX..."
  }
}
```

成功响应统一为：

```json
{
  "data": {},
  "meta": {
    "requestId": "req_01HX..."
  }
}
```

#### Agent 事件 schema

Agent SSE 事件必须至少支持：

- `run.started`
- `assistant.delta`
- `tool.started`
- `tool.completed`
- `clarification.required`
- `action.proposed`
- `action.executed`
- `run.failed`
- `run.completed`

#### Action proposal schema

每个 `AgentAction` 必须包含：

- `id`
- `kind`
- `status`
- `summary`
- `resolvedInput`
- `effects[]`
- `warnings[]`
- `blockingIssues[]`
- `expectedVersions`
- `expiresAt`
- `createdAt`
- `updatedAt`

### 架构图

```mermaid
graph TD
    User["管理员 / 成员"] --> Web["apps/web"]
    Web --> Contracts["packages/contracts"]
    Web --> Agent["packages/agent"]
    Web --> Domain["packages/domain"]
    Web --> Db["packages/db"]
    Web --> UI["packages/ui"]
    Agent --> Contracts
    Domain --> Contracts
    Db --> Contracts
    UI --> Contracts
    E2E["tests/e2e"] --> Web
```

## 权衡取舍

### 考虑过的替代方案

1. **先实现完整 Next UI，再补 contracts**
   - 优点：演示页面更快出现。
   - 放弃原因：会复制错误码、DTO 和 Agent event schema，后续集成成本高。

2. **每个包独立管理依赖**
   - 优点：包边界清晰。
   - 放弃原因：workspace 依赖无法统一版本，CI 与本地复现不稳定。

3. **直接引入 Drizzle/SQLite 完整实现**
   - 优点：更接近最终数据层。
   - 放弃原因：RFC-0003 才负责领域持久化和 repository；本 RFC 只固化入口和 seed 契约，避免过早锁定迁移细节。

4. **真实 Nex API 作为默认启动依赖**
   - 优点：一开始就能跑真实 Agent。
   - 放弃原因：本地演示必须允许未配置 key 时浏览和手动使用，不能伪造成功。

### 缺点

- 本 RFC 只建立工程底座，不交付完整产品能力。
- mock provider 只能验证 schema 和流程边界，不能证明真实模型理解能力。
- Web 骨架不承诺最终视觉质量，正式视觉在 RFC-0005 完成。

## 实现计划

### 阶段划分

- [ ] Phase 1：创建 workspace、包目录、根脚本、tsconfig、lockfile 和 CI。
- [ ] Phase 2：冻结 contracts、错误响应、事件、action schema 和 package exports。
- [ ] Phase 3：建立 DB migration/seed 入口、demo reset 边界和 seed 数据测试。
- [ ] Phase 4：提供 Agent mock provider、Web route shell 和三条工作线可独立编译测试入口。
- [ ] Phase 5：补齐 README、`.env.example`、CI 和非 E2E 验证。

### 子任务分解

> **范围约束**: 子任务数量不得超过 6 个。本 RFC 共 5 个子任务。

#### 依赖关系图

```mermaid
graph LR
    T1["T1\n工程骨架"]
    T2["T2\n共享 contracts"]
    T3["T3\nDB/seed 入口"]
    T4["T4\nmock API/provider"]
    T5["T5\nREADME/CI"]

    T1 --> T2
    T1 --> T3
    T1 --> T4
    T2 --> T5
    T3 --> T5
    T4 --> T5
```

#### 子任务列表

| ID | 标题 | 依赖 | Ref |
|----|------|------|-----|
| T1 | 建立 pnpm workspace、应用骨架和共享工程约定 | - | - |
| T2 | 冻结共享 contracts、错误码、事件和 Agent action schema | T1 | - |
| T3 | 建立 SQLite migration/seed 入口与 demo reset 边界 | T1 | - |
| T4 | 提供 mock API/provider 与三条工作线可独立编译测试入口 | T1 | - |
| T5 | 补齐环境变量、README 运行命令和基础 CI | T2, T3, T4 | - |

> **并行提示**: T2、T3、T4 在 T1 完成后可并行推进，但都必须导入 `packages/contracts`，不得复制共享 schema。

#### 子任务定义

**T1: 建立 pnpm workspace、应用骨架和共享工程约定**
- **范围**: 创建 `apps/web`、`packages/contracts`、`packages/db`、`packages/agent`、`packages/ui`、`tests/e2e`；补齐根脚本、包脚本、tsconfig、lint/format 配置和 lockfile。
- **验收标准**: `pnpm -r exec tsc --noEmit` 或等价根命令能通过；所有包均可被 workspace 识别；`apps/web` 可启动最小页面；无第二前后端入口。

**T2: 冻结共享 contracts、错误码、事件和 Agent action schema**
- **范围**: 在 `packages/contracts` 定义错误响应、成功响应、Agent SSE event、Agent action proposal、基础 DTO 和 Zod schema。
- **验收标准**: contracts 包有独立测试覆盖 schema 解析、错误 envelope 和 action status；其他包可导入这些 schema；错误码与 RFC-0001 一致。

**T3: 建立 SQLite migration/seed 入口与 demo reset 边界**
- **范围**: 创建 `packages/db` 的 migrations、seed、demo reset 入口；seed 精确包含 RFC-0001 的 7 个空间、组合关系、2 条保护规则和 3 个演示身份。
- **验收标准**: seed 测试断言无 502、包含 505 周二保护规则、组合空间只由会议室一/二组成；reset 入口只在 demo 模式允许。

**T4: 提供 mock API/provider 与三条工作线可独立编译测试入口**
- **范围**: 创建 `packages/agent` mock provider、session/tool-loop 骨架、Web route shell 和 Agent UI shell。
- **验收标准**: mock provider 输出 RFC-0001 定义的事件类型；未配置真实 key 时不伪造成功；Web 和 Agent 包均可独立 typecheck/test。

**T5: 补齐环境变量、README 运行命令和基础 CI**
- **范围**: 创建 `.env.example`、README 命令、GitHub Actions 或等价 CI 配置，并验证根命令。
- **验收标准**: 全新 checkout 可按 README 安装、typecheck、test；CI 不依赖真实 Nex API；secret 不会提交。

### 影响范围

- `package.json` - 根脚本与 workspace 依赖；
- `pnpm-workspace.yaml` - workspace 包列表；
- `pnpm-lock.yaml` - 依赖锁定；
- `apps/web/` - 唯一 Web 入口和 route adapters；
- `packages/contracts/` - 共享 schema、错误码、事件和 action DTO；
- `packages/domain/` - 迁移到 contracts 契约并保留领域测试；
- `packages/db/` - SQLite migration/seed/demo reset 入口；
- `packages/agent/` - provider adapter、session 和 mock tool loop；
- `packages/ui/` - token 和 primitive 占位；
- `tests/e2e/` - Playwright 配置；
- `README.md`、`.env.example`、CI 配置。

## 测试方案

### 单元测试

- contracts：错误 envelope、SSE event、action proposal、状态枚举和 Zod strict schema；
- db：seed 数据、组合关系、保护规则、demo reset 权限边界；
- agent：mock provider 事件顺序、未配置真实 key 的诚实失败、action schema 验证；
- web：最小页面和 route shell 可渲染，不依赖真实 provider。

### 集成测试

- 三条工作线都通过 workspace 依赖导入 `@hui-xu/contracts`；
- Web 可通过 mock API 展示 Agent 未配置状态；
- 根 `pnpm test` 不依赖真实浏览器和真实 Nex API；
- 根 `pnpm typecheck` 覆盖所有包。

### 手动验证

1. `pnpm install --frozen-lockfile`；
2. `pnpm typecheck`；
3. `pnpm test`；
4. `pnpm --filter @hui-xu/web dev`；
5. 打开本地 URL，确认首页显示「会序」和 Agent 未配置提示；
6. 确认 `.env.example` 不包含真实 key。

## 未解决的问题

无。RFC-0002 只冻结工程基线和共享契约；真实领域、Agent 和 UI 细节在后续 RFC 中按 RFC-0001 的边界实现。

## 参考资料

- RFC-0001：Agent 驱动的本地会务系统总体架构；
- RFC-0001 中的「技术基线」「接口契约」「Agent API」「Action proposal 契约」；
- RFC-0001 中的「可复现运行与演示数据」。
