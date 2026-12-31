---
title: 疆域编年三轮修复：图例折叠多余边框、前锋旗帜、换朝失地过渡
priority: P2
created: 2026-12-07 13:50:46
updated: 2026-12-07 19:07:23
---

# 疆域编年三轮修复：图例折叠多余边框、前锋旗帜、换朝失地过渡

## 目标

图例卡折叠态无多余边框；推演前锋标记层级提升并改为军旗造型；王朝切换时疆域逐步丢失而非硬切换

## 范围

- 包含：`src/pages/ancient/china-territory/`（leaflet-scene.ts / territory-chronicle.css / chronicle-map-panel.tsx 及测试）；合并 origin/main（d46e6c3 llm.txt，#17）到当前分支
- 不包含：不动 `.tch-control-strip` 旧选择器、Leaflet 瓦片组合、`territory-overlays.ts` 纯 spec 层；不重开已下线的品秩全景/职官沿革页

## 实施任务

- [x] 合并 origin/main 到 feat/territory-chronicle
- [x] 定位并移除折叠态 .tch-map-legend 多余 border
- [x] 前锋 .tch-front 提高 z 层并改为军队旗帜造型
- [x] 换期/换朝时旧疆域逐块淡出丢失，再引入新政权疆域
- [x] 按真实历史修正隋/唐/西夏/蒙古/柔然/明/西汉/清 疆域环与区域裁剪窗（河西连通、西域范围、清代外东北与蒙藏青新拼接）
- [x] 跑 pnpm lint / typecheck / test / test:coverage / build 全绿

## 完成标准

- [x] code: 实现、迁移和文档均已完成，不保留双轨逻辑
- [x] linter_result: `corepack pnpm lint` 退出码为 0
- [x] unit_test_result: 新增边界测试通过，关键包覆盖率不低于 90%
- [x] func_test_result: 对应场景完成真实进程验证
- [x] status: 状态、剩余风险和回滚方式已记录

## 风险与回滚

- 风险：换朝失地过渡改在 leaflet-scene（jsdom 无 WebGL/Leaflet 布局，不在覆盖率内），视觉回归需真机浏览器验证；`interpolate-size` 宽度过渡依赖 Chromium 129+，非支持浏览器退化为瞬时
- 回滚：三个改动各自独立（CSS border、.tch-front 造型、换期过渡时序），git revert 单个提交即可

## 进度日志

- 2026-12-07 13:50:46 创建（planing）
- 2026-12-07 13:54:31 完成 #1 合并 origin/main 到 feat/territory-chronicle
- 2026-12-07 13:54:31 git merge origin/main 无冲突，ahead 2（llm.txt d46e6c3 + merge commit）
- 2026-12-07 19:07:01 完成 #2 定位并移除折叠态 .tch-map-legend 多余 border
- 2026-12-07 19:07:01 完成 #3 前锋 .tch-front 提高 z 层并改为军队旗帜造型
- 2026-12-07 19:07:01 图例卡背景改不透明 #0d1117；.tch-front 改燕尾军旗 SVG + tchWarTopPane/tchInsetWarTopPane 层级，浏览器实测 hasSvg=true w18h24 animation=tch-front-sway
- 2026-12-07 19:07:01 完成 #4 换期/换朝时旧疆域逐块淡出丢失，再引入新政权疆域
- 2026-12-07 19:07:01 leaflet-scene 换期时为失地环追加失地级联淡出，再引入新政权图层；CDP 连续切换 6 个朝代无异常
- 2026-12-07 19:07:02 完成 #5 按真实历史修正隋/唐/西夏/蒙古/柔然/明/西汉/清 疆域环与区域裁剪窗（河西连通、西域范围、清代外东北与蒙藏青新拼接）
- 2026-12-07 19:07:02 隋唐河西连通至疏勒、西夏河西四州、蒙古/柔然草原、明山东闽南、清外东北与蒙藏青新拼接，另补 chronicle-data/ring-coverage/territory-regions 定点断言
- 2026-12-07 19:07:02 完成 #6 跑 pnpm lint / typecheck / test / test:coverage / build 全绿
- 2026-12-07 19:07:02 pnpm lint exit=0（4 条既有 CSS descending-specificity warning）；typecheck/build exit=0；test 800 passed；coverage stmt 93.62 / branch 81.84 / func 93.52 / line 95.29
- 2026-12-07 19:07:12 完成 #1 合并 origin/main 到 feat/territory-chronicle
- 2026-12-07 19:07:12 无遗留 TODO / 双轨分支；临时审计文件 __analysis.test.ts 已删除
- 2026-12-07 19:07:13 完成 #2 定位并移除折叠态 .tch-map-legend 多余 border
- 2026-12-07 19:07:13 pnpm lint exit=0（仅 4 条 noDescendingSpecificity warning，不阻断）
- 2026-12-07 19:07:13 完成 #3 前锋 .tch-front 提高 z 层并改为军队旗帜造型
- 2026-12-07 19:07:13 pnpm test 87 files / 800 tests passed；coverage 93.62/81.84/93.52/95.29 全高于阈值 93/80/90/94
- 2026-12-07 19:07:13 完成 #4 换期/换朝时旧疆域逐块淡出丢失，再引入新政权疆域
- 2026-12-07 19:07:13 headless Chrome 1440x900 截图核对 清1800 隋609 唐755 西夏/北宋1100 明1500 东汉50：疆域形状、河西走廊、新疆、西藏均已填充，无控制台异常
- 2026-12-07 19:07:14 完成 #5 按真实历史修正隋/唐/西夏/蒙古/柔然/明/西汉/清 疆域环与区域裁剪窗（河西连通、西域范围、清代外东北与蒙藏青新拼接）
- 2026-12-07 19:07:14 剩余风险：疆域仍为示意环，受平滑与陆地掩模影响面积略大于原始环；Leaflet 过渡不在覆盖率内，仅浏览器验证。回滚：UI 三项与疆域数据分两次提交，git revert 对应提交即可
- 2026-12-07 19:07:22 完成 #7 code: 实现、迁移和文档均已完成，不保留双轨逻辑
- 2026-12-07 19:07:22 无遗留 TODO / 双轨分支；临时审计文件 __analysis.test.ts 已删除
- 2026-12-07 19:07:22 完成 #8 linter_result: `corepack pnpm lint` 退出码为 0
- 2026-12-07 19:07:22 pnpm lint exit=0（仅 4 条 noDescendingSpecificity warning，不阻断）
- 2026-12-07 19:07:22 完成 #9 unit_test_result: 新增边界测试通过，关键包覆盖率不低于 90%
- 2026-12-07 19:07:22 pnpm test 87 files / 800 tests passed；coverage 93.62/81.84/93.52/95.29 全高于阈值 93/80/90/94
- 2026-12-07 19:07:23 完成 #10 func_test_result: 对应场景完成真实进程验证
- 2026-12-07 19:07:23 headless Chrome 1440x900 截图核对 清1800 隋609 唐755 北宋1100 明1500 东汉50：河西走廊、新疆、西藏均已填充，无控制台异常
- 2026-12-07 19:07:23 完成 #11 status: 状态、剩余风险和回滚方式已记录
- 2026-12-07 19:07:23 剩余风险：疆域仍为示意环，受平滑与陆地掩模影响面积略大于原始环；Leaflet 过渡不在覆盖率内，仅浏览器验证。回滚：UI 三项与疆域数据分两次提交，git revert 对应提交即可
- 2026-12-07 19:07:23 归档：任务与完成标准全部满足
