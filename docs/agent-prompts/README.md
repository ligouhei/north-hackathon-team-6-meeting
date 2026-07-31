# 三人 Coding Agent 启动说明

本目录中的三个文件都是可直接完整粘贴给 Coding Agent 的执行指令。不要只截取其中一段；每份 prompt 都包含该开发者的所有权、RFC 门禁、实现范围、测试和交付格式。

## 启动顺序

1. 先启动开发者 A，使用 `developer-a-platform-domain.md`。A 首先交付 RFC-0002 的共享工程基线。
2. A 推送 `feat/rfc-0002-foundation` 并报告 foundation commit 后，开发者 B、C 可以同时启动：
   - B 使用 `developer-b-product-ui.md`；
   - C 使用 `developer-c-agent-runtime.md`。
3. A 在 RFC-0002 合入 `main` 后继续 RFC-0003；B、C 分别开发 RFC-0005、RFC-0004。三条线并行。
4. RFC-0003/0004/0005 合入后，A 主导 RFC-0006 全链路集成，B/C 只在各自所有权目录内配合。
5. RFC-0006 完成后，C 主导 RFC-0007 冻结交付；A 负责数据/性能，B 负责视觉/无障碍。

如果 B/C 启动时 RFC-0002 尚未完成，他们可以阅读 RFC、创建自己的 child RFC 草稿并等待评审，但不得提前另建脚手架、复制 contracts 或自行选择第二套技术栈。

## 固定分工

| 开发者 | 主责 RFC | 目录所有权 | 后续职责 |
| --- | --- | --- | --- |
| A | RFC-0002、RFC-0003、RFC-0006 | `packages/contracts`、`packages/domain`、`packages/db`、业务 API | 地基、领域、集成主负责人 |
| B | RFC-0005 | `packages/ui`、Web 页面与交互、UI E2E/视觉基线 | 产品视觉与无障碍收口 |
| C | RFC-0004、RFC-0007 | `packages/agent`、Agent API/stream、真实模型 smoke、交付脚本 | Agent Runtime 与最终交付主负责人 |

共享文件如 workspace 配置、lockfile、`docs/rfcs/README.md` 和 CI 可能产生冲突。每个 Agent 修改前必须先 fetch/rebase；只提交本 RFC 必需的改动，不得覆盖其他人的提交。

## 统一交付规则

- 总 RFC：`docs/rfcs/0001-agentic-meeting-platform.md`，状态已为 `accepted`。
- RFC metadata 只使用 `ncoder rfc` 修改，禁止手改 `docs/rfcs/meta/*.json`。
- 每个 child RFC 最多六个子任务，设计经人类明确接受后才实现。
- 一个 child RFC 使用一个 feature branch 和一个 PR；不直接向 `main` push，不自行 merge。
- commit author 使用 `PinxueGuo <PinxueGuo@users.noreply.github.com>`。
- commit、PR 和源文件中不添加 AI/Coding Agent 署名、`Co-authored-by` 或 generated-by 文案。
- 不提交 secret、真实 API key、`.env.local`、数据库运行文件、浏览器缓存或临时任务文件。
- 自动化检查、真实模型 smoke、人工视觉检查和部署/演示验证必须分别报告，不能互相替代。
