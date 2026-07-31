# RFC-0005: 高级产品界面与空间可视化

## 摘要

本 RFC 定义「会序」项目的产品前端、视觉系统、空间可视化和 UI 验收标准。它承接 RFC-0001 的总体产品契约，并在 RFC-0002 工程基线与共享 contracts 稳定后，由开发者 B 在 `feat/rfc-0005-ui` 分支实现。系统首屏必须是可操作的空间运营工作台，而不是营销页或静态 dashboard；所有页面都通过统一 UI adapters 消费 `packages/contracts`，在真实 API 未接入前只允许使用与 contracts 完全一致的 fixture/mock adapter，不得用前端假成功替代真实业务状态。

---

## 动机

会议室查询与预订系统的核心价值不只在后端规则正确，还在于用户能否快速理解：

- 哪些会议室当前可用；
- 为什么某个会议室不可用；
- 组合空间如何占用两个物理房间；
- 候补、审批、签到、未签到释放如何影响资源状态；
- Agent 提出的写操作是否安全、可解释、可确认。

如果 UI 只是表单和表格堆叠，用户很难感知“配置结果进入系统状态并参与后续冲突校验”。因此，本项目需要一套克制、高信息密度、状态语义清晰的产品界面，把领域引擎、Agent 和 SQLite 状态以可理解的方式呈现出来。

---

## 设计

### 用户看到的完整流程

1. 用户进入「会序」工作台，页面直接展示今天/明天的房间状态、当前日期、身份切换和 Agent 入口。
2. 用户在右侧 Agent composer 输入自然语言，例如“下周二 10:00—11:00 找小会议室”。
3. 界面展示 Agent 的短状态，例如“正在检查 7 个空间”，但不展示工具 JSON 或隐藏推理。
4. 对只读查询，界面直接展示候选房间、不可用原因和替代建议。
5. 对写操作，界面展示结构化 proposal，包括绝对日期、时区、资源、人数、设备、影响规则和确认按钮。
6. 用户确认后，UI 等待真实业务 API 返回结果，然后刷新工作台、日程、空间详情、平面图、候补和审批相关视图。
7. 如果发生冲突、保护规则阻断、候补 offer、审批或签到窗口变化，界面使用稳定视觉语义展示原因和下一步动作。

---

### 概述

RFC-0005 只负责产品界面与空间可视化，不复制领域规则，不实现业务 API，不直接操作数据库。前端通过 `packages/contracts` 消费统一 DTO、错误码、事件 schema 和 action proposal schema。

UI 的主线由三部分组成：

1. **AppShell 与导航**
   - 桌面端：左导航 + 中央工作区 + 右侧 Agent workspace；
   - 移动端：底部导航 + Agent 全高 sheet；
   - 顶栏：产品名、绝对日期、身份切换、候补/审批收件箱、个人菜单。

2. **空间运营工作台**
   - 工作台、日程、空间、平面图、规则、我的预约、我的候补、审批箱、管理员调整、审计；
   - 所有状态来自同一业务 API/query；
   - mutation 成功后统一 invalidation 并重新获取。

3. **状态语义系统**
   - 可用、占用、禁用、冲突、hold、待审批、已签到、未签到释放、候补 offer、保护规则、动态规则；
   - 状态不只依赖颜色，还必须有文本、图标、边框或纹理语义。

---

### 非目标

- 不实现 `packages/domain`、`packages/db` 的冲突、权限、候补、审批或签到语义；
- 不实现 `packages/agent` 的 provider、prompt、tool loop 或 server session；
- 不修改 `packages/contracts` 的 shape，除非先提出明确 contract diff 并获得 A/C 同意；
- 不提交 secret、真实 API key、`.env.local`、数据库运行文件或浏览器缓存；
- 不把 mock 数据作为正式路径 fallback；
- 不把平面图伪装为真实建筑 CAD。

---

### 关键设计决策

#### 决策 1：UI 只消费 contracts，不复制业务规则

- **决定**：页面、组件和 UI adapters 只消费 `packages/contracts` 暴露的 schema、错误码、事件和 action proposal。
- **理由**：避免前端维护第二套规则，导致日历、列表、平面图和 Agent 结果不一致。
- **例子**：活动室午餐不可预约的判断由领域 API 返回 `PROTECTED_RULE_BLOCKED`，前端只展示错误文案和下一步建议，不在前端写午餐规则。

#### 决策 2：允许 contract fixture，但不允许假成功

- **决定**：在真实 API 或 RFC-0002 contracts 尚未完全稳定时，B 可以使用与 contracts 完全一致的 fixture/mock adapter 开发 UI。
- **理由**：B 可提前完成视觉、交互、响应式和无障碍工作，不阻塞 A/C。
- **限制**：mock 只能用于组件测试、视觉开发和 E2E fixture；正式路径不得自动 fallback 到 mock。

#### 决策 3：工作台优先，而不是 landing page

- **决定**：首屏直接进入真实工作台，展示当前日期、房间状态、时间轴和 Agent 入口。
- **理由**：产品定位是空间运营工具，不是营销展示。用户应在 5 秒内完成查询、查看状态或发起预约。
- **例子**：首屏不放置大 hero 标题，而是展示“今天可用 / 使用中 / 已禁用 / 即将开始”的状态带和日程泳道。

#### 决策 4：平面图是语义状态图，不是真实 CAD

- **决定**：平面图使用响应式 SVG 或等价可访问布局，标注活动室、会议室一/二、503/504/505/506。
- **理由**：目标是帮助用户理解空间关系和实时状态，而不是还原建筑尺寸。
- **例子**：会议室一和会议室二相邻；组合预约显示跨两个房间的占用带，并共享同一个 booking ID。

#### 决策 5：候补、审批、签到复用 proposal/confirm 语义

- **决定**：候补 offer、审批处理、签到、管理员调整等写操作都使用结构化 proposal + confirm。
- **理由**：这些操作会影响资源占用或他人状态，必须让用户清楚看到影响再确认。
- **例子**：候补 offer 到期前，界面展示目标空间、精确时段、倒计时、接受和放弃按钮；接受后走真实业务 API。

#### 决策 6：视觉基线使用 Playwright 截图

- **决定**：视觉回归采用 Playwright screenshot + 本地 diff，不引入 Storybook/Chromatic。
- **理由**：依赖更少、适合本地演示，也能覆盖真实 Web UI 状态。
- **范围**：工作台、冲突、组合预约、504 规则纠错、候补 offer、审批箱、平面图保存关键截图。

---

### 产品概念模型

| 概念 | UI 语义 | 展示位置 |
|---|---|---|
| `Room` | 可独立查看和预约的物理空间 | 空间列表、详情、平面图、日程泳道 |
| `RoomBundle` | 由多个物理房间组成的逻辑空间 | 组合空间卡片、跨泳道预约、平面图跨房间占用带 |
| `Booking` | 已确认或历史预约 | 日程、我的预约、房间详情 |
| `BookingApplication` | 待审批申请，不等同于已预订 | 审批箱、预约详情 |
| `AvailabilityRule` | 保护/动态不可预约规则 | 规则页、房间详情、冲突说明 |
| `WaitlistEntry` | 候补排队位置 | 我的候补、顶栏收件箱 |
| `WaitlistOffer` | 限时递补机会 | 候补详情、Agent session、toast/badge |
| `CheckInEvent` | 签到事实 | 预约详情、签到按钮、no-show 历史 |
| `AgentAction` | 待确认或已执行的自然语言动作 | Agent proposal、审计时间线 |
| `AuditEvent` | 操作历史 | 审计页、管理员调整记录 |

---

### 信息架构

#### 桌面端

桌面端采用稳定三域结构：

1. **左侧窄导航**
   - `工作台`
   - `日程`
   - `空间`
   - `规则`
   - `审计`
   - 成员隐藏无权入口。

2. **中央主工作区**
   - 当前日期、视图切换、房间状态、时间轴、平面图或管理视图；
   - 是主要业务操作区域。

3. **右侧 Agent workspace**
   - 可收起；
   - 展示连续对话、解析结果、tool 状态摘要和 action proposal；
   - 不展示模型隐藏推理或原始工具 JSON。

#### 移动端

移动端不机械压缩桌面三栏，而是：

- 底部导航：`日程`、`空间`、`我的`；
- Agent 入口固定为清晰按钮，打开全高 sheet；
- 日程单列化；
- 表格转为语义列表；
- 390×844 和 430×932 不得出现页面级横向滚动。

---

### 视觉系统

视觉方向：**安静、精准、有触感的空间运营工具**。

#### 色彩 token

| Token | Light | Dark | 用途 |
|---|---:|---:|---|
| `canvas` | `#F5F6F7` | `#111313` | 页面底色 |
| `surface` | `#FFFFFF` | `#191B1B` | 主工作面和浮层 |
| `surface-subtle` | `#ECEEEF` | `#222525` | 选中背景、分组带 |
| `ink` | `#171918` | `#F4F5F3` | 主文字 |
| `muted` | `#6B706D` | `#A9AFAB` | 次级文字 |
| `border` | `#DDE1DF` | `#343938` | 分隔线 |
| `accent` | `#D26F4F` | `#E58A69` | 主要命令与 Agent 强调 |
| `available` | `#3E7C64` | `#63A98A` | 可用 |
| `occupied` | `#4D6F91` | `#789BC0` | 已占用 |
| `warning` | `#B47B22` | `#D6A654` | 即将开始、动态规则 |
| `danger` | `#B64F4F` | `#E07979` | 冲突、取消、危险确认 |

#### 视觉硬规则

- 不使用装饰性渐变、紫蓝主色、漂浮光球、大面积玻璃或无意义插画；
- 卡片和面板圆角不超过 8px；
- 胶囊只用于状态标签、segmented control 和 filter chip；
- 禁止“卡片套卡片”，优先用边线、背景带、留白和 typographic hierarchy 分组；
- 页面标题 24–28px，正文 14–16px，紧凑标签 12–13px；
- 时间和容量数字使用 tabular numerals；
- icon button 使用 Lucide，稳定尺寸 36/40/44px，并带 tooltip/accessible label；
- 动效 120–240ms，只使用必要 opacity、transform 和 layout transition；
- 支持 `prefers-reduced-motion`；
- loading、error、empty、offline、forbidden、conflict、provider unavailable 都有完整状态。

---

### 页面与状态设计

#### 1. 工作台

工作台是默认首页。

必须包含：

- 顶部状态带：当前可用、使用中、即将开始、已禁用数量；
- 今天/明天/本周快速切换；
- 房间泳道与时间轴；
- 右侧 Agent composer；
- 冲突、候补、审批、签到状态的轻量入口；
- 5 秒内可找到自然语言输入和今天空闲房间。

验收：

- 首屏不是介绍页；
- 不出现 hero 级营销文字；
- 所有状态来自真实 query 或 contract fixture；
- mutation 后相关视图刷新。

#### 2. 日程

日程支持：

- 日视图；
- 周视图；
- 可用时段矩阵；
- 空时段创建预约；
- 点击预约打开 inspector；
- 冲突位置原地高亮；
- 替代房间/时段可一键带回 proposal。

组合预约必须：

- 在会议室一和会议室二两个泳道共享同一个 booking ID；
- 显示“已合并”标记；
- 点击任一泳道打开同一预约详情。

#### 3. 空间

空间列表支持按容量、设备、类型和指定时段过滤。

每行优先展示：

- 名称；
- 类型；
- 位置；
- 容量；
- 设备；
- 当前状态；
- 下一状态变化。

空间详情包含：

- 平面图区域或照片占位；
- 开放时间；
- 当前规则；
- 未来预约；
- 预订策略；
- 是否需审批；
- 签到窗口；
- 候补入口；
- 组合空间关系。

#### 4. 平面图

平面图使用响应式 SVG 或等价可访问布局，必须有 `viewBox`。

布局必须明确展示：

- 活动室；
- 相邻的会议室一/会议室二；
- 503、504、505、506 小会议室区。

要求：

- 页面标注“空间示意图”；
- 房间可点击或键盘聚焦；
- 聚焦后打开同一 inspector；
- 状态不只靠颜色，同时使用图标、边框和文本；
- 组合预约显示跨两房间的统一占用带；
- 不宣称还原真实建筑 CAD。

#### 5. 规则与管理

规则页包含：

- 保护规则：锁图标、来源、说明，无编辑控件；
- 动态规则：时间线展示生效范围、目标房间、原因、来源和版本；
- 预订策略：提前量、每日范围、单次时长、审批、签到；
- 管理员自然语言配置与结构化管理视图；
- 强制调整危险确认面板。

验收：

- 504 维修规则从全天改为下午后，规则视图、日历、平面图状态一致；
- 管理员不能通过 UI 编辑保护规则；
- 强制调整必须逐项列出将被取消或移动的预约。

#### 6. 我的预约与详情

成员可查看：

- 即将发生；
- 已开始；
- 已结束；
- 已取消；
- no-show released 历史。

有权限的预约提供：

- 编辑；
- 取消；
- 签到；
- 查看详情。

取消后对应时段必须立即恢复可用，并在 UI 上反馈。

#### 7. 我的候补

候补 UI 展示：

- 目标空间；
- 精确 `[start, end)` 时段；
- 队列位置；
- offer 倒计时；
- 退出候补；
- 接受 offer；
- 放弃 offer。

offer 到达时：

- 顶栏显示低打扰 badge；
- Agent session 显示事件；
- 不使用不可关闭的全屏提示。

#### 8. 审批箱

审批箱只对管理员显示。

审批预览必须明确：

- 申请目标；
- 精确时段；
- 将锁定的物理资源；
- 是否与其他申请或预约冲突；
- 批准/拒绝理由。

批准前必须明确“待审批不代表预订成功”。

#### 9. 管理员调整

管理员调整使用危险确认面板。

必须展示：

- 目标预约；
- 新时间/房间；
- 将被取消或移动的冲突预约；
- 将被覆盖的非保护动态规则；
- 不能绕过的保护规则；
- 审计原因输入。

提交后必须显示真实 API 结果，不允许前端假成功。

#### 10. 审计

审计页展示可扫描时间线：

- actor；
- source；
- action；
- entityType；
- entityId；
- before；
- after；
- createdAt。

审计不是技术日志页，不展示 stack、secret 或模型隐藏推理。

---

### Agent UI 契约

Agent 面板必须支持：

- 多行 composer；
- 发送；
- 停止当前生成；
- 重新发送；
- streaming 状态；
- clarification 问题；
- action proposal；
- confirm/reject；
- 错误恢复；
- 成功后实体级深链。

#### 事件展示

| 事件 | UI 行为 |
|---|---|
| `run.started` | 显示运行中状态 |
| `assistant.delta` | 渐进展示简短回复 |
| `tool.started` | 展示可理解状态，例如“正在检查 7 个空间” |
| `tool.completed` | 展示查询数量或目标实体摘要 |
| `clarification.required` | 渲染澄清问题 |
| `action.proposed` | 渲染 proposal 面板 |
| `action.executed` | 显示成功结果并触发刷新 |
| `run.failed` | 展示可恢复错误和重试入口 |
| `run.completed` | 结束 streaming 状态 |

#### 写操作规则

- 写操作必须显示结构化 proposal；
- 主按钮使用具体动作，例如“确认预约”“确认修改”“确认停用”；
- 次按钮为“返回修改”；
- proposal 必须展示绝对日期、星期、时区、资源、人数、设备、标题和影响对象；
- action 成功后通过 contract 触发真实 query invalidation；
- 页面刷新后从 session API 恢复 action 和业务状态。

#### 冲突与候补

- 只有 `BOOKING_CONFLICT` 或 active hold 冲突时显示“加入候补”；
- 保护规则、动态禁用、开放时间、预订策略限制不显示候补入口；
- 冲突回答必须同时说明“为什么不可用”和“下一步可选什么”。

---

### 响应式与无障碍

| 视口 | 布局要求 |
|---|---|
| `>= 1280px` | 左导航 + 中央工作区 + 可展开右 Agent 面板；时间轴完整可见 |
| `768–1279px` | 左导航收窄为图标，Agent 作为 overlay inspector；核心筛选不丢失 |
| `< 768px` | 底部导航；单列日程；Agent 全高 sheet；表格转为语义列表 |

无障碍要求：

- 键盘可以完成导航、选择日期、打开房间、提交/拒绝 proposal、预约、取消、候补接受和签到；
- 关键操作触控目标不小于 44×44px；
- 所有 focus ring 清晰可见；
- dialog/sheet 正确管理焦点和 Escape；
- 状态色满足 WCAG AA；
- 文本对比度至少 4.5:1；
- 错误提示与字段通过 `aria-describedby` 关联；
- streaming 状态使用克制 live region，避免逐 token 打断读屏；
- 在 1440×900、1280×800、390×844、430×932 下不得出现文本遮挡、不可解释重叠、页面级横向滚动或 dialog 越界。

---

### 架构图

```mermaid
flowchart LR
    User["成员 / 管理员"] --> App["会序 Web UI"]

    subgraph UI["RFC-0005 UI 所有权"]
        Shell["AppShell / 导航 / 顶栏"]
        Workspace["工作台 / 日程 / 空间"]
        Map["语义平面图"]
        AgentPanel["Agent composer / stream / proposal"]
        Management["规则 / 候补 / 审批 / 签到 / 审计"]
        Visual["tokens / primitive / responsive / a11y"]
    end

    App --> UI
    UI --> Adapters["UI query/action adapters"]
    Adapters --> Contracts["packages/contracts"]
    Contracts --> API["业务 API / Agent API"]
    API --> Domain["Domain Engine / SQLite"]
```

---

## 权衡取舍

### 考虑过的替代方案

#### 方案 A：先做完整 landing page，再做工作台

- **优点**：产品介绍更完整。
- **缺点**：偏离空间运营工具定位，用户进入后不能快速操作。
- **结论**：不采用。首屏必须是工作台。

#### 方案 B：使用现成 dashboard 模板

- **优点**：实现速度快。
- **缺点**：难以形成“会序”的专属信息层级，容易模板化、卡片堆叠。
- **结论**：不采用。只使用 primitive，视觉系统自定义。

#### 方案 C：前端直接复制领域规则

- **优点**：页面可快速展示状态。
- **缺点**：会与后端规则分叉，导致日历、列表、平面图和 Agent 结果不一致。
- **结论**：不采用。前端只消费 contracts 和 API 结果。

#### 方案 D：引入 Storybook/Chromatic 做视觉回归

- **优点**：视觉基线管理更专业。
- **缺点**：依赖和配置更重，当前本地演示不需要。
- **结论**：暂不采用。使用 Playwright screenshot + 本地 diff。

---

### 缺点与限制

- 在 RFC-0002 contracts 未合入前，B 只能基于 RFC-0001 和 fixture 做设计准备，不能提前实现完整真实 UI。
- 使用 mock fixture 可能产生与真实 API 的偏差，必须在集成阶段通过 contract 对齐修正。
- 语义平面图不能表达真实建筑尺寸，只能表达空间关系和状态。
- 视觉截图基线依赖 viewport 和字体环境，CI 或本地机器差异需要记录。
- Agent streaming UI 的真实体验依赖 C 的 Agent API，B 需要先按 contract 模拟事件流。

---

## 实现计划

### 阶段划分

- [ ] Phase 0：等待 RFC-0002 foundation 与 contracts 可用，确认 B 分支起点。
- [ ] Phase 1：实现 design tokens、primitive、响应式 AppShell 和 mock adapter 边界。
- [ ] Phase 2：实现工作台、日程、空间、平面图和 Agent UI 核心体验。
- [ ] Phase 3：实现规则、候补、审批、签到、管理员调整、审计和管理视图。
- [ ] Phase 4：完成 mobile/dark/a11y、Playwright E2E、视觉基线和 UI 验收。

---

## 子任务分解

### 依赖关系图

```mermaid
graph LR
    T1[T1: Design tokens、primitive 与响应式 AppShell]
    T2[T2: 工作台、房间列表/详情与日程视图]
    T3[T3: 语义 SVG 平面图与组合空间状态]
    T4[T4: Agent composer、stream、proposal 与冲突体验]
    T5[T5: 规则、候补、审批、签到、管理员调整与审计]
    T6[T6: mobile、dark、a11y、视觉回归与 E2E]

    T1 --> T2
    T1 --> T3
    T1 --> T4
    T1 --> T5
    T2 --> T6
    T3 --> T6
    T4 --> T6
    T5 --> T6
```

### 子任务列表

| ID | 标题 | 依赖 | Ref |
|----|------|------|-----|
| T1 | Design tokens、primitive 与响应式 AppShell | - | - |
| T2 | 工作台、房间列表/详情与日程视图 | T1 | - |
| T3 | 语义 SVG 平面图与组合空间状态 | T1 | - |
| T4 | Agent composer、stream、proposal 与冲突体验 | T1 | - |
| T5 | 规则、候补、审批、签到、管理员调整与审计 | T1 | - |
| T6 | mobile、dark、a11y、视觉回归与 E2E | T2, T3, T4, T5 | - |

> **并行提示**：T1 是 UI 基础。T2/T3/T4/T5 在 token、AppShell、contracts/mock adapter 稳定后可并行推进；T6 负责最终收口，不提前承载新功能。

---

### 子任务定义

#### T1: Design tokens、primitive 与响应式 AppShell

- **范围**：
  - 实现 RFC-0001 视觉 token；
  - 创建基础 primitive：按钮、badge、segmented control、tooltip、dialog/sheet、empty/error/loading 状态；
  - 实现桌面三域 AppShell；
  - 实现移动端底部导航和 Agent sheet 结构；
  - 建立与 `packages/contracts` 对齐的 UI adapter 边界。

- **验收标准**：
  - 页面不使用模板化 dashboard 风格；
  - token 与 RFC-0001 一致；
  - 左导航/底部导航/顶栏/Agent workspace 结构稳定；
  - 不复制业务规则；
  - mock adapter 与真实 adapter 使用同一 contract shape。

#### T2: 工作台、房间列表/详情与日程视图

- **范围**：
  - 工作台状态带；
  - 今天/明天/本周切换；
  - 房间泳道和日/周视图；
  - 可用时段矩阵；
  - 空间列表和详情；
  - 预约 inspector；
  - 组合预约跨泳道展示。

- **验收标准**：
  - 用户 5 秒内能找到可用房间和自然语言入口；
  - 日程能展示预约、冲突、禁用、hold、待审批等状态；
  - 组合预约在两个成员泳道共享 booking ID；
  - 空间详情展示容量、设备、开放时间、规则、策略和未来预约。

#### T3: 语义 SVG 平面图与组合空间状态

- **范围**：
  - 响应式 SVG 平面图；
  - 活动室、会议室一/二、503/504/505/506 的空间关系；
  - 房间点击/键盘聚焦 inspector；
  - 组合预约跨房间占用带；
  - 状态文本、图标、边框和颜色共同表达。

- **验收标准**：
  - 平面图标注“空间示意图”；
  - 会议室一/二相邻且组合预约可跨房间展示；
  - 状态不只依赖颜色；
  - 移动端不出现页面级横向滚动；
  - 平面图状态与日程、空间详情同源。

#### T4: Agent composer、stream、proposal 与冲突体验

- **范围**：
  - 多行 Agent composer；
  - SSE/streaming 事件渲染；
  - clarification 问题；
  - action proposal 面板；
  - confirm/reject；
  - 冲突解释和替代建议；
  - 候补 offer、审批、签到 proposal 的通用交互。

- **验收标准**：
  - 只读查询可直接回答；
  - 写操作必须走 proposal + confirm；
  - 不展示工具 JSON 或隐藏推理；
  - action 成功后触发真实 query invalidation；
  - 错误保留用户输入并允许重试或转手动操作。

#### T5: 规则、候补、审批、签到、管理员调整与审计

- **范围**：
  - 规则页；
  - 保护规则和动态规则展示；
  - 预订策略展示；
  - 我的候补与 offer 倒计时；
  - 审批箱；
  - 签到/no-show 历史；
  - 管理员调整和危险确认；
  - 审计时间线。

- **验收标准**：
  - 保护规则不可编辑；
  - 504 规则连续修改后，规则、日历、平面图状态一致；
  - 候补 offer 显示队列位置、目标空间、精确时段和 5 分钟倒计时；
  - 审批通过前明确“申请中，不代表预订成功”；
  - 管理员调整必须列出影响对象和原因；
  - 审计展示 before/after 业务字段快照。

#### T6: mobile、dark、a11y、视觉回归与 E2E

- **范围**：
  - mobile 布局收口；
  - dark mode 收口；
  - keyboard 和 screen reader 语义；
  - Playwright E2E UI 覆盖；
  - Playwright screenshot 视觉基线；
  - axe 或等价自动 a11y 检查；
  - 人工视觉验收清单。

- **验收标准**：
  - 1440×900、1280×800、390×844、430×932 通过；
  - 键盘可完成预约、取消、候补接受、签到、proposal 确认/拒绝；
  - 工作台、冲突、组合预约、504 规则纠错、候补 offer、审批箱、平面图保存视觉基线；
  - Agent streaming 前后无明显 layout shift；
  - 自动化检查、E2E、人工视觉和真实 API 接入状态分开报告。

---

## 影响范围

- `packages/ui/`：design tokens、primitive、业务组件、响应式 layout。
- `apps/web/src/app/`：页面、layout、route 组、UI route adapters。
- `apps/web/src/components/` 或项目约定组件目录：工作台、日程、空间、平面图、Agent UI、管理视图。
- `tests/e2e/`：UI、响应式、无障碍和视觉基线测试。
- `docs/rfcs/0005-premium-product-ui.md`：本 RFC 草稿。
- `docs/rfcs/meta/0005-premium-product-ui.json`：待 `ncoder rfc init` 创建。

---

## 测试方案

### 组件测试

覆盖：

- 状态标签：可用、占用、禁用、冲突、hold、待审批、已签到、未签到释放；
- loading、error、empty、offline、forbidden、conflict、provider unavailable；
- proposal 面板；
- offer 倒计时；
- 权限分支；
- 响应式分支；
- dialog/sheet focus trap；
- keyboard 操作。

### 集成测试

- UI adapters 只消费 `packages/contracts`；
- mock fixture 与真实 API response shape 一致；
- mutation 成功后触发 query invalidation；
- action 成功后页面刷新到真实状态；
- 错误码映射到稳定 UI 行为；
- Agent streaming 事件渲染不导致 layout shift。

### E2E 测试

Playwright 覆盖：

- 工作台查看今日状态；
- 日程日/周/可用时段矩阵切换；
- 空间列表过滤；
- 平面图打开 inspector；
- Agent 查询小会议室；
- Agent proposal 确认预约；
- 冲突后展示原因和替代建议；
- 候补 offer 接受/放弃；
- 审批箱批准/拒绝；
- 签到/no-show 历史；
- 管理员调整危险确认；
- mobile 底部导航和 Agent sheet。

### 视觉基线

使用 Playwright screenshot + 本地 diff，保存以下关键状态：

- 工作台；
- 冲突状态；
- 组合预约；
- 504 规则纠错；
- 候补 offer；
- 审批箱；
- 平面图；
- Agent proposal；
- mobile 日程；
- dark mode 工作台。

### 无障碍验证

- axe 或等价自动检查；
- 键盘完成核心流程；
- focus ring 清晰；
- dialog/sheet 正确管理焦点和 Escape；
- 错误提示与字段关联；
- streaming live region 克制；
- 对比度满足 WCAG AA。

---

## 人工视觉验收

验收人员应确认：

- 首屏一眼可识别产品名称、当前日期、核心日程和 Agent 入口；
- 5 秒内能找到今天空闲房间、日/周切换和自然语言输入；
- 视觉没有模板化大卡片墙、装饰性渐变或无意义插画；
- 密集日程仍可扫描；
- 组合预约、保护规则、动态禁用、候补/offer、审批、签到和冲突具有不同且一致的视觉语义；
- 各种长度的中文房间名、标题和错误信息不溢出；
- 鼠标、键盘、触控和 reduced motion 均可完成核心流程；
- 不出现页面级横向滚动、内容遮挡、按钮文本溢出或 dialog 越界。

---

## 未解决的问题

无。当前 RFC-0005 所需的产品界面、视觉系统、mock fixture 边界、视觉基线方案和与 A/C 的 contract 边界均已明确。若 RFC-0002 contracts 合入后出现必须修改的 UI contract，应先提出 contract diff 并评审，再更新本 RFC。

---

## 参考资料

- `docs/rfcs/0001-agentic-meeting-platform.md`
- `docs/rfcs/meta/0001-agentic-meeting-platform.json`
- `docs/agent-prompts/developer-b-product-ui.md`
- `docs/agent-prompts/README.md`
- WAI-ARIA Authoring Practices
- WCAG 2.2 AA
- Playwright screenshot / visual regression
