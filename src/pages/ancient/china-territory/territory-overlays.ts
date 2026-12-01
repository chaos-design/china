import { resolvePeriodAt } from "./chronicle-control";
import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { orderBoundarySegments, unionBoundarySegments } from "./territory-clip";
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

/**
 * 同一期的政权颜色若太接近会难以分辨。按序号把色相错开、提高饱和度与明度，
 * 保留原色系的同时拉开差距；统一王朝（count = 1）只提亮，不改色相。
 */
export function distinctColor(hex: string, index: number, count: number): string {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  if (count <= 1)
    return hslToHex(h, Math.min(0.82, Math.max(0.5, s)), Math.min(0.62, Math.max(0.5, l)));
  const spread = Math.min(76, 360 / count);
  const shiftedHue = (h + (index - (count - 1) / 2) * spread * 0.55 + 360) % 360;
  const boostedS = Math.min(0.86, Math.max(0.54, s + 0.12 + (index % 2) * 0.05));
  const boostedL = Math.min(0.68, Math.max(0.48, l + 0.05));
  return hslToHex(shiftedHue, boostedS, boostedL);
}

/** 渐进显隐阈值：边防/重要城市在 zoom ≥ 5 出现，区划点在 zoom ≥ 6 出现。 */
export const DIVISION_ZOOM = 5;
export const DEFENSE_ZOOM = 4;

export interface PolityRingSpec {
  /** 闭合环 [lat, lng]（已做曲线化）。 */
  ring: Array<[number, number]>;
  /** own=原有；absorbed=吞并；gain=战争所得；loss=战争所失。 */
  kind: "own" | "absorbed" | "gain" | "loss" | "island" | "sea";
  /** 原属政权 / 外部势力名。 */
  fromName?: string;
  /** 变更年份。 */
  sinceYear?: number;
  /** 关联战争 id。 */
  warId?: string;
  /** 编年说明。 */
  note?: string;
  /** 当前疆域阶段 id（阶段演变时）。 */
  stageId?: string;
  /** 插值进度键（过渡期逐月变化）。 */
  ringKey?: string;
  /** 阶段性质（读图着色）。 */
  phase?: "rise" | "peak" | "decline";
}

export interface BoundarySpec {
  from: [number, number];
  to: [number, number];
}

export interface PolitySpec {
  id: string;
  name: string;
  color: string;
  note: string;
  /** 当前有效疆域环（本政权 + 已并入政权），own 在前。 */
  rings: PolityRingSpec[];
  /** 主疆域闭合环 [lat, lng] 数组（own 环；兼容旧调用）。 */
  ring: Array<[number, number]>;
  /** 羁縻范围闭合环（虚线），可缺省。 */
  looseRing?: Array<[number, number]>;
  /** 政权名标注锚点 [lat, lng]（own 环包围盒中心）。 */
  labelAt: [number, number];
  /** 多块相邻区域的合并外轮廓（线段，兼容旧调用）。 */
  outline?: BoundarySpec[];
  /**
   * 合并外轮廓串成的闭合环并圆滑化（[lat, lng]）。
   * 多区域填充与描边都用它，避免矩形裁剪留下的直角边与白缝。
   */
  mergedRings?: Array<Array<[number, number]>>;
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

/** 当期起义 / 叛乱策源地（只取有位置记载者，用于地图标注）。 */
export function buildUprisingSpecs(period: ChroniclePeriod): UprisingSpec[] {
  return (period.context?.uprisings ?? [])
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
  /** 最大一块（标签 / 兼容）。 */
  ring: Array<[number, number]>;
  /** 当前保有的全部地块（区域时间线可能多块）。 */
  rings: Array<{ ring: Array<[number, number]>; regionName?: string }>;
  /** 合并后的外轮廓（多块相邻时只留外边界，不画内部接缝）。 */
  outline?: BoundarySpec[];
  /** 圆滑后的合并外环（[lat, lng]），填充与描边共用。 */
  mergedRings?: Array<Array<[number, number]>>;
  /** 当前归属方颜色；无人控制时用警示色。 */
  color: string;
  polityName: string | null;
  kind: "uprising" | "regional" | "fringe";
  note: string;
  /** 当前阶段说明（从小到大的读图提示）。 */
  stageNote?: string;
}

/** 把 controlZones 折叠到当前月份：范围随阶段演变，归属随变更迁移。 */
export function buildZoneSpecs(period: ChroniclePeriod, month?: number): ZoneSpec[] {
  const resolved = resolvePeriodAt(period, month ?? periodStartMonth(period));
  return resolved.zones.map((zone) => {
    const multi = zone.rings.length > 1;
    const boundary = multi ? unionBoundarySegments(zone.rings.map((item) => item.ring)) : [];
    return {
      id: zone.zone.id,
      name: zone.zone.name,
      ring: insetRing(
        smoothRing(zone.ring, { seed: `${period.id}/${zone.zone.id}`, wobble: 0.02 }),
      ).map(toLatLng),
      rings: zone.rings.map((item, index) => ({
        ring: multi
          ? item.ring.map(toLatLng)
          : insetRing(
              smoothRing(item.ring, {
                seed: `${period.id}/${zone.zone.id}/${item.region?.id ?? index}`,
                wobble: 0.02,
              }),
            ).map(toLatLng),
        regionName: item.region?.name,
      })),
      outline: multi
        ? boundary.map((segment) => ({
            from: toLatLng(segment.from),
            to: toLatLng(segment.to),
          }))
        : undefined,
      mergedRings: multi
        ? smoothBoundaryLoops(orderBoundarySegments(boundary), `${period.id}/${zone.zone.id}`).map(
            (ring) => ring.map(toLatLng),
          )
        : undefined,
      color: zone.polity?.color ?? "#e0533f",
      polityName: zone.polity?.name ?? null,
      kind: zone.zone.kind ?? "fringe",
      note: zone.zone.note,
      stageNote: zone.stageNote,
    };
  });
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
}

export interface WarSpec {
  id: string;
  name: string;
  year: string;
  sideA: string;
  sideB: string;
  arrows: WarArrowSpec[];
  battles: Array<{ name: string; side: 1 | 2; latlng: [number, number]; note?: string }>;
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

function bboxCenter(ring: readonly (readonly [number, number])[]): [number, number] {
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

/** 一期的全部政权图层规格（当前月份的控制图：主疆域 + 已并入 + 羁縻 + 名称标注）。 */
export function buildPolitySpecs(period: ChroniclePeriod, month?: number): PolitySpec[] {
  const resolved = resolvePeriodAt(period, month ?? periodStartMonth(period));
  // 「极盛大环」只用于分裂期辨识主体，实际绘制取当前月的阶段环。
  // 区域时间线会把政权拆成多块：面积取所有 own 环之和，避免「唐」因单块
  // 比吐蕃小而被误判为割据。
  // 「割据」只标真正的割据势力（controlZones kind = regional / fringe），
  // 不再按面积把辽、西夏、吐蕃这类并立政权误标成割据。
  const regionalIds = new Set(
    (period.controlZones ?? [])
      .filter((zone) => zone.kind === "regional" || zone.kind === "fringe")
      .map((zone) => zone.polityId),
  );
  return resolved.activePolities.map((entry, index) => {
    const polity = entry.polity;
    const color = distinctColor(polity.color, index, resolved.activePolities.length);
    // 区域时间线下一个政权会有多块「own」环：标签取面积最大的一块，
    // 避免把「唐」标在关中一隅、偏离主体。
    const ownRings = entry.rings.filter((ring) => ring.kind === "own");
    const multiRegion = ownRings.length > 1;
    // 标签锚定在「包含都城的区域」，避免唐标在江南、清标在满洲。
    const capital = polity.capitals[0]?.ll;
    const holdsCapital = (ring: readonly (readonly [number, number])[]) => {
      if (!capital) return false;
      const xs = ring.map((point) => point[0]);
      const ys = ring.map((point) => point[1]);
      return (
        capital[0] >= Math.min(...xs) &&
        capital[0] <= Math.max(...xs) &&
        capital[1] >= Math.min(...ys) &&
        capital[1] <= Math.max(...ys)
      );
    };
    const currentRing =
      ownRings.find((ring) => holdsCapital(ring.ring))?.ring ??
      ownRings[0]?.ring ??
      polity.territory;
    const smoothedOwn = smoothRing(currentRing, {
      seed: `${period.id}/${polity.id}`,
      // 0.05° 扰动 + 等距细分 + 3 轮 Chaikin：把海岸 / 山脉边界的长直段弯成
      // 自然曲线，避免「直线 / 折线」的示意感（细分负责顶点密度，Chaikin 负责磨角）。
      wobble: 0.05,
      chaikinIterations: 3,
    });
    // 多块相邻区域不能再逐块内缩，否则接缝会变成肉眼可见的白色裂缝。
    const ownRing = multiRegion ? smoothedOwn : insetRing(smoothedOwn);
    const boundary = multiRegion ? unionBoundarySegments(ownRings.map((ring) => ring.ring)) : [];
    const outline = multiRegion
      ? boundary.map((segment) => ({
          from: toLatLng(segment.from),
          to: toLatLng(segment.to),
        }))
      : undefined;
    // 相邻裁剪块的外边界串成一个（或几个，飞地）圆滑闭合环，填充与描边共用。
    const mergedRings = multiRegion
      ? smoothBoundaryLoops(orderBoundarySegments(boundary), `${period.id}/${polity.id}`).map(
          (ring) => ring.map(toLatLng),
        )
      : undefined;
    return {
      id: polity.id,
      name: polity.name,
      color,
      note: polity.note,
      rings: entry.rings.map((ring) => ({
        // 多块相邻区域用原始环填充，才能与合并轮廓严丝合缝；
        // 单块疆域仍做平滑 + 内缩，保持手绘质感。
        ring:
          ring.kind === "own" && multiRegion
            ? ring.ring.map(toLatLng)
            : insetRing(
                smoothRing(ring.ring, {
                  seed: `${period.id}/${ring.fromPolity?.id ?? polity.id}`,
                  // 与 smoothedOwn 同口径：等距细分 + 0.05° 扰动 + 3 轮 Chaikin，
                  // 让逐块疆域 / 吞并 / 战争增减的边界同样是自然曲线。
                  wobble: 0.05,
                  chaikinIterations: 3,
                }),
              ).map(toLatLng),
        kind: ring.kind,
        fromName: ring.fromName ?? ring.fromPolity?.name,
        sinceYear: ring.sinceYear,
        warId: ring.warId,
        note: ring.note,
        stageId: ring.stageId,
        ringKey: ring.ringKey,
        phase: ring.phase,
      })),
      ring: ownRing.map(toLatLng),
      looseRing: polity.looseTerritory
        ? smoothRing(polity.looseTerritory, {
            seed: `${period.id}/${polity.id}/loose`,
            samplesPerSegment: 5,
          }).map(toLatLng)
        : undefined,
      labelAt: bboxCenter(currentRing),
      outline,
      mergedRings,
      absorbedNames: entry.absorbedNames,
      regional: regionalIds.has(polity.id),
    };
  });
}

/** 一期的都城点（按当前控制方着色；已易主的城带「原属」信息）。 */
export function buildCapitalSpecs(period: ChroniclePeriod, month?: number): CapitalSpec[] {
  const resolved = resolvePeriodAt(period, month ?? periodStartMonth(period));
  const specs: CapitalSpec[] = [];
  for (const city of resolved.cities) {
    if (city.kind !== "capital" || !city.polity) continue;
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

/** 战争图层规格：军事推进箭头（锥形多边形）、战场、包围圈、flyTo 包围盒、战役阶段。 */
export function buildWarSpec(war: WarEvent, options: WarSpecOptions = {}): WarSpec {
  const arrows: WarArrowSpec[] = [];
  const battles: WarSpec["battles"] = [];
  const encircles: WarSpec["encircles"] = [];
  const primaryWidthPx = options.primaryWidthPx ?? 4;
  const secondaryWidthPx = options.secondaryWidthPx ?? 2.5;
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
      const tailWidth = pxPerDegree ? widthPx / pxPerDegree : priority === 1 ? 0.05 : 0.035;
      const headWidth = tailWidth * 1.5;
      const barbLength = tailWidth * 3;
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
      });
    } else if (op.kind === "battle") {
      if (!op.ll) continue;
      battles.push({ name: op.name, side: op.side, latlng: toLatLng(op.ll), note: op.note });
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

/**
 * 闭合环曲线化：先按种子对顶点做小幅有序扰动（幅度不超过邻段长度的 1/3，
 * 防止交叉），再以 Catmull-Rom 样条密集采样，输出平滑闭合环。
 * 输入输出都是 [lng, lat]；输出首尾重合、点数 ≈ 顶点数 × samples。
 */
export function smoothRing(
  ring: readonly LngLat[],
  options: SmoothOptions,
): Array<[number, number]> {
  const samples = options.samplesPerSegment ?? 7;
  const wobbleAmp = options.wobble ?? 0.07;
  const rng = mulberry32(hashSeed(options.seed));
  // 等距细分长直段（默认 ~1.5° 一步）：海岸 / 边界的长直段被拆出足够多的
  // 可弯折顶点，配合 wobble 扰动 + Chaikin 切角，避免整段以直线 / 折线呈现
  // （"按真实位置画曲线"的前提；细分本身不动形状，只在原线段中点插值）。
  const maxSegment = options.maxSegment ?? 1.5;
  const base = maxSegment > 0 ? subdivideLoop(ring, maxSegment) : (ring as Array<[number, number]>);
  // 去掉闭合点，得到 n 个唯一顶点
  const vertices = base.slice(0, -1).map((ll) => [ll[0], ll[1]] as [number, number]);
  const n = vertices.length;
  if (n < 3) return ring.map((ll) => [ll[0], ll[1]] as [number, number]);
  // 有序扰动：幅度与邻段长度成比例，避免短段被推到交叉
  const perturbed = vertices.map(([lng, lat], i) => {
    const prev = vertices[(i - 1 + n) % n];
    const next = vertices[(i + 1) % n];
    const local = Math.min(segLength(prev, [lng, lat]), segLength([lng, lat], next));
    const amp = Math.min(wobbleAmp, local / 3);
    return [lng + (rng() * 2 - 1) * amp, lat + (rng() * 2 - 1) * amp] as [number, number];
  });
  // 切角次数：合并轮廓用 4 次（更圆），其余按默认
  let smoothed: Array<[number, number]> = perturbed;
  const iterations = options.chaikinIterations ?? (samples >= 7 ? 3 : 2);
  for (let i = 0; i < iterations; i += 1) {
    smoothed = chaikinClosedOnce(smoothed);
  }
  // 切角会把边界磨得过圆。再叠一层高频小扰动，给海岸/山脉留下细波折；
  // 幅度受相邻段长 1/4 限制，仍保证简单闭合环。
  const detail = smoothed.map(([lng, lat], i) => {
    if (i === 0) return [lng, lat] as [number, number];
    const prev = smoothed[i - 1];
    const next = smoothed[(i + 1) % smoothed.length];
    const local = Math.min(segLength(prev, [lng, lat]), segLength([lng, lat], next));
    const amp = Math.min(wobbleAmp * 0.6, local / 4);
    return [lng + (rng() * 2 - 1) * amp, lat + (rng() * 2 - 1) * amp] as [number, number];
  });
  detail.push([detail[0][0], detail[0][1]]);
  return detail;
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
    // 等距细分：把过长直段拆开（1.0° 一步），给 Chaikin 足够顶点磨圆。
    const subdivided = subdivideLoop(loop, 1.0);
    // 6 轮 Chaikin：阶梯形外轮廓收敛为光滑椭圆，彻底消除矩形直角感。
    // wobble 0.1° 在紧凑环（local≈1°）上只有 10% 段长，安全不自交。
    const smoothed = smoothRing(subdivided, {
      seed: `${seed}/${index}`,
      wobble: 0.1,
      samplesPerSegment: 4,
      chaikinIterations: 6,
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
  const headWidth = options.headWidth ?? 0.11;
  const barbLength = options.barbLength ?? 0.32;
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
  // 细直箭杆 + 末端三角箭头，形态接近「→」，不再使用夸张倒钩。
  const w = tailWidth / 2;
  for (const p of samples) {
    const nx = -p.dy;
    const ny = p.dx;
    left.push({ x: p.x + nx * w, y: p.y + ny * w });
    right.push({ x: p.x - nx * w, y: p.y - ny * w });
  }
  const tip = samples[samples.length - 1];
  const headLength = Math.min(barbLength, total * 0.5);
  const headStart = Math.max(
    0,
    Math.ceil((samples.length - 1) * (1 - headLength / Math.max(1e-9, total))),
  );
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
      stops.push({
        year: warStartYear(war),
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
  const rings =
    month == null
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
