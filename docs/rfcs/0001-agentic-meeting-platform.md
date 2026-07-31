# RFC-0001: Agent 驱动的本地会务系统总体架构

## 摘要

本 RFC 定义一套由真实 Agent 驱动、可在本地复现运行的会议室查询与预订系统。系统以会议室、开放时段、不可预约规则、预约和组合空间为持久化事实；管理员通过自然语言配置空间与规则，成员通过自然语言查询和预约，所有 Agent 产生的变更都必须进入同一业务状态，并立即参与后续可用性计算与冲突校验。

本 RFC 是项目的 umbrella RFC 和后续开发的最高级设计契约。当前阶段只创建这一份 RFC；后续实现必须按本文定义的六个 child RFC 工作流拆分，每个 child RFC 再维护不超过六个可独立验证的子任务。三名开发者分别拥有领域与数据、Agent Runtime、产品前端三个稳定边界，在冻结的共享契约上并行开发，最后通过集成与质量门禁汇合。

产品默认工作名为 **「会序」**。首屏不是介绍页，而是可直接操作的日程工作台。视觉采用原创的高级生产力工具风格：借鉴 Anthropic 产品的信息克制、编辑感和暖色强调，以及 Apple/iOS 的清晰层级、材质反馈和精细动效，但不复制任何品牌资产、组件或页面。

## 文档定位与约束级别

### 本 RFC 负责冻结

- 产品范围、角色和核心用户旅程；
- 固定空间事实和不可被管理员破坏的系统规则；
- 领域对象、时间语义、组合空间语义和冲突不变量；
- Agent 与确定性业务能力之间的安全边界；
- Web API、Agent 事件、错误码和并发控制等跨模块契约；
- 信息架构、交互原则、视觉系统和响应式验收标准；
- 三人并行的目录所有权、child RFC 拆分和合并顺序；
- 自动化测试、真实模型 smoke、演示场景和 Definition of Done。

### 后续 child RFC 负责

- 在本文契约内细化具体模块的实现计划、文件修改和测试夹具；
- 选择满足本文约束的组件或小型工具库；
- 记录实现中发现的局部取舍。

任何 child RFC 若要改变物理空间关系、保护规则、领域不变量、公共 API、Agent 执行边界或视觉基线，必须先修订并重新接受本 RFC。不得在实现 PR 中静默改变总体设计。

## 动机

传统会议室系统通常把配置、查询和预订割裂为多套表单。自然语言界面如果只负责生成回复、填充临时表单，配置结果没有真正写入状态，那么它既不能影响后续推荐，也无法证明 Agent 与业务系统已经连通。另一方面，把所有判断交给 LLM 会造成冲突校验不稳定、权限可绕过、相同输入产生不同状态等问题。

本项目需要同时满足四个目标：

1. **Agent 是真实执行入口**：自然语言被模型理解为结构化意图，模型自主选择受控工具，工具调用真实修改或查询系统状态；不能使用关键词路由或预写答案冒充 Agent。
2. **业务规则是确定性的**：开放时段、禁用规则、组合空间和预约冲突由领域引擎统一判断，不依赖模型“记住”规则。
3. **状态是贯通的**：管理员刚配置的规则、成员刚创建或取消的预约，必须立即反映在列表、日历、平面图和下一次 Agent 查询中。
4. **产品达到可演示品质**：功能不能停留在 API 或聊天窗口；真实前端必须完整承载查询、推荐、预订、确认、冲突、取消、配置、组合空间、动态禁用、管理员调整和空间状态查看。

## 需求基线

### 角色

| 角色 | 能力 | 限制 |
| --- | --- | --- |
| 成员 `member` | 查询、查看日历与平面图、创建自己的预约、取消自己的预约 | 不能修改空间与规则，不能改动或取消他人预约，不能执行强制调整 |
| 管理员 `admin` | 拥有成员能力；新增/修改房间；维护容量、设备、开放时间与动态禁用；调整或取消任意预约 | 不能删除或绕过本文定义的保护规则；强制操作仍不得破坏资源互斥不变量 |

首版是本地演示系统，不实现密码、SSO 或组织目录。界面提供明确的管理员/成员演示身份切换；后端根据受控 session 中的 actor 再次校验权限，不能相信请求体自行声明的角色。

### 初始空间清单

验收描述中的“502”已经确认是“505”的笔误；系统不创建 502。为支持明确给出的 504 维修场景，初始空间如下：

| 空间 | 类型 | 初始容量 | 初始设备 | 位置与关系 |
| --- | --- | ---: | --- | --- |
| 活动室 | 多功能空间 | 30 | 投影、音响、白板 | 公共区域；每日午餐时段作为餐厅 |
| 会议室一 | 标准会议室 | 10 | 电视、视频会议、白板 | 与会议室二相邻，可组合 |
| 会议室二 | 标准会议室 | 10 | 电视、视频会议、白板 | 与会议室一相邻，可组合 |
| 503 | 小会议室 | 4 | 电视、白板 | 5F 小会议室区 |
| 504 | 小会议室 | 4 | 白板 | 5F 小会议室区 |
| 505 | 小会议室 | 4 | 电视 | 5F 小会议室区；每周二全天不可用 |
| 506 | 小会议室 | 6 | 电视、视频会议 | 5F 小会议室区 |

容量、设备和位置是可由管理员修改的初始产品数据。空间关系和以下保护规则不可通过普通管理操作改变。

### 保护规则

1. 活动室每天 11:30 至 13:30 用于午餐，不允许会议预约。
2. 505 每周二在其开放日范围内全天不可预约。
3. 会议室一与会议室二只能作为两个独立物理资源，或共同组成虚拟组合空间“会议室一 + 会议室二”；不得与其他空间建立组合关系。
4. 任一时刻，同一物理资源最多被一个有效预约占用。
5. 组合预约必须同时锁定会议室一和会议室二；任一成员空间被占用时组合空间不可用，组合空间被占用时两个成员空间均不可单独预约。

保护规则可以在管理员界面中查看并解释来源，但不能被编辑、删除或通过强制调整绕过。若比赛方后续明确修订固定规则，需要先修订本 RFC 和 seed 版本。

### 功能范围

本 RFC 将基础功能和全部挑战功能都纳入首版：

- 管理员自然语言新增或修改房间、容量、设备、开放时段和动态禁用规则；
- 房间列表与详情展示名称、位置、容量、设备、当前状态和下一可用时段；
- 日、周和指定时段的占用视图；
- 成员自然语言查询候选房间并创建预约；
- 同一物理空间及组合空间的重叠冲突校验；
- 成员取消自己的预约并立即释放时段；
- 会议室一和会议室二组合预约；
- 维护、活动、午餐等临时或周期禁用；
- 管理员修改、取消和显式强制调整已有预约；
- 预约冲突时加入候补，空位释放后按公平顺序生成限时 offer 并转为正式预约；
- 管理员配置最早提前预订、每日可预订范围和单次时长上限；
- 可选签到窗口与未签到自动释放，并把释放的资源联动给候补队列；
- 对特殊会议室启用预约审批，审批通过后才创建正式预约；
- 可交互平面图展示空间位置与实时状态；
- 管理操作、Agent 工具调用和预约状态变化的审计记录；
- 一键重置演示数据，保证现场可重复演示。

### 非目标

- 不接入真实企业身份、门禁、企业日历、通知、支付或生产会议室系统；
- 不做多组织、多租户和细粒度 RBAC；
- 不做周期性会议预约；候补仅支持精确空间和精确时段，不做跨多个时段的智能竞价；
- 不接真实消息推送、二维码、签到板或会议室硬件；签到、审批和候补通知均在本地 Web 内完成；
- 不做原生 iOS/Android 应用；
- 不要求公网部署或多实例数据库一致性；
- 平面图是清晰标注的产品示意图，不宣称还原真实建筑 CAD；
- 不用 LLM 替代领域引擎，不让模型直接生成 SQL 或直接写数据库。

## 设计原则

1. **Agent 理解，领域执行**：模型负责理解语言、补齐意图、选择工具和解释结果；确定性服务负责权限、校验、事务和写入。
2. **一次写入，多视图同源**：聊天、表单、日历、列表和平面图只读写同一 SQLite 状态，不维护互相独立的前端副本。
3. **先预览，再提交**：所有自然语言写操作先形成可读的结构化变更预览；用户确认后才提交。确认时重新校验，避免预览后状态变化造成竞态。
4. **绝不制造双重占用**：管理员强制能力可以取消冲突预约或覆盖非保护禁用，但不能让两个有效预约同时占用同一物理空间。
5. **可解释但不泄漏内部思维**：界面展示识别出的日期、时段、房间、规则、工具结果和冲突原因，不展示模型隐藏推理或冗长技术日志。
6. **降级必须诚实**：模型不可用时，明确显示 Agent 不可用；手动界面仍能使用，但不得用关键词匹配伪造 Agent 成功。
7. **高级感来自秩序**：通过信息层级、留白、排版、动效和状态反馈建立品质，不使用装饰性渐变、漂浮光球、过度玻璃化或卡片套卡片。

## 总体架构

### 技术基线

| 层 | 选择 | 约束理由 |
| --- | --- | --- |
| 包管理与工程 | `pnpm` workspace、TypeScript strict | 单语言共享 schema，适合三人并行和本地复现 |
| Web | Next.js App Router、React | 单个本地 Web 入口同时承载页面和服务端 API，减少部署拓扑 |
| 样式与交互 | Tailwind CSS、Radix Primitives、Lucide、Motion | 保留无障碍 primitive，同时允许自定义高级视觉而不是套用默认模板 |
| 数据 | SQLite、Drizzle ORM、迁移文件 | 零外部服务、本地持久化、可测试、可一键重置 |
| 校验与契约 | Zod、生成的 TypeScript 类型 | API、Agent 工具和领域输入复用同一 schema |
| 日期 | Temporal polyfill 或 date-fns + 显式时区工具 | 所有自然语言相对日期统一锚定 `Asia/Shanghai` |
| Agent | 服务端 tool-calling loop；OpenAI-compatible client | 使用真实 LLM 规划与工具调用，同时把业务写入留在受控服务端 |
| 模型 | `nex-agi/Nex-N2-Pro` | 比赛硬约束；不得在默认演示路径静默切换模型 |
| 测试 | Vitest、Testing Library、Playwright | 覆盖领域、契约、交互、视觉和真实浏览器链路 |

具体依赖版本在 child RFC-0002 中按创建时的稳定版本锁定，并提交 lockfile。任何替换框架、增加第二套后端或增加第二个前端入口的方案都需要先修订本文。

### 逻辑组件

```mermaid
flowchart LR
    User["管理员 / 成员"] --> Web["会序 Web 工作台"]

    subgraph NextApp["本地 Next.js 应用"]
        UI["房间 / 日历 / 平面图 / Agent 面板"]
        API["HTTP + Streaming API"]
        App["Application Services"]
        Agent["Agent Orchestrator"]
        Tools["Allowlisted Agent Tools"]
        Domain["Availability + Booking Domain Engine"]
        Audit["Audit Service"]
    end

    Web --> UI
    UI --> API
    API --> App
    API --> Agent
    Agent -->|"typed tool call"| Tools
    Tools --> App
    App --> Domain
    App --> Audit
    Domain --> DB[("SQLite")]
    Audit --> DB
    Agent -->|"server-side only"| Nex["Nex-N2-Pro API"]
    UI <-->|"SSE events + state refresh"| API
```

### 单一写路径

所有状态变更，无论来源是表单、列表按钮、日历交互还是 Agent 工具，都必须调用 Application Services。UI 不得直接操作数据库；Agent Orchestrator 不得直接操作数据库；API route 不得各自复制冲突算法。

```text
UI command or Agent tool
  -> authorization
  -> schema validation
  -> domain command
  -> immediate SQLite transaction
  -> conflict/rule recheck
  -> state write + audit event
  -> committed domain result
  -> API/Agent response
  -> affected queries invalidated and refetched
```

### 建议目录边界与所有权

| 目录 | 主要职责 | 默认负责人 |
| --- | --- | --- |
| `apps/web/src/app` | Next.js 页面、route 组、API 适配层 | 页面由开发者 B；业务 route 由 A；Agent route 由 C |
| `packages/contracts` | Zod DTO、错误码、事件、工具 schema | T1 后冻结；变更需三方评审 |
| `packages/domain` | 房间、规则、可用性、预约、组合空间、权限 | 开发者 A |
| `packages/db` | Drizzle schema、迁移、seed、transaction repository | 开发者 A |
| `packages/agent` | Provider adapter、会话、tool loop、prompt、action proposal | 开发者 C |
| `packages/ui` | token、primitive、业务组件、响应式 layout | 开发者 B |
| `tests/e2e` | Playwright 业务与视觉验收 | 按场景分文件；T6 统一收口 |
| `docs/rfcs` | 本 RFC 和后续 child RFC | 对应工作流负责人 |

禁止跨所有权目录进行“顺手重构”。共享契约需要变更时，由提出者先更新对应 child RFC，再由三人一次性评审 contract diff。

## 领域设计

### 时间语义

- 业务时区固定为 IANA `Asia/Shanghai`。
- 数据库存储可比较的 UTC instant，同时保存业务时区；API 使用带 offset 的 ISO 8601。
- 界面展示、相对日期解析、周几规则和按日查询全部以 `Asia/Shanghai` 计算。
- 默认开放时间为每天 08:00–22:00，管理员可以按房间和星期修改；保护规则优先于开放时间。
- 预约支持分钟精度。日历可视化默认吸附到 30 分钟，但 Agent 和 API 不把 30 分钟作为数据限制。
- 时段统一使用左闭右开区间 `[start, end)`。`10:00–11:00` 与 `11:00–12:00` 不冲突。
- `end` 必须严格晚于 `start`；首版单次预约最长 12 小时且不能跨业务日。
- “中午”默认解析为 12:00–13:00；该时段落在活动室 11:30–13:30 的保护规则内，因此会被真实拒绝。
- “下周二”“本周五”等相对日期基于请求进入服务端时的当前日期解析；Agent 预览必须展示绝对日期，防止用户误确认。

### 核心实体

| 实体 | 关键字段 | 语义 |
| --- | --- | --- |
| `Actor` | `id`, `displayName`, `role` | 当前演示身份；角色由 session 决定 |
| `Room` | `id`, `name`, `kind`, `location`, `capacity`, `equipment[]`, `active`, `version` | 可独立锁定的物理空间 |
| `RoomBundle` | `id`, `name`, `memberRoomIds[]`, `capacityPolicy`, `equipmentPolicy`, `active` | 虚拟组合空间，不是额外物理资源 |
| `OpeningSchedule` | `id`, `roomId`, `weekday`, `startLocal`, `endLocal`, `version` | 房间每周开放窗口 |
| `AvailabilityRule` | `id`, `roomId`, `kind`, `effect`, `schedule`, `protected`, `correlationKey`, `version` | 固定或动态不可预约规则 |
| `BookingPolicy` | `id`, `roomId`, `advanceWindow`, `maxDurationMinutes`, `approval`, `checkIn`, `version` | 预订时间限制、审批和签到策略 |
| `Booking` | `id`, `title`, `purpose`, `organizerId`, `attendeeCount`, `startAt`, `endAt`, `status`, `version` | 预约本体与生命周期 |
| `BookingResource` | `bookingId`, `roomId` | 预约实际锁定的物理房间集合 |
| `BookingApplication` | `id`, `requesterId`, `targetId`, `interval`, `payload`, `status`, `reviewedBy`, `version` | 对需审批空间的预约申请；待审批时不锁资源 |
| `WaitlistEntry` | `id`, `actorId`, `targetId`, `startAt`, `endAt`, `status`, `createdAt`, `version` | 针对精确空间与时段的候补位置 |
| `WaitlistOffer` | `id`, `entryId`, `expiresAt`, `status`, `resourceIds[]`, `version` | 轮到候补成员时产生的限时资源 hold |
| `CheckInEvent` | `id`, `bookingId`, `actorId`, `method`, `createdAt` | 本地签到事实，首版 method 为 `web` 或 `agent` |
| `AgentSession` | `id`, `actorId`, `status`, `createdAt`, `lastActiveAt` | 连续自然语言上下文边界 |
| `AgentAction` | `id`, `sessionId`, `kind`, `payload`, `status`, `expiresAt`, `idempotencyKey`, `version` | 待确认或已执行的结构化动作 |
| `AuditEvent` | `id`, `actorId`, `source`, `action`, `entityType`, `entityId`, `before`, `after`, `createdAt` | 追加写审计事实 |

设备首版使用规范化字符串枚举并允许受控自定义值，不拆独立库存表。位置和图形几何属于房间展示属性。所有可编辑实体使用整数 `version` 做乐观并发控制。

### 房间与组合空间

会议室一和会议室二都是物理 `Room`；“会议室一 + 会议室二”是 `RoomBundle`。组合空间的派生属性为：

- 容量：成员房间容量之和；
- 设备：成员房间设备并集，界面标明设备来自哪个区域；
- 开放时段：成员房间开放窗口的交集；
- 可用状态：所有成员在完整请求时段内都可用时才可用；
- 预约写入：创建一个 `Booking`，并在 `BookingResource` 中同时写入两个物理房间；
- 取消写入：取消一个 `Booking`，事务结束后同时释放两个物理房间；
- 可视化：日历在两个成员泳道显示同一个带“已合并”标记的预约，详情只保留一个 booking ID。

系统不能把组合空间建模成与成员无关的第三个可预约资源，否则会产生组合与单间重叠。所有冲突计算最终都归约到物理 `roomId` 集合。

### 开放与禁用规则

规则按优先级从高到低计算：

1. 保护规则；
2. 有效动态禁用规则；
3. 房间开放窗口；
4. 有效预约占用；
5. 组合空间成员交集。

`AvailabilityRule.kind` 首版限定为：

- `protected_lunch`：活动室午餐；
- `protected_weekly_closure`：505 每周二关闭；
- `maintenance`：维护；
- `event`：内部活动；
- `temporary_closure`：其他临时禁用；
- `custom`：管理员自定义说明。

动态规则可以是单次绝对时段、某日全天、或按星期重复的本地时段。规则必须有明确目标房间、原因、有效范围和来源。重叠规则可以共存；可用性返回所有命中的阻断原因，而不是只返回第一条。

### 连续纠错与稳定规则 ID

“这周三 504 临时维修，全天不能预约。刚才说错了，只停用下午。”必须更新同一条规则，而不是新增第二条：

1. 第一次消息由 Agent 提议 `create_availability_rule`，确认后创建规则并返回稳定 `ruleId`；
2. 工具结果写入当前 `AgentSession` 的近期实体引用，关联 `correlationKey`；
3. 第二次消息中的“刚才”“那条维修规则”等指代由模型基于会话历史解析；
4. Agent 必须先调用读取工具确认当前规则，再提议 `update_availability_rule(ruleId, patch, expectedVersion)`；
5. 确认后原行保留相同 `id`，`version` 增加，时间从全天变为 13:00–18:00；
6. `AuditEvent` 分别记录创建和修改，日历只显示修改后的有效规则。

若会话中有多条可能指代的规则，Agent 必须澄清，不能猜测或批量修改。

### 飞书会议室能力调研与取舍

2026-07-31 查阅飞书公开帮助中心后，会议室管理能力还包括层级与设施、可预订时间限制、签到/二维码签到、级联、可预订范围、预订表单、审批、禁用、抢占、现场服务和设备告警等。本文不照搬整套产品，而是按“能提高空间利用率、能强化 Agent 配置价值、能在纯本地 Web 中完整验证”三个标准选择以下三项：

| 精选能力 | 飞书公开能力摘要 | 本项目采用方式 | 价值判断 |
| --- | --- | --- | --- |
| 预订时间策略 | 管理员可设置每日可预订时间、单次时长上限和最早可提前预订时间 | 作为 `BookingPolicy` 进入领域校验，支持 Agent 配置和明确错误解释 | 高频、确定性强，直接减少过长或过早占用 |
| 签到窗口 | 管理员可按会议室启用签到，并设置签到开始和结束时间 | 增加 Web/Agent 签到；在官方能力基础上扩展“超时自动释放 + 候补递补” | 把预约、实际使用和资源回收连成闭环，演示效果强 |
| 特殊空间审批 | 特殊会议室可要求审批；通过后才预订成功；重叠申请只能有一个通过 | 本地管理员审批箱；待审批不锁资源，批准时原子重检冲突 | 对活动室、大会议室等稀缺资源有明确治理价值 |

没有再次选择“会议室级联、禁用、抢占”，因为本文的组合空间、动态禁用和管理员强制调整已经覆盖并强化了这些价值。设备告警和现场服务依赖真实硬件/外部履约，不适合本地比赛边界。预订表单的必填信息已经由结构化 action proposal 覆盖。

### 预订时间策略

`BookingPolicy` 与开放时段分离：开放时段描述空间何时可用，预订策略描述用户何时、能预订多久。每个物理房间可配置以下字段，组合空间取所有成员中最严格的结果：

- `maxAdvanceDays`：最多提前多少天预订，默认 90 天；
- `bookingReleaseTime`：远期日期在当天何时开放预订，默认 00:00；
- `maxDurationMinutes`：单次最大时长，默认 720 分钟；
- `minimumNoticeMinutes`：最少提前量，默认 0；
- `approvalRequired` 与 `approverIds[]`；
- `checkInRequired`、`checkInOpensBeforeMinutes`、`checkInClosesAfterMinutes`。

策略校验发生在 availability 查询、proposal 预检和确认事务三个位置。Agent 与 UI 必须返回具体限制和最接近的合法修改方式。管理员可以修改普通策略，但不能借此弱化保护规则。已有预约不会因策略后来收紧而自动取消；其详情显示“按旧策略保留”，之后的时间/房间修改按新策略重新校验。

### 特殊会议室审批

对 `approvalRequired=true` 的目标创建预约时，不直接生成 `Booking`，而是生成 `BookingApplication(status=pending)`：

1. 申请前仍执行保护规则、开放时段和基本冲突预检，明显不可行的请求不进入审批；
2. pending application 不锁定房间，页面必须明确“申请中，不代表预订成功”；
3. 任一配置审批人可以批准或拒绝；首版本地角色模型中管理员承担审批人；
4. 批准发生在事务中，重新校验策略、规则、有效预约和 hold；通过后创建正式 `Booking`；
5. 同一目标时段的某个申请获批后，其他已不可能满足的重叠申请自动转为 `rejected_conflict`；
6. 申请人可以在待审批阶段撤回；拒绝或撤回不产生预约、不触发候补；
7. 管理员不能用审批绕过保护规则，审批结果和理由进入 audit。

审批与候补是不同机制：审批解决“是否允许使用特殊空间”，候补解决“已被预约时谁先获得释放机会”。只有正式预约冲突才提供加入候补；pending application 不占用空间，也不自动创建候补。

### 签到与未签到释放

管理员可以按房间启用签到，默认窗口为开始前 15 分钟至开始后 10 分钟。组合空间取任一成员要求签到即要求签到，并采用最严格的关闭时间。

- 组织者可在 Web 预约详情或通过 Agent 执行签到；首版不要求所有参会者签到；
- 签到成功写入一个幂等 `CheckInEvent`，预约进入 `checked_in`；
- 到签到截止时间仍未签到的预约进入 `no_show_released`，释放全部物理资源并触发候补调度；
- 本地单进程每 30 秒执行轻量 sweep；应用启动、可用性查询、预约写入和候补读取前也执行惰性 sweep，保证进程休眠/重启后状态最终正确；
- 自动释放必须记录原因，并在“我的预约”中保留历史；
- 会议开始后才启用候补 offer 时，候补条目的原始完整时段已经过去，因此不再递补。首版只在释放发生于预约开始前时生成 offer；否则把房间公开为当前可用。

飞书公开资料确认的是“可启用签到并配置开始/结束窗口”；“未签到自动释放并联动候补”是本项目为提升资源利用率作出的产品扩展，不能表述成对飞书现状的逐字复刻。

### 预约候补与限时 offer

首版候补坚持可解释和可实现的窄语义：成员只能针对一个明确的物理房间或组合空间，以及一个精确 `[start, end)` 时段排队。Agent 可以先推荐替代房间；用户仍坚持原目标时，才提议加入候补。

#### 加入条件

- 当前失败原因必须包含有效预约或有效候补 hold 冲突；
- 命中保护规则、开放时间、预订策略或动态禁用时不能加入候补；
- 同一 actor、target、interval 只能有一个 active entry；
- 目标若为组合空间，候补等待的是完整 bundle，不拆成两个独立队列；
- 队列顺序按 `createdAt`，再按稳定 ID 排序，管理员不能暗中插队。

#### 递补流程

1. 预约取消、移动、管理员调整、未签到释放或 hold 过期后，在同一业务命令收尾阶段检查受影响资源；
2. 对仍然满足所有规则的第一名创建 `WaitlistOffer`，默认 5 分钟过期；
3. offer 作为临时 hold 参与可用性和冲突判断，防止公开请求抢走资源；
4. 候补成员在“我的候补”、顶栏收件箱和 Agent session 中看到倒计时，可接受或放弃；
5. 接受时原子重检并把 offer 转为正式 booking，entry 进入 `promoted`；
6. 放弃或过期后释放 hold，并立即尝试下一名；
7. 如果候补条目在轮到时已不满足更新后的策略/规则，标记 `skipped_invalid`，说明原因并继续下一名。

所有可能创建新预约的命令在执行前先处理到期 hold 和待递补队列。因此即使本地定时器暂停，也不能让后来的直接预约绕过已经排队的成员。首版通知仅为应用内 badge、toast 和列表状态；不依赖短信、邮件或飞书消息。

### 可用性计算

输入至少包含 `startAt`、`endAt`，可选 `roomIds`、`roomKinds`、`minimumCapacity`、`requiredEquipment` 和 `includeBundles`。引擎对每个候选空间返回：

- `available`；
- 解析后的绝对时段；
- 派生容量和设备；
- 不可用原因列表；
- 冲突预约的最小公开信息；
- 命中的规则；
- 命中的预订策略、是否需要审批和是否允许加入候补；
- 当前 active hold 或候补队列摘要；
- 可选的最近替代时段或替代房间。

逻辑条件如下：

```text
available(candidate, interval) =
  candidate is active
  AND every physical member is open for the whole interval
  AND booking policy allows the actor and interval
  AND no protected/dynamic blocking rule overlaps any physical member
  AND no active booking locks any physical member in an overlapping interval
  AND no active waitlist offer holds any physical member in an overlapping interval
```

重叠判定统一为 `existing.start < requested.end AND requested.start < existing.end`。`requiresApproval` 是可预订候选的附加流程标记，不等于不可用；用户提交后进入申请而非立即预约。查询结果的顺序由确定性评分器产生：满足硬条件后，优先容量浪费更小、设备更匹配、位置更近、组合成本更低的空间；LLM 可以解释排序，但不能改变硬过滤结果。

### 预约状态机

```mermaid
stateDiagram-v2
    [*] --> confirmed: create succeeds
    confirmed --> updated: member/admin valid update
    updated --> updated: later valid update
    confirmed --> checked_in: valid check-in
    updated --> checked_in: valid check-in
    confirmed --> no_show_released: check-in deadline passes
    updated --> no_show_released: check-in deadline passes
    confirmed --> cancelled: authorized cancellation
    updated --> cancelled: authorized cancellation
    confirmed --> displaced: admin force-adjust cancels/replaces
    updated --> displaced: admin force-adjust cancels/replaces
    checked_in --> completed: end time passes
    confirmed --> completed: end time passes, check-in not required
    updated --> completed: end time passes, check-in not required
    cancelled --> [*]
    displaced --> [*]
    no_show_released --> [*]
    completed --> [*]
```

- `confirmed`、`updated` 和 `checked_in` 都占用资源；`cancelled`、`displaced`、`no_show_released` 和 `completed` 不再阻挡未来时段。
- 取消是状态迁移，不物理删除记录。
- 普通成员只能修改或取消自己的预约。
- 所有创建和时间/资源修改都在单个 `BEGIN IMMEDIATE` 等价事务中重新执行冲突检查。
- 两个并发请求竞争同一空间时，最多一个成功；失败者获得结构化 `BOOKING_CONFLICT`。
- 写接口要求 `Idempotency-Key`；重复确认同一个 Agent action 只能产生一次业务写入。
- 预约取消、移动、强制替换和未签到释放都必须在事务提交前运行候补晋级决策；offer 的创建与资源释放对其他写请求呈现为一个原子结果。

### 管理员调整与强制语义

管理员操作分为三类：

1. **普通修改**：与成员创建预约使用相同规则，冲突则失败。
2. **取消**：取消任意预约并释放资源，必须记录原因。
3. **强制调整**：先展示影响预览，再执行原子计划；计划可以移动目标预约、取消明确列出的受影响预约，或覆盖非保护动态禁用。

强制调整不能：

- 绕过活动室午餐或 505 周二保护规则；
- 在提交后保留两个互相重叠的有效预约；
- 隐式取消未出现在确认预览中的预约；
- 跳过审计原因和管理员二次确认。

若目标时段与已有预约冲突，管理员必须选择“换房/换时段”或“取消列出的冲突预约后执行”。事务要么完整成功，要么完全不改变状态。

## Agent 设计

### Runtime 边界

Agent Runtime 位于 Next.js 服务端进程中，通过 OpenAI-compatible API 调用 `nex-agi/Nex-N2-Pro`。API key、base URL 和模型配置只存在于服务端环境变量。前端只与本地 `/api/agent/**` 交互。

Agent 不是一个关键词分类器。每次消息进入包含以下环节的受限 tool-calling loop：

1. 加载 actor、时区、当前时间、会话摘要和近期实体引用；
2. 将用户原始消息交给模型；
3. 模型调用一个或多个只读工具获取真实状态；
4. 模型决定回答、澄清，或生成一个结构化 mutation proposal；
5. 写操作在 UI 中展示预览，由用户确认；
6. 确认请求不再依赖模型，直接把已校验 action 交给 Application Service；
7. 返回执行结果并刷新受影响状态。

如果模型端原生支持 tool calling，使用 provider 的结构化调用；若只支持 JSON schema 输出，Provider Adapter 必须进行严格 schema 验证和有限次修复，但仍由模型完成意图理解，不能降级为关键词匹配。

### Agent 能力集合

#### 只读工具

| 工具 | 主要输入 | 输出 |
| --- | --- | --- |
| `list_rooms` | 类型、容量、设备、状态过滤 | 房间与组合空间摘要 |
| `get_room` | room/bundle ID | 详情、开放时间、规则、近期占用 |
| `search_availability` | 绝对时段、容量、设备、类型 | 可用候选、拒绝原因、替代项 |
| `list_bookings` | actor、日期范围、room filter | 权限裁剪后的预约列表 |
| `get_booking` | booking ID | 预约详情与允许动作 |
| `list_rules` | room、日期范围、kind | 当前有效规则与版本 |
| `get_booking_policy` | room/bundle ID | 提前量、时长、审批与签到策略 |
| `list_waitlist_entries` | actor、target、日期范围 | 候补位置、offer 和倒计时 |
| `list_booking_applications` | actor/admin、状态 | 权限裁剪后的审批申请 |

#### 写入提议工具

| 工具 | 角色 | 结果 |
| --- | --- | --- |
| `propose_create_booking` | member/admin | 待确认预约 action；包含资源锁和预检结果 |
| `propose_update_booking` | owner/admin | 待确认修改 action |
| `propose_cancel_booking` | owner/admin | 待确认取消 action |
| `propose_join_waitlist` | member/admin | 针对精确空间/时段的待确认候补 action |
| `propose_cancel_waitlist` | owner/admin | 离开队列或放弃 offer |
| `propose_accept_waitlist_offer` | owner | 把 active offer 转成预约 |
| `propose_check_in` | organizer/admin | 在有效窗口内登记签到 |
| `propose_review_application` | admin | 批准或拒绝特殊空间申请 |
| `propose_upsert_room` | admin | 待确认房间新增/修改 action |
| `propose_upsert_schedule` | admin | 待确认开放时段 action |
| `propose_upsert_booking_policy` | admin | 待确认提前量、时长、审批和签到策略 |
| `propose_create_rule` | admin | 待确认动态禁用 action |
| `propose_update_rule` | admin | 针对稳定 rule ID 的待确认修改 action |
| `propose_admin_adjustment` | admin | 带影响清单和原因的待确认原子计划 |

模型拿不到“直接写入数据库”的工具。`propose_*` 只创建有过期时间的 `AgentAction`；`confirm_action` 是普通服务端命令，不作为可被模型自行调用的工具，避免模型绕过人类确认。

### 意图理解与澄清

Agent 必须能从自然语言提取或推断：

- 房间名称、房间类型或组合空间；
- 绝对/相对日期；
- 开始时间、结束时间或时长；
- 会议标题、用途、人数和设备需求；
- 用户是在接受替代项、坚持原空间候补、签到，还是提交/处理审批；
- 配置操作的目标字段和期望值；
- “刚才那条”“改成下午”等会话内引用。

以下情况必须澄清：

- 日期或时间存在两个同等合理解释；
- 预约没有结束时间且无法从表达中得到时长；
- 指代可能匹配多个实体；
- 用户要求的强制调整没有明确处理冲突预约的方法；
- “排队”“有空告诉我”等表达没有明确到唯一空间和精确时段；
- 审批请求缺少可判断用途的会议说明；
- 管理员自然语言修改可能触及保护规则。

Agent 预览必须展示绝对日期、星期、时区、资源、人数、设备、标题、影响规则以及需要取消或覆盖的对象。禁止只回复“已经帮你处理好了”而不提供结构化结果。

### 会话与上下文

- 一个浏览器身份可以创建多个 Agent session；页面刷新后可恢复最近 session。
- 服务端保存用户消息、归一化工具调用、工具结果摘要、action 和实体引用。
- 不持久化或展示模型隐藏思维链；只保存完成业务与审计所需的可解释事件。
- 默认最多 8 次模型/工具往返；超限后以 `AGENT_STEP_LIMIT` 结束，不继续循环。
- action 默认 10 分钟过期；过期、版本变化或状态冲突都要求重新规划。
- 同一 session 内的连续纠错依赖稳定实体引用；跨 session 的“刚才”不得猜测。

### Agent 安全边界

- system prompt 中明确工具权限和保护规则，但真正权限仍在服务端执行层；
- 工具输入全部经过 Zod 严格模式校验，拒绝未知字段；
- 服务器端按 actor 和 action 类型授权，模型无法自行提升为管理员；
- 用户输入和房间/会议文本都按不可信数据处理，不能修改 tool policy；
- 日志不记录 API key、Authorization header 或完整 provider 原始响应；
- 面向用户的错误不包含 stack、SQL 或内部 prompt；
- provider 超时、限流、schema 失败分别映射为稳定错误码并支持重新发送；
- Agent 不可用时保留正常的列表、日历、手动预约和取消业务能力。

## 接口契约

### 通用约定

- API 前缀为 `/api/v1`；Agent 流式接口位于 `/api/v1/agent`。
- JSON 字段使用 `camelCase`；ID 使用不可预测的 UUID/ULID 字符串。
- 所有时间为带 offset 的 ISO 8601；响应同时提供 `timezone: "Asia/Shanghai"`。
- 所有写请求携带 `Idempotency-Key`；更新请求携带 `expectedVersion`。
- 成功响应包含 `data` 和 `meta.requestId`；错误响应包含 `error.code`、`message`、`details`、`requestId`。
- 业务错误使用适合的 HTTP status，同时前端只依赖稳定错误码决定交互。

### 业务 API

| Method | Path | 用途 |
| --- | --- | --- |
| `GET` | `/api/v1/rooms` | 房间/组合空间列表和当前状态 |
| `GET` | `/api/v1/rooms/:id` | 房间详情、开放窗口、规则和近期占用 |
| `POST` | `/api/v1/rooms` | 管理员新增房间 |
| `PATCH` | `/api/v1/rooms/:id` | 管理员修改可编辑属性 |
| `GET` | `/api/v1/availability` | 查询时段可用性和替代项 |
| `GET` | `/api/v1/bookings` | 按日期、房间、actor 查询预约 |
| `POST` | `/api/v1/bookings` | 创建预约 |
| `PATCH` | `/api/v1/bookings/:id` | 修改预约 |
| `POST` | `/api/v1/bookings/:id/cancel` | 取消预约 |
| `POST` | `/api/v1/bookings/:id/check-in` | 在有效窗口内签到 |
| `POST` | `/api/v1/bookings/:id/admin-adjust` | 管理员原子调整 |
| `GET/POST` | `/api/v1/booking-applications` | 查询或提交特殊空间预约申请 |
| `POST` | `/api/v1/booking-applications/:id/review` | 管理员批准或拒绝申请 |
| `GET/POST` | `/api/v1/waitlist` | 查询或加入候补 |
| `POST` | `/api/v1/waitlist/:id/cancel` | 离开候补或放弃 offer |
| `POST` | `/api/v1/waitlist/:id/accept` | 接受 active offer 并转为预约 |
| `GET` | `/api/v1/rules` | 查询规则 |
| `POST` | `/api/v1/rules` | 创建动态规则 |
| `PATCH` | `/api/v1/rules/:id` | 更新动态规则 |
| `DELETE` | `/api/v1/rules/:id` | 软删除动态规则 |
| `GET/PATCH` | `/api/v1/booking-policies/:roomId` | 查询或更新预订、审批、签到策略 |
| `GET` | `/api/v1/audit-events` | 管理员查看审计时间线 |
| `POST` | `/api/v1/demo/reset` | 本地开发环境重置 seed，生产模式关闭 |

### Agent API

| Method | Path | 用途 |
| --- | --- | --- |
| `POST` | `/api/v1/agent/sessions` | 为当前 actor 创建会话 |
| `GET` | `/api/v1/agent/sessions/:id` | 恢复会话和 action 状态 |
| `POST` | `/api/v1/agent/sessions/:id/messages` | 发送自然语言并返回 SSE stream |
| `POST` | `/api/v1/agent/actions/:id/confirm` | 确认并原子执行 proposal |
| `POST` | `/api/v1/agent/actions/:id/reject` | 拒绝 proposal，不写业务状态 |

`messages` 使用 POST response streaming，`Content-Type: text/event-stream`。统一事件类型如下：

| 事件 | 必要字段 | UI 语义 |
| --- | --- | --- |
| `run.started` | `runId`, `sessionId`, `createdAt` | 进入运行态 |
| `assistant.delta` | `text` | 渐进展示简短回复 |
| `tool.started` | `toolName`, `label` | 展示可理解的状态，不暴露原始参数 |
| `tool.completed` | `toolName`, `summary` | 展示查询数量或目标实体 |
| `clarification.required` | `question`, `missingFields[]` | 等待用户补充 |
| `action.proposed` | `action` | 渲染确认面板 |
| `action.executed` | `result`, `affectedEntities[]` | 成功反馈并刷新视图 |
| `run.failed` | `error` | 可恢复错误和重试入口 |
| `run.completed` | `runId` | 结束 streaming 状态 |

SSE 断开不撤销已经提交的事务。前端重连后通过 session API 读取 action 和最终业务状态，不依赖只存在内存中的 stream 事件。

### Action proposal 契约

每个 proposal 至少包含：

| 字段 | 说明 |
| --- | --- |
| `id`, `kind`, `status` | 稳定 action 标识、类型和 `pending/confirmed/rejected/expired/failed` |
| `summary` | 用户可读的一句话摘要 |
| `resolvedInput` | 绝对日期、时段、资源、人数、设备和业务字段 |
| `effects[]` | 将新增/修改/取消的实体 |
| `warnings[]` | 非阻断风险和信息缺口 |
| `blockingIssues[]` | 当前不能确认的规则或冲突 |
| `expectedVersions` | 预览时读取的实体版本 |
| `expiresAt` | action 过期时间 |

确认接口必须重新读取状态和验证 `expectedVersions`。若已经变化，返回 `STALE_ACTION`，Agent 或用户需要基于新状态重新规划。

### 稳定错误码

| 错误码 | 场景 | UI 行为 |
| --- | --- | --- |
| `VALIDATION_ERROR` | 字段或时间区间非法 | 在对应内容附近标记问题 |
| `FORBIDDEN` | 角色无权限 | 保留上下文并说明允许动作 |
| `ROOM_NOT_FOUND` | 房间不存在或已停用 | 建议重新查询 |
| `OUTSIDE_OPEN_HOURS` | 不在完整开放窗口 | 展示开放时间和替代时段 |
| `PROTECTED_RULE_BLOCKED` | 命中午餐或 505 周二 | 展示固定规则，禁止强制继续 |
| `DYNAMIC_RULE_BLOCKED` | 命中维护/活动等动态规则 | 展示原因；管理员可进入明确覆盖流程 |
| `BOOKING_POLICY_BLOCKED` | 超出提前量、每日范围或最长时长 | 展示限制和合法修正 |
| `BOOKING_CONFLICT` | 物理资源重叠 | 高亮冲突时段并展示替代房间/时间 |
| `BUNDLE_MEMBER_UNAVAILABLE` | 组合空间成员不可用 | 标明具体成员和原因 |
| `APPROVAL_REQUIRED` | 特殊空间需审批 | 创建申请并明确尚未预订成功 |
| `APPLICATION_CONFLICT` | 审批时目标已被占用 | 拒绝申请并给出替代方案 |
| `WAITLIST_NOT_ELIGIBLE` | 当前阻断原因不允许候补 | 说明只有预约/hold 冲突可排队 |
| `WAITLIST_PRIORITY` | 已有候补优先权 | 展示队列/offer 状态，禁止后来请求插队 |
| `WAITLIST_OFFER_EXPIRED` | 候补 offer 已过期 | 刷新队列状态和下一步 |
| `CHECK_IN_WINDOW_CLOSED` | 当前不在签到窗口 | 展示窗口或释放结果 |
| `STALE_VERSION` | 实体已被其他操作修改 | 刷新并要求重试 |
| `STALE_ACTION` | proposal 预览已失效 | 回到重新规划状态 |
| `AGENT_UNAVAILABLE` | Provider 无法调用 | 保留输入，允许重试或手动操作 |
| `AGENT_SCHEMA_ERROR` | 模型输出无法通过 schema | 不执行任何写入，允许重新生成 |
| `AGENT_STEP_LIMIT` | 工具循环超限 | 中止 run 并建议缩小请求 |

## 产品与交互设计

### 产品信息架构

应用首屏直接进入真实工作台，不设置营销 landing page。桌面端采用稳定三域结构：

1. 左侧窄导航：`工作台`、`日程`、`空间`、`规则`、`审计`；成员隐藏无权入口。
2. 中央主工作区：当前日期、视图切换、房间状态、时间轴或平面图。
3. 右侧 Agent 工作区：可收起的连续对话、解析结果和 action 确认。

移动端使用底部导航承载 `日程`、`空间`、`我的`，Agent 入口固定为清晰图标按钮并打开全高 sheet。管理员能力收纳在独立的管理入口中，不把桌面侧栏机械压缩到小屏。

### 核心页面

#### 1. 工作台

- 顶部显示产品名“会序”、绝对日期、管理员/成员身份切换和个人菜单；
- 以紧凑状态带展示“当前可用 / 使用中 / 即将开始 / 已禁用”的房间数量；
- 主体默认是今天的房间泳道与时间轴，可快速切换“今天 / 明天 / 本周”；
- 右侧 Agent composer 是主要自然语言入口；
- 不使用大标题 hero，不用介绍性卡片占据首屏。

#### 2. 日程

- 支持日视图、周视图和可用时段矩阵的 segmented control；
- 预约块显示标题、时间和组织者，组合预约横跨两个成员泳道并带链接标记；
- 点击空时段打开轻量预约 sheet，点击预约打开详情 inspector；
- 冲突位置在原时间轴高亮，替代项可以一键带回预览；
- 颜色不是唯一状态信号，同时使用图标、纹理/边框和文本。

#### 3. 空间

- 列表支持按容量、设备、类型和指定时段过滤；
- 每行优先展示可扫描字段，不把每个字段拆成卡片；
- 详情包含照片占位/平面图区域、容量、设备、开放时间、当前规则和未来预约；
- 会议室一/二详情明确展示组合关系和组合空间当前状态。

#### 4. 平面图

- 使用响应式、带 `viewBox` 的语义 SVG 或等价可访问布局，保持固定宽高比；
- 明确画出活动室、相邻的会议室一/二，以及 503、504、505、506 小会议室区；
- 房间填充显示实时状态，文本显示房间名和下一状态变化；
- 点击或键盘聚焦房间后打开同一详情 inspector；
- 会议室一/二组合预约时显示跨两房间的统一占用带；
- 页面明确标注“空间示意图”，不伪装为真实施工图。

#### 5. 规则与管理

- 管理员可在自然语言 Agent 与结构化管理视图之间切换；
- 保护规则显示锁图标、来源和说明，无编辑控件；
- 动态规则按时间线显示生效范围、目标房间、原因、来源和版本；
- 房间/规则的修改结果保存后立即出现在日程与平面图；
- 强制调整使用独立危险确认面板，逐项列出将被取消/移动的预约。

#### 6. 我的预约与详情

- 成员快速查看即将发生、已结束、已取消的预约；
- 有权限的预约提供编辑和取消命令；图标按钮必须有 tooltip/accessible label；
- 取消确认后用内联状态和 toast 反馈，并让对应时段即时恢复可用。

#### 7. 候补、审批与签到

- “我的候补”显示目标空间、精确时段、队列位置、offer 倒计时和退出命令；
- offer 到达时在顶栏显示低打扰 badge 和 Agent session 事件，不弹出不可关闭的全屏提示；
- 审批箱只对管理员显示；批准预览明确说明会立即锁定的物理资源；
- 预约详情在签到窗口内显示“签到”，签到后变为已到场；未签到释放保留清晰原因；
- 房间详情直接显示预订限制、是否需审批、签到窗口和候补入口，规则不能成为隐藏黑盒；
- 组合空间的候补、审批、签到以一个逻辑预约展示，详情展开两个物理成员的影响。

### Agent 交互

- composer 支持多行输入、发送、停止当前生成和重新发送；
- 只读查询可以直接回答，不要求多余确认；
- 写操作显示结构化 proposal，主按钮为“确认预约/确认修改/确认停用”，次按钮为“返回修改”；
- 冲突回答把“为什么不可用”和“下一步可选什么”放在同一结果区；
- 仅当阻断来自预约或 active hold 时显示“加入候补”；保护规则、动态禁用或策略限制不提供候补；
- 候补 offer、审批申请/处理和签到都复用 proposal + confirm 语义；
- Agent 的工具进度以短状态行出现，例如“正在检查 7 个空间”，不展示工具 JSON；
- 成功后提供实体级深链，例如“查看 504 日程”“打开预约详情”；
- 网络/模型失败保留原始用户输入，不清空 composer；
- 不在页面加入解释功能、视觉风格或键盘快捷键的宣传文案。

### 视觉系统

视觉方向是“安静、精准、有触感的空间运营工具”，不是营销站、游戏面板或通用后台模板。

#### 色彩 token

| Token | Light | Dark | 用途 |
| --- | --- | --- | --- |
| `canvas` | `#F5F6F7` | `#111313` | 页面底色，保持中性而非米黄色主导 |
| `surface` | `#FFFFFF` | `#191B1B` | 主工作面和浮层 |
| `surface-subtle` | `#ECEEEF` | `#222525` | 选中背景、分组带 |
| `ink` | `#171918` | `#F4F5F3` | 主文字 |
| `muted` | `#6B706D` | `#A9AFAB` | 次级文字 |
| `border` | `#DDE1DF` | `#343938` | 分隔线 |
| `accent` | `#D26F4F` | `#E58A69` | 主要命令与 Agent 强调，低面积使用 |
| `available` | `#3E7C64` | `#63A98A` | 可用 |
| `occupied` | `#4D6F91` | `#789BC0` | 已占用 |
| `warning` | `#B47B22` | `#D6A654` | 即将开始、动态规则 |
| `danger` | `#B64F4F` | `#E07979` | 冲突、取消、危险确认 |

不使用装饰性渐变、紫蓝主色、光球或大面积同色系。玻璃材质只允许用于顶栏、移动 sheet 或 Agent 浮层，且必须有实色 fallback 和清晰边框。

#### 排版与几何

- 字体采用系统字体栈：`SF Pro`/`Inter`/`-apple-system`/`BlinkMacSystemFont`，无需依赖在线字体；
- 字号使用固定 token，不随 viewport 宽度缩放；正文 14–16px，紧凑标签 12–13px，页面标题 24–28px；
- letter spacing 固定为 `0`；时间和容量数字使用 tabular numerals；
- 卡片和面板圆角不超过 8px；胶囊形只用于状态标签、segmented control 和明确的 filter chip；
- icon button 使用 Lucide 图标，稳定尺寸 36/40/44px，并为不熟悉图标提供 tooltip；
- 页面区域以边线、背景带和留白分组，禁止卡片嵌套卡片；
- 时间轴、平面图、按钮和计数器都有稳定尺寸约束，动态内容不能推动布局跳动。

#### 动效与反馈

- 普通 hover/focus 120–160ms，面板切换 180–240ms；只使用 opacity、transform 和必要的 layout transition；
- Agent action proposal 使用一次轻微上移与淡入，不做循环装饰动画；
- 成功预约后只在对应日程块上进行短暂强调，不撒花或遮挡工作区；
- 支持 `prefers-reduced-motion`，禁用非必要位移动效；
- 所有保存、加载、空状态、冲突、离线、无权限和 provider 失败都有完整界面状态；
- loading skeleton 的尺寸与最终内容一致，避免累计布局偏移。

### 响应式与无障碍

| 视口 | 布局要求 |
| --- | --- |
| `>= 1280px` | 左导航 + 中央工作区 + 可展开右 Agent 面板；时间轴完整可见 |
| `768–1279px` | 左导航收窄为图标，Agent 作为 overlay inspector；核心筛选不丢失 |
| `< 768px` | 底部导航；单列日程；Agent 全高 sheet；表格转为语义列表 |

- 关键操作触控目标不小于 44×44px；
- 键盘可以完成导航、选择日期、打开房间、提交/拒绝 proposal 和取消预约；
- 所有 focus ring 清晰可见；dialog/sheet 正确管理焦点和 Escape；
- 状态色满足 WCAG AA，文本对比度至少 4.5:1；
- 错误提示与字段通过 `aria-describedby` 关联；
- streaming 状态使用克制的 live region，避免逐 token 打断读屏；
- 在 1440×900、1280×800、390×844、430×932 下不得出现文本遮挡、不可解释重叠或页面级横向滚动。

## 关键业务流程

### 自然语言查询与预约

```mermaid
sequenceDiagram
    participant M as 成员
    participant UI as Agent UI
    participant A as Agent Orchestrator
    participant D as Domain Engine
    participant DB as SQLite

    M->>UI: 下周二 10:00-11:00 找小会议室
    UI->>A: message + actor + timezone
    A->>D: search_availability(absolute interval, small)
    D->>DB: read rooms/rules/bookings
    DB-->>D: current state
    D-->>A: 503/504/506 available; 505 protected
    A-->>UI: candidates + reason
    M->>UI: 预约 503，项目讨论，4 人
    UI->>A: follow-up message
    A->>D: propose_create_booking
    D-->>UI: action.proposed
    M->>UI: 确认预约
    UI->>D: confirm action
    D->>DB: transaction recheck + insert + audit
    DB-->>UI: booking confirmed
```

### 自然语言配置与纠错

```mermaid
sequenceDiagram
    participant A as 管理员
    participant UI as Agent UI
    participant Agent as Agent Orchestrator
    participant S as Application Service
    participant DB as SQLite

    A->>UI: 这周三 504 维修，全天停用
    Agent->>S: read room/rules then propose create
    S-->>UI: preview rule
    A->>UI: confirm
    S->>DB: create rule R-504-1 + audit
    A->>UI: 刚才说错了，只停用下午
    Agent->>S: get R-504-1 then propose update same ID
    S-->>UI: before/after preview
    A->>UI: confirm
    S->>DB: update R-504-1 version + audit
    DB-->>UI: calendar/map refresh
```

### 冲突恢复

当创建失败时，Domain Engine 返回冲突对象和候选替代项。Agent 可以重新调用 `search_availability`，但不能凭语言生成不存在的候选。UI 在同一上下文中呈现：

1. 被哪一条保护/动态规则或哪一个预约阻断；
2. 哪个物理成员导致组合空间不可用；
3. 同时段的替代房间；
4. 同一房间最近的替代时段；
5. 管理员可用但成员不可用的后续动作。

## 状态一致性、可靠性与安全

### 事务与并发

- SQLite 开启 foreign keys 和 WAL；写入使用可串行化的 immediate transaction 等价语义；
- 冲突查询和预约写入必须位于同一事务；
- 组合预约的多个 `BookingResource` 要么全部写入，要么全部回滚；
- rule、policy、审批、签到、候补状态变化和 audit 写入位于对应业务事务；
- `expectedVersion` 防止管理员覆盖刚被修改的实体；
- idempotency 结果至少保留一个演示会话周期；
- API 成功只在 transaction commit 之后返回。

### 缓存与刷新

首版不缓存权威可用性结果。客户端可以缓存 query，但任何 booking/rule/policy/approval/check-in/waitlist/room mutation 成功后必须使相关日期、房间、日历、平面图、候补列表、审批箱和 Agent session 查询失效并重新获取。不得通过“本地乐观成功”掩盖服务端失败。

### 审计

审计至少覆盖：房间和开放时段变更、动态规则与预订策略变更、审批处理、签到/未签到释放、候补加入/offer/晋级/过期、预约创建/修改/取消/强制调整、Agent proposal 确认/拒绝/失败、演示数据重置。审计保存 before/after 的业务字段快照，不保存 secret 或模型隐藏推理。

### 数据与凭证安全

- `.env.local` 不提交；提供 `.env.example` 仅列变量名和说明；
- provider key 只在 server bundle 使用，构建检查不得出现 `NEXT_PUBLIC_` secret；
- 用户提供的会议标题、目的和规则原因在 React 中作为文本渲染，不使用不受控 HTML；
- 所有 route 有 body 大小、超时和基本速率限制；
- demo reset 只在 `APP_MODE=demo` 且管理员身份下启用；
- 审计和日志中对 Authorization、cookie 和 provider payload 做脱敏。

### 性能目标

在 seed 数据扩大到 50 个房间、5,000 条预约、1,000 条规则的本地基准下：

- 房间列表和单日可用性 API 的 p95 小于 200ms；
- 预约确认事务的 p95 小于 300ms；
- 页面首次可交互目标小于 2.5s（开发机、生产构建、本地数据，不含模型）；
- 普通页面切换反馈在 100ms 内开始；
- Agent 首事件目标 1s 内返回，首个模型文本目标 5s 内返回；provider 网络延迟单独报告，不把超时伪装为本地性能回归。

## 演示场景与验收轨迹

测试使用冻结时钟，确保“本周/下周/明天”在任何执行日期都可复现。真实演示则显示解析出的绝对日期。

### 场景 A：周二小会议室查询

输入：`下周二 10:00—11:00 想约一间小会议室开项目讨论，帮我看看有哪些可以用。`

验收：

- Agent 将相对日期解析为正确绝对日期，时区为上海；
- 候选只来自 `small` 类型且满足容量/设备条件；
- 505 因每周二保护规则不出现在可用项中，并可在不可用说明中看到原因；
- 503、504、506 根据实时预约/规则返回；
- 后续一句“帮我订 503，4 个人”能继承日期和时段，形成真实 proposal；
- 确认后日历、空间详情和下一次查询都显示占用。

### 场景 B：活动室午餐冲突

输入：`明天中午想预约活动室开会。`

验收：

- “中午”解析为 12:00–13:00；
- Domain Engine 命中活动室 11:30–13:30 保护规则；
- Agent 清楚说明午餐占用并提供可用替代房间或午餐后的最近时段；
- 管理员强制路径也不能绕过此规则；
- 数据库中不产生 booking。

### 场景 C：组合大会议室

输入：`本周五 14:00—16:00 要开一场大会议，帮我把会议室一和会议室二合并使用。`

验收：

- Agent 明确选择组合空间并展示合计容量、设备和两个成员房间；
- 确认后一个 booking 同时锁定两个物理房间；
- 同时段分别预约会议室一或会议室二都返回冲突；
- 日历两个泳道显示同一个组合预约，平面图显示跨房间占用；
- 取消组合预约后两个房间同时释放。

### 场景 D：504 维修连续纠错

输入 1：`这周三 504 临时维修，全天不能预约。`

输入 2：`刚才说错了，只停用下午。`

验收：

- 第一次确认后生成一条 `maintenance` 动态规则；
- 第二次在同一 Agent session 中更新相同 rule ID，版本增加，不创建第二条有效规则；
- 最终上午可预约，下午不可预约；
- 规则视图、房间详情、日历和平面图状态一致；
- 审计中存在创建与修改两个事件。

### 场景 E：取消释放与并发冲突

- 成员取消自己的预约后，同一时段立即重新可订；
- 成员不能取消他人的预约；管理员可以取消并记录原因；
- 两个并发创建请求争抢同一房间同一时段，恰好一个成功、一个返回 `BOOKING_CONFLICT`；
- 重复点击确认不会创建重复预约。

### 场景 F：管理员强制调整

- 管理员请求把预约移动到一个被动态维护规则阻断的时段；
- UI 列出覆盖动态规则的影响并要求危险确认；
- 若同时存在预约冲突，管理员必须明确处理该冲突，不能直接叠加；
- 命中保护规则时无论如何都拒绝；
- 成功操作是一个原子事务并产生完整 audit。

### 场景 G：候补、取消与公平晋级

- 成员甲占用 503；成员乙和成员丙对相同时段依次加入候补；
- 成员甲取消后，乙获得 5 分钟 offer，期间直接预约请求不能插队；
- 乙放弃或超时后丙获得 offer；丙接受后转为唯一正式预约；
- 重复接受、并发接受或已过期接受都不会产生重复预约；
- 组合空间候补只有在会议室一、二同时可用时才晋级。

### 场景 H：预订策略、审批与签到释放

- 管理员用自然语言把 506 设置为“最多提前 14 天、单次不超过 2 小时”，越界请求被领域引擎拒绝并解释；
- 管理员为活动室启用审批，成员申请非午餐时段后显示待审批；批准时重新校验并创建预约；重叠申请只允许一个获批；
- 管理员为 504 启用开始前 15 分钟至开始后 10 分钟签到；成员按时签到后预约保留；
- 另一条未签到预约在截止时自动进入 `no_show_released`，资源释放并触发符合条件的候补 offer。

## 测试方案

### 单元测试

- 区间边界、相邻不冲突、完整/部分重叠、非法时段；
- 上海时区、星期映射、相对日期和“中午”领域词解析结果；
- 开放窗口交集和跨日拒绝；
- 活动室午餐、505 周二保护规则；
- 动态规则的单次/全天/每周重复计算；
- 组合空间容量、设备、开放时段和资源集合派生；
- 候选过滤和确定性排序；
- 预约状态机、权限和强制调整不变量；
- 预订提前量/最长时长、审批冲突、签到窗口和 no-show sweep；
- 候补 FIFO、offer hold、超时串行晋级、组合候补和防插队；
- stable ID 规则更新、版本冲突和 idempotency；
- Zod DTO、错误码和 SSE event schema。

变更文件总体覆盖率不得低于 80%；`packages/domain` 的语句和分支覆盖率目标均不低于 95%。

### 集成测试

- 使用真实临时 SQLite 和正式 migrations，不以 repository mock 代替关键冲突验证；
- 在事务内验证创建、取消、组合锁、rule/policy update、审批、签到、候补和 audit 同步；
- 并发预约恰好一次成功；
- 所有业务 API 的角色、版本、idempotency 和错误 envelope；
- Agent 使用 fake provider 输出真实 schema tool calls，验证从自然语言消息到 tool、proposal、confirm、数据库和刷新链路；
- 至少使用 10 组不同表达验证不是关键词硬编码，包括同义句、顺序变化和会话追问；
- provider schema 错误、超时和中断时不产生业务写入。

### 端到端测试

Playwright 必须从真实 Web UI 完成场景 A–H，不允许直接调用数据库准备关键结果。测试可以通过受控 demo reset 初始化 seed。

- desktop：1440×900 和 1280×800；
- mobile：390×844 和 430×932；
- 浅色与深色至少各覆盖一个核心流程；
- 键盘完成一次预约和取消；
- 检查页面无横向滚动、内容遮挡、按钮文本溢出和 dialog 越界；
- 对工作台、日历冲突、组合预约、规则修改和平面图保存视觉基线截图；
- Agent streaming 期间和结束后布局不跳动。

### 真实模型验证

mock provider 只能验证确定性集成，不能替代 Agent 要求。发布/演示前必须在配置了 `nex-agi/Nex-N2-Pro` 的真实环境运行一套 opt-in smoke：

1. 记录模型标识、运行时间、输入、归一化 tool call、action 和业务结果；
2. 跑场景 A–D、候补加入/接受、策略配置、审批和签到各一条，以及至少两种改写；
3. 验证所有写入都来自 allowlisted tool，不存在关键词 fallback；
4. 验证模型不可用时界面诚实失败；
5. 日志和提交制品不得包含 API key。

真实模型的通过状态、mock 集成通过状态和完整 E2E 通过状态必须分开报告。

### 手动视觉验收

- 首屏一眼可识别产品名称、当前日期、核心日程和 Agent 入口；
- 5 秒内能找到今天空闲房间、日/周切换和自然语言输入；
- 视觉没有模板化大卡片墙、装饰性渐变或无意义插画；
- 密集日程仍可扫描，紧凑区域没有 hero 级标题；
- 组合预约、保护规则、动态禁用、候补/offer、审批、签到和冲突具有不同且一致的视觉语义；
- 各种长度的中文房间名、标题和错误信息不溢出；
- 鼠标、键盘、触控和 reduced motion 均可完成核心流程。

### 工程门禁

- typecheck、format check、lint 全部通过；
- 单元、集成、E2E 和视觉回归按上述范围通过；
- `pnpm audit` 或等价依赖审计无未处理高危问题；
- migrations 可从空库执行，也可重复启动而不破坏数据；
- README 命令从全新 checkout 可复现；
- 每个 child RFC 一个独立 PR/变更集，引用 RFC ID；
- 最终演示从截止时冻结的 Git commit 启动并记录 commit hash。

## 可复现运行与演示数据

最终 README 必须提供以下等价流程，具体脚本名由 child RFC-0002 固化：

1. 安装指定 Node/pnpm 版本；
2. `pnpm install --frozen-lockfile`；
3. 从 `.env.example` 配置 Nex API base URL、API key 和固定模型名；
4. 执行数据库 migration 与 demo seed；
5. 单命令启动本地 Web 应用；
6. 健康检查后打开本地 URL；
7. 分别运行 unit/integration/E2E/real-agent-smoke；
8. 使用 demo reset 恢复演示初始状态。

seed 必须稳定生成本文房间、组合关系、保护规则、管理员和至少两个成员，不用下载外部数据。首次启动若未配置 LLM key，页面仍可浏览并使用手动业务能力，但 Agent 面板明确显示“未配置”，不能展示假数据成功。

## 权衡取舍

### 考虑过的替代方案

1. **纯表单 + 关键词匹配**
   - 优点：实现快、演示稳定。
   - 放弃原因：不满足真实 Agent 要求，无法泛化不同表达，也无法证明模型在理解并自主调用工具。

2. **让 LLM 直接生成 SQL 或直接写数据库**
   - 优点：工具数量少，看起来灵活。
   - 放弃原因：权限、冲突、事务和 schema 都不可控，容易破坏保护规则与资源互斥。

3. **前端直接调用 Nex API**
   - 优点：服务端代码更少。
   - 放弃原因：会泄漏凭证，无法集中执行工具授权、action 确认和审计。

4. **使用内存或静态 JSON 作为状态**
   - 优点：无需 migration。
   - 放弃原因：刷新和重启后状态不可靠，并发写入与审计难以保证，不足以证明配置真实进入系统。

5. **把组合会议室保存为独立房间，不锁成员**
   - 优点：查询简单。
   - 放弃原因：会允许组合与单间同时预约，直接违反挑战功能的核心不变量。

6. **所有 Agent mutation 自动执行**
   - 优点：少一次点击，演示更快。
   - 放弃原因：相对日期、指代和管理员批量影响可能误解；proposal + confirm 仍然是自然语言配置，同时提供更清晰的可控性。

7. **NAC 云端 Runtime 或单独 Python Agent 服务**
   - 优点：可使用现成云端生命周期或 Python 生态。
   - 放弃原因：首版要求本地复现、三人并行且技术栈尽量单一；服务端 TypeScript tool loop 已满足允许的其他 Runtime 形态。Provider Adapter 保留后续切换 NAC 的边界，但首版不增加第二服务。

8. **完整生产认证和 PostgreSQL**
   - 优点：更接近生产系统。
   - 放弃原因：超出比赛范围并增加本地环境依赖；SQLite immediate transaction 足以满足单机演示和并发不变量。

9. **直接套用大型后台模板或全卡片 Dashboard**
   - 优点：搭建速度快。
   - 放弃原因：难以形成空间调度产品的专属信息层级，也不符合要求的高级、克制、可扫描体验。

### 缺点与限制

- SQLite 方案不面向多实例横向扩展；未来生产化需要单独 RFC 迁移到支持 exclusion constraint 的数据库。
- 真实 LLM 的延迟和表达具有波动，因此必须把业务正确性留在工具层，并保留手动路径。
- proposal + confirm 比完全自动执行多一步，但避免自然语言误操作，尤其适用于管理员规则和强制调整。
- 单一 Next.js 进程简化本地运行，但 Agent 长请求需要严格的超时、取消和资源限制。
- 示意平面图不能代表真实建筑尺寸；它只服务于空间关系和状态理解。
- 首版不支持周期性预约，周期性只用于开放与禁用规则。

## 实现计划

### 总体阶段

- [ ] Phase 0：接受 RFC-0001，冻结领域、接口、视觉和所有权边界。
- [ ] Phase 1：用 child RFC-0002 建立工程、共享契约和演示骨架。
- [ ] Phase 2：三条并行线分别实现领域数据、Agent Runtime、产品前端。
- [ ] Phase 3：汇合真实 API/Agent/UI，补齐挑战功能和状态刷新。
- [ ] Phase 4：完成质量、真实模型、视觉、README 和冻结版本验收。

### 后续 child RFC 目录

当前不创建以下文档，只在 RFC-0001 接受后按序创建。每份 child RFC 的 `requires` 必须包含 `0001`，并遵守不超过六个子任务的限制。

| 计划 RFC | 标题 | Owner | 范围 | 明确不包含 |
| --- | --- | --- | --- | --- |
| RFC-0002 | 工程基线与共享契约 | 三人共同，A 主笔 | pnpm workspace、Next shell、contracts、error/event schema、SQLite migration/seed 骨架、CI | 完整领域算法、Agent prompt、正式页面 |
| RFC-0003 | 空间、规则与预约领域引擎 | 开发者 A | schema/repository、availability、组合锁、预订策略、审批、签到、候补、冲突事务、权限、管理员调整、业务 API | LLM orchestration、视觉组件 |
| RFC-0004 | Nex-N2-Pro Agent Runtime 与工具协议 | 开发者 C | provider adapter、session、tool loop、proposal、确认、候补/审批/签到/策略工具、连续纠错、streaming、Agent tests | 直接数据库写入、页面视觉 |
| RFC-0005 | 高级产品界面与空间可视化 | 开发者 B | design tokens、app shell、房间/日历/平面图/管理/我的预约与候补/审批箱/签到、Agent UI、响应式与无障碍 | 领域规则复制、provider 调用 |
| RFC-0006 | 全链路集成与挑战场景 | A/C 主集成，B 视觉收口 | 接入真实 adapters、query invalidation、组合/强制/纠错/候补/审批/签到端到端、统一错误体验 | 新增范围或更换架构 |
| RFC-0007 | 质量、演示与冻结交付 | 三人共同，C 主笔 | 性能、安全、E2E/视觉、真实模型 smoke、README、reset、冻结 Git 版本 | 新功能 |

### 子任务 DAG

RFC-0001 的六个子任务等价于六份后续 child RFC 工作流。状态记录在 meta JSON 中；在对应 child RFC 完成并通过验收后才可将父任务标为 `implemented`。

```mermaid
graph LR
    T1["T1 / RFC-0002<br/>工程与共享契约"]
    T2["T2 / RFC-0003<br/>领域与数据"]
    T3["T3 / RFC-0004<br/>Agent Runtime"]
    T4["T4 / RFC-0005<br/>产品前端"]
    T5["T5 / RFC-0006<br/>全链路集成"]
    T6["T6 / RFC-0007<br/>质量与交付"]

    T1 --> T2
    T1 --> T3
    T1 --> T4
    T2 --> T5
    T3 --> T5
    T4 --> T5
    T5 --> T6
```

### 子任务列表

| ID | 标题 | 依赖 | Ref |
| --- | --- | --- | --- |
| T1 | RFC-0002：工程基线与共享契约 | - | - |
| T2 | RFC-0003：空间、规则与预约领域引擎 | T1 | - |
| T3 | RFC-0004：Nex-N2-Pro Agent Runtime 与工具协议 | T1 | - |
| T4 | RFC-0005：高级产品界面与空间可视化 | T1 | - |
| T5 | RFC-0006：全链路集成与挑战场景 | T2, T3, T4 | - |
| T6 | RFC-0007：质量、演示与冻结交付 | T5 | - |

> **并行提示**：T1 由三人短时共同冻结；随后 T2、T3、T4 三条线完全并行。开发者 B/C 使用 `packages/contracts` 与 mock adapter，不等待 A 完成领域实现。T5 只做适配器汇合和场景闭环，不在集成阶段重新设计契约。

### 子任务定义

**T1 / RFC-0002：工程基线与共享契约**

- **范围**：创建单一 workspace、应用骨架、共享 Zod contract、统一错误/事件/action schema、数据库 migration/seed 入口、测试框架、环境变量约定和基础 CI。
- **验收标准**：三条工作线能各自在独立目录编译和测试；mock API/provider 可用；seed 精确包含本文空间与保护规则；一条命令启动骨架；无第二前后端入口。

**T2 / RFC-0003：空间、规则与预约领域引擎**

- **范围**：实现确定性领域模型、持久化、开放/禁用/预订策略、组合空间、可用性、事务冲突、预约/审批/签到/候补状态、权限、强制调整、审计和业务 API。
- **验收标准**：领域覆盖率达标；场景 A–H 在真实 SQLite 集成测试中通过；并发竞争恰好一次成功；保护规则和候补公平性不可绕过。

**T3 / RFC-0004：Nex-N2-Pro Agent Runtime 与工具协议**

- **范围**：实现真实模型 adapter、session、allowlisted tools、proposal/confirm、SSE、相对日期、会话指代、候补/审批/签到/策略配置、错误与安全边界。
- **验收标准**：fake provider 集成覆盖全部工具；真实 `nex-agi/Nex-N2-Pro` smoke 完成场景 A–D 及新增能力代表输入；连续纠错更新同一 rule ID；无关键词 fallback 和未确认写入。

**T4 / RFC-0005：高级产品界面与空间可视化**

- **范围**：实现本文视觉 token、响应式 app shell、日程、空间列表/详情、平面图、规则/管理、我的预约/候补、审批箱、签到、Agent composer/proposal 和完整状态。
- **验收标准**：desktop/mobile/light/dark 关键截图通过；所有核心流程可从真实 UI 触达；无卡片嵌套、重叠或溢出；键盘和读屏关键语义通过。

**T5 / RFC-0006：全链路集成与挑战场景**

- **范围**：把 UI、Agent、Application Service 和 SQLite 接入同一真实状态；完成 mutation 后刷新、冲突恢复、组合可视化、动态规则纠错、候补晋级、审批/签到和管理员原子调整。
- **验收标准**：Playwright 从自然语言输入到数据库再回到全部视图跑通场景 A–H；mock 或静态答案不在正式路径；共享 contract 没有分叉。

**T6 / RFC-0007：质量、演示与冻结交付**

- **范围**：性能、安全、依赖、错误恢复、视觉回归、真实模型 smoke、README、demo reset、CI 和冻结版本演练。
- **验收标准**：全部工程门禁通过；全新 checkout 可按 README 启动；现场演示从冻结 commit 执行；测试报告区分 mock、真实模型、E2E 和人工视觉结论。

### 三人并行节奏

| 波次 | 开发者 A：领域/数据 | 开发者 B：产品前端 | 开发者 C：Agent Runtime | 汇合物 |
| --- | --- | --- | --- | --- |
| Wave 0 | 共同完成 T1 contract 评审 | 共同完成 T1 token/layout contract | 共同完成 T1 tool/event contract | RFC-0002 + contracts v1 |
| Wave 1 | T2 领域与 SQLite | T4 UI，基于 mock repositories/API | T3 Agent，基于 mock application tools | 三条可独立测试的实现线 |
| Wave 2 | T5 业务 API/事务问题 | T5 真实数据接入与视觉收口 | T5 Agent tools/stream 接入 | 场景 A–H 全链路 |
| Wave 3 | T6 性能/迁移 | T6 responsive/visual/a11y | T6 real-agent/README | 冻结候选版本 |

每日同步只讨论 contract change、阻塞和跨边界风险，不进行逐文件同步。任何共享 schema 变更必须附迁移影响和三条线的适配结论。

### 影响范围

- `docs/rfcs/`：总体 RFC、meta、索引与后续 child RFC；
- `apps/web/`：唯一 Web 入口和 route adapters；
- `packages/contracts/`：跨模块协议；
- `packages/domain/`：确定性业务逻辑；
- `packages/db/`：SQLite 状态和迁移；
- `packages/agent/`：Nex-N2-Pro Agent Runtime；
- `packages/ui/`：视觉系统和产品组件；
- `tests/e2e/`：业务、Agent、响应式和视觉验收；
- `README.md`、`.env.example`、锁文件和 CI 配置：可复现交付。

## Definition of Done

只有同时满足以下条件，项目才可宣称“功能完整”：

- 所有基础、挑战、候补和三项精选增强功能均能从真实前端操作完成；
- Agent 使用 `nex-agi/Nex-N2-Pro` 理解自然语言并调用真实业务工具；
- Agent 配置真实进入 SQLite，后续查询和冲突校验读取同一状态；
- 保护规则、组合锁、并发互斥、取消/未签到释放、候补公平、审批和强制调整不变量全部通过；
- 场景 A–H 的 E2E、真实模型 smoke 和人工演示全部通过；
- 列表、日历、平面图、Agent 面板、候补、审批和管理视图状态一致；
- desktop/mobile/light/dark 视觉与无障碍门禁通过；
- README 在全新 checkout 可复现启动，且明确 Runtime、模型和环境变量；
- 项目从截止时冻结的 Git commit 启动；
- RFC-0002 至 RFC-0007 均已创建、接受、实施和通过各自验收，父 RFC 任务状态同步完成。

绿色 CI 只表示自动检查通过，不等同于真实模型、人工视觉或现场冻结版本已经验证；交付报告必须分别陈述这些边界。

## 未解决的问题

无。本文所需的首版产品、技术、空间、权限、时间、视觉和挑战功能决策已由项目发起人确认。实现中新出现且会改变总体契约的问题必须作为 RFC-0001 修订提出，不得留在代码注释或口头约定中。

## 参考资料

- 比赛题目 Topic A：会务系统与作品形态要求（由项目发起人提供）；
- `.agents/skills/rfc-driven-development/SKILL.md`（RFC 流程、phase gate 与子任务 DAG 约束）；
- [飞书帮助中心：管理员添加、编辑、删除会议室](https://www.feishu.cn/hc/zh-CN/articles/360049068040)（层级、容量、设施和会议室状态）；
- [飞书帮助中心：管理员设置会议室的可预定时间](https://www.feishu.cn/hc/zh-CN/articles/360049068029)（最早提前预订、每日可预订范围、单次时长上限）；
- [飞书帮助中心：管理员设置会议室签到时间](https://www.feishu.cn/hc/zh-CN/articles/728881777746)（签到开关与签到开始/结束窗口）；
- [飞书帮助中心：管理员设置会议室审批](https://www.feishu.cn/hc/zh-CN/articles/360049067453)（特殊会议室审批、审批通过后预订、重叠申请处理）；
- WAI-ARIA Authoring Practices（dialog、tabs、listbox、live region 行为基线）；
- WCAG 2.2 AA（对比度、键盘、焦点和触控目标验收基线）。
