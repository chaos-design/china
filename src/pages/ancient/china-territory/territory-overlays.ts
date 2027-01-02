import { activeUprisings } from "./chronicle-context";
import {
  activeLooseZones,
  controlSignature,
  type ResolvedPeriod,
  type ResolvedRing,
  type ResolvedZone,
  resolvePeriodAt,
} from "./chronicle-control";
import { type ParsedWarPhase, warTimeline } from "./chronicle-stages";
import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { landPiecesFor, landTilesFor } from "./territory-coastline";
import { fillTerritoryGaps } from "./territory-gap-fill";
import {
  clipPolygonToBox,
  dropSlivers,
  intersectComponents,
  labelAnchor,
  type Polygon,
  polygonsBBox,
  type Ring,
  ringArea,
  ringsToPolygons,
  subtractPolygons,
  unionPolygons,
} from "./territory-geometry";
import type { AdminDivision, ChroniclePeriod, LngLat, WarEvent, WarOp } from "./types";

/**
 * 纯几何规格层：把编年数据换算成 Leaflet 可直接消费的图层规格。
 * 数据里的坐标一律 [经度, 纬度]；Leaflet 的 latlng 一律 [纬度, 经度]，
 * 两者只在这一层互换，scene 不再做任何坐标换算。
 * 所有函数保持纯净（无副作用、无 DOM），scene 与测试共用。
 */

/** 坐标换算：数据 [lng, lat] → Leaflet [lat, lng]。 */
export function toLatLng(ll: LngLat): [number, number] {
  return [ll[1], ll[0]];
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const segment = Math.floor(h / 60) % 6;
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][segment];
  return `#${[r, g, b]
    .map((channel) =>
      Math.round((channel + m) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** 低于这一饱和度的政权色按「灰」处理：只提亮，不强行上色。 */
const GREY_SATURATION = 0.12;
/** 同期两个彩色政权色相的最小间隔（度）；只在本该同色撞车时才偏移。 */
const MIN_HUE_GAP = 22;

const hueDistance = (a: number, b: number) => {
  const delta = Math.abs(a - b) % 360;
  return delta > 180 ? 360 - delta : delta;
};

/**
 * 同期各政权的地图用色：**保留数据给定的色相**，只把饱和度与明度拉进深色卫星
 * 底图上清晰可读的区间。两个政权的色相撞到一起（间隔不足 MIN_HUE_GAP）时，才把
 * 靠后的那个挪开——按序号一律错开色相会把 authored 的配色整体带偏：北宋红变品红、
 * 大理绿变青，四国全是青紫系，反而分不清。
 * 颜色按「本期全部政权」解析而不是按当月在场的政权：政权随时间上线 / 退出时，
 * 其余政权的颜色保持稳定。
 */
export function polityColors(polities: readonly { color: string }[]): string[] {
  const taken: number[] = [];
  return polities.map((polity) => {
    const [h, s, l] = rgbToHsl(hexToRgb(polity.color));
    if (s < GREY_SATURATION) return hslToHex(h, s, Math.max(0.58, Math.min(0.72, l)));
    let hue = h;
    for (const offset of [0, 26, -26, 44, -44, 66, -66, 90, -90]) {
      const candidate = (h + offset + 360) % 360;
      if (taken.every((other) => hueDistance(candidate, other) >= MIN_HUE_GAP)) {
        hue = candidate;
        break;
      }
    }
    taken.push(hue);
    return hslToHex(hue, Math.max(0.5, Math.min(0.9, s)), Math.max(0.5, Math.min(0.66, l)));
  });
}

const polityColorCache = new Map<string, Map<string, string>>();
/**
 * 本期政权 id → 地图用色（按期缓存；同一期的所有月份共用同一套颜色）。
 * 导出给 React 图例 / 详情面板用：图例色块必须和地图上真正画出的颜色一致，
 * 不能直接读数据里的原始 `polity.color`（那是解析前的 authored 色）。
 */
export function polityColorMap(period: ChroniclePeriod): Map<string, string> {
  let colors = polityColorCache.get(period.id);
  if (!colors) {
    const resolved = polityColors(period.polities);
    colors = new Map(period.polities.map((polity, index) => [polity.id, resolved[index]]));
    polityColorCache.set(period.id, colors);
  }
  return colors;
}

/** 渐进显隐阈值：边防线/军镇在 zoom ≥ 4 出现，重要城市在 zoom ≥ 5 出现，区划点在 zoom ≥ 6 出现。
 *  概览尺度（切期取景，zoom ≈ 4.4）只显示政权名、都城与边防，城市注记放大后才补齐，
 *  避免多国并立期（如五代）小图上一屏城市标签互相压盖。 */
export const DIVISION_ZOOM = 5;
export const DEFENSE_ZOOM = 4;
export const CITY_ZOOM = 5;

export interface PolityRingSpec {
  /** 闭合环 [lat, lng]（已做曲线化）。 */
  ring: Array<[number, number]>;
  /** loss = 战争所失（虚线旧疆）；sea = 海域示意（虚线）。岛屿与战争所得已并入 polygons / gains。 */
  kind: "loss" | "sea";
  /** 原属政权 / 外部势力名。 */
  fromName?: string;
  /** 变更年份。 */
  sinceYear?: number;
  /** 关联战争 id。 */
  warId?: string;
  /** 编年说明。 */
  note?: string;
  /** 当前疆域阶段 id。 */
  stageId?: string;
}

/** 一个闭合面：外环 + 洞（被别的政权 / 起义区挖出的飞地），坐标 [lat, lng]。 */
export interface ShapeSpec {
  outer: Array<[number, number]>;
  holes: Array<Array<[number, number]>>;
}

function toShapeSpecs(polygons: Polygon[]): ShapeSpec[] {
  return polygons.map((polygon) => ({
    outer: polygon[0].map(toLatLng),
    holes: polygon.slice(1).map((ring) => ring.map(toLatLng)),
  }));
}

function largestOuter(polygons: Polygon[]): Array<[number, number]> {
  return (polygons.slice().sort((a, b) => ringArea(b[0]) - ringArea(a[0]))[0]?.[0] ?? []).map(
    toLatLng,
  );
}

/** 「故地」文字标注：吞并 / 战争所得已并入疆域面，只在图上留一行说明。 */
export interface PolityMarkSpec {
  text: string;
  /** 标注锚点 [lat, lng]。 */
  at: [number, number];
  kind: "absorbed" | "gain";
}

export interface PolitySpec {
  id: string;
  name: string;
  color: string;
  note: string;
  /**
   * 当前实控疆域的最终几何：所有保有块（原有 + 吞并 + 战争所得 + 岛屿）求并集，扣除
   * 割让 / 起义军地盘 / 更高优先级政权后，再与陆地掩模逐块求交。各政权之间互不
   * 重叠，也不会越过海岸线——「一个国家一整块」由此保证。
   */
  polygons: ShapeSpec[];
  /**
   * 战争所得（已并入 polygons）：另行叠一层浅色高亮，让「这一仗打下来的地」在图上
   * 读得出来，而不是并进去就再也看不见。
   */
  gains: ShapeSpec[];
  /** 另行描边的附加环：loss = 战争所失（虚线旧疆，不在 polygons 内）、sea = 海域示意。 */
  rings: PolityRingSpec[];
  /** 主疆域最大外环 [lat, lng] 数组（兼容旧调用）。 */
  ring: Array<[number, number]>;
  /** 羁縻范围闭合环（虚线，最大的一块，兼容旧调用），可缺省。 */
  looseRing?: Array<[number, number]>;
  /**
   * 羁縻范围各闭合环（虚线，面积降序）：全期的 looseTerritory 与当月生效的
   * looseZones 求并集后的外轮廓；scene 逐环描边。
   */
  looseRings: Array<Array<[number, number]>>;
  /** 政权名标注锚点 [lat, lng]（落在疆域内部）。 */
  labelAt: [number, number];
  /**
   * 各闭合面的外环（[lat, lng]），兼容旧调用；填充与描边都以 polygons 为准。
   */
  mergedRings?: Array<Array<[number, number]>>;
  /** 「故地」文字标注（已并入的政权 / 战争所得）。 */
  marks: PolityMarkSpec[];
  /** 已并入的政权名（按并入时间）。 */
  absorbedNames: string[];
  /** 分裂期非主体政权（割据势力），用于地图标签与右栏区分。 */
  regional: boolean;
}

export interface CapitalSpec {
  name: string;
  latlng: [number, number];
  kind: "main" | "secondary";
  note?: string;
  polityName: string;
  color: string;
  /** 是否已易主（当前控制方 ≠ 原属政权）。 */
  changed: boolean;
  /** 原属政权名（易主时）。 */
  originName: string;
  /** 当前控制变更说明（易主时）。 */
  changeNote?: string;
}

export interface CoreRegionSpec {
  name: string;
  latlng: [number, number];
  ring?: Array<[number, number]>;
  note: string;
}

export interface DivisionSpec {
  name: string;
  kind: string;
  latlng: [number, number];
  note: string;
  /** 今地参考。 */
  modern?: string;
}

export interface CitySpec {
  name: string;
  latlng: [number, number];
  note?: string;
  polityName: string;
  color: string;
  /** 是否已易主。 */
  changed: boolean;
  /** 原属政权名（易主时）。 */
  originName: string;
  /** 当前控制变更说明（易主时）。 */
  changeNote?: string;
}

export interface UprisingSpec {
  name: string;
  ll: [number, number];
  brief: string;
  source?: string;
}

/**
 * 当期起义 / 叛乱策源地（只取有位置记载者，用于地图标注）。
 * 给出月份时只列该月仍在进行中的起义——起义像疆域一样随时间轴出现与消失，
 * 而不是把一朝所有起义同时钉在图上。
 */
export function buildUprisingSpecs(period: ChroniclePeriod, month?: number): UprisingSpec[] {
  const uprisings =
    month == null ? (period.context?.uprisings ?? []) : activeUprisings(period.context, month);
  return uprisings
    .filter((uprising) => uprising.ll != null)
    .map((uprising) => ({
      name: uprising.name,
      ll: toLatLng(uprising.ll!),
      brief: `${uprising.brief}（处置：${uprising.suppression}）`,
      source: uprising.source,
    }));
}

/** 起义军 / 割据势力地盘的当前范围（供主图与小地图共同消费）。 */
export interface ZoneSpec {
  id: string;
  name: string;
  /** 当前地盘的最终几何（并集 · 圆滑 · 陆地裁剪），与各政权疆域互不重叠。 */
  polygons: ShapeSpec[];
  /** 最大一块的外环 [lat, lng]（标签 / 兼容）。 */
  ring: Array<[number, number]>;
  /**
   * 读图填充 / 描边 / 标注色：势力自带 `color` 优先，
   * 否则按 kind 回落「起义=朱 / 割据·边疆=紫」。
   */
  color: string;
  polityName: string | null;
  kind: "uprising" | "regional" | "fringe";
  note: string;
  /** 当前阶段说明（从小到大的读图提示）。 */
  stageNote?: string;
}

/** 疆域边界起伏幅度（度）：随环的跨度按 0.6–1.8 倍取用，见 `smoothRing`。 */
const TERRITORY_WOBBLE = 0.03;
/** 起义区 / 割据地盘的数据环多是矩形：起伏加大，才读得出「地盘」而不是一个方框。 */
const ZONE_WOBBLE = 0.12;
/**
 * 起义 / 割据地盘挖洞与铺色共用的微扩量（度）：疆域面按同一形状挖出失地洞，
 * 地块铺色恰好压住洞边——不留细缝，也不会把洞边描成双线。
 */
const ZONE_CUT_EXPAND = 0.06;
/** 岛屿示意环只做轻度圆滑——真实岛形由陆地掩模裁出来。 */
const ISLAND_WOBBLE = 0.015;

/**
 * 布尔几何收尾：原始环求并集 → 每条边曲线化 → 扣除割让 / 起义区 / 邻国 →
 * 陆地裁剪。输入输出都是 [lng, lat] 闭合环。
 *
 * 圆滑放在并集之后：相邻矩形裁剪块先严丝合缝地拼成一个整体，再对整体描边，
 * 内部接缝与直角都不会露出来；跨政权的重叠交给布尔差集，而不是靠各自内缩
 * 碰运气——这正是过去「疆域各种重叠」的根因。
 */
function smoothPolygons(
  rawRings: readonly (readonly LngLat[])[],
  seed: string,
  wobble = TERRITORY_WOBBLE,
  options: { fillHoles?: boolean } = {},
): Polygon[] {
  if (rawRings.length === 0) return [];
  const rings: Ring[] = rawRings.map((ring) => ring.map(([lng, lat]) => [lng, lat]));
  let polygons: Polygon[] =
    rings.length === 1 ? ringsToPolygons([rings[0]]) : unionPolygons(ringsToPolygons(rings));
  // 同一政权由多块区域拼成时，区域接缝处偶尔留下一圈被包围的空隙（如燕云与漠南之间），
  // 布尔并集后就是填充面里的一个洞。政权自己的领土不该有洞：先填平再圆滑，避免
  // 边界绕一圈「回」字形海岸似的缺口。
  if (options.fillHoles) polygons = polygons.map((polygon) => [polygon[0]]);
  // 面积降序：主块永远排第 0 块，新冒出一块小飞地时主块边界的起伏种子不变，
  // 渐变过程中整条边界不会跟着「换一种抖法」。
  const ordered = polygons.slice().sort((a, b) => ringArea(b[0]) - ringArea(a[0]));
  return dropSlivers(
    ordered.map((polygon, index) =>
      polygon.map((ring, ringIndex) =>
        smoothRing(ring, {
          seed: `${seed}/${index}/${ringIndex}`,
          wobble,
          chaikinIterations: 2,
        }),
      ),
    ),
  );
}

/**
 * 相邻政权缝补：把已圆滑的领土沿法线整体外扩 distance（度，纬向）。
 *
 * 各朝疆域是各自按历史地图手绘的示意环，两环相接处常有零点几度的细缝，
 * 圆滑（切角 + 法向起伏）还会再收窄一点——肉眼就是底图露出的黑线。这里
 * 让先画的政权先占住边界、后画的政权外扩后被先画的扣掉（claimed 差集），
 * 接壤处因此严丝合缝，且不依赖逐对手工对齐坐标。位移只发生在陆地轮廓上，
 * 外扩后仍由陆地掩模裁回真实岸线；自交 / 反向收缩时按比例回退，宁可有缝
 * 也不打结。
 */
const TERRITORY_EXPAND = 0.24;

/** 闭合环 Douglas–Peucker 抽稀（首尾锚点取相距最远的两点）：只用于外扩的骨架环。 */
function simplifyClosedRing(ring: Ring, tolerance: number): Ring {
  const pts = ring.slice(0, -1);
  if (pts.length < 8) return ring;
  let farIndex = 0;
  let farDist = -1;
  for (let i = 1; i < pts.length; i += 1) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (d > farDist) {
      farDist = d;
      farIndex = i;
    }
  }
  const open = (path: Ring): Ring => {
    if (path.length < 3) return path;
    const keep = new Uint8Array(path.length);
    keep[0] = 1;
    keep[path.length - 1] = 1;
    const stack: Array<[number, number]> = [[0, path.length - 1]];
    while (stack.length > 0) {
      const [a, b] = stack.pop() as [number, number];
      const ax = path[a][0];
      const ay = path[a][1];
      const bx = path[b][0];
      const by = path[b][1];
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy || 1e-12;
      let best = -1;
      let bestIndex = -1;
      for (let i = a + 1; i < b; i += 1) {
        const t = Math.max(
          0,
          Math.min(1, ((path[i][0] - ax) * dx + (path[i][1] - ay) * dy) / lenSq),
        );
        const d = Math.hypot(path[i][0] - (ax + t * dx), path[i][1] - (ay + t * dy));
        if (d > best) {
          best = d;
          bestIndex = i;
        }
      }
      if (best > tolerance && bestIndex > 0) {
        keep[bestIndex] = 1;
        stack.push([a, bestIndex], [bestIndex, b]);
      }
    }
    return path.filter((_, i) => keep[i] === 1);
  };
  const first = open(pts.slice(0, farIndex + 1));
  const second = open([...pts.slice(farIndex), pts[0]]);
  const merged = [...first.slice(0, -1), ...second];
  return merged.length >= 4 ? merged : ring;
}

/** 对一条开放点列（不含闭合点）沿外法线外推 distance 度；退化时返回 null。 */
function offsetRing(ring: Ring, distance: number): Ring | null {
  const open = ring.slice(0, -1);
  const n = open.length;
  if (n < 3) return null;
  let meanLat = 0;
  for (const point of open) meanLat += point[1];
  meanLat /= n;
  const cosLat = Math.max(0.2, Math.cos((meanLat * Math.PI) / 180));
  // 用 [lng·cosLat, lat] 的等距平面求有向面积：> 0 为逆时针（内部在边左侧），
  // 外法线取边右手垂线；顺时针环整体翻号。
  let area = 0;
  for (let i = 0; i < n; i += 1) {
    const a = open[i];
    const b = open[(i + 1) % n];
    area += a[0] * cosLat * b[1] - b[0] * cosLat * a[1];
  }
  const orientation = area >= 0 ? 1 : -1;
  const out: Ring = [];
  for (let i = 0; i < n; i += 1) {
    const prev = open[(i - 1 + n) % n];
    const cur = open[i];
    const next = open[(i + 1) % n];
    const e1x = (cur[0] - prev[0]) * cosLat;
    const e1y = cur[1] - prev[1];
    const e2x = (next[0] - cur[0]) * cosLat;
    const e2y = next[1] - cur[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    const n1x = (e1y / l1) * orientation;
    const n1y = (-e1x / l1) * orientation;
    const n2x = (e2y / l2) * orientation;
    const n2y = (-e2x / l2) * orientation;
    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-6) {
      bx = n1x;
      by = n1y;
    } else {
      bx /= bl;
      by /= bl;
    }
    // 斜接（miter）：夹角越尖位移越长，限幅 2.86 倍，避免尖岬被拉出长刺。
    const miter = 1 / Math.max(0.35, bx * n1x + by * n1y);
    out.push([cur[0] + (bx * distance * miter) / cosLat, cur[1] + by * distance * miter]);
  }
  // ringSelfIntersects 按「首尾不重复」的开放点列检查（与 smoothRing 内同口径），
  // 闭合点要在检查之后再补。
  if (ringSelfIntersects(out)) return null;
  out.push([out[0][0], out[0][1]]);
  return out;
}

/**
 * 环整体外扩 distance 度：优先直接外推圆滑后的密点环（保住曲线与顶点密度）；
 * 窄颈 / 尖岬处外推自交时按比例收幅，仍不行再退回抽稀骨架环外推。
 */
function expandRing(ring: Ring, distance: number): Ring | null {
  const skeleton = () => simplifyClosedRing(ring, Math.max(0.03, distance * 0.18));
  let fallback: Ring | null = null;
  for (const factor of [1, 0.6, 0.3]) {
    const grown = offsetRing(ring, distance * factor);
    if (grown) return grown;
    if (!fallback) {
      const coarse = skeleton();
      if (coarse !== ring) fallback = offsetRing(coarse, distance * Math.max(0.6, factor));
    }
  }
  return fallback;
}

/**
 * 多边形外扩 distance 度：沿边界外法线整圈推出（内洞则向内收），外扩后由
 * 调用方再与邻国求差、裁回陆地。外扩环已包含原多边形，不再单独做布尔并集，
 * 边界点密度与圆滑度也原样保留。
 */
export function expandPolygons(polygons: readonly Polygon[], distance: number): Polygon[] {
  if (distance <= 0) return polygons.map((polygon) => [...polygon]);
  return polygons.map((polygon) => {
    const outer = expandRing(polygon[0], distance);
    if (!outer) return [...polygon];
    const holes: Ring[] = [];
    for (const hole of polygon.slice(1)) {
      const shrunk = expandRing(hole, -distance);
      if (shrunk) holes.push(shrunk);
    }
    return [outer, ...holes];
  });
}

interface FinalizeOptions {
  /** 裁剪后丢掉的碎片面积（平方度）。 */
  minArea?: number;
  /**
   * 陆地掩模里没有这块地（示意小岛礁）时是否回落到未裁剪的几何。
   * 正式疆域不回落——整块落在海里是数据错误，应当暴露；示意小岛则保留手绘环。
   */
  fallback?: boolean;
  /** 扣除邻国前先沿边界外扩的度数（补相邻政权间的细缝），见 `expandPolygons`。 */
  expand?: number;
}

/**
 * 陆地裁剪：把政权面与真实岸线求交。按「输入顶点签名 + 瓦片数 + 参数」缓存裁剪结果：
 * 不同政权的几何不同、签名不同，不会误命中；同几何的重复调用（主图 / 小图 / 测试）直接命中。
 */
const landClipCache = new Map<string, Polygon[]>();
const LAND_CLIP_CACHE_LIMIT = 96;

function signatureOf(polygons: readonly Polygon[]): string {
  return polygons
    .map((polygon) =>
      polygon[0]
        .map((point) => `${Math.round(point[0] * 1e4)},${Math.round(point[1] * 1e4)}`)
        .join(";"),
    )
    .join("|");
}

/**
 * 单个多边形与陆地求交，按 6° 瓦片分块：
 * - 整格陆地的瓦片：只按瓦片矩形切一刀（Sutherland–Hodgman，线性），不做布尔运算；
 * - 含岸线的瓦片：切出的裁片只与**本瓦片**的陆地片求交——两边都只有几十到几百个顶点；
 * - 整格是海的瓦片：丢弃。
 * 最后把各瓦片的裁片求并集，dissolve 掉沿瓦片边的接缝。扫线成本因此只随结果顶点数走，
 * 不再随整条大陆岸线（近万顶点）走：大王朝与环绕整条边界的回填面都只需几十毫秒。
 */
function clipPolygonToLand(subject: Polygon): Polygon[] {
  const box = polygonsBBox([subject]);
  const tiles = landTilesFor(box);
  if (tiles.length === 0) return [];
  const pieces: Polygon[] = [];
  for (const tile of tiles) {
    // 瓦片与多边形包围盒不相交时跳过（landTilesFor 按包围盒取的是一整片矩形范围）。
    if (tile.rect.w > box.e || tile.rect.e < box.w || tile.rect.s > box.n || tile.rect.n < box.s) {
      continue;
    }
    const part = clipPolygonToBox(subject, tile.rect);
    if (part.length === 0) continue;
    if (tile.pieces === null) {
      pieces.push(part);
      continue;
    }
    if (tile.pieces.length === 0) continue;
    // 瓦片的陆地片再按裁片包围盒预裁一刀：含岸线的瓦片带整段海岸（上千顶点），
    // 疆域只压在其中的几格岸线上时，没必要把整段海岸喂给扫线。
    const partBox = polygonsBBox([part]);
    const near = tile.pieces
      .map((piece) => clipPolygonToBox(piece, partBox))
      .filter((piece) => piece.length > 0);
    if (near.length === 0) continue;
    pieces.push(...intersectComponents([part], near));
  }
  return pieces.length <= 1 ? pieces : unionPolygons(pieces);
}

function clipToLand(result: Polygon[], minArea: number, fallback: boolean): Polygon[] {
  const box = polygonsBBox(result);
  const land = landPiecesFor(box);
  // null = 包围盒整片都是陆地，内陆政权不必裁剪。
  if (land === null) return result;
  const key = `${land.length}:${minArea}:${fallback ? 1 : 0}:${signatureOf(result)}`;
  const cached = landClipCache.get(key);
  if (cached) return cached;
  const clipped = dropSlivers(
    result.flatMap((polygon) => clipPolygonToLand(polygon)),
    minArea,
  );
  if (landClipCache.size >= LAND_CLIP_CACHE_LIMIT) {
    landClipCache.delete(landClipCache.keys().next().value as string);
  }
  landClipCache.set(key, clipped);
  return clipped;
}

/** 扣除（割让 / 起义区 / 邻国）后做陆地裁剪，并丢掉布尔运算留下的细碎残片。 */
function finalizeShapes(
  smoothed: Polygon[],
  cutters: Polygon[],
  options: FinalizeOptions = {},
): Polygon[] {
  const minArea = options.minArea ?? 0.06;
  const fallback = options.fallback ?? false;
  if (smoothed.length === 0) return [];
  const grown = options.expand ? expandPolygons(smoothed, options.expand) : smoothed;
  const result = dropSlivers(subtractPolygons(grown, cutters), minArea);
  if (result.length === 0) return [];
  const clipped = clipToLand(result, minArea, fallback);
  return clipped.length > 0 || !fallback ? clipped : result;
}

/** 环的包围盒中心 [lat, lng]（标签锚点用）。 */
function ringCenterLatLng(ring: Ring): [number, number] {
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  for (const [lng, lat] of ring) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  }
  return [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
}

/** 空隙回填的最小面积（平方度）：低于此值的微孔由布尔运算毛刺产生，忽略即可。 */
const GAP_FILL_MIN_AREA = 0.01;
/** 并集内洞向外微扩的距离（度）：让洞的边与围合它的政权边错开，布尔运算才不噎住。 */
const HOLE_OVERLAP = 0.002;
/**
 * 并集内洞的最小面积（平方度）：与 `fromClipping` 丢弃小洞的口径一致。再小的月牙缝
 * （千分之几平方度）不做布尔——微扩对它们不稳健，曾把整个河西走廊的环搅成自交环。
 */
const HOLE_MIN_AREA = 0.01;

/**
 * 内洞微扩 HOLE_OVERLAP：结果必须仍是有限坐标、不自交、面积不小于原洞的合法环，
 * 否则原样返回（宁可留下一次布尔失败，也不把坏环喂进疆域面）。
 */
function growHoleSafely(hole: Ring): Polygon {
  const grown = expandPolygons([[hole]], HOLE_OVERLAP)[0];
  const ring = grown?.[0];
  if (!ring || ring.length < 4) return [hole];
  for (const [x, y] of ring) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return [hole];
  }
  if (ringArea(ring) < ringArea(hole) * 0.9 || ringSelfIntersects(ring.slice(0, -1))) return [hole];
  return grown;
}

/**
 * 相邻政权之间不留空白：各政权手绘示意环之间 0.5°—2.5° 的无主地带，按「离哪国边界
 * 更近」分给两侧（栅格 Voronoi，见 `territory-gap-fill`）——历史上的相邻政权是接壤的。
 *
 * 只填「两侧政权都在回填距离以内」的陆地：贴着一国的海岸带、单侧的无主草原不铺色；
 * 被政权四面围合的封闭缝隙整块填平；起义 / 割据地块挖出的洞（keepHoles）保留给地块铺色。
 * 回填面先扣掉其余政权的现有面与先前政权已并入的回填（膨胀格越过邻国边界的部分），
 * 再裁回真实岸线，最后与本国面求并；只保留与本国相连的块，隔海 / 隔国的残片丢弃，
 * 「一政权一整块」不被回填破坏。栅格看不见的亚格口袋最后按并集内洞矢量兜底。
 *
 * rawByPolity = 各政权外扩之前的圆滑疆域：分缝按它算（见 territory-gap-fill）。
 */
function fillPolityGaps(
  polities: PolitySpec[],
  keepHoles: Polygon[] = [],
  rawByPolity?: readonly (readonly Polygon[])[],
): void {
  if (polities.length < 2) return;
  const toPolygons = (spec: PolitySpec): Polygon[] =>
    spec.polygons.map((shape) => [
      shape.outer.map(([lat, lng]) => [lng, lat] as [number, number]),
      ...shape.holes.map((ring) => ring.map(([lat, lng]) => [lng, lat] as [number, number])),
    ]);
  const byPolity = polities.map(toPolygons);
  // 分缝按外扩之前的疆域算（缺省退回最终面），最终面只作覆盖筛：见 territory-gap-fill。
  const fills = fillTerritoryGaps(rawByPolity ?? byPolity, keepHoles, { cover: byPolity });
  const changed = new Set<number>();
  for (let index = 0; index < polities.length; index += 1) {
    const fill = fills[index];
    if (fill.length === 0) continue;
    // 邻国只需扣掉回填面附近的部分：逐块把各国密点面按该块包围盒（外扩 margin）预裁
    // （见 clipPolygonToBox），差集的输入从上万顶点降到几百——回填是沿边界的一条条窄缝，
    // 每条缝只面对一两个邻国，不必把整圈邻国都喂给一次扫线。
    const margin = 0.3;
    const cuttersFor = (box: Polygon[]): Polygon[] => {
      const fillBox = polygonsBBox(box);
      if (!fillBox) return [];
      const nearBox = {
        w: fillBox.w - margin,
        s: fillBox.s - margin,
        e: fillBox.e + margin,
        n: fillBox.n + margin,
      };
      const cutters: Polygon[] = [];
      const addNear = (polygons: readonly Polygon[]): void => {
        for (const polygon of polygons) {
          const piece = clipPolygonToBox(polygon, nearBox);
          if (piece.length > 0) cutters.push(piece);
        }
      };
      // byPolity 里先处理的政权已是并入回填后的最终面：后画的政权回填不得压在它上面。
      byPolity.forEach((polygons, other) => {
        if (other !== index) addNear(polygons);
      });
      addNear(keepHoles);
      return cutters;
    };
    let pieces = fill.flatMap((piece) => subtractPolygons([piece], cuttersFor([piece])));
    if (pieces.length === 0) continue;
    pieces = clipToLand(pieces, GAP_FILL_MIN_AREA, false);
    if (pieces.length === 0) continue;
    const merged = unionPolygons([...byPolity[index], ...pieces]);
    if (merged.length === 0) continue;
    // 回填必须贴着本国：并集多出来的块若与本国现有面不相交，是隔海 / 隔国的膨胀残片。
    const attached =
      merged.length > byPolity[index].length
        ? merged.filter((polygon) => intersectComponents([polygon], byPolity[index]).length > 0)
        : merged;
    if (attached.length === 0) continue;
    byPolity[index] = attached;
    changed.add(index);
  }

  // 矢量兜底：栅格只认格心，比一格还细的口袋（几国防线交会处、裁剪窗口交角留下的月牙缝）
  // 在栅格上看不见。按并集的内洞逐个找主：洞微扩一圈后与哪一国重叠最多，公共边界就最长，
  // 整个洞并给该国；起义 / 割据地盘挖出的洞（一半以上落在地块里）保留给地块铺色。
  const alive = byPolity.filter((polygons) => polygons.length > 0);
  if (alive.length >= 2) {
    const boxes = byPolity.map((polygons) => polygonsBBox(polygons));
    const merges = new Map<number, Ring[]>();
    for (const polygon of unionPolygons(alive.flat())) {
      for (const hole of polygon.slice(1)) {
        if (hole.length < 4 || ringArea(hole) < HOLE_MIN_AREA) continue;
        const holeArea = ringArea(hole);
        const kept =
          keepHoles.length > 0 &&
          intersectComponents([[hole]], keepHoles).reduce(
            (sum, piece) => sum + ringArea(piece[0]),
            0,
          ) /
            holeArea >
            0.5;
        if (kept) continue;
        const grown = expandPolygons([[hole]], 0.12)[0] ?? [hole];
        const grownBox = polygonsBBox([grown]);
        if (!grownBox) continue;
        let owner = -1;
        let bestOverlap = 0;
        for (let index = 0; index < byPolity.length; index += 1) {
          const box = boxes[index];
          if (!box || byPolity[index].length === 0) continue;
          if (
            box.w > grownBox.e ||
            box.e < grownBox.w ||
            box.s > grownBox.n ||
            box.n < grownBox.s
          ) {
            continue;
          }
          // 邻国按洞的包围盒预裁后再求交：密点整面只留洞边的一小段。
          const near = byPolity[index]
            .map((polygon2) => clipPolygonToBox(polygon2, grownBox))
            .filter((polygon2) => polygon2.length > 0);
          const overlap = intersectComponents(near, [grown]).reduce(
            (sum, piece) => sum + ringArea(piece[0]),
            0,
          );
          if (overlap > bestOverlap) {
            bestOverlap = overlap;
            owner = index;
          }
        }
        if (owner < 0) continue;
        const list = merges.get(owner) ?? [];
        list.push(hole);
        merges.set(owner, list);
      }
    }
    for (const [owner, holes] of merges) {
      // 洞边微扩 0.002° 再并入：洞的边本就是围合政权的边，而各环经 simplifyRing 后顶点
      // 并不一致（长段对短段的 T 形共线），原样求并会抛「Unable to find segment」；错开后
      // 运算正常，与邻国重叠的两千分之一度肉眼不可见，且不会像内收那样把洞推离本国。
      byPolity[owner] = unionPolygons([
        ...byPolity[owner],
        ...holes.map((hole) => growHoleSafely(hole)),
      ]);
      boxes[owner] = polygonsBBox(byPolity[owner]);
      changed.add(owner);
    }
  }

  for (const index of changed) {
    const spec = polities[index];
    const polygons = byPolity[index];
    const [lng, lat] = labelAnchor(polygons);
    spec.polygons = toShapeSpecs(polygons);
    spec.ring = largestOuter(polygons);
    spec.mergedRings = polygons.map((polygon) => polygon[0].map(toLatLng));
    spec.labelAt = [lat, lng];
  }
}

/** 一次控制状态下的地图几何（政权 + 起义区），按控制签名缓存。 */
interface MapShapes {
  polities: PolitySpec[];
  zones: ZoneSpec[];
}

const shapesCache = new Map<string, MapShapes>();
const SHAPES_CACHE_LIMIT = 24;

function resolveMapShapes(period: ChroniclePeriod, month: number): MapShapes {
  const resolved: ResolvedPeriod = resolvePeriodAt(period, month);
  const key = `${period.id}|${controlSignature(resolved)}`;
  const cached = shapesCache.get(key);
  if (cached) return cached;
  const colorById = polityColorMap(period);
  const regionalIds = new Set(
    (period.controlZones ?? [])
      .filter((zone) => zone.kind === "regional" || zone.kind === "fringe")
      .map((zone) => zone.polityId),
  );

  // 起义军 / 割据势力地盘：只画「当前仍在叛 / 据」的地盘。
  // - 没配分区时间线（regions）的起义势力，一旦 changes 把归属还给原政权（平叛收复），
  //   当月就不再绘制——过去忽略归属，平叛后红块仍压在原朝疆域上，时间轴与图面自相矛盾；
  // - 有分区时间线的势力（安史、红巾等）以逐块得失为准，收复部分由 regions 的 until 字段
  //   逐块移除，不因一条「部分收复」的 changes 整块消失；
  // - 割据 / 边疆势力（降元复叛、藩镇等）即使名义归附也仍在图上，不按归属隐藏。
  const zonePolygons: Polygon[] = [];
  const visibleZones = resolved.zones.filter((zone: ResolvedZone) => {
    if (zone.zone.regions?.length) return true;
    if (zone.zone.kind !== "uprising") return true;
    const baseId = zone.zone.polityId;
    return !(baseId && zone.polity?.id === baseId);
  });
  const zones: ZoneSpec[] = visibleZones.map((zone: ResolvedZone) => {
    // 起义 / 割据面微扩 ZONE_CUT_EXPAND：挖洞与铺色用同一形状，地块恰好
    // 压住疆域失地洞的洞边，无缝也不双线。
    const polygons = expandPolygons(
      finalizeShapes(
        smoothPolygons(
          zone.rings.map((item) => item.ring),
          `${period.id}/${zone.zone.id}`,
          ZONE_WOBBLE,
        ),
        [],
        { minArea: 0.02 },
      ),
      ZONE_CUT_EXPAND,
    );
    zonePolygons.push(...polygons);
    return {
      id: zone.zone.id,
      name: zone.zone.name,
      polygons: toShapeSpecs(polygons),
      ring: largestOuter(polygons),
      color: zone.zone.color ?? (zone.zone.kind === "uprising" ? "#e0533f" : "#b58cff"),
      polityName: zone.polity?.name ?? null,
      kind: zone.zone.kind ?? "fringe",
      note: zone.zone.note,
      stageNote: zone.stageNote,
    };
  });

  // 各政权的战争所得块：低优先级政权从高优先级政权手里拿到的地，也要从
  // 对方疆域里扣掉（只靠先后顺序会漏掉这一方向）。
  const gainsByPolity = new Map<string, Ring[]>();
  for (const entry of resolved.activePolities) {
    const gains = entry.rings.filter((ring) => ring.kind === "gain").map((ring) => ring.ring);
    if (gains.length > 0) gainsByPolity.set(entry.polity.id, gains as Ring[]);
  }

  /** 面积占比：piece 有多少落在 cover 里（0–1）。 */
  const coveredRatio = (piece: Polygon[], cover: Polygon[]): number => {
    const area = piece.reduce((sum, polygon) => sum + ringArea(polygon[0]), 0);
    if (area <= 0 || cover.length === 0) return 0;
    return (
      intersectComponents(piece, cover).reduce((sum, polygon) => sum + ringArea(polygon[0]), 0) /
      area
    );
  };

  const claimed: Polygon[] = [];
  /** 各政权外扩之前的圆滑疆域：接壤回填按它分缝（见 fillPolityGaps）。 */
  const rawByPolity: Polygon[][] = [];
  const polities: PolitySpec[] = resolved.activePolities.map((entry, index) => {
    const polity = entry.polity;
    const held = entry.rings
      .filter((ring) => ring.kind === "own" || ring.kind === "absorbed" || ring.kind === "gain")
      .map((ring) => ring.ring as Ring);
    const smoothUnion = smoothPolygons(held, `${period.id}/${polity.id}`, TERRITORY_WOBBLE, {
      fillHoles: true,
    });
    rawByPolity.push(smoothUnion);
    // 战争所失：割让环在数据里允许伸到疆域边界之外（保证扣得干净、不留细条），
    // 描边时再与圆滑后的疆域求交，虚线旧疆因此恰好贴着原来的边界。
    const losses = entry.rings
      .filter((ring) => ring.kind === "loss")
      .map((ring: ResolvedRing) => {
        const shapes = smoothPolygons(
          [ring.ring],
          `${period.id}/${polity.id}/loss/${ring.warId ?? ring.sinceYear ?? ""}`,
        );
        return {
          ring,
          shapes,
          // 描边用：虚线旧疆只画在原有疆域内，不越界伸进邻国。
          display: intersectComponents(shapes, smoothUnion),
        };
      });
    // 同一块地已有起义区地盘在图上表达（安史叛军占河北）时，不再叠一圈
    // 「安史旧疆」虚线——两圈线、两行字讲的是同一件事。
    const visibleLosses = losses.filter(
      (loss) =>
        coveredRatio(loss.display.length > 0 ? loss.display : loss.shapes, zonePolygons) < 0.5,
    );
    // 已被起义区 / 割据地块覆盖的失地不再单独扣图：否则「失地虚线环」会把
    // 疆域面挖出一个硬边缺口，起义地块半透明叠上去只看到一块发黑的方斑；
    // 交给出让地块本身表达即可。
    const lossShapes = visibleLosses.flatMap((loss) => loss.shapes);
    // 本政权要扣掉的：自己的割让 / 战败失地、更高优先级政权的最终疆域、
    // 更低优先级政权的战争所得块，以及起义军 / 割据地盘——失地就从疆域
    // 面里挖掉，洞由起义地块以势力色铺实表达「领土已被占领」。
    const cutters: Polygon[] = [
      ...lossShapes,
      ...claimed,
      ...zonePolygons,
      ...resolved.activePolities
        .slice(index + 1)
        .flatMap((later) => ringsToPolygons(gainsByPolity.get(later.polity.id) ?? [])),
    ];
    const mainland = finalizeShapes(smoothUnion, cutters, { expand: TERRITORY_EXPAND });
    // 岛屿：示意环与陆地掩模求交得到真实岛形，再并入本政权疆域面；掩模里没有
    // 图示的小岛礁保留手绘环。与大陆块求并集，贴岸的岛不会在疆域内部多描一圈边。
    const islands = entry.rings
      .filter((ring) => ring.kind === "island")
      .flatMap((ring) =>
        finalizeShapes(
          smoothPolygons(
            [ring.ring],
            `${period.id}/${polity.id}/island/${ring.fromName ?? ""}`,
            ISLAND_WOBBLE,
          ),
          [],
          { minArea: 0.01, fallback: true },
        ),
      );
    const polygons = unionPolygons([...mainland, ...islands]);
    claimed.push(...polygons);
    // 战争所得：所得环与最终疆域求交，作为浅色高亮单独叠在图上。
    const gainRings = entry.rings
      .filter((ring) => ring.kind === "gain")
      .map((ring: ResolvedRing) => ({
        ring,
        shapes: smoothPolygons(
          [ring.ring],
          `${period.id}/${polity.id}/gain/${ring.warId ?? ring.sinceYear ?? ""}`,
          0.14,
        ),
      }));
    const gains = gainRings.flatMap((gain) => intersectComponents(gain.shapes, polygons));
    // 羁縻范围：全期的一块 + 当月生效的分时段辖区，先求并集再圆滑，
    // 相邻的两片羁縻地只有一圈外轮廓，不在内部多描一条虚线。
    const looseRings = smoothPolygons(
      [
        ...(polity.looseTerritory ? [polity.looseTerritory] : []),
        ...activeLooseZones(polity, month).map((zone) => zone.ring),
      ],
      `${period.id}/${polity.id}/loose`,
      0.1,
    ).map((polygon) => polygon[0].map(toLatLng));
    return {
      id: polity.id,
      name: polity.name,
      color: colorById.get(polity.id) ?? polity.color,
      note: polity.note,
      polygons: toShapeSpecs(polygons),
      gains: toShapeSpecs(gains),
      rings: [
        ...visibleLosses.flatMap((loss) =>
          (loss.display.length > 0 ? loss.display : loss.shapes).map((shape) => ({
            ring: shape[0].map(toLatLng),
            kind: "loss" as const,
            fromName: loss.ring.fromName ?? loss.ring.fromPolity?.name,
            sinceYear: loss.ring.sinceYear,
            warId: loss.ring.warId,
            note: loss.ring.note,
            stageId: loss.ring.stageId,
          })),
        ),
        ...entry.rings
          .filter((ring) => ring.kind === "sea")
          .map((ring) => ({
            ring: insetRing(
              smoothRing(ring.ring, {
                seed: `${period.id}/${ring.fromPolity?.id ?? polity.id}/sea`,
                wobble: 0.08,
                chaikinIterations: 3,
              }),
            ).map(toLatLng),
            kind: "sea" as const,
            fromName: ring.fromName,
            note: ring.note,
          })),
      ],
      ring: largestOuter(polygons),
      looseRing: looseRings[0],
      looseRings,
      labelAt: (() => {
        const [lng, lat] = labelAnchor(polygons);
        return [lat, lng] as [number, number];
      })(),
      mergedRings: polygons.map((polygon) => polygon[0].map(toLatLng)),
      marks: entry.rings
        .filter((ring) => ring.kind === "absorbed" || ring.kind === "gain")
        .map((ring) => ({
          text: ring.fromName ? `${ring.fromName}故地` : polity.name,
          at: ringCenterLatLng(ring.ring as Ring),
          kind: ring.kind as "absorbed" | "gain",
        })),
      absorbedNames: entry.absorbedNames,
      regional: regionalIds.has(polity.id),
    };
  });

  // 回填相邻政权缝隙时，保留起义 / 割据地盘挖出的失地洞。
  fillPolityGaps(polities, zonePolygons, rawByPolity);

  const shapes: MapShapes = { polities, zones };
  if (shapesCache.size >= SHAPES_CACHE_LIMIT) {
    shapesCache.delete(shapesCache.keys().next().value as string);
  }
  shapesCache.set(key, shapes);
  return shapes;
}

/** 把 controlZones 折叠到当前月份：范围随阶段演变，归属随变更迁移，几何与各政权疆域互不重叠。 */
export function buildZoneSpecs(period: ChroniclePeriod, month?: number): ZoneSpec[] {
  return resolveMapShapes(period, month ?? periodStartMonth(period)).zones;
}

export interface DefenseSpec {
  id: string;
  name: string;
  kind: string;
  line?: Array<[number, number]>;
  point?: [number, number];
  note: string;
}

export interface WarArrowSpec {
  name: string;
  side: 1 | 2;
  /** advance = 军事推进箭头（锥形箭杆 + 倒钩箭头，闭合多边形）；retreat = 虚线撤退线。 */
  kind: "advance" | "retreat";
  /** 1 = 主攻方向；2 = 次要方向（线宽 / 透明度递减）。 */
  priority: 1 | 2;
  /** advance 时给出箭头多边形闭合环（Leaflet [lat,lng]）。 */
  ring?: Array<[number, number]>;
  /** 原始路径（Leaflet [lat,lng]），retreat 渲染为虚线，advance 仅供 tooltip 参照。 */
  path: Array<[number, number]>;
  /** 箭头尖端位置。 */
  tipAt: [number, number];
  tipAngleDeg: number;
  note?: string;
  /** 该要素开始出现的月份（由阶段文本反推）；缺省 = 开战即出现。 */
  sinceMonth?: number;
}

export interface WarBattleSpec {
  name: string;
  side: 1 | 2;
  latlng: [number, number];
  note?: string;
  /** 该战场开打的月份（由阶段文本反推：白沟河 → 「1400 四月 白沟河之战…」）。 */
  sinceMonth?: number;
}

export interface WarSpec {
  id: string;
  name: string;
  year: string;
  sideA: string;
  sideB: string;
  arrows: WarArrowSpec[];
  battles: WarBattleSpec[];
  encircles: Array<{ name: string; latlngs: Array<[number, number]> }>;
  /** 地图 flyTo 的包围盒 [[s, w], [n, e]]。 */
  bounds: [[number, number], [number, number]];
  brief: string;
  detail: string;
  outcome: string;
  phases?: WarSpecPhase[];
  sources: readonly string[];
}

export interface WarSpecPhase {
  year: string;
  text: string;
}

function ringBounds(ring: readonly (readonly [number, number])[]): {
  s: number;
  w: number;
  n: number;
  e: number;
} {
  let s = 90;
  let n = -90;
  let w = 180;
  let e = -180;
  for (const [lng, lat] of ring) {
    s = Math.min(s, lat);
    n = Math.max(n, lat);
    w = Math.min(w, lng);
    e = Math.max(e, lng);
  }
  return { s, w, n, e };
}

/**
 * 轻微内收：曲线化会向外鼓出，分裂期相邻示意环容易压在一起。按包围盒中心
 * 做极小比例内收（默认 1.2%），既消除大部分视觉重叠，又不改变政权四至口径。
 */
export function insetRing(
  ring: readonly (readonly [number, number])[],
  factor = 0.988,
): Array<[number, number]> {
  if (ring.length === 0) return [];
  const b = ringBounds(ring);
  const cx = (b.w + b.e) / 2;
  const cy = (b.s + b.n) / 2;
  return ring.map(([lng, lat]) => [cx + (lng - cx) * factor, cy + (lat - cy) * factor]);
}

/**
 * 一期的全部政权图层规格（当前月份的控制图）。
 *
 * 「割据」只标真正的割据势力（controlZones kind = regional / fringe），不再按面积
 * 把辽、西夏、吐蕃这类并立政权误标成割据。几何解析按控制签名缓存：同一控制
 * 状态下（月份推进但归属没变）主图、小地图、右栏共用同一份结果。
 */
export function buildPolitySpecs(period: ChroniclePeriod, month?: number): PolitySpec[] {
  return resolveMapShapes(period, month ?? periodStartMonth(period)).polities;
}

/** 一期的都城点（按当前控制方着色；已易主的城带「原属」信息）。 */
export function buildCapitalSpecs(period: ChroniclePeriod, month?: number): CapitalSpec[] {
  const resolved = resolvePeriodAt(period, month ?? periodStartMonth(period));
  const specs: CapitalSpec[] = [];
  for (const city of resolved.cities) {
    if (city.kind !== "capital" || !city.polity) continue;
    // 小政权的都城与其国同名（流求、于阗…），★ 都城标与政区大字标签会叠成两个同名标签；
    // 跳过这类 ★，只保留政权本体的大字标签。
    if (city.name === city.polity.name) continue;
    specs.push({
      name: city.name,
      latlng: toLatLng(city.ll),
      kind: city.capitalKind ?? "main",
      note: city.note,
      polityName: city.polity.name,
      color: city.polity.color,
      changed: city.changed,
      originName: city.originPolity.name,
      changeNote: city.change?.note,
    });
  }
  return specs;
}

/** 一期的核心地区。 */
export function buildCoreRegionSpecs(period: ChroniclePeriod): CoreRegionSpec[] {
  return period.coreRegions.map((region) => ({
    name: region.name,
    latlng: toLatLng(region.ll),
    ring: region.polygon?.map(toLatLng),
    note: region.note,
  }));
}

/** 一期的政区采样点（zoom 渐进显隐由 scene 消费）。 */
/** 某月实际存在的行政区划（如北直隶自明成祖迁都后才有）。 */
export function divisionsAt(period: ChroniclePeriod, month?: number): AdminDivision[] {
  if (month == null) return [...period.divisions];
  return period.divisions.filter((division) => {
    if (division.sinceYear != null) {
      const start = toMonthIndex(division.sinceYear, division.sinceMonth ?? 1);
      if (start > month) return false;
    }
    if (division.untilYear != null) {
      const end = toMonthIndex(division.untilYear, division.untilMonth ?? 12);
      if (end < month) return false;
    }
    return true;
  });
}

export function buildDivisionSpecs(period: ChroniclePeriod, month?: number): DivisionSpec[] {
  return divisionsAt(period, month).map((division) => ({
    name: division.name,
    kind: division.kind,
    latlng: toLatLng(division.seat),
    note: division.note,
    modern: division.modern,
  }));
}

export interface DivisionRegionSpec {
  name: string;
  kind: string;
  ring: Array<[number, number]>;
}

/** 州府大致辖区：以治所为圆心的示意环（不是实测边界），放大后随点位一起出现。 */
export function buildDivisionRegions(
  period: ChroniclePeriod,
  month?: number,
): DivisionRegionSpec[] {
  return divisionsAt(period, month)
    .slice(0, 60)
    .map((division, index) => {
      const radius = /省|行省|将军/.test(division.kind)
        ? 1.7
        : /路|道/.test(division.kind)
          ? 1.2
          : /府|州|郡/.test(division.kind)
            ? 0.8
            : 0.6;
      const seed = division.name.length + index;
      const ring: Array<[number, number]> = [];
      for (let i = 0; i <= 16; i += 1) {
        const angle = (i / 16) * Math.PI * 2;
        const jitter = 0.82 + ((seed * 7 + i * 13) % 17) / 100;
        ring.push([
          division.seat[1] + radius * jitter * Math.cos(angle),
          division.seat[0] + radius * jitter * Math.sin(angle),
        ]);
      }
      ring[ring.length - 1] = [...ring[0]];
      return { name: division.name, kind: division.kind, ring };
    });
}

/** 一期的重要城市采样点（按当前控制方着色；与区划同为 zoom 渐进显隐）。 */
export function buildCitySpecs(period: ChroniclePeriod, month?: number): CitySpec[] {
  const resolved = resolvePeriodAt(period, month ?? periodStartMonth(period));
  const specs: CitySpec[] = [];
  for (const city of resolved.cities) {
    if (city.kind !== "city" || !city.polity) continue;
    specs.push({
      name: city.name,
      latlng: toLatLng(city.ll),
      note: city.note,
      polityName: city.polity.name,
      color: city.polity.color,
      changed: city.changed,
      originName: city.originPolity.name,
      changeNote: city.change?.note,
    });
  }
  return specs;
}

/** 一期的边防要素：线状（长城/运河/边墙，轻度曲线化）与点状（边镇/要塞）。 */
export function buildDefenseSpecs(period: ChroniclePeriod, month?: number): DefenseSpec[] {
  // 给了月份就按「修筑 / 废弃」年份过滤：长城、边墙、军镇随经营推进逐步出现，
  // 不给月份（测试、图例）则返回全期条目。
  const visible = period.defenses.filter((defense) => {
    if (month == null) return true;
    if (
      defense.sinceYear != null &&
      month < toMonthIndex(defense.sinceYear, defense.sinceMonth ?? 1)
    ) {
      return false;
    }
    if (
      defense.untilYear != null &&
      month > toMonthIndex(defense.untilYear, defense.untilMonth ?? 12)
    ) {
      return false;
    }
    return true;
  });
  return visible.map((defense) => ({
    id: defense.id,
    name: defense.name,
    kind: defense.kind,
    line: defense.points
      ? smoothPath(defense.points, {
          seed: `${period.id}/${defense.id}`,
          samplesPerSegment: 4,
          wobble: 0.02,
        }).map(toLatLng)
      : undefined,
    point: defense.ll ? toLatLng(defense.ll) : undefined,
    note: defense.note,
  }));
}

function opBounds(ops: readonly WarOp[], center: LngLat): [[number, number], [number, number]] {
  let s = center[1];
  let n = center[1];
  let w = center[0];
  let e = center[0];
  for (const op of ops) {
    const pts = op.points ?? (op.ll ? [op.ll] : []);
    for (const [lng, lat] of pts) {
      s = Math.min(s, lat);
      n = Math.max(n, lat);
      w = Math.min(w, lng);
      e = Math.max(e, lng);
    }
  }
  // 留 0.6° 余量，让战场与箭头不入边
  return [
    [Math.max(-85, s - 0.6), Math.max(-179, w - 0.6)],
    [Math.min(85, n + 0.6), Math.min(179, e + 0.6)],
  ];
}

export interface WarSpecOptions {
  /**
   * 当前缩放级别下 1° 经度对应的屏幕像素。给出时箭头宽度按屏幕像素锁定
   * （缩放时视觉宽度稳定，不会在放大后变成巨箭）；缺省用固定度数。
   */
  pxPerDegree?: number;
  /** 主攻箭头目标屏幕宽度（px，默认 4）。 */
  primaryWidthPx?: number;
  /** 次要箭头目标屏幕宽度（px，默认 2.5）。 */
  secondaryWidthPx?: number;
}

/**
 * 把完整行军路线压缩成「指向箭头」：只取路线中段一小截，明确方向即可，
 * 不再把箭尖画到具体城池（用户口径「指向就行，不需要指到具体的位置」）。
 */
export function directionIndicator(points: readonly LngLat[]): {
  path: [LngLat, LngLat];
  tip: LngLat;
  angle: number;
} {
  const cum = [0];
  for (let i = 1; i < points.length; i += 1) {
    cum.push(
      cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  }
  const total = cum[cum.length - 1];
  const at = (distance: number): LngLat => {
    let seg = 1;
    while (seg < cum.length - 1 && cum[seg] < distance) seg += 1;
    const t = (distance - cum[seg - 1]) / Math.max(1e-9, cum[seg] - cum[seg - 1]);
    return [
      points[seg - 1][0] + (points[seg][0] - points[seg - 1][0]) * t,
      points[seg - 1][1] + (points[seg][1] - points[seg - 1][1]) * t,
    ];
  };
  const startDistance = total * 0.38;
  const indicatorLength = Math.min(2.2, Math.max(0.5, total * 0.28));
  const endDistance = Math.min(total, startDistance + indicatorLength);
  const start = at(startDistance);
  const tip = at(endDistance);
  const angle = (Math.atan2(tip[0] - start[0], tip[1] - start[1]) * 180) / Math.PI;
  return { path: [start, tip], tip, angle };
}

/**
 * 战争要素的上场月份：在阶段文本里找最早提到该要素地名的阶段（取名字里任意
 * 连续两字匹配，如「白沟河」→「白沟河之战」、「北京九门」→「兵临北京城下」）。
 * 找不到则返回 undefined——开战即出现。这样播放时战场随阶段逐个亮起，而不是
 * 开战那一刻整场战役的所有符号同时摆满。
 */
export function opSinceMonth(name: string, phases: readonly ParsedWarPhase[]): number | undefined {
  if (phases.length === 0 || name.length < 2) return undefined;
  const needles =
    name.length <= 2
      ? [name]
      : Array.from({ length: name.length - 1 }, (_, i) => name.slice(i, i + 2));
  for (const phase of phases) {
    if (needles.some((needle) => needle.trim().length >= 2 && phase.text.includes(needle))) {
      return phase.month;
    }
  }
  return undefined;
}

/** 战争图层规格：军事推进箭头（锥形多边形）、战场、包围圈、flyTo 包围盒、战役阶段。 */
const warSpecCache = new Map<string, WarSpec>();
const WAR_SPEC_CACHE_LIMIT = 64;

export function buildWarSpec(war: WarEvent, options: WarSpecOptions = {}): WarSpec {
  // 纯几何推导较重（warTimeline 解析 + buildArrowPolygon 采样），而播放推进时
  // 只有 month 在变、pxPerDegree 不变——按「战役 + 取景参数」缓存即可月月命中。
  const key = `${war.id}|${options.pxPerDegree ?? 0}|${options.primaryWidthPx ?? 0}|${options.secondaryWidthPx ?? 0}`;
  const cached = warSpecCache.get(key);
  if (cached) return cached;
  const spec = buildWarSpecUncached(war, options);
  if (warSpecCache.size >= WAR_SPEC_CACHE_LIMIT) {
    warSpecCache.delete(warSpecCache.keys().next().value as string);
  }
  warSpecCache.set(key, spec);
  return spec;
}

function buildWarSpecUncached(war: WarEvent, options: WarSpecOptions = {}): WarSpec {
  const arrows: WarArrowSpec[] = [];
  const battles: WarBattleSpec[] = [];
  const encircles: WarSpec["encircles"] = [];
  const phases = warTimeline(war);
  const primaryWidthPx = options.primaryWidthPx ?? 10;
  const secondaryWidthPx = options.secondaryWidthPx ?? 6.5;
  const pxPerDegree = options.pxPerDegree;
  let arrowIndex = 0;
  for (const op of war.ops ?? []) {
    if (op.kind === "arrow" || op.kind === "retreat") {
      const points = op.points ?? [];
      if (points.length < 2) continue;
      // divIcon 三角形默认朝上（北），旋转角按屏幕坐标（x 右、y 下）计算
      const indicator = directionIndicator(points);
      const kind: "advance" | "retreat" = op.kind === "retreat" ? "retreat" : "advance";
      const priority: 1 | 2 = arrowIndex === 0 ? 1 : 2;
      arrowIndex += 1;
      // 屏幕像素宽度 → 度（经度方向 1° 的像素数在 Web 墨卡托下与纬度无关）
      const widthPx = priority === 1 ? primaryWidthPx : secondaryWidthPx;
      const tailWidth = pxPerDegree ? widthPx / pxPerDegree : priority === 1 ? 0.16 : 0.11;
      // 箭头比箭杆宽 1.6 倍、长约 2.4 倍：沙盘上那种「宽刃大红箭头」的比例。
      const headWidth = tailWidth * 0.8;
      const barbLength = tailWidth * 2.4;
      arrows.push({
        name: op.name,
        side: op.side,
        kind,
        priority,
        ring:
          kind === "advance"
            ? buildArrowPolygon(indicator.path, {
                seed: `${war.id}/${op.name}`,
                tailWidth,
                headWidth,
                barbLength,
              }).map(toLatLng)
            : undefined,
        path: points.map(toLatLng),
        tipAt: toLatLng(indicator.tip),
        tipAngleDeg: indicator.angle,
        note: op.note,
        // 行军箭头只在阶段文本明确提到该路兵马时才延后上场；主攻箭头开战即出。
        sinceMonth: priority === 1 ? undefined : opSinceMonth(op.name, phases),
      });
    } else if (op.kind === "battle") {
      if (!op.ll) continue;
      battles.push({
        name: op.name,
        side: op.side,
        latlng: toLatLng(op.ll),
        note: op.note,
        sinceMonth: opSinceMonth(op.name, phases),
      });
    } else if (op.kind === "encircle") {
      const points = op.points ?? [];
      if (points.length < 3) continue;
      encircles.push({ name: op.name, latlngs: points.map(toLatLng) });
    }
  }
  return {
    id: war.id,
    name: war.name,
    year: war.year,
    sideA: war.sideA,
    sideB: war.sideB,
    arrows,
    battles,
    encircles,
    bounds: opBounds(war.ops ?? [], war.center),
    brief: war.brief,
    detail: war.detail,
    outcome: war.outcome,
    phases: war.phases?.map((phase) => ({ year: phase.year, text: phase.text })),
    sources: war.sources,
  };
}

/** 侧栏战争列表项：id/名称/年份/对阵/一句话/机器可读起始年/是否带推进阶段。 */
export function buildWarList(period: ChroniclePeriod) {
  return period.wars.map((war) => ({
    id: war.id,
    name: war.name,
    year: war.year,
    sideA: war.sideA,
    sideB: war.sideB,
    brief: war.brief,
    scale: war.scale,
    losses: war.losses,
    startYear: parseWarYearRange(war.year)[0],
    hasPhases: (war.phases?.length ?? 0) > 0,
  }));
}

// ---------- 曲线化：Catmull-Rom 闭合插值 + 种子化扰动 ----------

/** FNV-1a 32 位哈希（种子来源，与 china-map-geometry 同思路）。 */
function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 伪随机数生成器（确定性，模块外不可变）。 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SmoothOptions {
  /** 扰动种子（决定性：同 key 输出稳定，不随渲染抖动）。 */
  seed: string;
  /** 每段插值采样数（默认 7）。 */
  samplesPerSegment?: number;
  /** 扰动幅度（度，默认 0.07；线状要素用小值）。 */
  wobble?: number;
  /** Chaikin 切角次数（默认按 samplesPerSegment 决定 2 或 3；合并轮廓传 4）。 */
  chaikinIterations?: number;
  /** 闭合环等距细分的最大段长（度，默认 1.5）；传 0 关闭细分。 */
  maxSegment?: number;
}

/** Chaikin 切角平滑（一次迭代）：新顶点取每边 1/4 与 3/4 处。
 * 切角法输出始终落在原多边形凸包内，简单多边形平滑后仍保持简单（不自交），
 * 比 Catmull-Rom 少了过冲尖角交叉的风险。 */
function chaikinClosedOnce(ring: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const n = ring.length;
  for (let i = 0; i < n; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
    out.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
  }
  return out;
}

function chaikinOpenOnce(points: Array<[number, number]>): Array<[number, number]> {
  if (points.length < 3) return points;
  const out: Array<[number, number]> = [points[0]];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
    out.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
  }
  out.push(points[points.length - 1]);
  return out;
}

function segLength(a: LngLat, b: LngLat): number {
  const dx = (b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  const dy = b[1] - a[1];
  return Math.hypot(dx, dy);
}

/** 闭合环有向面积（[lng, lat] 视为平面坐标）：>0 逆时针。 */
function signedArea(ring: readonly (readonly [number, number])[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return sum / 2;
}

/**
 * 每个顶点到「对向边」的最近距离（近似局部半宽）。
 *
 * 只统计法线大致相反（面对面）的边：同一条长边继续延伸的那些共线边距离恒为 0，
 * 若一并计入，会让本该起伏的长直段被判成「窄条」而压到零振幅。
 *
 * 搜索半径有限：位移压幅只关心 clearance 是否小于 amplitude / 0.7（此时 room < 1），
 * 更远的对面边对结果没有影响。因此把采样边装进均匀网格桶，每个顶点只看半径内
 * 几个格子里的边——原来是 O(n²/stride) 的两两比对（密点环上占冷启动近一秒）。
 */
function ringClearance(ring: Array<[number, number]>, stride = 4, amplitude = 0.18): number[] {
  const n = ring.length;
  const cosLat = Math.max(0.2, Math.cos((ring[0][1] * Math.PI) / 180));
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  const radius = (amplitude / 0.7) * 1.05 + 0.02;
  // 采样边：扁平数组 [ax, ay, bx, by, start, enx, eny]（x 已按 cosLat 等距化）。
  const edges: number[] = [];
  for (let i = 0; i < n; i += stride) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    const dx = (b[0] - a[0]) * cosLat;
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    // 边法线（与顶点法线同向定义：切线的左手垂线 × 朝向符号）。
    edges.push(
      a[0] * cosLat,
      a[1],
      b[0] * cosLat,
      b[1],
      i,
      (-dy / len) * outward,
      (dx / len) * outward,
    );
  }
  const skip = Math.max(stride * 2, 8);
  const clearance: number[] = [];
  if (edges.length === 0) return new Array<number>(n).fill(1e6);
  // 均匀网格桶：格宽取搜索半径，每个顶点只查所在格与相邻八格。
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let e = 0; e < edges.length; e += 7) {
    minX = Math.min(minX, edges[e], edges[e + 2]);
    maxX = Math.max(maxX, edges[e], edges[e + 2]);
    minY = Math.min(minY, edges[e + 1], edges[e + 3]);
    maxY = Math.max(maxY, edges[e + 1], edges[e + 3]);
  }
  const cell = Math.max(radius, 1e-6);
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell) + 1);
  const rows = Math.max(1, Math.ceil((maxY - minY) / cell) + 1);
  const buckets: Array<number[] | undefined> = new Array(cols * rows);
  const edgeCount = edges.length / 7;
  for (let e = 0; e < edgeCount; e += 1) {
    const ax = edges[e * 7];
    const ay = edges[e * 7 + 1];
    const bx = edges[e * 7 + 2];
    const by = edges[e * 7 + 3];
    const c0 = Math.min(cols - 1, Math.max(0, Math.floor((Math.min(ax, bx) - minX) / cell)));
    const c1 = Math.min(cols - 1, Math.max(0, Math.floor((Math.max(ax, bx) - minX) / cell)));
    const r0 = Math.min(rows - 1, Math.max(0, Math.floor((Math.min(ay, by) - minY) / cell)));
    const r1 = Math.min(rows - 1, Math.max(0, Math.floor((Math.max(ay, by) - minY) / cell)));
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const bucket = buckets[r * cols + c];
        if (bucket) bucket.push(e);
        else buckets[r * cols + c] = [e];
      }
    }
  }
  const radiusSq = radius * radius;
  for (let i = 0; i < n; i += 1) {
    const prev = ring[(i - 1 + n) % n];
    const next = ring[(i + 1) % n];
    const tx = (next[0] - prev[0]) * cosLat;
    const ty = next[1] - prev[1];
    const tlen = Math.hypot(tx, ty) || 1;
    const nx = (-ty / tlen) * outward;
    const ny = (tx / tlen) * outward;
    const px = ring[i][0] * cosLat;
    const py = ring[i][1];
    let best = Number.POSITIVE_INFINITY;
    const cc = Math.min(cols - 1, Math.max(0, Math.floor((px - minX) / cell)));
    const cr = Math.min(rows - 1, Math.max(0, Math.floor((py - minY) / cell)));
    for (let r = Math.max(0, cr - 1); r <= Math.min(rows - 1, cr + 1); r += 1) {
      for (let c = Math.max(0, cc - 1); c <= Math.min(cols - 1, cc + 1); c += 1) {
        const bucket = buckets[r * cols + c];
        if (!bucket) continue;
        for (const e of bucket) {
          const base = e * 7;
          // 跳过自身的相邻边（距离恒为 0），只看「对侧」的边。
          const gap = Math.min(Math.abs(edges[base + 4] - i), n - Math.abs(edges[base + 4] - i));
          if (gap < skip) continue;
          // 同向（共线延续 / 同侧）的边不构成夹击，跳过。
          if (nx * edges[base + 5] + ny * edges[base + 6] > -0.2) continue;
          const vx = edges[base + 2] - edges[base];
          const vy = edges[base + 3] - edges[base + 1];
          const lenSq = vx * vx + vy * vy || 1e-12;
          const t = Math.max(
            0,
            Math.min(1, ((px - edges[base]) * vx + (py - edges[base + 1]) * vy) / lenSq),
          );
          const ex = px - (edges[base] + t * vx);
          const ey = py - (edges[base + 1] + t * vy);
          const dSq = ex * ex + ey * ey;
          if (dSq < best) best = dSq;
        }
      }
    }
    clearance.push(best === Number.POSITIVE_INFINITY || best >= radiusSq ? 1e6 : Math.sqrt(best));
  }
  return clearance;
}

/**
 * 沿边界法线叠加多倍频正弦起伏：低频率出大湾（海岸 / 山系走向），
 * 高频率出细碎波折（岸线、沟谷）。相位由种子决定，同一 key 稳定。
 *
 * 用「沿弧长的正弦」而不是逐点随机数，是为了让位移在相邻顶点之间连续——
 * 随机逐点抖动只会把直线变成锯齿，正弦位移才会把直线变成曲线。
 */
function undulateRing(
  ring: Array<[number, number]>,
  seed: string,
  amplitude: number,
  clearance = ringClearance(ring, 4, amplitude),
): Array<[number, number]> {
  const n = ring.length;
  if (n < 6 || amplitude <= 0) return ring;
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  // 弧长参数 t ∈ [0,1)，用于让正弦在闭合环上首尾相接（频率取整数倍）。
  const arc: number[] = [0];
  for (let i = 1; i < n; i += 1) {
    arc.push(arc[i - 1] + segLength(ring[i - 1], ring[i]));
  }
  const total = arc[n - 1] || 1;
  const rng = mulberry32(hashSeed(seed));
  // 三个倍频：f 取整数，保证 t=1 与 t=0 相位衔接。低频出大湾、中频出丘陵，
  // 高频只保留极轻的细碎波折（权重 0.06）——高频正弦在大疆域长边上会排出一串
  // 扇贝似的锯齿、露出「缺齿」错觉（像花边而不像岸线）。权重压到 0.06 后边界
  // 读起来是一条手绘的弧，与图集参考的平滑程度一致；「没有一段是直的」由前
  // 两个倍频已能保证，高频不再是必需品。
  const waves = [
    { freq: 2 + Math.floor(rng() * 3), phase: rng() * Math.PI * 2, weight: 0.58 },
    { freq: 6 + Math.floor(rng() * 4), phase: rng() * Math.PI * 2, weight: 0.3 },
    { freq: 13 + Math.floor(rng() * 5), phase: rng() * Math.PI * 2, weight: 0.06 },
  ];
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i += 1) {
    const prev = ring[(i - 1 + n) % n];
    const next = ring[(i + 1) % n];
    // 法线 = 切线的左手垂线；用累计弧长定位正弦相位。
    const dx = (next[0] - prev[0]) * Math.cos((ring[i][1] * Math.PI) / 180);
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    // 尖角处压幅：转角越大，法线位移越容易把两侧边推穿（窄颈 / 尖岬）。
    const ax = (ring[i][0] - prev[0]) * Math.cos((ring[i][1] * Math.PI) / 180);
    const ay = ring[i][1] - prev[1];
    const bx = (next[0] - ring[i][0]) * Math.cos((ring[i][1] * Math.PI) / 180);
    const by = next[1] - ring[i][1];
    const turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) / Math.PI;
    const damping = 1 - 0.72 * turn ** 1.4;
    // 窄条处压幅：位移一旦超过局部半宽就会穿到对侧边去。
    // 下限 0.3 是「永不压成直线」的保证：局部很窄时宁可只弯三成，
    // 也不能让一整段边界保持笔直（自交由下面的检测兜底）。
    const room = Math.max(0.3, Math.min(1, (clearance[i] * 0.7) / Math.max(1e-6, amplitude)));
    const t = arc[i] / total;
    let wave = 0;
    for (const w of waves) {
      wave += w.weight * Math.sin(2 * Math.PI * w.freq * t + w.phase);
    }
    // 位移以法线方向为单位，并换算回经纬度（经度按 cos(lat) 放大）。
    const offset = amplitude * wave * damping * room * outward;
    const cosLat = Math.max(0.2, Math.cos((ring[i][1] * Math.PI) / 180));
    out.push([ring[i][0] + (offset * -dy) / len / cosLat, ring[i][1] + (offset * dx) / len]);
  }
  return out;
}

/**
 * Taubin λ/μ 平滑（闭合环）：λ=0.5 收缩、μ=-0.53 回弹，净体积基本不变。
 * 只磨折角，长直段本身保持笔直——弯曲交给法向正弦起伏。
 */
function taubinLoop(
  ring: Array<[number, number]>,
  iterations: number,
  lambda = 0.5,
  mu = -0.53,
): Array<[number, number]> {
  const n = ring.length;
  if (n < 8) return ring;
  let current = ring;
  const step = (source: Array<[number, number]>, factor: number) =>
    source.map(([lng, lat], i) => {
      const prev = source[(i - 1 + n) % n];
      const next = source[(i + 1) % n];
      return [
        lng + ((prev[0] + next[0]) / 2 - lng) * factor,
        lat + ((prev[1] + next[1]) / 2 - lat) * factor,
      ] as [number, number];
    });
  for (let k = 0; k < iterations; k += 1) {
    current = step(current, lambda);
    current = step(current, mu);
  }
  return current;
}

/**
 * 闭合环曲线化：等距细分 → Chaikin 切角 → 法向正弦起伏。
 *
 * 前两步把数据里的稀疏折线（多是 2°–5° 一段的直线段）磨成圆滑曲线，
 * 第三步沿法线叠加连续的正弦位移，让长边自然弯出海岸 / 山脉的弧度，
 * 而不是「直线 + 折角」。位移幅度受环的最小外接尺度约束，保持简单闭合。
 * 输入输出都是 [lng, lat]；输出首尾重合。
 */
export function smoothRing(
  ring: readonly LngLat[],
  options: SmoothOptions,
): Array<[number, number]> {
  // 防御：退化/空环（布尔运算偶发的碎片）没有可磨的折线，原样返回即可，
  // 否则 subdivideLoop 会去读 loop[0][0] 直接崩。
  if (ring.length < 4) {
    return ring.map((ll) => [ll[0], ll[1]] as [number, number]);
  }
  const samples = options.samplesPerSegment ?? 7;
  const wobbleAmp = options.wobble ?? 0.18;
  // 细分步长收到 0.8°：数据里的长直段（如辽的北界）先被拆成足够多的顶点，
  // 后续切角与法向起伏才有可弯折的位置。
  const maxSegment = options.maxSegment ?? 0.8;
  const base = maxSegment > 0 ? subdivideLoop(ring, maxSegment) : (ring as Array<[number, number]>);
  // 去掉闭合点，得到 n 个唯一顶点
  const vertices = base.slice(0, -1).map((ll) => [ll[0], ll[1]] as [number, number]);
  const n = vertices.length;
  if (n < 3) return ring.map((ll) => [ll[0], ll[1]] as [number, number]);
  // 振幅随环的尺度缩放：同样 0.2°，在 30° 宽的辽身上只是 0.7%（看不出弯），
  // 在 6° 宽的周王畿却是 3.3%（已经足够）。以 10° 为基准，按 0.6–1.8 倍取用：
  // 大疆域的长边弯出与比例相称的弧度，但幅度封顶在 0.36° 以内——跨政权的
  // 重叠已由布尔差集兜底，起伏只负责「像手绘」，不再自造地理。
  const span = Math.max(
    Math.max(...vertices.map((p) => p[0])) - Math.min(...vertices.map((p) => p[0])),
    Math.max(...vertices.map((p) => p[1])) - Math.min(...vertices.map((p) => p[1])),
  );
  const amplitude = wobbleAmp * Math.max(0.6, Math.min(1.8, span / 10));
  // 先切角：把数据自带的硬折角磨圆（切角只收不放，不会自交）。
  let smoothed: Array<[number, number]> = vertices;
  const iterations = options.chaikinIterations ?? (samples >= 7 ? 3 : 2);
  for (let i = 0; i < iterations; i += 1) {
    smoothed = chaikinClosedOnce(smoothed);
  }
  // 再取半程：等距重采样，让法向起伏的采样密度均匀（否则长段位移会被拉平）。
  // 下限取原顶点数的 6 倍，保证小邦（十来个顶点）也有足够采样点弯出弧度。
  // 采样步长 0.3°：布尔几何的成本随顶点数走，而渲染前还有样条加密（leaflet-scene 的
  // refineLatLngs）负责放大后的圆滑，这里不必把点排得更密。
  smoothed = resampleLoop(smoothed, Math.max(0.12, maxSegment / 3.75), vertices.length * 6);
  const clearance = ringClearance(smoothed, 4, amplitude);
  // Taubin 平滑：交替「收缩 / 反收缩」两次拉普拉斯，抹掉长直段两端的硬折角
  // 而几乎不改面积（单纯拉普拉斯会把小邦越磨越小）。迭代数随环的跨度增加：
  // 20° 以上的疆域把 90° 硬角磨成 1° 量级的圆弧；起义区这类十度内的小环
  // 是矩形数据，也要把四个角磨圆，才读得出「地盘」而不是一个方框。
  const relaxIterations = Math.round(Math.max(8, Math.min(16, span * 1.1)));
  const build = (amp: number) =>
    taubinLoop(undulateRing(smoothed, options.seed, amp, clearance), relaxIterations);
  let detail = build(amplitude);
  // 安全网：窄条 / 尖岬 / 细颈上位移仍可能把边界推穿。带包围盒预筛的自交
  // 检查很便宜（绝大多数边对在包围盒阶段就排除），发现交叉就逐步压幅重试。
  if (ringSelfIntersects(detail)) {
    // 逐步压幅重试；连 0 振幅（只做切角 + Taubin）都过不了，就退回不弯的
    // 平滑环——边界可以偏圆，但绝不能打结。
    let fixed: Array<[number, number]> | null = null;
    for (const factor of [0.62, 0.34, 0.16, 0]) {
      const candidate = build(amplitude * factor);
      if (!ringSelfIntersects(candidate)) {
        fixed = candidate;
        break;
      }
    }
    detail = fixed ?? taubinLoop(smoothed, relaxIterations);
  }
  // 海岸不再在这里吸附：伸到海里的部分由陆地掩模（真实岸线）在收尾时裁掉，
  // 见 `finalizeShapes`。把顶点拉到概化折线上反而会让边界离真实岸线差出零点几度。
  detail.push([detail[0][0], detail[0][1]]);
  return detail;
}

/** 闭合环自交检测：逐对非相邻边求交，带包围盒快速排除。 */
function ringSelfIntersects(ring: readonly (readonly [number, number])[]): boolean {
  const n = ring.length;
  const bbox = (i: number) => {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  };
  const boxes: Array<[number, number, number, number]> = [];
  for (let i = 0; i < n; i += 1) boxes.push(bbox(i) as [number, number, number, number]);
  const orient = (
    a: readonly [number, number],
    b: readonly [number, number],
    c: readonly [number, number],
  ) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i += 1) {
    const bi = boxes[i];
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      const bj = boxes[j];
      if (bi[1] < bj[0] || bj[1] < bi[0] || bi[3] < bj[2] || bj[3] < bi[2]) continue;
      const a = ring[i];
      const b = ring[(i + 1) % n];
      const c = ring[j];
      const d = ring[(j + 1) % n];
      const o1 = orient(a, b, c);
      const o2 = orient(a, b, d);
      const o3 = orient(c, d, a);
      const o4 = orient(c, d, b);
      if (o1 !== o2 && o3 !== o4) return true;
    }
  }
  return false;
}

/** 等弧长重采样闭合环（不闭合输入，输出不带重复端点）。 */
function resampleLoop(
  ring: Array<[number, number]>,
  step: number,
  minCount = 24,
): Array<[number, number]> {
  const n = ring.length;
  if (n < 3) return ring;
  const arc: number[] = [0];
  for (let i = 1; i <= n; i += 1) {
    arc.push(arc[i - 1] + segLength(ring[i - 1], ring[i % n]));
  }
  const total = arc[n];
  // 上限 1600 点：周长 320° 以内的环都能保持 0.2° 的采样密度，大王朝的长边
  // 在放大后不会露出折线；再往上封顶，把后续布尔运算的输入规模压在扫线算法
  // 的舒适区内。放大后的进一步圆滑由 `refineRing` 的样条加密负责，不必加点多算。
  const count = Math.max(minCount, Math.min(1600, Math.round(total / step)));
  const out: Array<[number, number]> = [];
  let seg = 1;
  for (let s = 0; s < count; s += 1) {
    const d = (total * s) / count;
    while (seg < n && arc[seg] < d) seg += 1;
    const a = ring[seg - 1];
    const b = ring[seg % n];
    const span = Math.max(1e-9, arc[seg] - arc[seg - 1]);
    const t = (d - arc[seg - 1]) / span;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/**
 * 合并外轮廓的圆滑化：串联闭合环 → 等距细分 → 种子化扰动 → Catmull-Rom 样条。
 *
 * 矩形裁剪给相邻区域留下大量水平/垂直边，逐块描边会看见直角折线。
 * Chaikin 切角只磨角、不弯中段；Catmull-Rom 样条让所有线段自然弯出弧度。
 * 输入/输出都是 [lng, lat]。
 */
export function smoothBoundaryLoops(
  loops: readonly (readonly LngLat[])[],
  seed: string,
): Array<Array<[number, number]>> {
  const result: Array<Array<[number, number]>> = [];
  loops.forEach((loop, index) => {
    if (loop.length < 4) return;
    const first = loop[0];
    const last = loop[loop.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) return;
    // 等距细分：把过长直段拆开（0.8° 一步），给切角与法向起伏留出可弯折的顶点。
    const subdivided = subdivideLoop(loop, 0.8);
    // 3 轮 Chaikin 磨角 + 0.24° 法向起伏：矩形裁剪留下的直角与长直段
    // 一并化成自然弧线（幅度与普通疆域同量级，视觉上才像「同一支笔画的」）。
    const smoothed = smoothRing(subdivided, {
      seed: `${seed}/${index}`,
      wobble: 0.4,
      samplesPerSegment: 4,
      chaikinIterations: 3,
    });
    if (smoothed.length >= 4) result.push(smoothed);
  });
  return result;
}

/**
 * 把闭合环中长度超过 maxSeg 的段等距拆分。
 * 不改变形状（只在原线段中点插入），只增加顶点数。
 */
function subdivideLoop(loop: readonly LngLat[], maxSeg: number): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < loop.length - 1; i += 1) {
    const a = loop[i];
    const b = loop[i + 1];
    const segLen = Math.hypot(
      (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180)),
      b[1] - a[1],
    );
    const n = Math.max(1, Math.ceil(segLen / maxSeg));
    for (let j = 0; j < n; j += 1) {
      const t = j / n;
      points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  // 闭合：smoothRing 期望首尾重合
  points.push([loop[0][0], loop[0][1]]);
  return points;
}

/** 开放路径轻度平滑（长城/运河等线状要素），首尾点保持不动。 */
export function smoothPath(
  path: readonly LngLat[],
  options: SmoothOptions,
): Array<[number, number]> {
  const wobbleAmp = options.wobble ?? 0.02;
  if (path.length < 3) {
    return path.map((ll) => [ll[0], ll[1]] as [number, number]);
  }
  const rng = mulberry32(hashSeed(options.seed));
  const inner = path.slice(1, -1).map(([lng, lat], i) => {
    const prev = path[i];
    const next = path[i + 2];
    const local = Math.min(segLength(prev, [lng, lat]), segLength([lng, lat], next));
    const amp = Math.min(wobbleAmp, local / 3);
    return [lng + (rng() * 2 - 1) * amp, lat + (rng() * 2 - 1) * amp] as [number, number];
  });
  const first = path[0];
  const last = path[path.length - 1];
  let smoothed: Array<[number, number]> = [[first[0], first[1]], ...inner, [last[0], last[1]]];
  for (let i = 0; i < 2; i += 1) {
    smoothed = chaikinOpenOnce(smoothed);
  }
  return smoothed;
}

// ---------- 专业军事推进箭头：锥形箭杆 + 倒钩箭头 ----------

export interface ArrowOptions {
  /** 扰动/重采样种子。 */
  seed?: string;
  /** 箭尾宽度（纬度度数，默认 0.6）。 */
  tailWidth?: number;
  /** 箭头处箭杆宽度（度，默认 0.22）。 */
  headWidth?: number;
  /** 箭头倒钩长度（度，默认 0.5）。 */
  barbLength?: number;
}

/**
 * 把途经点路径转换为经典军事作业箭头的闭合多边形：
 * 沿路径按弧长重采样，箭杆宽度从箭尾到箭头线性收窄，
 * 尖端带一对向后掠的倒钩。宽度按纬度定义，经度方向按 cos(lat)
 * 校正，保证箭头在各纬度视觉宽度一致。
 */
export function buildArrowPolygon(
  path: readonly LngLat[],
  options: ArrowOptions = {},
): Array<[number, number]> {
  const tailWidth = options.tailWidth ?? 0.26;
  const headWidth = options.headWidth ?? 0.42;
  const barbLength = options.barbLength ?? 0.52;
  const spacing = 0.22;
  if (path.length < 2) return [];
  const latMid = path.reduce((sum, ll) => sum + ll[1], 0) / path.length;
  const cosLat = Math.max(0.2, Math.cos((latMid * Math.PI) / 180));
  // 投影到局部度量（x = lng·cos(latMid)，单位近似等距），几何在此空间完成
  const proj = path.map(([lng, lat]) => ({ x: lng * cosLat, y: lat }));
  // 按弧长重采样
  const lens: number[] = [0];
  for (let i = 1; i < proj.length; i += 1) {
    lens.push(lens[i - 1] + Math.hypot(proj[i].x - proj[i - 1].x, proj[i].y - proj[i - 1].y));
  }
  const total = lens[lens.length - 1];
  if (total <= 0) return [];
  const sampleCount = Math.max(10, Math.min(200, Math.ceil(total / spacing)));
  const samples: Array<{ x: number; y: number; dx: number; dy: number }> = [];
  let seg = 1;
  for (let s = 0; s < sampleCount; s += 1) {
    const d = (total * s) / (sampleCount - 1);
    while (seg < lens.length - 1 && lens[seg] < d) seg += 1;
    const t = (d - lens[seg - 1]) / Math.max(1e-9, lens[seg] - lens[seg - 1]);
    const x = proj[seg - 1].x + (proj[seg].x - proj[seg - 1].x) * t;
    const y = proj[seg - 1].y + (proj[seg].y - proj[seg - 1].y) * t;
    samples.push({ x, y, dx: 0, dy: 0 });
  }
  // 方向用中心差分，端点用单侧差分
  for (let s = 0; s < samples.length; s += 1) {
    const a = samples[Math.max(0, s - 1)];
    const b = samples[Math.min(samples.length - 1, s + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    samples[s].dx = (b.x - a.x) / len;
    samples[s].dy = (b.y - a.y) / len;
  }
  // 左右轮廓（前进方向左侧为 +normal）
  const left: Array<{ x: number; y: number }> = [];
  const right: Array<{ x: number; y: number }> = [];
  // 沙盘式缎带：箭杆从尾部向箭头处收窄，末端展开成比箭杆宽一倍的箭头，
  // 读起来是「一条压出来的红带子」，而不是细线加小三角。
  const tip = samples[samples.length - 1];
  const headLength = Math.min(barbLength, total * 0.5);
  const headStart = Math.max(
    0,
    Math.ceil((samples.length - 1) * (1 - headLength / Math.max(1e-9, total))),
  );
  const neckWidth = tailWidth * 0.58;
  for (let s = 0; s < samples.length; s += 1) {
    const p = samples[s];
    const t = headStart > 0 ? Math.min(1, s / headStart) : 1;
    const width = (tailWidth + (neckWidth - tailWidth) * t) / 2;
    const nx = -p.dy;
    const ny = p.dx;
    left.push({ x: p.x + nx * width, y: p.y + ny * width });
    right.push({ x: p.x - nx * width, y: p.y - ny * width });
  }
  const shaftLeft = left.slice(0, headStart + 1);
  const shaftRight = right.slice(0, headStart + 1);
  const barbBackX = tip.x - tip.dx * headLength;
  const barbBackY = tip.y - tip.dy * headLength;
  const headNX = -tip.dy;
  const headNY = tip.dx;
  const barbR = { x: barbBackX + headNX * headWidth, y: barbBackY + headNY * headWidth };
  const barbL = { x: barbBackX - headNX * headWidth, y: barbBackY - headNY * headWidth };
  const ring: Array<{ x: number; y: number }> = [
    ...shaftLeft,
    barbL,
    { x: tip.x, y: tip.y },
    barbR,
    ...shaftRight.reverse(),
  ];
  const out = ring.map((p) => [p.x / cosLat, p.y] as [number, number]);
  out.push([out[0][0], out[0][1]]);
  return out;
}

// ---------- 年度时间轴模型 ----------

/**
 * 解析战争年份表述为机器可读区间 [起, 讫]（负数 = 公元前）。
 * 支持「约前1600」「前230 — 前221」「前202 — 公元8」「前354 / 前341」「1644」。
 */
export function parseWarYearRange(year: string): [number, number] {
  const tokens: number[] = [];
  const re = /(前|公元)?\s*(\d+)/g;
  let match = re.exec(year);
  while (match) {
    const era = match[1];
    const value = Number(match[2]);
    tokens.push(era === "前" ? -value : value);
    match = re.exec(year);
  }
  if (tokens.length === 0) return [0, 0];
  const first = tokens[0];
  const last = tokens[tokens.length - 1];
  return first <= last ? [first, last] : [last, first];
}

/** 战争起始年（编年时间轴的推进刻度）。 */
export function warStartYear(war: WarEvent): number {
  return parseWarYearRange(war.year)[0];
}

export interface TimeStop {
  year: number;
  /** period = 疆域切换点；war = 战役起始年（部署上线）。 */
  kind: "period" | "war";
  periodIndex: number;
  warId?: string;
  /** 时间轴读出文案。 */
  label: string;
}

/** 全站时间停止点序列：各期起始年 + 各战争起始年，按年份升序（同年期在前）。 */
export function buildTimeStops(periods: readonly ChroniclePeriod[]): TimeStop[] {
  const stops: TimeStop[] = [];
  periods.forEach((period, periodIndex) => {
    stops.push({
      year: period.startYear,
      kind: "period",
      periodIndex,
      label: period.display ?? period.name,
    });
    for (const war of period.wars) {
      // 战役刻度跟随主朝代色带：楚汉诸役挂在秦期、官渡赤壁挂在三国期，
      // 开战年早于主朝代立国——刻度 clamp 进本期色带（与 chronicle-time
      // 的 clampedWarEventMonth 同一口径），上线判断仍用真实起始年。
      const next = periods[periodIndex + 1];
      const endYear = next ? next.startYear - 1 : period.endYear;
      stops.push({
        year: Math.min(Math.max(warStartYear(war), period.startYear), endYear),
        kind: "war",
        periodIndex,
        warId: war.id,
        label: war.name,
      });
    }
  });
  const rank = (stop: TimeStop) => (stop.kind === "period" ? 0 : 1);
  return stops.sort((a, b) => a.year - b.year || rank(a) - rank(b));
}

/** 年份所属时期（最后一个 startYear ≤ year 的期；越界取首/尾期）。 */
export function getPeriodIndexForYear(periods: readonly ChroniclePeriod[], year: number): number {
  let index = 0;
  for (let i = 0; i < periods.length; i += 1) {
    if (periods[i].startYear <= year) index = i;
  }
  return index;
}

/** 期内「截至某年」最新开战的战争（年度推进的自动部署）。 */
export function latestWarAtOrBefore(period: ChroniclePeriod, year: number): WarEvent | null {
  let found: WarEvent | null = null;
  for (const war of period.wars) {
    if (warStartYear(war) <= year) {
      if (!found || warStartYear(war) > warStartYear(found)) found = war;
    }
  }
  return found;
}

/** 期内「截至某年」已开战但非当前部署的战争（累积战场标记）。 */
export function pastWarsAtOrBefore(
  period: ChroniclePeriod,
  year: number,
  activeId: string | null,
): WarEvent[] {
  return period.wars.filter((war) => war.id !== activeId && warStartYear(war) <= year);
}

/** 环自交检测（线段两两相交，跳过相邻边与闭合边）；测试与数据校验共用。 */
export function findRingSelfIntersection(ring: readonly LngLat[]): string | null {
  const n = ring.length;
  const crosses = (a1: LngLat, a2: LngLat, b1: LngLat, b2: LngLat): boolean => {
    const d = (o: LngLat, a: LngLat, b: LngLat) =>
      (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const d1 = d(a1, a2, b1);
    const d2 = d(a1, a2, b2);
    const d3 = d(b1, b2, a1);
    const d4 = d(b1, b2, a2);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  };
  // 轴对齐包围盒预筛：两条边的矩形不相交则必然不相交，可跳过昂贵的方向判定。
  // 边的 k 为 ring[k]→ring[k+1]（k ∈ 0..n-2），首尾点重合故共 n-1 条边。
  const box: Array<{ minLng: number; maxLng: number; minLat: number; maxLat: number }> = [];
  for (let k = 0; k < n - 1; k += 1) {
    const p = ring[k];
    const q = ring[k + 1];
    box.push({
      minLng: Math.min(p[0], q[0]),
      maxLng: Math.max(p[0], q[0]),
      minLat: Math.min(p[1], q[1]),
      maxLat: Math.max(p[1], q[1]),
    });
  }
  for (let i = 0; i < n - 1; i += 1) {
    const a = box[i];
    for (let j = i + 2; j < n - 1; j += 1) {
      if (i === 0 && j === n - 2) continue;
      const b = box[j];
      if (
        a.maxLng < b.minLng ||
        b.maxLng < a.minLng ||
        a.maxLat < b.minLat ||
        b.maxLat < a.minLat
      ) {
        continue;
      }
      if (crosses(ring[i], ring[i + 1], ring[j], ring[j + 1])) {
        return `边 ${i}(${ring[i].join(",")}) 与边 ${j}(${ring[j].join(",")}) 相交`;
      }
    }
  }
  return null;
}

/** 切期取景包围盒：优先 focus 中心 ± 半径，否则取当前控制图的联合包围盒。 */
export function getPeriodBounds(
  period: ChroniclePeriod,
  month?: number,
): [[number, number], [number, number]] {
  const [centerLat, centerLng] = toLatLng(period.focus.center);
  const halfDeg = 4;
  const world = { s: 90, w: 180, n: -90, e: -180 };
  // 给了月份就按当前控制图取景（疆域缩并后镜头随之内收），否则用全期疆域。
  // 「海域示意」环（南海诸岛示意）会把包围盒一直拉到北纬 12°，让整幅疆域
  // 缩成中间一条，必须排除在取景之外——它只是装饰，不是实际控制范围。
  const stateRings =
    month == null
      ? []
      : resolvePeriodAt(period, month).activePolities.flatMap((entry) =>
          entry.rings.filter((ring) => ring.kind !== "sea").map((ring) => ring.ring),
        );
  const rings =
    stateRings.length > 0
      ? stateRings
      : month == null
        ? period.polities.map((polity) => polity.territory)
        : resolvePeriodAt(period, month).activePolities.flatMap((entry) =>
            entry.rings.map((ring) => ring.ring),
          );
  const usable = rings.length > 0 ? rings : period.polities.map((polity) => polity.territory);
  for (const ring of usable) {
    const b = ringBounds(ring);
    world.s = Math.min(world.s, b.s);
    world.n = Math.max(world.n, b.n);
    world.w = Math.min(world.w, b.w);
    world.e = Math.max(world.e, b.e);
  }
  // 大王朝按数据联合包围盒取景；小邦按 focus 中心取景，避免缩得过近
  const spanLat = world.n - world.s;
  const spanLng = world.e - world.w;
  if (spanLat < 3 && spanLng < 3) {
    return [
      [centerLat - halfDeg, centerLng - halfDeg],
      [centerLat + halfDeg, centerLng + halfDeg],
    ];
  }
  const pad = 0.5;
  return [
    [world.s - pad, world.w - pad],
    [world.n + pad, world.e + pad],
  ];
}
