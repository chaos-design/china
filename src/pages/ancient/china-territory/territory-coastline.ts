import { chaikinClosed, type Polygon, type Ring } from "./territory-geometry";
import type { LngLat } from "./types";

/**
 * 中国大陆海岸线（概化，约 110 点）。
 *
 * 一条连续的陆岸行走路线：鄂霍次克海西岸 → 日本海沿岸 → 朝鲜半岛（东岸、南岸、
 * 西岸）→ 鸭绿江口 → 辽东半岛 → 渤海（辽东湾、渤海湾、莱州湾）→ 山东半岛 →
 * 苏北 → 长江口、杭州湾 → 浙闽 → 粤 → 北部湾 → 越南中部。相邻两点都是沿海岸
 * 依次相连的，不存在跨海的弦，因此既可做「吸附岸线」，也可直接闭合成陆地掩模。
 *
 * 用途：
 * 1. 把疆域环上「浮在海里 / 被斜线切进海里」的顶点吸附回海岸线；
 * 2. 作为陆地掩模（LAND_MASK）把一切越过海岸线的疆域几何裁回陆地——
 *    数据里横切辽东湾、渤海湾、北部湾的直线边界，都会被修成真实岸线。
 *
 * 这是概化线（约 0.2–0.3° 精度），不是测绘海岸线；黄河口、苏北一带的
 * 历史岸线变迁不在本图层表达。内陆边界一律不受影响。
 */
const MAINLAND_COAST: readonly LngLat[] = [
  // 鞑靼海峡、日本海沿岸（自北向南）
  [141.1, 53.9],
  [140.5, 53.0],
  [140.5, 51.5],
  [140.4, 50.2],
  [140.3, 48.6],
  [139.4, 47.4],
  [138.3, 46.6],
  [137.0, 46.2],
  [135.5, 45.2],
  [134.5, 44.8],
  [133.0, 44.0],
  [131.9, 43.1],
  // 朝鲜半岛东岸（向南）
  [131.2, 42.7],
  [130.6, 42.3],
  [129.9, 41.8],
  [129.6, 41.0],
  [129.4, 40.0],
  [129.5, 39.2],
  [128.9, 38.3],
  [129.4, 37.5],
  [129.4, 36.2],
  [129.1, 35.3],
  // 朝鲜半岛南岸（向西）
  [128.6, 34.9],
  [127.8, 34.5],
  [127.2, 34.4],
  [126.3, 34.3],
  // 朝鲜半岛西岸（向北）至鸭绿江口
  [126.0, 34.9],
  [126.4, 35.6],
  [126.3, 36.4],
  [126.6, 37.1],
  [126.2, 37.9],
  [125.4, 38.7],
  [124.9, 39.5],
  [124.37, 39.87],
  // 辽东半岛东岸（向南）：东港—庄河—皮口—大连
  [124.0, 39.85],
  [123.6, 39.7],
  [123.1, 39.45],
  [122.6, 39.3],
  [122.15, 39.05],
  [121.75, 38.95],
  [121.3, 38.8],
  // 辽东湾西岸（向北）
  [121.1, 39.0],
  [121.5, 39.7],
  [121.9, 40.0],
  [121.7, 40.4],
  [122.2, 40.6],
  [121.6, 40.8],
  [121.1, 40.8],
  [120.8, 40.7],
  [120.4, 40.5],
  [120.0, 40.2],
  [119.75, 40.0],
  [119.6, 39.9],
  // 渤海西岸（向南）
  [119.3, 39.6],
  [118.8, 39.3],
  [118.4, 39.2],
  [117.9, 39.1],
  [117.7, 38.95],
  [117.7, 38.6],
  [117.9, 38.4],
  [118.1, 38.2],
  [118.5, 38.15],
  // 渤海南岸、黄河口、莱州湾（向东）
  [118.9, 38.1],
  [119.15, 37.75],
  [119.5, 37.6],
  [119.9, 37.55],
  [120.3, 37.7],
  [120.75, 37.8],
  // 山东半岛（向东再折回）
  [121.2, 37.7],
  [121.6, 37.5],
  [122.1, 37.5],
  [122.4, 37.3],
  [122.5, 37.2],
  [122.2, 37.0],
  [121.9, 36.9],
  [121.5, 36.8],
  [121.2, 36.6],
  [120.6, 36.1],
  [120.3, 36.07],
  [119.8, 35.7],
  // 海州湾、苏北
  [119.5, 35.4],
  [119.3, 34.7],
  [120.0, 34.5],
  [120.4, 34.3],
  [120.8, 33.7],
  [121.0, 32.9],
  [121.4, 32.3],
  // 长江口、杭州湾
  [121.9, 31.3],
  [121.5, 31.0],
  [121.2, 30.4],
  [121.0, 30.3],
  [121.2, 30.0],
  [121.6, 29.95],
  [121.9, 29.9],
  // 浙东、闽、粤
  [121.7, 29.2],
  [121.1, 28.3],
  [120.9, 27.9],
  [120.3, 27.0],
  [119.9, 26.0],
  [119.3, 25.4],
  [118.1, 24.5],
  [117.2, 23.7],
  [116.7, 23.3],
  [115.4, 22.8],
  [114.2, 22.3],
  [113.5, 22.1],
  [112.0, 21.7],
  [110.4, 21.2],
  [110.3, 20.3],
  // 北部湾北岸、越南
  [109.9, 20.3],
  [109.9, 21.0],
  [109.1, 21.4],
  [108.3, 21.6],
  [108.0, 21.3],
  [107.5, 20.5],
  [106.8, 20.3],
  [106.5, 20.0],
  [106.0, 18.6],
  [107.5, 16.8],
  [108.3, 16.1],
];

/** 三段吸附岸线的切分点（按 MAINLAND_COAST 的下标），只用于避免跨海湾的长弦。 */
const COAST_SPLIT_TIANJIN = MAINLAND_COAST.findIndex(
  (point) => point[0] === 117.7 && point[1] === 38.6,
);
const COAST_SPLIT_RIZHAO = MAINLAND_COAST.findIndex(
  (point) => point[0] === 119.5 && point[1] === 35.4,
);

/**
 * 三段岸线：A 鄂霍次克海—朝鲜—辽东—渤海西岸；B 黄河口—山东半岛；
 * C 苏北—东南沿海—越南。分段只是为了避免吸附时命中跨海湾的长弦。
 */
export const CHINA_COASTLINES: readonly (readonly LngLat[])[] = [
  MAINLAND_COAST.slice(0, COAST_SPLIT_TIANJIN + 1),
  MAINLAND_COAST.slice(COAST_SPLIT_TIANJIN, COAST_SPLIT_RIZHAO + 1),
  MAINLAND_COAST.slice(COAST_SPLIT_RIZHAO),
];

/** 陆地掩模的内陆闭合：从越南中部向西、向北绕回鄂霍次克海起点，离所有数据疆域都很远。 */
const INLAND_CLOSURE: readonly LngLat[] = [
  [107.0, 17.0],
  [105.0, 18.5],
  [103.5, 19.5],
  [102.5, 21.0],
  [100.5, 21.5],
  [99.0, 23.0],
  [97.6, 23.9],
  [97.5, 25.5],
  [95.0, 27.0],
  [90.0, 27.5],
  [85.0, 28.0],
  [78.0, 30.0],
  [70.0, 34.0],
  [55.0, 38.0],
  [45.0, 45.0],
  [45.0, 65.0],
  [80.0, 73.0],
  [120.0, 73.0],
  [160.0, 70.0],
  [180.0, 68.0],
  [180.0, 62.0],
  [174.0, 61.5],
  [170.0, 60.0],
  [166.0, 60.0],
  [163.0, 61.3],
  [160.0, 61.5],
  [156.5, 60.5],
  [154.0, 59.3],
  [150.5, 59.0],
  [147.5, 57.8],
  [145.5, 56.5],
  [143.5, 55.3],
  [142.0, 54.3],
];

let landMaskCache: Polygon[] | null = null;

/** 掩模岸线段的点数：两轮切角后每条原始边产出 4 个点。 */
const COAST_MASK_POINTS = MAINLAND_COAST.length * 4;

/**
 * 陆地掩模：欧亚大陆东部（含朝鲜半岛、越南北部）的闭合多边形，已做两轮切角，
 * 岸线呈自然弧度。疆域与它求交即不会越过海岸线；海南、台湾、库页岛等
 * 离岛由各期的 islands 示意环单独表达，不在此掩模内。
 */
export function getLandMask(): Polygon[] {
  if (landMaskCache) return landMaskCache;
  const ring: Ring = [...MAINLAND_COAST, ...INLAND_CLOSURE].map(([lng, lat]) => [lng, lat]);
  ring.push([ring[0][0], ring[0][1]]);
  landMaskCache = [[chaikinClosed(ring, 2)]];
  return landMaskCache;
}

/** 包围盒是否落在沿海地带（距岸线 margin 度内）；内陆政权可直接跳过陆地裁剪。 */
export function bboxNearCoast(
  box: { w: number; s: number; e: number; n: number },
  margin = 1.5,
): boolean {
  const coast = getLandMask()[0][0].slice(0, COAST_MASK_POINTS);
  for (let i = 1; i < coast.length; i += 1) {
    const [ax, ay] = coast[i - 1];
    const [bx, by] = coast[i];
    if (
      Math.max(ax, bx) + margin < box.w ||
      Math.min(ax, bx) - margin > box.e ||
      Math.max(ay, by) + margin < box.s ||
      Math.min(ay, by) - margin > box.n
    ) {
      continue;
    }
    return true;
  }
  return false;
}

/** 点到线段的最近点（[lng, lat] 平面，经度按 cos(lat) 校正）。 */
function nearestOnSegment(point: LngLat, a: LngLat, b: LngLat): { at: LngLat; distance: number } {
  const cosLat = Math.cos((((point[1] + a[1] + b[1]) / 3) * Math.PI) / 180);
  const ax = a[0] * cosLat;
  const ay = a[1];
  const bx = b[0] * cosLat;
  const by = b[1];
  const px = point[0] * cosLat;
  const py = point[1];
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  return {
    at: [cx / cosLat, cy],
    distance: Math.hypot(px - cx, py - cy),
  };
}

/** 到海岸线的最近距离与最近点（遍历三段岸线）。 */
export function nearestCoast(point: LngLat): { at: LngLat; distance: number } {
  let best = { at: point, distance: Number.POSITIVE_INFINITY };
  for (const line of CHINA_COASTLINES) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const candidate = nearestOnSegment(point, line[i], line[i + 1]);
      if (candidate.distance < best.distance) best = candidate;
    }
  }
  return best;
}

/**
 * 把环上「贴着海」的顶点吸附到海岸线。
 *
 * - 距海岸 ≤ snapDeg（默认 0.4°）的顶点按 1:1 吸附；
 * - snapDeg–falloffDeg 之间线性过渡，避免吸附边缘出现折角；
 * - 更远的顶点完全不动（内陆边界一律保持数据原样）。
 *
 * 只在数据本身把边界画进海里 / 用斜线切海时生效，因此不会改动内陆疆域。
 */
export function snapRingToCoast(
  ring: readonly LngLat[],
  snapDeg = 0.4,
  falloffDeg = 0.85,
): Array<[number, number]> {
  return ring.map((point) => {
    const { at, distance } = nearestCoast(point);
    if (distance <= snapDeg) return [at[0], at[1]] as [number, number];
    if (distance >= falloffDeg) return [point[0], point[1]] as [number, number];
    const t = 1 - (distance - snapDeg) / (falloffDeg - snapDeg);
    return [point[0] + (at[0] - point[0]) * t, point[1] + (at[1] - point[1]) * t] as [
      number,
      number,
    ];
  });
}
