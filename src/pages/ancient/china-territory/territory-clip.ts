import { intersectRing, type Ring, ringsToPolygons } from "./territory-geometry";
import type { LngLat, TerritoryRegion } from "./types";

/**
 * 矩形裁剪：把政权的**本期最大示意疆域**切成若干历史区域。
 *
 * 为什么需要它：过去每个政权只有一块「极盛疆域」，时间轴一开始就画出全盛
 * 范围。改用「区域 + 取得/失去年份」后，某年只显示当年实际保有的区域，
 * 第二年新取一块就与旧区域并集显示，第三年丢掉一块就只剩剩下的部分。
 *
 * 实现用 Sutherland–Hodgman 对四条边依次裁剪（矩形是凸的，算法稳定）。
 * 输入输出都是闭合环（首尾点相同），不引入新顶点坐标造假，只沿裁剪边
 * 取交点，因此结果仍落在原示意边界内。
 */

export type ClipRect = readonly [west: number, south: number, east: number, north: number];

type Point = readonly [number, number];

function isInside(point: Point, edge: 0 | 1 | 2 | 3, rect: ClipRect): boolean {
  const [w, s, e, n] = rect;
  if (edge === 0) return point[0] >= w;
  if (edge === 1) return point[0] <= e;
  if (edge === 2) return point[1] >= s;
  return point[1] <= n;
}

/** 线段与某条裁剪边的交点（线段两端一内一外，必有交点）。 */
function intersect(a: Point, b: Point, edge: 0 | 1 | 2 | 3, rect: ClipRect): Point {
  const [w, s, e, n] = rect;
  if (edge === 0 || edge === 1) {
    const x = edge === 0 ? w : e;
    const t = (x - a[0]) / (b[0] - a[0]);
    return [x, a[1] + t * (b[1] - a[1])];
  }
  const y = edge === 2 ? s : n;
  const t = (y - a[1]) / (b[1] - a[1]);
  return [a[0] + t * (b[0] - a[0]), y];
}

function dedupe(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (last && Math.abs(last[0] - point[0]) < 1e-9 && Math.abs(last[1] - point[1]) < 1e-9) {
      continue;
    }
    result.push(point);
  }
  if (result.length > 1) {
    const first = result[0];
    const last = result[result.length - 1];
    if (Math.abs(first[0] - last[0]) < 1e-9 && Math.abs(first[1] - last[1]) < 1e-9) {
      result.pop();
    }
  }
  return result;
}

/** 把闭合环裁剪到矩形内；无有效面积时返回 null。 */
export function clipRingToRect(ring: readonly LngLat[], rect: ClipRect): LngLat[] | null {
  if (ring.length < 4) return null;
  // 去掉闭合点，按多边形处理；最后再闭合。
  let points: Point[] = ring.slice(0, -1).map((point) => [point[0], point[1]] as Point);
  for (const edge of [0, 1, 2, 3] as const) {
    if (points.length === 0) break;
    const input = points;
    const output: Point[] = [];
    for (let i = 0; i < input.length; i += 1) {
      const current = input[i];
      const previous = input[(i + input.length - 1) % input.length];
      const currentIn = isInside(current, edge, rect);
      const previousIn = isInside(previous, edge, rect);
      if (currentIn) {
        if (!previousIn) output.push(intersect(previous, current, edge, rect));
        output.push(current);
      } else if (previousIn) {
        output.push(intersect(previous, current, edge, rect));
      }
    }
    points = dedupe(output);
  }
  if (points.length < 3) return null;
  // 面积过小视为无有效区域（避免零宽碎片）。
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (Math.abs(area / 2) < 0.01) return null;
  const result: LngLat[] = points.map((point) => [point[0], point[1]] as const);
  result.push(result[0]);
  return result;
}

/** 环的包围盒（用于判断区域是否落在疆域内）。 */
export function ringBBox(ring: readonly LngLat[]): ClipRect {
  const xs = ring.map((point) => point[0]);
  const ys = ring.map((point) => point[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const regionClipCache = new WeakMap<TerritoryRegion, LngLat[][]>();

/**
 * 把政权的最大示意疆域裁到某个区域：区域带 ring 时与区域多边形求交（可能得到互不
 * 相连的几块，区域伸到最大疆域之外的多余部分也被切掉），否则退回矩形窗。
 * 一个区域只从属于一个政权，裁剪结果与月份无关，故按区域对象缓存——每月推进时
 * 不必重做布尔运算。
 */
export function clipRingToRegion(
  territory: readonly LngLat[],
  region: TerritoryRegion,
): LngLat[][] {
  if (!region.ring) {
    const clipped = clipRingToRect(territory, region.clip);
    return clipped ? [clipped] : [];
  }
  const cached = regionClipCache.get(region);
  if (cached) return cached;
  // 数据环是只读元组，布尔几何用的是可变元组：拷贝一份再算（结果按区域缓存）。
  const regionRing: Ring = region.ring.map(([lng, lat]) => [lng, lat]);
  const territoryRing: Ring = territory.map(([lng, lat]) => [lng, lat]);
  const pieces: LngLat[][] = [];
  const clipped = intersectRing(ringsToPolygons([territoryRing]), regionRing);
  if (clipped === null) {
    // 布尔运算失败：区域环本就画在最大疆域之内，直接当裁剪结果，宁可多留一圈边。
    pieces.push([...region.ring]);
  } else {
    // 只取外环：区域之间允许重叠，洞交给并集之后的布尔差集处理。
    for (const polygon of clipped) {
      if (polygon[0].length >= 4) pieces.push(polygon[0]);
    }
  }
  regionClipCache.set(region, pieces);
  return pieces;
}

/** 相邻区域的公共边（用于合并轮廓）。 */
export interface BoundarySegment {
  from: LngLat;
  to: LngLat;
}

interface AxisSegment {
  axis: "x" | "y";
  coord: number;
  min: number;
  max: number;
  owner: number;
  from: LngLat;
  to: LngLat;
}

/**
 * 合并相邻区域的外轮廓：把落在另一块区域公共边上的线段去掉，
 * 只留下真正的外边界（含沿最大疆域环的曲线段）。
 *
 * 为什么不在几何上做 union：示意疆域是手绘多边形，引入通用布尔运算会
 * 带来浮点退化与额外依赖；这里按「矩形裁剪边共线且重叠」判定公共边，
 * 足以覆盖区域时间线的所有情形，且不会改动任何边界坐标。
 */
export function unionBoundarySegments(rings: readonly (readonly LngLat[])[]): BoundarySegment[] {
  const axisSegments: AxisSegment[] = [];
  const curved: BoundarySegment[] = [];
  const key = (value: number) => Math.round(value * 1e7) / 1e7;

  rings.forEach((ring, owner) => {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const from = ring[i];
      const to = ring[i + 1];
      if (key(from[0]) === key(to[0])) {
        axisSegments.push({
          axis: "x",
          coord: key(from[0]),
          min: Math.min(from[1], to[1]),
          max: Math.max(from[1], to[1]),
          owner,
          from,
          to,
        });
      } else if (key(from[1]) === key(to[1])) {
        axisSegments.push({
          axis: "y",
          coord: key(from[1]),
          min: Math.min(from[0], to[0]),
          max: Math.max(from[0], to[0]),
          owner,
          from,
          to,
        });
      } else {
        curved.push({ from, to });
      }
    }
  });

  const result: BoundarySegment[] = [...curved];
  for (const segment of axisSegments) {
    // 收集同一坐标线上、来自其他区域的覆盖区间。
    const covers: Array<[number, number]> = [];
    for (const other of axisSegments) {
      if (other === segment || other.owner === segment.owner) continue;
      if (other.axis !== segment.axis || other.coord !== segment.coord) continue;
      const start = Math.max(segment.min, other.min);
      const end = Math.min(segment.max, other.max);
      if (end - start > 1e-7) covers.push([start, end]);
    }
    if (covers.length === 0) {
      result.push({ from: segment.from, to: segment.to });
      continue;
    }
    covers.sort((a, b) => a[0] - b[0]);
    let cursor = segment.min;
    const pieces: Array<[number, number]> = [];
    for (const [start, end] of covers) {
      if (start > cursor + 1e-7) pieces.push([cursor, Math.min(start, segment.max)]);
      cursor = Math.max(cursor, end);
      if (cursor >= segment.max) break;
    }
    if (cursor < segment.max - 1e-7) pieces.push([cursor, segment.max]);
    for (const [start, end] of pieces) {
      if (end - start < 1e-7) continue;
      if (segment.axis === "x") {
        result.push({
          from: [segment.coord, start],
          to: [segment.coord, end],
        });
      } else {
        result.push({
          from: [start, segment.coord],
          to: [end, segment.coord],
        });
      }
    }
  }
  return result;
}

/**
 * 把合并后的外轮廓线段首尾相接成闭合环。
 *
 * unionBoundarySegments 只负责「去掉内部公共边」，输出是无序线段；要圆滑
 * 整条边界必须知道相邻关系。裁剪交点来自不同区域的矩形边，坐标常差
 * 1e-9 量级，严格相等匹配会把环走断（唐这类十几块拼接的疆域就退化成
 * 一堆直角散段）。这里改用 1e-4°（约 10m）的量化容差，并把每条线段的
 * 首尾两点都登记进索引，方向不一致也能接上；未闭合的残段原样返回，
 * 交由调用方决定降级处理。
 */
export function orderBoundarySegments(segments: readonly BoundarySegment[]): LngLat[][] {
  if (segments.length === 0) return [];
  const QUANT = 1e4;
  const keyOf = (point: LngLat): string =>
    `${Math.round(point[0] * QUANT)},${Math.round(point[1] * QUANT)}`;
  const usable = segments.filter((segment) => keyOf(segment.from) !== keyOf(segment.to));
  const byPoint = new Map<string, number[]>();
  usable.forEach((segment, index) => {
    for (const point of [segment.from, segment.to]) {
      const k = keyOf(point);
      const list = byPoint.get(k);
      if (!list) byPoint.set(k, [index]);
      else if (!list.includes(index)) list.push(index);
    }
  });
  const farEnd = (segment: BoundarySegment, point: LngLat): LngLat =>
    keyOf(segment.from) === keyOf(point) ? segment.to : segment.from;
  const visited = new Set<number>();
  const loops: LngLat[][] = [];
  for (let i = 0; i < usable.length; i += 1) {
    if (visited.has(i)) continue;
    visited.add(i);
    const first = usable[i].from;
    const ring: LngLat[] = [first, usable[i].to];
    let cursor = usable[i].to;
    for (let step = 0; step < usable.length; step += 1) {
      if (keyOf(cursor) === keyOf(first)) break;
      const candidates = (byPoint.get(keyOf(cursor)) ?? []).filter((index) => !visited.has(index));
      if (candidates.length === 0) break;
      const next = candidates[0];
      visited.add(next);
      cursor = farEnd(usable[next], cursor);
      ring.push(cursor);
    }
    if (keyOf(cursor) === keyOf(first) && ring.length >= 4) {
      ring.push([first[0], first[1]]);
    }
    loops.push(ring);
  }
  return loops;
}
