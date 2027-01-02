import polygonClipping from "polygon-clipping";

/**
 * 疆域布尔几何：并集 / 差集 / 交集统一走 polygon-clipping（扫线算法，结果确定）。
 *
 * 过去靠「矩形裁剪块拼缝 + 各自圆滑」拼疆域：相邻块、相邻政权各自起伏，边界
 * 互相压叠；战争「所失」只是贴一块虚线，疆域并不会真的缩小。这里把所有
 * 「一政权一整块」「互不重叠」「割让后真的变小」「不越过海岸线」的规则都
 * 落到真正的多边形布尔运算上——结果保证简单闭合，可直接交给 Leaflet。
 *
 * 约定：环为 [lng, lat] 闭合折线（首尾重合）；多边形 = [外环, ...洞]。
 */

export type Ring = Array<[number, number]>;
export type Polygon = Ring[];

/**
 * polygon-clipping 的调用面：它的类型声明以 ambient module 形式给出，和本页的
 * Ring / Polygon 同名不同形，直接对齐会被 DOM 全局的 Polygon 类型搅乱；
 * 这里只声明用到的三个运算，输入输出都按本页约定在运行时转换。
 */
interface Clipping {
  union(geom: unknown, ...more: unknown[]): unknown;
  difference(subject: unknown, ...clips: unknown[]): unknown;
  intersection(geom: unknown, ...more: unknown[]): unknown;
}
const clipping = polygonClipping as unknown as Clipping;

export interface BBox {
  w: number;
  s: number;
  e: number;
  n: number;
}

export function ringBBox(ring: readonly (readonly [number, number])[]): BBox {
  let w = 180;
  let s = 90;
  let e = -180;
  let n = -90;
  for (const [lng, lat] of ring) {
    if (lng < w) w = lng;
    if (lng > e) e = lng;
    if (lat < s) s = lat;
    if (lat > n) n = lat;
  }
  return { w, s, e, n };
}

export function polygonsBBox(polygons: readonly Polygon[]): BBox {
  const box = { w: 180, s: 90, e: -180, n: -90 };
  for (const polygon of polygons) {
    for (const ring of polygon) {
      const b = ringBBox(ring);
      if (b.w < box.w) box.w = b.w;
      if (b.s < box.s) box.s = b.s;
      if (b.e > box.e) box.e = b.e;
      if (b.n > box.n) box.n = b.n;
    }
  }
  return box;
}

/** 两个包围盒（各向外扩 margin 度）是否相交；不相交可跳过昂贵的布尔运算。 */
export function bboxOverlaps(a: BBox, b: BBox, margin = 0): boolean {
  return a.w - margin <= b.e && b.w - margin <= a.e && a.s - margin <= b.n && b.s - margin <= a.n;
}

/**
 * 多边形按轴对齐矩形裁剪（Sutherland–Hodgman，四条边依次切）：用于把近万顶点的
 * 陆地连通块先切到某块疆域的包围盒附近，再交给布尔求交——扫线成本随输入顶点数走。
 * 外环被切空时返回空数组；洞按同样方式切，切空的洞丢弃。结果首尾重合。
 */
export function clipPolygonToBox(polygon: Polygon, box: BBox): Polygon {
  const clipRing = (ring: Ring): Ring => {
    let points: Array<[number, number]> = ring.slice(0, -1).map((p) => [p[0], p[1]]);
    const edges: Array<(point: [number, number]) => boolean> = [
      (p) => p[0] >= box.w,
      (p) => p[0] <= box.e,
      (p) => p[1] >= box.s,
      (p) => p[1] <= box.n,
    ];
    for (let edge = 0; edge < 4 && points.length > 0; edge += 1) {
      const inside = edges[edge];
      const output: Array<[number, number]> = [];
      for (let i = 0; i < points.length; i += 1) {
        const current = points[i];
        const previous = points[(i + points.length - 1) % points.length];
        const currentIn = inside(current);
        const previousIn = inside(previous);
        if (currentIn) {
          if (!previousIn) output.push(crossBox(previous, current, edge, box));
          output.push(current);
        } else if (previousIn) {
          output.push(crossBox(previous, current, edge, box));
        }
      }
      points = output;
    }
    if (points.length < 3) return [];
    points.push([points[0][0], points[0][1]]);
    return points;
  };
  const outer = clipRing(polygon[0]);
  if (outer.length === 0) return [];
  return [
    outer,
    ...polygon
      .slice(1)
      .map(clipRing)
      .filter((ring) => ring.length > 0),
  ];
}

/** 线段 previous→current 与矩形第 edge 条边（0 西 / 1 东 / 2 南 / 3 北）的交点。 */
function crossBox(
  previous: [number, number],
  current: [number, number],
  edge: number,
  box: BBox,
): [number, number] {
  if (edge === 0 || edge === 1) {
    const x = edge === 0 ? box.w : box.e;
    const t = (x - previous[0]) / (current[0] - previous[0]);
    return [x, previous[1] + t * (current[1] - previous[1])];
  }
  const y = edge === 2 ? box.s : box.n;
  const t = (y - previous[1]) / (current[1] - previous[1]);
  return [previous[0] + t * (current[0] - previous[0]), y];
}

/** 球面近似面积（经度按 cos(lat) 校正），单位「平方度」。 */
export function ringArea(ring: readonly (readonly [number, number])[]): number {
  if (ring.length < 3) return 0;
  let sum = 0;
  let latSum = 0;
  for (const point of ring) {
    latSum += point[1];
  }
  const cosLat = Math.cos(((latSum / ring.length) * Math.PI) / 180);
  for (let i = 1; i < ring.length; i += 1) {
    sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  }
  return Math.abs((sum / 2) * cosLat);
}

/** 去掉几乎重合与共线的顶点（布尔运算会在交点处留下大量近似点）。 */
export function simplifyRing(ring: Ring, tolerance = 1e-4): Ring {
  const distinct: Ring = [];
  for (const point of ring) {
    const last = distinct[distinct.length - 1];
    if (
      last &&
      Math.abs(last[0] - point[0]) < tolerance &&
      Math.abs(last[1] - point[1]) < tolerance
    ) {
      continue;
    }
    distinct.push([point[0], point[1]]);
  }
  // 先去掉闭合点再查共线：否则首点的「前驱」是它自己，叉积恒为 0，
  // 每个环的起始顶点都会被当成共线点删掉，结果多边形被斜切掉一角。
  const head = distinct[0];
  const tail = distinct[distinct.length - 1];
  if (
    head &&
    tail &&
    Math.abs(head[0] - tail[0]) < tolerance &&
    Math.abs(head[1] - tail[1]) < tolerance
  ) {
    distinct.pop();
  }
  if (distinct.length < 3) return [];
  // 共线点：相邻三点在同一直线（叉积 ≈ 0）且同向时去掉中间点。
  const result: Ring = [];
  const count = distinct.length;
  for (let i = 0; i < count; i += 1) {
    const prev = distinct[(i - 1 + count) % count];
    const current = distinct[i];
    const next = distinct[(i + 1) % count];
    const cross =
      (current[0] - prev[0]) * (next[1] - current[1]) -
      (current[1] - prev[1]) * (next[0] - current[0]);
    const dot =
      (current[0] - prev[0]) * (next[0] - current[0]) +
      (current[1] - prev[1]) * (next[1] - current[1]);
    if (Math.abs(cross) < 1e-7 && dot >= 0) continue;
    result.push(current);
  }
  if (result.length < 3) return [];
  result.push([result[0][0], result[0][1]]);
  return result;
}

function fromClipping(result: unknown): Polygon[] {
  // simplifyRing 会把「几乎重合 + 共线」的退化环（布尔运算在交点处留下的
  // 碎片）清成空数组；空环既不是合法多边形、喂给 smoothRing 又会让
  // subdivideLoop 读 loop[0][0] 崩掉，这里统一过滤掉，空多边形一并丢弃。
  return (result as Polygon[])
    .map((polygon) => {
      const rings = polygon
        .map((ring) => simplifyRing(ring.map(([x, y]) => [x, y] as [number, number])))
        .filter((ring) => ring.length >= 3);
      if (rings.length === 0) return [];
      // 布尔运算在交点 / 岸线接缝处偶尔留下针尖大的「假洞」：小洞直接填平，
      // 长条形的细缝（区域拼接处零点几度的缝，圆滑后会在填充面里描出一条暗线）
      // 也一并填掉——真实疆域里没有比这些还小的合法内洞。
      const [outer, ...holes] = rings;
      return [outer, ...holes.filter((hole) => !isHoleSliver(hole))];
    })
    .filter((polygon) => polygon.length > 0);
}

/** 小洞 / 细缝洞：面积不足 0.01 平方度（约一百平方公里），或极扁的长条。 */
function isHoleSliver(ring: Ring): boolean {
  const area = ringArea(ring);
  if (area < 0.01) return true;
  if (area >= 0.5) return false;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const extent = Math.max(maxX - minX, maxY - minY);
  return area / Math.max(extent * extent, 1e-9) < 0.012;
}

/** 去掉面积过小的碎片（< minArea 平方度，默认 0.02 ≈ 5 km 见方）。 */
export function dropSlivers(polygons: Polygon[], minArea = 0.02): Polygon[] {
  return polygons.filter((polygon) => Boolean(polygon[0]) && ringArea(polygon[0]) >= minArea);
}

export function unionPolygons(polygons: readonly Polygon[]): Polygon[] {
  const usable = polygons.filter((polygon) => (polygon[0]?.length ?? 0) >= 4);
  if (usable.length === 0) return [];
  if (usable.length === 1) return [[...usable[0]]];
  try {
    return fromClipping(clipping.union(usable[0], ...usable.slice(1)));
  } catch {
    // 自交等退化输入：逐个并集，至少保住能算的那部分。
    let acc: Polygon[] = [];
    for (const polygon of usable) {
      try {
        acc = acc.length === 0 ? [[...polygon]] : fromClipping(clipping.union(acc, polygon));
      } catch {}
    }
    return acc;
  }
}

/**
 * subject − cutters（差集）。cutters 为空或与 subject 不相交时原样返回。
 * 与 subject 包围盒相交的 cutter 先按该包围盒预裁（线性），只把真正压在 subject 附近的
 * 顶点喂给扫线：密点邻国整面上千顶点，真正相邻的只有一小段边界。
 */
export function subtractPolygons(subject: Polygon[], cutters: readonly Polygon[]): Polygon[] {
  if (subject.length === 0 || cutters.length === 0) return subject;
  const box = polygonsBBox(subject);
  const relevant: Polygon[] = [];
  for (const cutter of cutters) {
    if (!bboxOverlaps(box, polygonsBBox([cutter]))) continue;
    const piece = clipPolygonToBox(cutter, box);
    if (piece.length > 0) relevant.push(piece);
  }
  if (relevant.length === 0) return subject;
  try {
    return fromClipping(clipping.difference(subject, ...relevant));
  } catch {
    return subject;
  }
}

/** subject ∩ mask。只适用于**单个连通块**的掩模；多块掩模请走 `intersectComponents`。 */
export function intersectPolygons(subject: Polygon[], masks: readonly Polygon[]): Polygon[] {
  if (subject.length === 0 || masks.length === 0) return subject;
  const box = polygonsBBox(subject);
  if (!masks.some((mask) => bboxOverlaps(box, polygonsBBox([mask])))) return [];
  try {
    return fromClipping(clipping.intersection(subject, ...masks));
  } catch {
    return subject;
  }
}

/**
 * subject ∩ (∪ components)：按连通块逐块求交后拼接。
 *
 * polygon-clipping 的 `intersection(subject, a, b)` 算的是 subject ∩ a ∩ b——
 * 掩模一旦含多个互不相连的块（大陆 + 岛屿），一起传进去会求交成空。连通块之间
 * 互不重叠，逐块求交的结果直接拼接就是并集，同一块内部也不会被切开。
 */
export function intersectComponents(subject: Polygon[], components: readonly Polygon[]): Polygon[] {
  if (subject.length === 0 || components.length === 0) return [];
  const box = polygonsBBox(subject);
  const result: Polygon[] = [];
  for (const component of components) {
    if (!bboxOverlaps(box, polygonsBBox([component]))) continue;
    try {
      result.push(...fromClipping(clipping.intersection(subject, [component])));
    } catch {
      // 失败时原样返回（宁可多画也不丢疆域），与 intersectPolygons 同口径。
      return subject;
    }
  }
  return result;
}

/**
 * 两帧疆域几何的差集：added = next − prev（新增），removed = prev − next（退出）。
 * 三块（公共部分、added、removed）两两不相交，渐变动画据此只动真正变化的那部分。
 */
export function diffPolygons(
  previous: readonly Polygon[],
  next: readonly Polygon[],
): { added: Polygon[]; removed: Polygon[] } {
  return {
    added: subtractPolygons([...next], previous),
    removed: subtractPolygons([...previous], next),
  };
}

/** 每个环视为独立多边形（布尔运算的输入形态）。 */
export function ringsToPolygons(rings: readonly Ring[]): Polygon[] {
  return rings.map((ring) => [[...ring] as Ring]);
}

/**
 * subject ∩ 单个闭合环。与 `intersectPolygons` 不同，布尔运算失败时返回 null
 * 而不是原样返回 subject——区域裁剪用它，失败时把整块最大疆域当成一个区域
 * 会是明显的错图，降级策略必须由调用方决定。
 */
export function intersectRing(subject: readonly Polygon[], mask: Ring): Polygon[] | null {
  if (subject.length === 0 || mask.length < 4) return [];
  try {
    return fromClipping(clipping.intersection(subject, [[...mask]]));
  } catch {
    return null;
  }
}

/** 射线法：点是否落在多边形（外环内且不在洞里）。 */
export function pointInPolygon(point: readonly [number, number], polygon: Polygon): boolean {
  const inside = (ring: Ring): boolean => {
    let hit = false;
    for (let i = 1, j = 0; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (
        yi > point[1] !== yj > point[1] &&
        point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi
      ) {
        hit = !hit;
      }
    }
    return hit;
  };
  if (!inside(polygon[0])) return false;
  for (let i = 1; i < polygon.length; i += 1) {
    if (inside(polygon[i])) return false;
  }
  return true;
}

/**
 * 标签锚点：取最大闭合面的包围盒中心；若中心落在多边形外（凹形 / 环状疆域），
 * 依次尝试内缩的包围盒角点，再退回顶点重心与第一个顶点。
 */
export function labelAnchor(polygons: Polygon[]): [number, number] {
  if (polygons.length === 0) return [0, 0];
  const largest = polygons.slice().sort((a, b) => ringArea(b[0]) - ringArea(a[0]))[0];
  const box = ringBBox(largest[0]);
  const width = box.e - box.w;
  const height = box.n - box.s;
  const candidates: Array<[number, number]> = [];
  for (const shrink of [0, 0.18, 0.34]) {
    candidates.push(
      [box.w + width / 2, box.s + height / 2],
      [box.w + width * shrink, box.s + height * shrink],
      [box.e - width * shrink, box.s + height * shrink],
      [box.w + width * shrink, box.n - height * shrink],
      [box.e - width * shrink, box.n - height * shrink],
    );
  }
  const outer = largest[0];
  const n = outer.length - 1;
  if (n > 0) {
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < n; i += 1) {
      sx += outer[i][0];
      sy += outer[i][1];
    }
    candidates.push([sx / n, sy / n]);
  }
  for (const candidate of candidates) {
    if (pointInPolygon(candidate, largest)) return candidate;
  }
  return outer[0];
}

/** Chaikin 切角（闭合环）：切角只收不放，简单多边形切角后仍简单。 */
export function chaikinClosed(ring: Ring, iterations = 1): Ring {
  let current = ring.slice(0, -1);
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
  current.push([current[0][0], current[0][1]]);
  return current;
}
