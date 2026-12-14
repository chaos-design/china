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

  const cumulative: number[] = [0];
  for (let i = 1; i <= n; i += 1) {
    const a = points[i - 1];
    const b = points[i % n];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const perimeter = cumulative[n];
  if (perimeter === 0) return Array.from({ length: count + 1 }, () => [...points[0]] as LngLat);

  const sampled: LngLat[] = [];
  let segment = 1;
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * perimeter;
    while (segment < n && cumulative[segment] < target) segment += 1;
    const span = cumulative[segment] - cumulative[segment - 1] || 1;
    const t = (target - cumulative[segment - 1]) / span;
    const a = points[segment - 1];
    const b = points[segment % n];
    sampled.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  sampled.push([...sampled[0]] as LngLat);
  return sampled;
}

/** 两环按进度 t（0→1）插值出中间环。 */
export function interpolateRing(
  from: readonly LngLat[],
  to: readonly LngLat[],
  t: number,
): LngLat[] {
  const a = resampleClosedRing(from);
  const b = resampleClosedRing(to);
  const count = Math.min(a.length, b.length);
  const clamped = Math.max(0, Math.min(1, t));
  const ring: LngLat[] = [];
  for (let i = 0; i < count; i += 1) {
    ring.push([a[i][0] + (b[i][0] - a[i][0]) * clamped, a[i][1] + (b[i][1] - a[i][1]) * clamped]);
  }
  ring[ring.length - 1] = [...ring[0]] as LngLat;
  return ring;
}
