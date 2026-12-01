import type { LngLat } from "./types";

/**
 * 中国海岸线（概化，约 55 点，自辽东湾至北部湾），分三段以避免跨海连成直线：
 * A 辽东半岛、B 渤海西岸、C 山东半岛及以南。
 *
 * 用途只有一个：把疆域环上「浮在海里 / 被斜线切进海里」的顶点吸附回海岸线，
 * 让沿海政权的东界沿着真实海岸走。这是概化线（约 0.3° 精度），不是测绘海岸线；
 * 内陆顶点不受影响。
 *
 * 数据口径：取现代海岸线走向（与《中国历史地图集》各朝岸线在本图比例尺下
 * 一致可辨）；黄河口、苏北一带的历史岸线变迁不影响本图层判读。
 */
const LIAODONG: readonly LngLat[] = [
  [121.6, 40.9],
  [122.1, 40.6],
  [122.0, 39.9],
  [121.6, 38.9],
  [121.2, 38.8],
];

const BOHAI_WEST: readonly LngLat[] = [
  [119.9, 40.0],
  [119.4, 39.9],
  [118.4, 39.2],
  [117.7, 39.0],
  [117.9, 38.2],
  [118.9, 38.0],
  [119.1, 37.8],
];

const EAST_AND_SOUTH: readonly LngLat[] = [
  [120.0, 37.8],
  [120.7, 37.8],
  [121.4, 37.5],
  [122.1, 37.5],
  [122.4, 36.9],
  [121.6, 36.6],
  [120.9, 36.0],
  [120.3, 35.9],
  [119.5, 35.4],
  [119.4, 34.8],
  [120.2, 34.0],
  [120.5, 33.4],
  [121.0, 32.6],
  [121.9, 31.7],
  [121.5, 31.0],
  [121.0, 30.3],
  [121.9, 29.9],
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
  [110.4, 20.3],
  [109.9, 20.9],
  [109.1, 21.5],
  [108.3, 21.6],
];

export const CHINA_COASTLINES: readonly (readonly LngLat[])[] = [
  LIAODONG,
  BOHAI_WEST,
  EAST_AND_SOUTH,
];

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
 * - 距海岸 ≤ snapDeg（默认 0.45°）的顶点按 1:1 吸附；
 * - 0.45–0.9° 之间线性过渡，避免吸附边缘出现折角；
 * - 更远的顶点完全不动（内陆边界一律保持数据原样）。
 *
 * 只在数据本身把边界画进海里 / 用斜线切海时生效，因此不会改动内陆疆域，
 * 也不会把相邻政权共享的陆地边界推向同一位置（它们离岸通常更远）。
 */
export function snapRingToCoast(
  ring: readonly LngLat[],
  snapDeg = 0.45,
  falloffDeg = 0.9,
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
