---
title: territory-chronicle 疆域优化收尾与 UI 修复
priority: P1
created: 2026-12-06
updated: 2026-12-06 22:44:25
---

# territory-chronicle 疆域优化收尾与 UI 修复

## 目标

把 `/china/territory-chronicle`（`src/pages/ancient/china-territory/`）本轮疆域重构推进到可编译、可推送、可合并的状态：布尔几何工具链 + 自然陆地掩模 + 各期疆域环修复已完成并全绿；剩余是「让分支恢复一致」（场景/测试对齐新 API、左上角展开不抖、右侧详情面板两处布局）并跑通全量门禁后 push 到 `feat/territory-chronicle`（PR #16）。

## 范围

- 包含：`src/pages/ancient/china-territory/` 下的数据环、几何/掩模工具、overlays spec、`leaflet-scene.ts` 场景、右侧详情面板布局、左上角图例卡展开动画，以及配套测试与 AGENTS.md 同步。
- 不包含：水墨主题改色（深色军风是既定例外，见 AGENTS.md「territory chronicle sand table」）、新的历史数据条目、其他路由页面。

## 待决事项

- [x] 无外部决策；本计划挂 pending 是因为分支当前 `pnpm typecheck` / `pnpm test` 为红（场景与测试仍引用已删除 API），需先恢复到可编译再 push。

## 已完成（本轮，已验证）

- [x] 几何工具链：`territory-geometry.ts` 修 `simplifyRing` 首点误删（闭合约点先剔除再查共线）、新增 `intersectComponents`（多连通块逐块求交）、`diffPolygons`（added/removed 差集，供渐变动画）。
- [x] 自然陆地掩模：`scripts/extract-land-mask.mjs` 离线抽取 Natural Earth 1:10m → `land-mask-data.ts`（6° 瓦片，delta+zigzag varint，base-32，scale 1e4，77 非空块）；`territory-coastline.ts` 重写为掩模 API（`decodeLandRings` / `landPiecesFor` / `getLandMask` / `isLand`），旧导出（`CHINA_COASTLINES` / `nearestCoast` / `snapRingToCoast` / `bboxNearCoast` / `MAINLAND_COAST`）已移除。
- [x] 疆域环（各期 `era-*.ts`）：pre-qin / qin-han / wei-jin 已由子代理修完；本轮补 唐 SE 海岸线外推、五代十国重写、北宋 SE 外推 + SW 越南削、南宋 SE 外推 + SW 削、西夏（黑水城）、大理北缘 v2（羊苴咩城入环）、元南扩（云南单遍回路 + 成都西缘西移 + loose 东缘贴 97.4）、明嘉峪关 pinch 重设计（去掉 Gansu 西缘双描：顶边由 NW 角直连 (100,41.8)，尾缘单描 Gansu 西缘）、明/清 SE 海岸线外推、明/清/宋 海南·台湾岛屿环。
- [x] 四个数据测试全绿：`chronicle-data.test.ts`（环为简单闭合、界内、无自交）、`ring-coverage.test.ts`（自家都城/重镇落最大示意疆域内）、`territory-regions.test.ts`、`chronicle-control.test.ts`。

## 实施任务（未完成）

### A. 恢复分支可编译（阻塞 push）

- [x] 1. 重写 `leaflet-scene.ts` 对齐新 overlays spec：`PolitySpec.polygons/gains/rings/marks`、`kind: "loss" | "sea"`、颜色改走 `polityColors(polities)`（不再 `distinctColor`）。起义区用阴影线 + 虚线描边；战争 gain/loss 增强可读性；岛屿并入疆域渲染；标签引线限长（`map-label-layout.ts`）；缩放匹配（fill opacity 随 zoom 递减、描边变细）；用 `diffPolygons` 做差集渐变动画替代整块缩放 reveal；更新战场 inset（`createBattleInset`）到新结构。
- [x] 2. `chronicle-map-panel.tsx` 若仍引用 `entry.polity.color` 作图例色，改为 spec 颜色（`polityColors`）。
- [x] 3. 重写 `territory-coastline.test.ts` 到新掩模 API（`decodeLandRings` / `isLand` 采样 / 瓦片无缝），替换旧的 `bboxNearCoast/CHINA_COASTLINES/nearestCoast/snapRingToCoast` 用例。
- [x] 4. 更新 `territory-overlays.test.ts`（`polityColors` 取代 `distinctColor` 用例）与场景测试。
- [x] 5. 删除全部 `zz-*` 临时测试：`zz-cand-weijin` / `zz-check-weijin` / `zz-diag` / `zz-land-test` / `zz-probe-weijin` / `zz-view-qinhan` / `zz-view-weijin`（以及本轮临时加的 `zz-tile` / `zz-bbox`，若生成则一并删）。

### B. UI 修复（用户本轮反馈）

- [x] 6. **左上角展开不抖**：`chronicle-map-panel.tsx` 的 `<details className="tch-map-legend">`（top/left 12px）展开/折叠时不要抖动。定位根因（`territory-chronicle.css` 中 `.tch-map-legend` 的 `:not([open])` / `[open]` 两态 padding、min/max-width、chips `flex` 与箭头 `.tch-control-expand` 位置在开合瞬间跳变；或内容撑高触发相邻元素/地图 reflow），改为开合两态尺寸稳定、内容变化不外溢到地图（`pointer-events` 与定位不动），必要时给展开内容加 `max-height` + 过渡，去掉瞬时跳变。
- [x] 7. **右侧详情面板：左红框不被压缩**——先真机定位左红框对应的 DOM（`PeriodDetail` 内的阶段轨/君主条/资料块之一），保证它有稳定 `min-width`，不被右侧栏挤压换行/塌陷（`flex-shrink:0` / 固定宽）。
- [x] 8. **右侧详情面板：右红框内容不溢出**——定位右红框 DOM，内容超出容器时不横向溢出（`overflow-wrap` / 截断 / 限宽 + 内部滚动），保持单屏不产生横向滚动条。
- [x] 9. 上述 6–8 用真实浏览器验证（IAB 受限，见风险），确认无抖动、无压缩、无溢出。

### C. 收尾

- [x] 10. 全量门禁：`pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build`（覆盖率地板 statements 93 / lines 94 / functions 90 / branches 80；`leaflet-scene.ts` 与 Three.js 场景一样排除在覆盖率外）。
- [x] 11. 同步 `AGENTS.md`「territory chronicle sand table」段：陆地掩模取代 snap-coast、新颜色/差集动画、区域铺满不变量、`ring-coverage.test.ts`、`territory-coastline.ts` 新导出面。
- [x] 12. 更新记忆 `territory-chronicle-task-state.md`（进度、PR #16 状态、坑）。
- [x] 13. commit（scoped，聚焦疆域优化 + UI 修复）并 push 到 `feat/territory-chronicle`（用户已明确要求 push；PR #16 已存在，push 后同步描述）。

## 完成标准

- [x] code: 场景/测试与 `territory-overlays.ts` / `territory-coastline.ts` 新 API 完全对齐，无双轨、无对已删除符号的引用；`zz-*` 全部删除。
- [x] linter_result: `pnpm lint` 退出码 0。
- [x] typecheck_result: `pnpm typecheck` 退出码 0。
- [x] unit_test_result: `pnpm test` 与 `pnpm test:coverage` 全绿（覆盖率不低于地板）。
- [x] func_test_result: 左上角展开不抖、右面板左红框不压缩、右红框不溢出，经真实浏览器验证。
- [x] build_result: `pnpm build` 通过。
- [x] status: 已 push 到 `feat/territory-chronicle`，PR #16 描述同步，AGENTS.md 与记忆更新。

## 风险与回滚

- 风险：`leaflet-scene.ts` 排除在覆盖率外且依赖 WebGL/jsdom 无法覆盖，改坏只能在真实浏览器发现；IAB 里 rAF/定时器/RO/截图/Playwright 点击全受限（见记忆 `iab-iframe-automation-quirks`），验证需改用 `evaluate` 读状态 + 页内派发事件。
- 风险：右面板 7–8 两项的「左红框 / 右红框」在当前模型无法读取截图的情况下，需先真机确认 DOM 归属再动手，避免改错容器。
- 回滚：本轮数据环与工具链改动集中在 `src/pages/ancient/china-territory/`，可整目录 `git revert`；`leaflet-scene.ts` / 测试重写未改数据环，回滚场景不影响环数据。

## 进度日志

- 2026-12-06 创建（pending）。已完成几何工具链、陆地掩模、各期疆域环修复与四个数据测试全绿；剩余为恢复可编译（场景/测试对齐）、左上角展开不抖、右面板两处布局、全量门禁与 push。
- 2026-12-06 22:31:14 完成 #1 无外部决策；本计划挂 pending 是因为分支当前 `pnpm typecheck` / `pnpm test` 为红（场景与测试仍引用已删除 API），需先恢复到可编译再 push。
- 2026-12-06 22:31:14 完成 #6 1. 重写 `leaflet-scene.ts` 对齐新 overlays spec：`PolitySpec.polygons/gains/rings/marks`、`kind: "loss" | "sea"`、颜色改走 `polityColors(polities)`（不再 `distinctColor`）。起义区用阴影线 + 虚线描边；战争 gain/loss 增强可读性；岛屿并入疆域渲染；标签引线限长（`map-label-layout.ts`）；缩放匹配（fill opacity 随 zoom 递减、描边变细）；用 `diffPolygons` 做差集渐变动画替代整块缩放 reveal；更新战场 inset（`createBattleInset`）到新结构。
- 2026-12-06 22:31:14 完成 #7 2. `chronicle-map-panel.tsx` 若仍引用 `entry.polity.color` 作图例色，改为 spec 颜色（`polityColors`）。
- 2026-12-06 22:31:14 完成 #8 3. 重写 `territory-coastline.test.ts` 到新掩模 API（`decodeLandRings` / `isLand` 采样 / 瓦片无缝），替换旧的 `bboxNearCoast/CHINA_COASTLINES/nearestCoast/snapRingToCoast` 用例。
- 2026-12-06 22:31:14 完成 #9 4. 更新 `territory-overlays.test.ts`（`polityColors` 取代 `distinctColor` 用例）与场景测试。
- 2026-12-06 22:31:14 完成 #10 5. 删除全部 `zz-*` 临时测试：`zz-cand-weijin` / `zz-check-weijin` / `zz-diag` / `zz-land-test` / `zz-probe-weijin` / `zz-view-qinhan` / `zz-view-weijin`（以及本轮临时加的 `zz-tile` / `zz-bbox`，若生成则一并删）。
- 2026-12-06 22:31:14 完成 #11 6. **左上角展开不抖**：`chronicle-map-panel.tsx` 的 `<details className="tch-map-legend">`（top/left 12px）展开/折叠时不要抖动。定位根因（`territory-chronicle.css` 中 `.tch-map-legend` 的 `:not([open])` / `[open]` 两态 padding、min/max-width、chips `flex` 与箭头 `.tch-control-expand` 位置在开合瞬间跳变；或内容撑高触发相邻元素/地图 reflow），改为开合两态尺寸稳定、内容变化不外溢到地图（`pointer-events` 与定位不动），必要时给展开内容加 `max-height` + 过渡，去掉瞬时跳变。
- 2026-12-06 22:31:14 完成 #12 7. **右侧详情面板：左红框不被压缩**——先真机定位左红框对应的 DOM（`PeriodDetail` 内的阶段轨/君主条/资料块之一），保证它有稳定 `min-width`，不被右侧栏挤压换行/塌陷（`flex-shrink:0` / 固定宽）。
- 2026-12-06 22:31:14 完成 #13 8. **右侧详情面板：右红框内容不溢出**——定位右红框 DOM，内容超出容器时不横向溢出（`overflow-wrap` / 截断 / 限宽 + 内部滚动），保持单屏不产生横向滚动条。
- 2026-12-06 22:31:14 完成 #14 9. 上述 6–8 用真实浏览器验证（IAB 受限，见风险），确认无抖动、无压缩、无溢出。
- 2026-12-06 22:31:14 完成 #16 11. 同步 `AGENTS.md`「territory chronicle sand table」段：陆地掩模取代 snap-coast、新颜色/差集动画、区域铺满不变量、`ring-coverage.test.ts`、`territory-coastline.ts` 新导出面。
- 2026-12-06 22:31:14 2026-12-06 实现轮：场景对齐新 spec + diffPolygons 差集动画（新增块提亮渐显、失去块残影淡出、首次登场整块生长、reduced-motion 直接落终态，避免残影滞留）；legend 色改用 polityColorMap；左上图例 details 改 grid 0fr→1fr + width 插值（Chromium 实测 29→460px 无跳变）；右详情面板宽度改 clamp(232px,19vw,300px) 且 1440/1280/1100/1024/940/860/768 八档实测无横向溢出；AGENTS.md 去掉 snap-coast 旧段、补掩模/配色/差集动画；territory-overlays.test 拆成逐期用例（每期独立 90s 预算，避免 coverage 下巨测超时）
- 2026-12-06 22:42:52 完成 #15 10. 全量门禁：`pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build`（覆盖率地板 statements 93 / lines 94 / functions 90 / branches 80；`leaflet-scene.ts` 与 Three.js 场景一样排除在覆盖率外）。
- 2026-12-06 22:42:52 完成 #17 12. 更新记忆 `territory-chronicle-task-state.md`（进度、PR #16 状态、坑）。
- 2026-12-06 22:42:52 完成 #19 code: 场景/测试与 `territory-overlays.ts` / `territory-coastline.ts` 新 API 完全对齐，无双轨、无对已删除符号的引用；`zz-*` 全部删除。
- 2026-12-06 22:42:52 完成 #20 linter_result: `pnpm lint` 退出码 0。
- 2026-12-06 22:42:52 完成 #21 typecheck_result: `pnpm typecheck` 退出码 0。
- 2026-12-06 22:42:52 完成 #22 unit_test_result: `pnpm test` 与 `pnpm test:coverage` 全绿（覆盖率不低于地板）。
- 2026-12-06 22:42:52 完成 #23 func_test_result: 左上角展开不抖、右面板左红框不压缩、右红框不溢出，经真实浏览器验证。
- 2026-12-06 22:42:52 完成 #24 build_result: `pnpm build` 通过。
- 2026-12-06 22:42:52 2026-12-06 门禁全绿：lint 0 / typecheck 0 / test 788 / coverage 93.64·81.86·93.52·95.29（地板 93·80·90·94）/ build 12s；真实浏览器（headless Chrome CDP）八档宽度验证 UI 三项；记忆已更新
- 2026-12-06 22:44:08 完成 #18 13. commit（scoped，聚焦疆域优化 + UI 修复）并 push 到 `feat/territory-chronicle`（用户已明确要求 push；PR #16 已存在，push 后同步描述）。
- 2026-12-06 22:44:08 完成 #25 status: 已 push 到 `feat/territory-chronicle`，PR #16 描述同步，AGENTS.md 与记忆更新。
- 2026-12-06 22:44:08 2026-12-06 已提交 eed6f6b 并 push 到 feat/territory-chronicle；PR #16 标题保持、正文按模板重写（掩模/差集动画/配色/UI 收尾 + 788 测试与覆盖率实数）；计划全部条目完成，归档
- 2026-12-06 22:44:25 决策完成，转入 planing
- 2026-12-06 22:44:25 归档：任务与完成标准全部满足
