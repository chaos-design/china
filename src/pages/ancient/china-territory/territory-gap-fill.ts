import { type LandGrid, makeLandGrid, rasterizePolygon } from "./territory-coastline";
import type { Polygon, Ring } from "./territory-geometry";

/**
 * 相邻政权接壤回填（栅格 Voronoi）。
 *
 * 各朝疆域是各自按历史地图手绘的示意环，相邻两环之间常留有 0.5°—2.5° 的无主地带——
 * 肉眼就是底图露出的一条缝。历史上的相邻政权是接壤的：缝里的地应当按「离哪国边界
 * 更近」分给两侧（Voronoi），既不整块塞给一国，也不依赖逐对手工对齐坐标。
 *
 * 做法：
 * 1. 把各政权面（含洞）与起义 / 割据地块（blocked，永不回填）栅格化到固定网格；
 * 2. 两次扫描的 3-4 chamfer 距离变换，同时传播「最近」与「次近」两个不同政权的距离；
 * 3. 无主陆地格只在「两侧政权都在 reach 以内」时才回填（d1、d2 ≤ reach）：
 *    这是「接壤」的判据——只贴着一国的海岸带、无主草原不会被单向外扩铺色；
 *    被政权四面围合的封闭缝隙则整块填平（与旧「并集内洞」口径一致）；
 * 4. 回填格按最近政权归属后向四周膨胀一格（伸进本国的部分由求并吸收，伸进邻国的
 *    部分由矢量差集精确扣回），追踪成环、抽稀、切角，交回矢量层与本国面求并。
 *
 * 输入的面是各政权**外扩之前**的圆滑疆域，`cover` 是它们的最终面（各自向外长了
 * 0.24° 并扣过邻国）。按原缝分，每侧至少分到两三格宽，不会碎成断续的屑；原缝不到
 * 0.5° 的地方最终面早已互相盖住，回填格里没有一格露在最终面之外——这种块在栅格阶段
 * 就按覆盖筛丢弃，不进矢量布尔。若按最终面分缝，0.5°—0.7° 的原缝在最终面之间只剩
 * 一两格宽，栅格上断断续续分不出归属。
 *
 * 纯函数、无 DOM；栅格缓冲按分辨率常驻复用，单次冷启动在百毫秒量级。
 */

export interface GapFillOptions {
  /** 单侧最远回填距离（度）：两侧政权都在 reach 以内的无主陆地才会被回填。默认 3.2。 */
  reach?: number;
  /** 栅格分辨率（度）。默认 0.1。 */
  cell?: number;
  /** 陆地栅格；缺省取陆地掩模。测试可传入合成栅格。 */
  land?: LandGrid;
  /**
   * 各政权的最终面（与 polities 同序）：回填块里露在所有最终面之外的格子不足
   * MIN_FILL_AREA 时，说明缝早被外扩盖住，整块丢弃。缺省视为没有覆盖。
   */
  cover?: readonly (readonly Polygon[])[];
}

const DEFAULT_REACH = 3.2;
/**
 * 回填块露在最终面之外的最小面积（平方度）：更小的是栅格边界噪声 / 早被外扩盖住的缝，
 * 不进矢量布尔。
 */
const MIN_FILL_AREA = 0.03;
/** 回填块的最少格数（含被最终面盖住的部分）：防止只凭几格孤立的「未覆盖」误判成缝。 */
const MIN_FILL_CELLS = 4;
const DEFAULT_CELL = 0.1;
/** 起义 / 割据地块的栅格标号：不参与距离传播，也永远不会被回填。 */
const BLOCKED = 255;

interface Scratch {
  label: Int16Array;
  cover: Uint8Array;
  d1: Float32Array;
  l1: Int16Array;
  d2: Float32Array;
  l2: Int16Array;
  owner: Int16Array;
  enclosed: Uint8Array;
  visited: Uint8Array;
}

const scratchByGrid = new WeakMap<LandGrid, Scratch>();

function scratchFor(grid: LandGrid): Scratch {
  let scratch = scratchByGrid.get(grid);
  if (!scratch) {
    const n = grid.cols * grid.rows;
    scratch = {
      label: new Int16Array(n),
      cover: new Uint8Array(n),
      d1: new Float32Array(n),
      l1: new Int16Array(n),
      d2: new Float32Array(n),
      l2: new Int16Array(n),
      owner: new Int16Array(n),
      enclosed: new Uint8Array(n),
      visited: new Uint8Array(n),
    };
    scratchByGrid.set(grid, scratch);
  }
  return scratch;
}

/** 包围盒（经纬度）。 */
interface Box {
  w: number;
  s: number;
  e: number;
  n: number;
}

function polygonsBox(polygons: readonly Polygon[]): Box | null {
  const box: Box = { w: Infinity, s: Infinity, e: -Infinity, n: -Infinity };
  let any = false;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const [lng, lat] of ring) {
        any = true;
        if (lng < box.w) box.w = lng;
        if (lng > box.e) box.e = lng;
        if (lat < box.s) box.s = lat;
        if (lat > box.n) box.n = lat;
      }
    }
  }
  return any ? box : null;
}

/** 把单个候选 (nd, nl) 并入格点的「最近 / 次近」两个不同政权。 */
function mergeNearest(
  d1: Float32Array,
  l1: Int16Array,
  d2: Float32Array,
  l2: Int16Array,
  index: number,
  nd: number,
  nl: number,
): void {
  if (nl === 0 || nl === BLOCKED) return;
  if (nl === l1[index]) {
    if (nd < d1[index]) d1[index] = nd;
    return;
  }
  if (nd < d1[index]) {
    d2[index] = d1[index];
    l2[index] = l1[index];
    d1[index] = nd;
    l1[index] = nl;
    return;
  }
  if (nl === l2[index]) {
    if (nd < d2[index]) d2[index] = nd;
    return;
  }
  if (nd < d2[index]) {
    d2[index] = nd;
    l2[index] = nl;
  }
}

/**
 * 对 [c0..c1]×[r0..r1] 范围做两遍 chamfer(3-4) 距离变换，传播最近与次近政权。
 * 权重按度计：直邻 cell、斜邻 cell·√2。
 */
function distanceTransform(
  scratch: Scratch,
  cols: number,
  c0: number,
  c1: number,
  r0: number,
  r1: number,
  cell: number,
): void {
  const { label, d1, l1, d2, l2 } = scratch;
  const diag = cell * Math.SQRT2;
  const INF = Number.POSITIVE_INFINITY;
  for (let r = r0; r <= r1; r += 1) {
    const base = r * cols;
    for (let c = c0; c <= c1; c += 1) {
      const i = base + c;
      const value = label[i];
      if (value !== 0 && value !== BLOCKED) {
        d1[i] = 0;
        l1[i] = value;
        d2[i] = INF;
        l2[i] = 0;
      } else {
        d1[i] = INF;
        l1[i] = 0;
        d2[i] = INF;
        l2[i] = 0;
      }
    }
  }
  // 前向：已处理的邻居 西 / 西北 / 北 / 东北；后向：东 / 西南 / 南 / 东南。
  const pass = (offsets: readonly (readonly [number, number, boolean])[], forward: boolean) => {
    for (let r = forward ? r0 : r1; forward ? r <= r1 : r >= r0; r += forward ? 1 : -1) {
      const base = r * cols;
      for (let c = forward ? c0 : c1; forward ? c <= c1 : c >= c0; c += forward ? 1 : -1) {
        const i = base + c;
        if (label[i] !== 0 && label[i] !== BLOCKED) continue;
        for (const [dc, dr, diagonal] of offsets) {
          const nc = c + dc;
          const nr = r + dr;
          if (nc < c0 || nc > c1 || nr < r0 || nr > r1) continue;
          const n = nr * cols + nc;
          const w = diagonal ? diag : cell;
          if (l1[n] !== 0) mergeNearest(d1, l1, d2, l2, i, d1[n] + w, l1[n]);
          if (l2[n] !== 0) mergeNearest(d1, l1, d2, l2, i, d2[n] + w, l2[n]);
        }
      }
    }
  };
  pass(
    [
      [-1, 0, false],
      [-1, -1, true],
      [0, -1, false],
      [1, -1, true],
    ],
    true,
  );
  pass(
    [
      [1, 0, false],
      [-1, 1, true],
      [0, 1, false],
      [1, 1, true],
    ],
    false,
  );
}

/** 格 (c, r) 是否在 [c0..c1]×[r0..r1] 内。 */
function inRange(c: number, r: number, c0: number, c1: number, r0: number, r1: number): boolean {
  return c >= c0 && c <= c1 && r >= r0 && r <= r1;
}

/** 闭合环去掉共线顶点（输入首尾不重合）。 */
function dropCollinear(ring: Ring): Ring {
  const out: Ring = [];
  const n = ring.length;
  for (let i = 0; i < n; i += 1) {
    const a = out[out.length - 1];
    const b = ring[i];
    const c = ring[(i + 1) % n];
    if (
      a &&
      (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) === 0 &&
      (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0
    ) {
      continue;
    }
    out.push(b);
  }
  // 首点也可能在末点与次点之间共线：再检查一次环的接缝。
  if (out.length > 3) {
    const a = out[out.length - 1];
    const b = out[0];
    const c = out[1];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) === 0) out.shift();
  }
  return out;
}

/** 开放折线 Douglas–Peucker 抽稀（保留首尾）。 */
function simplifyOpen(points: Ring, tolerance: number): Ring {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop() as [number, number];
    const ax = points[a][0];
    const ay = points[a][1];
    const dx = points[b][0] - ax;
    const dy = points[b][1] - ay;
    const lenSq = dx * dx + dy * dy || 1e-12;
    let best = -1;
    let bestIndex = -1;
    for (let i = a + 1; i < b; i += 1) {
      const t = Math.max(
        0,
        Math.min(1, ((points[i][0] - ax) * dx + (points[i][1] - ay) * dy) / lenSq),
      );
      const d = Math.hypot(points[i][0] - (ax + t * dx), points[i][1] - (ay + t * dy));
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
  return points.filter((_, index) => keep[index] === 1);
}

/** 闭合环（首尾不重合）Douglas–Peucker：以相距最远的两点切成两段分别抽稀。 */
function simplifyClosed(ring: Ring, tolerance: number): Ring {
  if (ring.length < 8) return ring;
  let farIndex = 0;
  let farDist = -1;
  for (let i = 1; i < ring.length; i += 1) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > farDist) {
      farDist = d;
      farIndex = i;
    }
  }
  const first = simplifyOpen(ring.slice(0, farIndex + 1), tolerance);
  const second = simplifyOpen([...ring.slice(farIndex), ring[0]], tolerance);
  const merged = [...first.slice(0, -1), ...second.slice(0, -1)];
  return merged.length >= 4 ? merged : ring;
}

/** 闭合环 Chaikin 切角（输入输出首尾不重合）。 */
function chaikin(ring: Ring, iterations: number): Ring {
  let current = ring;
  for (let k = 0; k < iterations; k += 1) {
    const n = current.length;
    const out: Ring = [];
    for (let i = 0; i < n; i += 1) {
      const a = current[i];
      const b = current[(i + 1) % n];
      out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
      out.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    current = out;
  }
  return current;
}

/** 闭合环按弧长等距重采样（输入输出首尾不重合），保留原有走向。 */
function resampleClosed(ring: Ring, step: number): Ring {
  const n = ring.length;
  if (n < 3) return ring;
  const arc: number[] = [0];
  for (let i = 0; i < n; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    arc.push(arc[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = arc[n];
  const count = Math.max(n, Math.round(total / step));
  const out: Ring = [];
  let segment = 1;
  for (let k = 0; k < count; k += 1) {
    const target = (total * k) / count;
    while (segment < n && arc[segment] < target) segment += 1;
    const a = ring[segment - 1];
    const b = ring[segment % n];
    const span = Math.max(1e-9, arc[segment] - arc[segment - 1]);
    const t = (target - arc[segment - 1]) / span;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** 平面有向面积（[lng, lat] 视为平面坐标）：>0 逆时针。 */
function signedArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

function pointInRing(x: number, y: number, ring: Ring): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * 追踪某一标号格集合的外轮廓：以「面在行进方向左侧」为规则收集边界边并首尾相接，
 * 外环逆时针、洞顺时针；对角相触的两块按 4 连通处理（遇歧义优先左转，各自成环）。
 */
export function traceRegionRings(
  isOn: (c: number, r: number) => boolean,
  c0: number,
  c1: number,
  r0: number,
  r1: number,
): Ring[] {
  const width = c1 - c0 + 2;
  const key = (x: number, y: number) => (y - r0) * width + (x - c0);
  // 每个角点出发的有向边：存终点的角点 key 与方向。
  const outgoing = new Map<number, Array<{ to: number; dx: number; dy: number; used: boolean }>>();
  const add = (fromX: number, fromY: number, toX: number, toY: number) => {
    const from = key(fromX, fromY);
    const list = outgoing.get(from);
    const edge = { to: key(toX, toY), dx: toX - fromX, dy: toY - fromY, used: false };
    if (list) list.push(edge);
    else outgoing.set(from, [edge]);
  };
  const on = (c: number, r: number) => inRange(c, r, c0, c1, r0, r1) && isOn(c, r);
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      if (!isOn(c, r)) continue;
      if (!on(c, r - 1)) add(c + 1, r, c, r); // 上边：向西
      if (!on(c, r + 1)) add(c, r + 1, c + 1, r + 1); // 下边：向东
      if (!on(c - 1, r)) add(c, r, c, r + 1); // 左边：向南
      if (!on(c + 1, r)) add(c + 1, r + 1, c + 1, r); // 右边：向北
    }
  }
  const rings: Ring[] = [];
  for (const [start, edges] of outgoing) {
    for (const first of edges) {
      if (first.used) continue;
      first.used = true;
      const corners: Array<[number, number]> = [
        [c0 + (start % width), r0 + Math.floor(start / width)],
      ];
      let current = first.to;
      let dx = first.dx;
      let dy = first.dy;
      let guard = 0;
      while (current !== start) {
        corners.push([c0 + (current % width), r0 + Math.floor(current / width)]);
        const candidates = outgoing.get(current);
        let next: { to: number; dx: number; dy: number; used: boolean } | null = null;
        if (candidates) {
          // 左转 > 直行 > 右转（y 向下的栅格里「左」= (dy, -dx)）。
          const preferred: Array<[number, number]> = [
            [dy, -dx],
            [dx, dy],
            [-dy, dx],
          ];
          for (const [px, py] of preferred) {
            next =
              candidates.find((edge) => !edge.used && edge.dx === px && edge.dy === py) ?? null;
            if (next) break;
          }
          if (!next) next = candidates.find((edge) => !edge.used) ?? null;
        }
        if (!next) break;
        next.used = true;
        current = next.to;
        dx = next.dx;
        dy = next.dy;
        guard += 1;
        if (guard > 4_000_000) break;
      }
      if (corners.length >= 4) rings.push(corners);
    }
  }
  return rings;
}

/** 角点环 → 经纬度闭合环；按面积分出外环与洞，洞归入包含它的最小外环。 */
function assemblePolygons(
  rings: readonly Ring[],
  west: number,
  north: number,
  cell: number,
  tolerance: number,
  minArea: number,
): Polygon[] {
  interface Outer {
    ring: Ring;
    area: number;
    holes: Ring[];
  }
  const outers: Outer[] = [];
  const holes: Ring[] = [];
  for (const corners of rings) {
    const ring = dropCollinear(corners).map(
      ([x, y]) => [west + x * cell, north - y * cell] as [number, number],
    );
    if (ring.length < 4) continue;
    // 切角前先按弧长重采样到约 0.2°：Chaikin 的圆角半径与相邻段长度成正比，直接对抽稀后
    // 只剩拐点的环切角，会把长直段两端的大拐角磨掉一度以上。
    const smooth = [...chaikin(resampleClosed(simplifyClosed(ring, tolerance), cell * 2), 1)];
    // 闭合（首尾重合）：polygon-clipping 与 pointInPolygon 都按闭合环读取。
    const simplified = [...smooth, smooth[0]];
    const area = signedArea(simplified);
    if (Math.abs(area) < minArea) continue;
    if (area >= 0) outers.push({ ring: simplified, area, holes: [] });
    else holes.push(simplified);
  }
  for (const hole of holes) {
    let owner: Outer | null = null;
    for (const outer of outers) {
      if (outer.area > 0 && pointInRing(hole[0][0], hole[0][1], outer.ring)) {
        if (!owner || outer.area < owner.area) owner = outer;
      }
    }
    owner?.holes.push(hole);
  }
  return outers.map((outer) => [outer.ring, ...outer.holes]);
}

/**
 * 计算每个政权的回填面（[lng, lat] 多边形，外环逆时针 / 洞顺时针，首尾重合）。
 * 返回与 polities 等长的数组；没有可回填的缝隙时每项为空数组。
 * blocked = 永不回填的地块（起义 / 割据势力），会从各政权面里挖出洞。
 */
export function fillTerritoryGaps(
  polities: readonly (readonly Polygon[])[],
  blocked: readonly Polygon[] = [],
  options: GapFillOptions = {},
): Polygon[][] {
  const result: Polygon[][] = polities.map(() => []);
  if (polities.length < 2) return result;
  const cell = options.cell ?? DEFAULT_CELL;
  const reach = options.reach ?? DEFAULT_REACH;
  const grid: LandGrid = options.land ?? makeLandGrid(cell);
  const scratch = scratchFor(grid);
  const { cols, rows, west, north } = grid;
  // 工作范围：全部政权（含地块）包围盒外扩 reach，夹在陆地栅格内。
  const boxes: Box[] = [];
  for (const polygons of polities) {
    const next = polygonsBox(polygons);
    if (next) boxes.push(next);
  }
  const blockedBox = polygonsBox(blocked);
  if (blockedBox) boxes.push(blockedBox);
  if (boxes.length === 0) return result;
  const box: Box = boxes.reduce((acc, next) => ({
    w: Math.min(acc.w, next.w),
    s: Math.min(acc.s, next.s),
    e: Math.max(acc.e, next.e),
    n: Math.max(acc.n, next.n),
  }));
  const c0 = Math.max(0, Math.floor((box.w - reach - west) / cell));
  const c1 = Math.min(cols - 1, Math.floor((box.e + reach - west) / cell));
  const r0 = Math.max(0, Math.floor((north - (box.n + reach)) / cell));
  const r1 = Math.min(rows - 1, Math.floor((north - (box.s - reach)) / cell));
  if (c1 < c0 || r1 < r0) return result;

  const { label, owner, enclosed, cover } = scratch;
  void enclosed;
  // 只清工作范围（含回填膨胀用到的一圈外沿）。
  const cc0 = Math.max(0, c0 - 1);
  const cc1 = Math.min(cols - 1, c1 + 1);
  const rr0 = Math.max(0, r0 - 1);
  const rr1 = Math.min(rows - 1, r1 + 1);
  for (let r = rr0; r <= rr1; r += 1) {
    label.fill(0, r * cols + cc0, r * cols + cc1 + 1);
    owner.fill(0, r * cols + cc0, r * cols + cc1 + 1);
    enclosed.fill(0, r * cols + cc0, r * cols + cc1 + 1);
    cover.fill(0, r * cols + cc0, r * cols + cc1 + 1);
  }
  polities.forEach((polygons, index) => {
    for (const polygon of polygons) {
      rasterizePolygon(label, cols, rows, west, north, cell, index + 1, polygon);
    }
  });
  for (const polygons of options.cover ?? []) {
    for (const polygon of polygons)
      rasterizePolygon(cover, cols, rows, west, north, cell, 1, polygon);
  }
  for (const polygon of blocked) {
    rasterizePolygon(label, cols, rows, west, north, cell, BLOCKED, polygon);
  }

  distanceTransform(scratch, cols, cc0, cc1, rr0, rr1, cell);

  // 回填判定：无主陆地上，最近政权在 reach 内，且次近政权也在 reach 内——这是「接壤」
  // 的判据：只贴着一国的海岸带、单侧的无主草原不会被外扩铺色。
  const { d1, l1, d2 } = scratch;
  const stack: number[] = [];
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = r * cols + c;
      if (label[i] !== 0 || grid.data[i] === 0) continue;
      if (d1[i] > reach || d2[i] > reach) continue;
      owner[i] = l1[i];
    }
  }

  // 封闭缝隙：回填之后仍无主、且被政权与回填面四面围合（不接触工作范围外沿、也不临海）
  // 的陆地连通块整块填平，不受 reach 限制——手绘示意环漏掉的一块（如战国楚国的黔中），
  // 两侧按 reach 回填后中间会剩下一个月牙形的洞，洞属于围合它的政权，归最近的一国。
  const isSea = (c: number, r: number): boolean => {
    if (!inRange(c, r, cc0, cc1, rr0, rr1)) return true;
    return grid.data[r * cols + c] === 0;
  };
  const passable = (index: number): boolean =>
    label[index] === 0 && owner[index] === 0 && grid.data[index] === 1 && enclosed[index] === 0;
  for (let r = rr0; r <= rr1; r += 1) {
    for (let c = cc0; c <= cc1; c += 1) {
      const i = r * cols + c;
      if (!passable(i)) continue;
      stack.length = 0;
      stack.push(i);
      enclosed[i] = 2;
      const members: number[] = [i];
      let open = false;
      while (stack.length > 0) {
        const current = stack.pop() as number;
        const cr = Math.floor(current / cols);
        const cc = current - cr * cols;
        if (cc === cc0 || cc === cc1 || cr === rr0 || cr === rr1) open = true;
        if (isSea(cc, cr - 1)) open = true;
        if (isSea(cc, cr + 1)) open = true;
        if (isSea(cc - 1, cr)) open = true;
        if (isSea(cc + 1, cr)) open = true;
        const neighbors = [
          (cr - 1) * cols + cc,
          (cr + 1) * cols + cc,
          cr * cols + cc - 1,
          cr * cols + cc + 1,
        ];
        for (const n of neighbors) {
          if (!inRange(n % cols, Math.floor(n / cols), cc0, cc1, rr0, rr1)) continue;
          if (!passable(n)) continue;
          enclosed[n] = 2;
          stack.push(n);
          members.push(n);
        }
      }
      // 3 = 已访问且开放（不回填、也不再洪泛），1 = 已访问且封闭（整块回填）。
      for (const m of members) enclosed[m] = open ? 3 : 1;
    }
  }
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = r * cols + c;
      if (enclosed[i] === 1) owner[i] = l1[i];
    }
  }

  // 逐政权做连通块筛选（按膨胀前的真实回填格数计）：两国原环本就贴着的地方，格心落在
  // 缝上的零星格子早已被最终面盖住——露在最终面之外的格子不足 minUncovered 的块丢弃，
  // 不值得走一遍矢量布尔；回填必须与本国栅格面相邻（8 邻域），隔着别国或海的残片也丢弃，
  // 回填面因此总是贴着本国。
  const tolerance = cell * 0.7;
  const minArea = 0.01;
  const minUncovered = Math.max(1, Math.round(MIN_FILL_AREA / (cell * cell)));
  const { visited } = scratch;
  const cells: number[] = [];
  for (let index = 0; index < polities.length; index += 1) {
    const value = index + 1;
    visited.fill(0, rr0 * cols + cc0, rr1 * cols + cc1 + 1);
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const i = r * cols + c;
        if (owner[i] !== value || visited[i] !== 0) continue;
        // 8 连通洪泛这一块回填。
        cells.length = 0;
        const agenda: number[] = [i];
        visited[i] = 1;
        let adjacent = false;
        let uncovered = 0;
        while (agenda.length > 0) {
          const current = agenda.pop() as number;
          cells.push(current);
          if (cover[current] === 0) uncovered += 1;
          const cr = Math.floor(current / cols);
          const cc = current - cr * cols;
          for (let dr = -1; dr <= 1 && !adjacent; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              if (dc === 0 && dr === 0) continue;
              const nc = cc + dc;
              const nr = cr + dr;
              if (!inRange(nc, nr, cc0, cc1, rr0, rr1)) continue;
              if (label[nr * cols + nc] === value) {
                adjacent = true;
                break;
              }
            }
          }
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              if (dc === 0 && dr === 0) continue;
              const nc = cc + dc;
              const nr = cr + dr;
              if (!inRange(nc, nr, cc0, cc1, rr0, rr1)) continue;
              const n = nr * cols + nc;
              if (owner[n] === value && visited[n] === 0) {
                visited[n] = 1;
                agenda.push(n);
              }
            }
          }
        }
        if (cells.length >= MIN_FILL_CELLS && uncovered >= minUncovered && adjacent) continue;
        for (const cellIndex of cells) owner[cellIndex] = 0;
      }
    }
  }

  // 按原缝分的回填块覆盖整条原缝，其中大半早被最终面盖住；追踪成环前只留下露在最终面
  // 之外的格子及其两格内的同国格子（覆盖环经抽稀切角会向内收缩，两格足以保证与本国面
  // 搭接）。回填环因此只环绕真正的缝，喂给矢量布尔的只剩缝两侧的窄条。
  const keep = enclosed;
  keep.fill(0, rr0 * cols + cc0, rr1 * cols + cc1 + 1);
  for (let i = rr0 * cols + cc0; i <= rr1 * cols + cc1; i += 1) {
    if (owner[i] !== 0 && cover[i] === 0) keep[i] = 1;
  }
  for (let pass = 1; pass <= 2; pass += 1) {
    for (let r = rr0; r <= rr1; r += 1) {
      for (let c = cc0; c <= cc1; c += 1) {
        const i = r * cols + c;
        const value = owner[i];
        if (value === 0 || keep[i] !== 0) continue;
        let near = false;
        for (let dr = -1; dr <= 1 && !near; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (dc === 0 && dr === 0) continue;
            const nc = c + dc;
            const nr = r + dr;
            if (!inRange(nc, nr, cc0, cc1, rr0, rr1)) continue;
            const n = nr * cols + nc;
            if (keep[n] === 1 && owner[n] === value) {
              near = true;
              break;
            }
          }
        }
        if (near) keep[i] = 2;
      }
    }
    for (let i = rr0 * cols + cc0; i <= rr1 * cols + cc1; i += 1) {
      if (keep[i] === 2) keep[i] = 1;
    }
  }
  for (let i = rr0 * cols + cc0; i <= rr1 * cols + cc1; i += 1) {
    if (owner[i] !== 0 && keep[i] === 0) owner[i] = 0;
  }

  // 向四周膨胀一格——包括伸进本国与邻国的格：回填环经抽稀、切角会向内收缩几个百分点，
  // 只贴不压的话矢量求并时它与本国面之间会剩下一条亚格缝，整块被当成「不相连」丢弃。
  // 伸进本国的部分由求并吸收，伸进邻国的部分由矢量差集按真实边界精确扣回；伸进无主地 /
  // 海的部分最多一格，海侧随后按岸线裁回。地块（BLOCKED）不膨胀，保留给地块铺色。
  const seeds: number[] = [];
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const i = r * cols + c;
      if (owner[i] !== 0) seeds.push(i);
    }
  }
  for (const i of seeds) {
    const value = owner[i];
    const r = Math.floor(i / cols);
    const c = i - r * cols;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dc === 0 && dr === 0) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (!inRange(nc, nr, cc0, cc1, rr0, rr1)) continue;
        const n = nr * cols + nc;
        if (owner[n] === 0 && label[n] !== BLOCKED) owner[n] = value;
      }
    }
  }

  for (let index = 0; index < polities.length; index += 1) {
    const value = index + 1;
    const rings = traceRegionRings((c, r) => owner[r * cols + c] === value, c0, c1, r0, r1);
    result[index] = assemblePolygons(rings, west, north, cell, tolerance, minArea);
  }
  return result;
}
