# 中国古代全览

中国古代全览是一个以编年视角组织中国古代史材料的 React 单页应用。项目聚合朝代更替、民族关系、战争线索、治国政策、制度沿革与外部 HTML 资源，提供沉浸式首页、3D 时间长河、朝代政策全览、疆域与民族图谱（疆域变迁 / 民族迁徙 / 边疆治理）和资源化专题阅读路径。

## 预览地址

线上站点由 Vercel 提供服务：

- 自定义域名：https://china.chaosmic.cn/

> 早期文档中列出的 `https://yanhuang.netlify.app/` 站点已不存在（返回 404），故不再列出。Vercel 自动分配的生产部署 URL 处于密码保护状态，不能作为公开预览地址；对外访问请使用上面的自定义域名。

## 核心内容与截图

| 页面 | 预览地址 | 内容 | 截图 |
| --- | --- | --- | --- |
| 首页 | https://china.chaosmic.cn/ | 水墨风首页、画卷入场动画与全局换色入口。核心入口以大图轮播呈现：每个专题一张真实页面截图 + 读图注释，缓慢淡入淡出自动播放（悬停/聚焦/减少动态效果时暂停），可箭头、分页点或方向键切换。画卷入场动画播过一次后 7 天内不再展示，时间戳存储在 `localStorage`；主题色偏好同样存储在 `localStorage`。 | ![中国古代全览首页](./screenshots/home.webp) |
| 时间长河 | https://china.chaosmic.cn/history/timeline | 基于 Three.js 的 3D 朝代与少数民族关系漫游，包含主时间轴、战争连线、民族副线、吞并箭头、朝代筛选与时间范围筛选。 | ![3D 时间长河](./screenshots/china-timeline.webp) |
| 政策全览 | https://china.chaosmic.cn/history/policies | 按朝代整理核心政策、制度机构、历史人物、疆域治理与文化科技内容。 | ![朝代政策全览](./screenshots/china-policies.webp) |
| 全部图谱 | https://china.chaosmic.cn/territory/atlas | 疆域变迁、民族迁徙、边疆治理三类材料整合到同一张现今疆域省界底图上：左侧一张铺平的可折叠菜单按专题分节、按朝代分组，选中条目朱色高亮并局部放大；切换朝代叠加该朝疆域示意与都城、大城市标记；近距离标注用引导线错开，悬停展开条目详情与史料出处。 | - |
| 疆域变迁 | https://china.chaosmic.cn/territory/atlas/territory | 总览页的疆域预设图层：可点击时间轴（前111—1330）切换六幅疆域快照，都城与代表性控制节点锚定在真实省界底图上，面积估算写明分歧口径。 | - |
| 民族迁徙 | https://china.chaosmic.cn/territory/atlas/migration | 总览页的迁徙预设图层：八条迁徙路线（汉唐宋元）以经纬度途经点绘制在真实底图上，流动光点与画线动画模拟去向，可整屏全览。 | - |
| 边疆治理 | https://china.chaosmic.cn/territory/atlas/frontier | 总览页的边疆预设图层：八项边疆制度（西域都护府、羁縻州县、榷场、行省、宣政院等）的治所方印地图，逐项标注辖区与资料出处。 | - |
| 历代疆域编年 | https://china.chaosmic.cn/territory/territory-chronicle | 夏至清二十期的疆域编年战争沙盘：卫星影像底图（Esri World Imagery + 高德注记）上逐朝绘制疆域示意范围、历史都城、郡州府区划采样、长城边防与代表战争（约 50 场，附史料出处），分裂期按政权分色；底部编年时间轴支持自动播放逐期推演，战争点击后地图聚焦战场并绘出行军箭头。深色军事沙盘视觉，与图谱页的 SVG 底图互为补充。 | - |
| 职官制度 | https://china.chaosmic.cn/history/officials | 把职官图谱与品级对照收进一个总目，两份页面内容各自保留；两个视图页头都可返回总目。官制的编年沿革仍读制度沿革里的官制专题，不另开重复页面。 | - |
| 制度沿革 | https://china.chaosmic.cn/history/institutions | 赋役、律令、科举与礼制四大专题：左侧条目目录 + 右侧内容的应用式版式，沿革以编年体时间轴呈现，附关键条目表。 | - |
| 科举与仕途 | https://china.chaosmic.cn/history/imperial-exam | 拆分为三个子页（左侧条目目录）：登科之阶按「一科三年」时间轴逻辑铺开明清科举全程（①童试→②乡试→③放榜→④进京赶考→⑤会试→⑥殿试→⑦铨选授官），每站配贡院、金榜、殿试卷、夹带实物等真实馆藏影像佐证难度，右侧读书人晋身之路漏斗 + 底部三年一科节奏轴；历代官途逐朝拆解先秦至清八朝的入仕途径与晋升机制（察举、九品中正、铨选、磨勘、考满考察、京察大计），每朝配一份正史本传履历样本；对照一览收束为横向对照表。 | - |
| HTML 专题资源 | https://china.chaosmic.cn/culture/silk-road | 静态 HTML 资源通过 `iframe srcDoc` 隔离渲染，并由 `resources/html-resource/*.json` 提供首页卡片的截图文件名与读图注释等元数据。缺少元数据的 HTML 会被自动过滤。 | - |
| 台湾专题 | https://china.chaosmic.cn/region/taiwan | 五卷分页：地形剖面与经纬度投影地图、岛屿编年、风土人情，以及 1895—1945 年日治与 1947 年之后的近代，逐节标注资料出处。内容存于 `resources/html-data/taiwan.json`，渲染逻辑在 `resources/html/taiwan.html`。 | - |
| 解放战争交互图 | https://china.chaosmic.cn/region/liberation-war | 1946—1951 战局沙盘：真实省界地形上的攻防连线、包围圈与起义/和平解放部署，可拖动时间轴逐阶段推演。 | - |
| 四渡赤水交互沙盘 | https://china.chaosmic.cn/region/siduchishui | 1935 年 1 月至 5 月中央红军四渡赤水的十阶段地图沙盘：双方部队与渡口、行军路线、战况速报与兵力对比，可播放或拖动时间轴；原始 HTML 原样嵌入 `iframe srcDoc`。 | - |
| 郑和下西洋 | https://china.chaosmic.cn/culture/zhenghe | 十五世纪远洋远征历史科普：等距经纬度投影世界地图上的七下西洋航线网络（1405—1433），可自动轮播逐次回放或点图例单独查看某次航程，串联亚非港口，并梳理时间线、核心航线与历史意义。 | - |
| 班超·西域之旅 | https://china.chaosmic.cn/military/ban-chao-journey | 班超出使西域全流程（73—101 AD，东汉）故事播放页：疆域编年同一套卫星底图停在东汉断面，14 个停靠点逐站读叙事与《后汉书》出处，全路线三色分段常显（未完成 / 已完成 / 当前），可播放、重放、复位取景，停靠点 hover 出固定卡（含现今对应位置）。 | - |

## 技术栈

| 领域 | 选型 |
| --- | --- |
| 框架 | React 19 + TypeScript |
| 构建 | Vite 8（Rolldown 内核） |
| 路由 | React Router 7 |
| 样式 | Tailwind CSS 4、shadcn/ui、Emotion |
| 动画 | GSAP、CSS Animation |
| 3D | Three.js |
| 质量 | Biome、TypeScript、Vitest、Testing Library |
| 分析 | Vercel Analytics |
| 包管理 | pnpm 10 |

## 环境要求

| 项目 | 版本 | 说明 |
| --- | --- | --- |
| Node.js | `>= 20.19.0` | Vite 8 的最低要求。**推荐 Node 22 LTS**，CI 也固定使用 Node 22。 |
| pnpm | `10.18.1` | 由 `package.json` 的 `packageManager` 字段锁定，推荐用 Corepack 启用 |

```bash
corepack enable   # 按 packageManager 字段启用指定 pnpm 版本
```

> Vercel 上 `engines.node: ">=20.19.0"` 会被解析到当前最新 LTS（目前为 Node 24.x）。本地与 CI 使用 Node 22 属于预期差异，两者都满足 `>= 20.19.0`。

## 本地开发

```bash
pnpm install
pnpm dev
```

默认开发地址为 `http://localhost:5173`。如果端口被占用，Vite 会自动切换到下一个可用端口。Vite dev server 自带 history fallback，因此 `/history/policies` 等深链接在开发环境可直接访问。

### 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动 Vite 开发服务器 |
| `pnpm lint` | 运行 Biome 检查（lint + format） |
| `pnpm lint:fix` | 自动修复 Biome 报告的问题 |
| `pnpm format` | 仅按 Biome 规则格式化 |
| `pnpm typecheck` | 运行 TypeScript 类型检查 |
| `pnpm test` | 运行 Vitest 单元测试 |
| `pnpm test:watch` | 以 watch 模式运行测试 |
| `pnpm test:coverage` | 运行测试并输出覆盖率（文本 / JSON / HTML） |
| `pnpm build` | 类型检查并构建生产产物到 `dist/` |
| `pnpm preview` | 本地预览生产构建，默认 `http://localhost:4173` |

## 质量门禁

提交前需要全部通过：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm build
```

测试覆盖率由 Vitest 强制校验：`statements ≥ 93`、`lines ≥ 94`、`functions ≥ 90`、`branches ≥ 80`。任一项低于阈值，`pnpm test:coverage` 会以非零码退出并让 CI 失败。

分支阈值低于其余三项是有意为之：剩余未覆盖分支几乎全是环境守卫（`typeof window === "undefined"`）和防御性回退——385 张政策卡片全部带有 `bg`/`content`/`impact`，419 条术语全部带有 `title`/`type`/`body`，这些回退在当前数据集下无法触发。把分支覆盖率推到 90% 需要删除全局对象或 mock 数据文件，那会让测试更糟。

GitHub Actions 会在 `main` 分支的 push 与 PR 上自动执行同一组检查，见 `.github/workflows/ci.yml`。

### 测试超时说明

`vite.config.ts` 中把 Vitest 的 `testTimeout` 放宽到 `20000`。政策全览与时间长河页面会渲染数据密集的 DOM 树，jsdom 下单次 `render()` 成本较高，5 秒默认值在负载较高的 CI runner 上余量不足。真实断言失败仍会立即报错，该设置只放宽时间预算，不会掩盖问题。

## 路由与资源机制

| 路径 | 说明 |
| --- | --- |
| `/` | 首页，展示核心入口、筹备中专题与资源聚合内容 |
| `/china` | 兼容旧入口，自动重定向到 `/history/timeline` |
| `/history/timeline` | Three.js 3D 时间长河 |
| `/history/policies` | 朝代政策全览 |
| `/territory/atlas` | 疆域与民族图谱总览：三类标注同图，铺平可折叠菜单 + 朝代断面叠加 + 选中局部放大，全程不换路由、不重挂载 SVG |
| `/territory/atlas/territory` | 总览页的疆域预设图层：时间轴 + 疆域快照节点（真实省界底图） |
| `/territory/atlas/migration` | 总览页的迁徙预设图层：迁徙路线动画（真实省界底图） |
| `/territory/atlas/frontier` | 总览页的边疆预设图层：边疆制度治所地图（真实省界底图） |
| `/history/officials` | 职官制度总目：分发到沿革 / 图谱 / 品级三个独立视图 |
| `/history/officials/structure` | 职官图谱（原历代官制图谱）：按朝代切换的立体从属树与品秩礼制 |
| `/history/officials/grades` | 品级对照（原品级纵横）：立体品级树 + 族谱 / 阶梯 / 追踪 / 断面抽屉 |
| `/history/institutions` | 制度沿革（官制、赋役、律令、科举、礼制五类专题页，重定向到官制） |
| `/history/institutions/official-system` | 官制专题：编年体职官沿革 + 关键条目表 |
| `/history/imperial-exam` | 科举与仕途（重定向到 `/history/imperial-exam/stages`）：三个子页共用「左侧条目目录 + 右侧内容」版式 |
| `/history/imperial-exam/stages` | 登科之阶：一科三年七站链（①童试→…→⑦铨选授官）+ 真实馆藏影像 + 晋身漏斗（各级配影像）+ 节奏轴 + 历代差异（唐宋元明清） |
| `/history/imperial-exam/dynasties` | 历代官途：先秦至清八朝的入仕途径与晋升机制 + 历代成就 + 科场名人 + 致仕规则，逐朝配正史本传履历样本 |
| `/history/imperial-exam/compare` | 对照一览：八朝官途横向对照表 + 资料出处 |
| `/<html-resource-slug>` | 从 `resources/html/*.html` 自动生成，文件名会按 kebab-case 转为路由 |
| `*` | 404 兜底页面 |

`/ancient-china` 是唯一保留的旧版 HTML 页面（141 kB，`showInHome: false`），它同时是生成式路由的测试夹具。

当前 HTML 资源路由（带分类 scope 前缀，旧扁平路径重定向至此）：`/culture/intangible-culture-heritage`、`/culture/silk-road`、`/culture/zhenghe`、`/culture/four-great-inventions`、`/region/taiwan`、`/region/liberation-war`、`/region/siduchishui`；`/ancient-china` 仍为旧版扁平路径（首页不展示）。scope 由各资源 `resources/html-resource/*.json` 的 `routeScope` 字段决定，`src/routes.tsx` 的重定向表保留扁平路径可用。

> **关于站点定位**：本项目自称「中国古代全览」，但 HTML 资源并非都属于中国古代范畴。非遗、丝绸之路与旧版朝代页符合；`/region/taiwan`（地理与 1895 年以来的近现代）、`/region/liberation-war`（1946—1951）、`/region/siduchishui`（1935 年长征中的四渡赤水）是近现代主题，属于有意保留的例外。站点名与 `<title>` 保持不变——改动品牌文案的影响面（SEO、分享卡片、已部署 URL 语义）远大于收益。此处显式记录该例外，后续新增专题时应明确判断它是否落在「中国古代」框架内；框架之外的资源，要么同步放宽 README 与 `index.html` 的定位表述，要么像本条一样把例外写在文档里，不要让一个页面悄悄改变站点的含义。

新增 HTML 专题资源时，应同时提供：

- `resources/html/<name>.html`：原始 HTML 内容。
- `resources/html-resource/<name>.json`：符合 `src/pages/page-resources.ts` 中 `PageResourceConfig` 的元数据。
- 可选 `resources/html-data/<name>.json`：供 HTML 中 `id="ndata"` 且带 `data-resource` 的空脚本标签内联使用。

如只新增 HTML 而未提供 `html-resource` 元数据，应用会自动跳过该资源，避免阻塞首页与路由初始化。

### 顶部菜单

顶部导航是单一触发器（「全览地图」）的悬停巨型下拉：面板锚在导航栏下方，分类列并排（四列），右缘是一条随悬停/当前路由高亮分区的手绘中国地图带。

| 分组 | 叶子 |
| --- | --- |
| 编年与制度 | 朝代时间长河、朝代政策全览 |
| 历史地理 | 图谱总览（三个专题在页内以铺平的可折叠菜单呈现） |
| 文化与交通 | 中华非遗瑰宝、丝绸之路与海疆 |
| 地域与近代 | 台湾专题、解放战争交互图、四渡赤水交互沙盘 |

分组硬编码在 `src/components/layout/nav-groups.ts` 的 `NAV_GROUPS`，因为它表达的是编辑判断（哪些内容属于同一类、落在地图哪一块），放进资源元数据会让数据层承担分类职责。每个分组声明一个 `routePrefix`（分类→路由前缀，如 `/history`、`/military`、`/territory`、`/culture`、`/region`），启动校验强制该组的条目 `to` 与 `activePaths` 都落在 `/{routePrefix}` 下——**新增一个分类就声明一个新前缀**。新增资源时要在 `NAV_GROUPS` 里补一条叶子——代码里有一道校验，路径若没有对应的可用资源会在启动时抛错，避免留下死链（`/history/*`、`/military/*`、`/territory/*` 这类 React 路由前缀因是 `routes.tsx` 显式路由而跳过该校验；旧 `/china/*` 与扁平斜杠已不再保留，直接走 404）。

面板是「披露控件」而非模态框：悬停约 60ms 展开，移出后有 140ms 宽限期收起，Escape 关闭并把焦点还给触发器，焦点离开或点面板外即收起；没有焦点陷阱与 backdrop。所有分类列同时渲染，条目只显示名称。菜单的视觉细节（手绘地图带、方印分区）依赖真实浏览器渲染，jsdom 无法覆盖。

### `/region/taiwan` 的区块式内容

五卷各自是一个 `role="tabpanel"`，一次只显示一卷，顶部有 `role="tablist"` 分页条（`卷一`…`卷五`）与前后翻页箭头。**刻意不做「一屏接一屏」的连续下滑**：五卷正文合计约两万字，连续滚动会让读者失去位置感，也让「近代」这一卷无法被单独引用或截图。

`resources/html-data/taiwan.json` 的章节通过 `blocks[].type` 区分渲染形式：

| type | 渲染 |
| --- | --- |
| `profile` | 内联手绘 SVG 地形剖面（西→东） |
| `map` | 由数据里的经纬度投影生成的 SVG 地图 |
| `prose` / `grid` / `list` / `timeline` / `quote` | 正文段落、卡片网格、要点列表、时间轴、引语 |
| `note` | 提示条，用于数字口径说明 |

渲染函数与配色全部写在 `resources/html/taiwan.html` 内部，未抽成共享模板——目前只有这一个消费方，抽取属于过度设计。等第二个资源需要同一套区块时，再把渲染器提到 `resources/html/_shared/`。

**地图怎么改。** `map` 块只写数据，投影由代码负责：

```jsonc
{
  "type": "map",
  "projection": { "lat0": 25.55, "lon0": 120.2, "scale": 250 },
  "shapes": [{ "id": "taiwan-island", "kind": "island",
               "points": [[121.93, 25.3], /* …顺时针闭合… */] }],
  "labels": [{ "text": "台北", "lon": 121.55, "lat": 25.04, "anchor": "start" }],
  "links":  [{ "from": [120.08, 25.16], "to": [120.4, 25.13], "text": "约130公里" }]
}
```

- 经度按 `cos(lat)` 收缩，**每个点用自己的纬度**，不要整幅图用一个 `cos(lat0)`——台湾南北跨 3.4 度，那样北部会被横向拉宽、形状失真。
- 点位顺序必须顺时针且首尾相接（`M…L…Z`），否则会自交。
- 画布尺寸由所有点位与注记的包围盒算出来，改坐标不需要改 `viewBox`。
- 竖长图（岛屿，`height > width * 1.2`）走 `.fig.is-portrait`，按高度反推宽度；横向图（剖面、海峡）走 `.fig.is-wide`。**不要给竖图加 `flex-grow`**，会被拉成宽扁的形状。
- 轮廓是按公开地理资料的近似坐标手绘的，精度约 ±0.02 度，`note` 里已声明「不是测绘图」。要更准需要引入真实 GeoJSON，那是另一个量级的依赖。

两点内容约定：

- `renderInline()` 先对全部文本转义，再只放行 `<b>` 与 `<T t='解释'>关键词</T>`。JSON 里写其他标签会变成可见文本。
- `<T>` 渲染为 `<button>`，桌面 hover、键盘 focus、触屏点击三条通路都可用；窄屏（<960px）下解释变为固定底部浮层。**不要**把它改成文档流内的块级元素——那会把段落行盒劈成两半。
- 存在学术争议的数字（二二八死亡人数、慰安妇人数、白色恐怖案件数）一律写成区间并就地说明争议，另在页脚附免责说明。更新数字时请保持该写法，不要为了显得权威而把区间收敛成单点值。

该页 5 卷、28 张卡片、28 条编年，HTML 与 JSON 各自独立 chunk，主 bundle 不受影响。

### HTML 资源的按需加载

`resources/html/*` 与 `resources/html-data/*` 的体积合计约 9MB，因此它们**不会**进入首屏 bundle：

- 路由表和首页卡片只需要 `path` 和 `resources/html-resource/*.json` 元数据（十几 KB），这些在启动时同步解析。
- HTML 正文与 JSON 数据被拆成独立 chunk，仅在真正打开某个专题页时才动态加载；`HtmlResourcePage` 通过 `React.lazy` + `Suspense` 渲染，加载期间显示「正在铺展卷轴」。
- 同一份 HTML 若被多个资源引用，`import.meta.glob` 仍会各自产出一个 chunk。
- `<script id="ndata" data-resource="...">` 只会拉取该 HTML 实际引用到的 JSON，多余的 `html-data` 文件不会被打包。

新增专题资源不需要为体积做任何额外处理，构建产物会自动按资源拆分。

## 项目结构

```text
src/
├── components/
│   ├── layout/                 # 全局布局与导航
│   ├── ui/                     # shadcn/ui 基础组件
│   ├── home-entrance-animation.tsx
│   └── history-scroll-unfold.tsx
├── hooks/                      # 可复用 Hook
├── lib/                        # 通用工具
├── pages/
│   ├── ancient/china/          # 3D 时间长河
│   ├── ancient/china-policies/ # 政策全览
│   ├── ancient/china-atlas/    # 疆域与民族图谱（疆域变迁/民族迁徙/边疆治理）
│   ├── ancient/china-institutions/ # 制度沿革五专题（数据在 topics/，共用渲染器）
│   ├── ancient/china-imperial-exam/ # 科举之路（shell + 三个子页 + 八朝官途数据 + 图片档案）
│   ├── html-resources/         # resources/html 动态路由与 iframe 渲染
│   ├── upcoming/               # 筹备中专题资源
│   ├── home.tsx
│   ├── not-found.tsx
│   └── page-resources.ts
├── route-layout-config.ts      # 路由级布局配置
├── routes.tsx                  # 路由表
├── styles/globals.css          # Tailwind 4 token 与全局样式
├── App.tsx                     # 根组件
└── main.tsx                    # 应用入口

resources/
├── html/                       # 可自动路由的 HTML 专题资源
├── html-data/                  # HTML 资源可选 JSON 数据
└── html-resource/              # HTML 资源的 PageResourceConfig 元数据

public/
├── heritage/                   # 非遗手艺实拍图（由 HTML 资源以 /heritage/*.jpg 引用）
├── imperial-exam/              # 科举之路真实馆藏影像（贡院、金榜、殿试卷等，来自 Wikimedia Commons）
├── chaos.png
└── favicon.ico

scripts/
└── babel-plugin-jsx-source-location.cjs # JSX data-source 注入插件
```

## 开发约定

- 源码使用 TypeScript，文件名使用小写短横线。
- 项目内导入使用相对路径，不使用 `@/` alias。
- 条件类名拼接统一使用 `src/lib/utils.ts` 的 `cn()`。
- 优先使用 Tailwind utility class；复杂动态样式再使用 Emotion 或局部 CSS。
- 用户偏好类状态使用 Web Storage 持久化：跨会话偏好用 `localStorage`，单窗口体验状态用 `sessionStorage`。
- 全局换色状态在 `RootLayout` 初始化，需保证 Header、首页、404 等路由实时响应。
- 装饰性覆盖层需设置 `pointer-events: none`，避免遮挡交互。
- 复杂 HTML 资源使用 `iframe srcDoc` 隔离渲染，不直接混入 React DOM。
- Vite 构建通过 `@rolldown/plugin-babel` 注入 JSX `data-source` 属性，便于从 DOM 定位源文件；配置变更需同步维护 `scripts/babel-plugin-jsx-source-location.cjs` 及其测试。
- 不提交 `dist/`、`coverage/`、`node_modules/`。

## 部署

项目是纯静态 Vite SPA，仓库中的 `vercel.json` 完整声明了构建与路由行为，Vercel 上无需再手动配置 Build Command / Output Directory。

### vercel.json 关键项

| 字段 | 值 | 作用 |
| --- | --- | --- |
| `framework` | `vite` | 使用 Vite 框架预设 |
| `installCommand` | `pnpm install --frozen-lockfile` | 与 CI 一致的可复现安装，lockfile 不同步时构建直接失败 |
| `buildCommand` | `pnpm build` | 执行 `tsc -b && vite build` |
| `outputDirectory` | `dist` | Vite 产物目录 |
| `devCommand` | `pnpm dev` | `vercel dev` 使用的开发命令 |
| `headers` | `/assets/(.*)` → `max-age=31536000, immutable` | 带内容哈希的产物长期强缓存 |
| `rewrites` | `/(.*)` → `/index.html` | SPA 深链接回退 |

关于 rewrite 顺序：Vercel 的 `rewrites` 在文件系统检查**之后**才生效，因此 `/assets/*.js`、`/chaos.png` 等真实文件仍会命中磁盘，只有不存在的路径才会回退到 `index.html`。不要把 `source` 写成具体文件名，否则会被文件系统优先命中。

### 部署方式

**方式一：Git 集成（推荐）**

在 Vercel Dashboard 中 `Add New → Project`，导入仓库后 Vercel 会自动读取 `vercel.json`。确认 Project Settings 中的 Node.js Version 与 `engines.node` 兼容即可，`main` 分支每次 push 都会触发部署。

**方式二：Vercel CLI**

```bash
npx vercel          # 预览部署
npx vercel --prod   # 生产部署
```

**方式三：`vercel dev` 本地验证**

```bash
npx vercel dev
```

`vercel dev` 会读取同一份 `vercel.json`，可在推送前验证 rewrite 与 header 行为。注意 `cleanUrls`、`has` 等部分能力在 `vercel dev` 下与线上存在差异。

### 部署后自检清单

针对公开地址 `https://china.chaosmic.cn/` 执行：

1. 打开 `/`，首页正常渲染。
2. 直接访问 `/history/timeline`、`/history/policies` 等深链接，确认不是 404（验证 rewrite）。
3. 打开任意 `/<html-resource-slug>`，确认 `iframe srcDoc` 内容渲染正常。
4. 访问不存在的路径，确认落到应用内 404 页面而非 Vercel 错误页。
5. 在 Network 面板确认 `/assets/*.js` 命中 `Cache-Control: public, max-age=31536000, immutable`。
6. 确认 `/heritage/*.jpg` 与 `/imperial-exam/*.jpg` 以 `image/jpeg` 返回（这些目录使用稳定文件名，不走 immutable 规则）。

> Vercel Git 集成会在每次 push 到 `main` 时创建一个 GitHub Deployment，其 `environment_url` 指向 Vercel 生产部署地址。该地址默认受密码保护，会 302 跳转到 SSO 登录页——**这不是站点故障**，验证请使用自定义域名。

### 其他托管平台

任何支持 SPA fallback 到 `index.html` 的静态托管都可以部署本项目（例如 Netlify）。切换平台时需同步更新 `vercel.json` 与本文档的部署章节。

### 环境变量

当前应用不依赖任何构建期或运行期环境变量。Vercel Analytics 无需额外配置。若后续新增环境变量，需在 Vercel Dashboard 的 `Settings → Environment Variables` 中按环境（Production / Preview / Development）分别添加。

## 构建体积

首屏只加载路由表与首页所需的资源，其余内容按需拉取。下表为各路由的实际 gzip 传输量：

| 路由 | gzip 传输量 | 说明 |
| --- | --- | --- |
| `/` | 136 kB | `index` 98 kB + `home` 38 kB |
| `/culture/silk-road` | 193 kB | HTML 与 JSON 各自独立 chunk |
| `/region/taiwan` | 33 kB | HTML 14 kB + JSON 19 kB，地图由经纬度投影生成，无外部图片 |
| `/history/policies` | 341–377 kB | 页面 138 kB + 当前朝代的 1–2 张疆域图 |
| `/history/timeline` | 287 kB | Three.js 场景 |
| `/territory/atlas/*` | ~30 kB | 各图谱页 5–6.5 kB + 共享 chunk；真实省界底图数据与解放战争页共用同一 chunk，不重复加载 |
| `/history/imperial-exam` | ~15 kB | 七站链与八朝官途数据一体打包；13 张真实馆藏影像在 `public/imperial-exam/`（约 1.8 MB，统一 800px/JPEG q60，懒加载按需传输） |
| `/culture/intangible-culture-heritage` | ~1,381 kB | JS 122 kB + 视口内可见的手艺实拍图 |

三处结构性优化已完成：

- **首屏**：HTML 专题资源此前被 `import.meta.glob({ eager: true })` 全量内联进主 chunk，导致首屏 gzip 约 4 MB；改为「同步索引 + 按需文档」后降至 98 kB。
- **`/history/policies`**：11 张疆域 SVG 此前用 `?raw` 全量内联（3.9 MB），改为每张一个代码分割 chunk（`import()`）后页面本身降到 319 kB，且只加载当前朝代用到的图。每张图带内容哈希，可永久缓存。
- **`/culture/intangible-culture-heritage`**：20 张手艺实拍图此前以 base64 嵌在 JSON 里（数据文件 3.1 MB，chunk gzip 2.4 MB）。现抽取为 `public/heritage/*.jpg`，数据文件降至 19 kB（chunk gzip 18 kB），图片按需以 `image/jpeg` 传输。缩略图使用 `loading="lazy"`。

同时删除了 `resources/html/ancient_china_policies.html`（5.6 MB）：它是 React 政策页的旧版 HTML 实现，`showInHome: false` 且全仓库无任何链接指向它。

### 已知限制

`/culture/intangible-culture-heritage` 剩余的 ~1.26 MB 是视口内 11 张实拍图本身。JPEG 已压缩，服务端无法再优化；真正的解决办法是重新编码——这些原图按 46×46 缩略图和 ~1030×330 hero 使用，却平均 117 kB/张，明显偏大。压缩比例属于内容取舍，需人工决定质量基线后再做。

## LICENSE

本项目使用 [Apache License 2.0](./LICENSE) 开源协议。