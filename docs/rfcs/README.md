# Project RFCs

本目录保存“会序”项目的 RFC 设计工件。RFC 是架构、产品契约、并行边界和验收标准的 single source of truth。

## 状态说明

| 状态 | 说明 |
| --- | --- |
| `draft` | 草稿，等待评审 |
| `accepted` | 已接受，可以按 DAG 实现 |
| `implementing` | 至少一个子任务实现中 |
| `implemented` | 所有子任务已完成并验证 |
| `superseded` | 已被后续 RFC 取代 |
| `rejected` | 未采用 |

## RFC 列表

| RFC | 标题 | 状态 | 优先级 |
| --- | --- | --- | --- |
| [RFC-0001](./0001-agentic-meeting-platform.md) | Agent 驱动的本地会务系统总体架构 | accepted | P0 |

## 编号与协作规则

- 使用四位连续编号，从 `0001` 开始；
- 正式创建前同时检查本地文件和 open PR，避免三人并行撞号；
- 每份 RFC 同时包含 Markdown 设计文档和 `meta/*.json` 状态文件；
- metadata 只能通过 `ncoder rfc` 修改，不得手改 JSON；
- child RFC 的 `requires` 必须引用其前置 RFC；
- 单份 RFC 最多六个子任务，一个子任务对应一个独立变更集；
- 实现若偏离已接受设计，先修订 RFC，再继续开发。
