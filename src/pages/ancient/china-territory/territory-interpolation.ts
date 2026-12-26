import type { LngLat } from "./types";

/**
 * 疆域阶段的几何插值：把「阶段切换时整块环硬切」变成连续生长。
 *
 * 历史阶段的环是手工概化的示意多边形，顶点数彼此不同，不能直接按点插值。
 * 做法是把相邻两环沿周长各自重采样成相同数量的点，再按过渡进度线性插值。
 * 经纬度的线性插值在省域级示意尺度上足够自然；这只影响视觉过渡，
 * 不改变任何阶段的史实口径或起止年份。
 */

const DEFAULT_SAMPLES = 48;

/** 沿闭合环周长等距重采样（首尾重合，保证闭合）。 */
export function resampleClosedRing(ring: readonly LngLat[], count = DEFAULT_SAMPLES): LngLat[] {
  if (ring.length < 2) return ring.map((point) => [...point] as LngLat);
  const points =
    ring[ring.length - 1][0] === ring[0][0] && ring[ring.length - 1][1] === ring[0][1]
      ? ring.slice(0, -1)
      : ring;
  const n = points.length;
  if (n < 2) return [...points, [...points[0]] as LngLat];

  // 规范锚点：自环上最北点（平局取最西）起算周长，使重采样网格与输入起点
  // 无关——同一形状无论首顶点落在哪里，重采样结果一致（否则按弧长插值时
  // 两环的采样网格错位，中间形态随输入起点漂移）。
  let anchor = 0;
  for (let i = 1; i < n; i += 1) {
    if (
      points[i][1] > points[anchor][1] ||
      (points[i][1] === points[anchor][1] && points[i][0] < points[anchor][0])
    ) {
      anchor = i;
    }
  }
  const ordered = Array.from({ length: n }, (_, i) => points[(anchor + i) % n]);

  const cumulative: number[] = [0];
  for (let i = 1; i <= n; i += 1) {
    const a = ordered[i - 1];
    const b = ordered[i % n];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const perimeter = cumulative[n];
  if (perimeter === 0) return Array.from({ length: count + 1 }, () => [...ordered[0]] as LngLat);

  const sampled: LngLat[] = [];
  let segment = 1;
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * perimeter;
    while (segment < n && cumulative[segment] < target) segment += 1;
    const span = cumulative[segment] - cumulative[segment - 1] || 1;
    const t = (target - cumulative[segment - 1]) / span;
    const a = ordered[segment - 1];
    const b = ordered[segment % n];
    sampled.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  sampled.push([...sampled[0]] as LngLat);
  return sampled;
}

/**
 * 两环按进度 t（0→1）插值出中间环。
 * 起点未对齐时（两环重采样起点相距很远，如吞并过渡里接管方环 vs 被并全环），
 * 先旋转 b 使逐点距离总和最小再插值，否则按点连线会拧成螺旋；
 * 同形阶段环彼此起点相近，旋转量恒为 0，与历史行为一致。
 */
export function interpolateRing(
  from: readonly LngLat[],
  to: readonly LngLat[],
  t: number,
): LngLat[] {
  const a = resampleClosedRing(from);
  let b = resampleClosedRing(to);
  const n = Math.min(a.length - 1, b.length - 1);
  if (n > 1) {
    let bestOffset = 0;
    let bestScore = Infinity;
    for (let offset = 0; offset < n; offset += 1) {
      let score = 0;
      for (let i = 0; i < n; i += 1) {
        const p = a[i];
        const q = b[(i + offset) % n];
        score += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
      }
      if (score < bestScore) {
        bestScore = score;
        bestOffset = offset;
      }
    }
    if (bestOffset !== 0) {
      const rotated: LngLat[] = [...b.slice(bestOffset), ...b.slice(0, bestOffset)];
      rotated[rotated.length - 1] = [...rotated[0]] as LngLat;
      b = rotated;
    }
  }
  const count = Math.min(a.length, b.length);
  const clamped = Math.max(0, Math.min(1, t));
  const ring: LngLat[] = [];
  for (let i = 0; i < count; i += 1) {
    ring.push([a[i][0] + (b[i][0] - a[i][0]) * clamped, a[i][1] + (b[i][1] - a[i][1]) * clamped]);
  }
  ring[ring.length - 1] = [...ring[0]] as LngLat;
  return ring;
}
