import type { ResourceDimension } from "../../lib/resource-dimensions";
import { HOME_ENTRY_ROUTES } from "../../pages/page-resources";

export type { MapZoneId } from "./china-map-geometry";

import type { MapZoneId } from "./china-map-geometry";

/**
 * 菜单分区。沿用「编年 / 军事 / 疆域 / 文化 / 区域」五条线索，各占一块地图区域。
 *
 * 分组是硬编码的：它表达的是编辑判断（哪些内容属于同一类、该落在地图哪一块），
 * 放进资源元数据反而会让数据层承担分类职责。
 *
 * 扩展约定（后续新增专题时按此办，不要为单个条目新建分组）：
 * - 在对应分组的 items 里追加一条 NavLeaf，路径必须在首页资源里可用；
 * - 新增条目不是只改菜单：对应资源的 homeEntries 必须同步补 screenshot（首页轮播预览图）
 *   与 dimensions（内容分类标签），且与这里的菜单项 dimensions 一致——菜单筛选与首页
 *   轮播共用同一套维度词表，缺截图不会进轮播，标签不一致会让筛选对不上；
 * - 新分组只需在此数组追加一个 NavGroup，列数由 site-menu 的
 *   --mega-column-count 驱动，地图高亮由 mapZone 决定，无需改布局代码；
 * - 组名表达「内容对象」，条目名表达「读什么」，两者不得同名词（旧「历史地理」
 *   组与「历史地理图谱」条目重名已按此纠正）。
 */
export interface NavLeaf {
  /** 与首页入口共用的展示维度，菜单按它筛选；缺省条目只在「全部」中出现。 */
  dimensions?: readonly ResourceDimension[];
  /** 右侧面板里的短标签，让条目不止于一句话说明。 */
  highlights: readonly string[];
  label: string;
  to: string;
}

export interface NavGroup {
  /**
   * 只用于判定「当前分组」的路径，不在菜单里渲染链接。
   * 兼容入口（如图谱预设图层、制度专题与科举分节子路由）收敛成一个菜单条目后仍要高亮所属分组。
   */
  activePaths?: readonly string[];
  blurb: string;
  id: string;
  items: readonly NavLeaf[];
  label: string;
  mapZone: MapZoneId;
  /**
   * 该分类拥有的路由前缀（如 /history、/military、/territory、/culture、/region）。
   * 分类与路由命名空间一一对应：新增一个分类就在此声明一个新前缀，
   * 该分类下的所有条目 to / activePaths 必须落在 /{routePrefix} 之下（启动校验会强制）。
   */
  routePrefix?: string;
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    activePaths: [
      "/history/institutions/official-system",
      "/history/institutions/taxation",
      "/history/institutions/legal-code",
      "/history/institutions/examinations",
      "/history/institutions/rites",
      "/history/imperial-exam/stages",
      "/history/imperial-exam/dynasties",
      "/history/imperial-exam/compare",
    ],
    blurb:
      "时间与制度两条线：先看朝代怎么更替、边界怎么移动，再看每一朝把制度落在哪些机构与人物身上。长城线以下的北方与中原。",
    id: "chronology",
    routePrefix: "history",
    items: [
      {
        dimensions: ["历史"],
        highlights: ["3D 朝代浮岛", "更替节点", "民族迁徙线索"],
        label: "朝代时间长河",
        to: "/history/timeline",
      },
      {
        dimensions: ["历史", "军事"],
        highlights: ["385 条政策卡片", "按朝代筛选", "机构与人物"],
        label: "朝代政策",
        to: "/history/policies",
      },
      {
        dimensions: ["历史"],
        highlights: ["沿革 / 职官树 / 品级三视图", "八朝官署与名录", "品秩礼制与章服"],
        label: "职官制度",
        to: "/history/officials",
      },
      {
        dimensions: ["历史"],
        highlights: ["立体从属树", "品秩阶梯", "清代章服实档"],
        label: "职官图谱",
        to: "/history/officials/structure",
      },
      {
        dimensions: ["历史"],
        highlights: ["立体品级树", "双朝同品并置", "名录与断面"],
        label: "品级对照",
        to: "/history/officials/grades",
      },
      {
        dimensions: ["历史"],
        highlights: ["赋役律令科举礼制", "编年沿革", "关键条目表"],
        label: "制度沿革",
        to: "/history/institutions",
      },
      {
        dimensions: ["历史"],
        highlights: ["明清登科全阶", "历代入仕途径", "真实官员履历"],
        label: "科举与仕途",
        to: "/history/imperial-exam",
      },
    ],
    label: "编年与制度",
    mapZone: "north",
  },
  {
    blurb: "以沙盘复盘用兵机理与可考战史：先读战场态势，再看决策如何改变结果。",
    id: "military",
    routePrefix: "military",
    items: [
      {
        dimensions: ["军事", "历史"],
        highlights: ["三役四幕复盘", "3D 沙盘推演", "兵法原文与白话"],
        label: "孙子兵法沙盘",
        to: "/military/sunzi-bingfa",
      },
      {
        dimensions: ["军事", "历史"],
        highlights: ["14 站全流程", "累计路线推演", "停靠点现今对应位置"],
        label: "班超·西域之旅",
        to: "/military/ban-chao-journey",
      },
    ],
    label: "军事",
    mapZone: "north",
  },
  {
    activePaths: [
      "/territory/atlas/territory",
      "/territory/atlas/migration",
      "/territory/atlas/frontier",
      "/territory/territory-sources",
    ],
    blurb: "疆域、民族与边疆三条线索合为一张图谱；编年沙盘则按朝代在卫星影像上推演疆域与战争。",
    id: "atlas",
    routePrefix: "territory",
    items: [
      {
        dimensions: ["历史", "军事"],
        highlights: ["三类图谱同图", "按朝代切换疆域", "选中局部放大"],
        label: "疆域与民族图谱",
        to: "/territory/atlas",
      },
      {
        dimensions: ["历史", "军事"],
        highlights: ["夏至清二十期编年", "卫星影像沙盘", "战争逐场标注出处"],
        label: "历代疆域编年",
        to: "/territory/territory-chronicle",
      },
    ],
    label: "疆域与民族",
    mapZone: "north",
  },
  {
    blurb:
      "手艺、道路与远洋：二十项非遗是向内的传承，陆海丝路是向外的往来，郑和下西洋把这两条线续到海上，从长江口一直铺到东非海岸；唐宋海贸到明代远航是这批内容最厚的一段。",
    id: "culture",
    routePrefix: "culture",
    items: [
      {
        dimensions: ["非物质文化遗产", "历史"],
        highlights: ["二十项传统技艺", "工序拆解", "匠人与故事"],
        label: "中华非遗技艺",
        to: "/culture/intangible-culture-heritage",
      },
      {
        dimensions: ["历史"],
        highlights: ["陆上丝路", "海上丝路", "海疆经略"],
        label: "丝绸之路与海疆",
        to: "/culture/silk-road",
      },
      {
        dimensions: ["军事", "历史"],
        highlights: ["1405—1433 七次远航", "航线地图自动轮播", "亚非港口串联"],
        label: "郑和下西洋",
        to: "/culture/zhenghe",
      },
      {
        dimensions: ["历史"],
        highlights: ["纸 · 印 · 药 · 针四章", "古法工序拆解", "古今对照与演变时间线"],
        label: "四大发明",
        to: "/culture/four-great-inventions",
      },
    ],
    label: "文化与交通",
    mapZone: "culture",
  },
  {
    blurb:
      "一座岛的地形决定了它的走向：中央山脉把岛切成两半，海峡让它自成一体。从大坌坑到甲午割台，再到日治五十年。",
    id: "region",
    routePrefix: "region",
    items: [
      {
        dimensions: ["历史"],
        highlights: ["五卷分页", "地形剖面与投影地图", "1895—1945 日治"],
        label: "台湾史地",
        to: "/region/taiwan",
      },
      {
        dimensions: ["军事", "历史"],
        highlights: ["四阶段时间轴", "战役地点与解放区", "进军箭头与行军路线"],
        label: "解放战争沙盘",
        to: "/region/liberation-war",
      },
      {
        dimensions: ["军事", "历史"],
        highlights: ["十阶段战役沙盘", "四次渡河路线", "战况速报与兵力对比"],
        label: "四渡赤水交互沙盘",
        to: "/region/siduchishui",
      },
    ],
    label: "区域与近代",
    mapZone: "islands",
  },
];

// 只收录首页已经开放、且能解析出路径的条目。
// showInHome: false 与 status: "preview" 的资源不进菜单——
// 未开放的内容不应该出现在导航里，也不应该被键盘 Tab 到。
const AVAILABLE_PATHS = new Set(
  HOME_ENTRY_ROUTES.filter(
    (entry): entry is typeof entry & { path: string; status: "available" } =>
      entry.status === "available" && typeof entry.path === "string",
  ).map((entry) => entry.path),
);

// React 路由（非 HTML 资源）前缀：这些菜单项的 to 直接对应 routes.tsx 里的显式路由，
// 不走「首页资源可用性」校验。HTML 资源（/culture、/region …）仍须有可用资源。
const REACT_ROUTE_PREFIXES = ["/history/", "/military/", "/territory/"];

// 校验 1：分类前缀一致——每个分组条目 to 与 activePaths 都必须落在 /{routePrefix} 下。
// 新增一个分类 = 在此声明一个新 routePrefix，其条目路由自然被要求落在该前缀下。
for (const group of NAV_GROUPS) {
  const prefix = group.routePrefix ? `/${group.routePrefix}` : null;
  if (!prefix) continue;
  for (const item of group.items) {
    if (!item.to.startsWith(prefix)) {
      throw new Error(`导航项 ${group.id}/${item.to} 不在分类前缀 ${prefix} 下`);
    }
  }
  for (const p of group.activePaths ?? []) {
    if (!p.startsWith(prefix)) {
      throw new Error(`activePath ${group.id}/${p} 不在分类前缀 ${prefix} 下`);
    }
  }
}

// 校验 2：分组里出现的路径必须真的有对应资源，否则这条菜单是死链。
for (const group of NAV_GROUPS) {
  for (const item of group.items) {
    if (REACT_ROUTE_PREFIXES.some((p) => item.to.startsWith(p))) continue;
    if (!AVAILABLE_PATHS.has(item.to)) {
      throw new Error(`导航项 ${group.id}/${item.to} 没有对应的可用资源`);
    }
  }
  if (group.items.length === 0) {
    throw new Error(`导航分组 ${group.id} 没有任何条目`);
  }
}

/** 找到拥有当前路由的分组 id。没有对应分组时返回 undefined（例如首页与 404）。 */
export function findNavGroupId(
  pathname: string,
  matches: (path: string, pathname: string) => boolean,
): string | undefined {
  for (const group of NAV_GROUPS) {
    if (
      group.items.some((item) => matches(item.to, pathname)) ||
      group.activePaths?.some((path) => matches(path, pathname))
    ) {
      return group.id;
    }
  }
  return undefined;
}
