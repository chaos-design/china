import { describe, expect, it } from "vitest";

import { interpolateRing, resampleClosedRing } from "./territory-interpolation";
import type { LngLat } from "./types";

const square: LngLat[] = [
  [100, 30],
  [102, 30],
  [102, 32],
  [100, 32],
  [100, 30],
];

describe("territory interpolation", () => {
  it("resamples a closed ring to the requested point count", () => {
    const sampled = resampleClosedRing(square, 24);
    expect(sampled).toHaveLength(25);
    expect(sampled[0]).toEqual(sampled[sampled.length - 1]);
  });

  it("interpolates between rings with different vertex counts", () => {
    const bigger: LngLat[] = [
      [99, 29],
      [103, 29],
      [103, 33],
      [99, 33],
      [99, 31],
      [99, 29],
    ];
    const mid = interpolateRing(square, bigger, 0.5);
    const xs = mid.map(([x]) => x);
    const ys = mid.map(([, y]) => y);
    // 中间环必须落在两环的包围盒之间，且小于放大后的包围盒。
    expect(Math.min(...xs)).toBeGreaterThan(99);
    expect(Math.max(...xs)).toBeLessThan(103);
    expect(Math.min(...ys)).toBeGreaterThan(29);
    expect(Math.max(...ys)).toBeLessThan(33);
    expect(mid[0]).toEqual(mid[mid.length - 1]);
  });

  it("is exact at both endpoints", () => {
    const start = interpolateRing(square, square, 0);
    const end = interpolateRing(square, square, 1);
    expect(start).toEqual(resampleClosedRing(square));
    expect(end).toEqual(resampleClosedRing(square));
  });

  it("aligns start points: a rotated copy of the target interpolates identically", () => {
    // 目标环换了起点（首顶点移到第 2 点）：对齐后插值应与原起点结果一致，
    // 不会因为起点错位拧成螺旋。用非对称环避免对称形状下的多解。
    const rotated: LngLat[] = [
      [103, 29],
      [103, 33],
      [99, 33],
      [99, 31],
      [99, 29],
      [103, 29],
    ];
    const straight: LngLat[] = [
      [99, 29],
      [103, 29],
      [103, 33],
      [99, 33],
      [99, 31],
      [99, 29],
    ];
    expect(interpolateRing(square, rotated, 0.5)).toEqual(interpolateRing(square, straight, 0.5));
  });
});
