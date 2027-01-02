# plans/

计划生命周期：目录即状态，进度即文件内 checkbox 数量。

| 状态 | 目录 | 含义 |
| --- | --- | --- |
| planing | `plans/planing/` | 已设计拆解，可以开工 |
| pending | `plans/pending/` | 被产品/安全/发布/平台决策或阻塞项卡住，等前置条件 |
| archive | `plans/archive/` | 完成；只读，仅可纠错 |

## 优先级

- **P0**：边界逃逸、凭据泄露、错写工作区、不可控破坏。
- **P1**：核心功能不可达、恢复不完整、门禁损坏（如分支当前 typecheck/test 为红）。
- **P2**：其余（体验优化、收尾、文档同步）。

## 完成标准（DoD）

每份计划自带「完成标准」，默认包含：code（实现完成、无双轨）、linter_result（`pnpm lint` 0）、unit_test_result（`pnpm test` / `pnpm test:coverage` 全绿且不低于地板）、func_test_result（真实浏览器验证 UI 类改动）、build_result（`pnpm build` 通过）、status（剩余风险与回滚记录）。全部勾完才可移入 `archive/`。

## 操作

用 `plan-flow` skill 的脚本（`python3 ~/.agents/skills/plan-flow/scripts/plan_flow.py`，`--root` 指向本目录）做 `new` / `status` / `show` / `tick` / `move`；文件命名 `NN-slug.md`，进度日志追加在「## 进度日志」下。
