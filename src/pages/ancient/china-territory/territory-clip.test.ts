import { describe, expect, it } from "vitest";

import {
  clipRingToRect,
  orderBoundarySegments,
  ringBBox,
  unionBoundarySegments,
} from "./territory-clip";
import type { LngLat } from "./types";

const SQUARE: LngLat[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
  [0, 0],
];

describe("territory clip", () => {
  it("keeps a ring fully inside the rect and closes it", () => {
    const result = clipRingToRect(SQUARE, [-1, -1, 11, 11]);
    expect(result).not.toBeNull();
    expect(result).toHaveLength(SQUARE.length);
    expect(result?.[result.length - 1]).toEqual(result?.[0]);
  });

  it("clips to the rect without producing points outside it", () => {
    const result = clipRingToRect(SQUARE, [0, 0, 5, 5]);
    expect(result).not.toBeNull();
    const [west, south, east, north] = ringBBox(result ?? []);
    expect(west).toBeGreaterThanOrEqual(0);
    expect(south).toBeGreaterThanOrEqual(0);
    expect(east).toBeLessThanOrEqual(5);
    expect(north).toBeLessThanOrEqual(5);
  });

  it("rejects degenerate rings and zero-area results", () => {
    expect(
      clipRingToRect(
        [
          [0, 0],
          [1, 1],
        ],
        [0, 0, 2, 2],
      ),
    ).toBeNull();
    const outside: LngLat[] = [
      [20, 20],
      [21, 20],
      [21, 21],
      [20, 21],
      [20, 20],
    ];
    expect(clipRingToRect(outside, [0, 0, 5, 5])).toBeNull();
  });

  it("reports the bounding box of a ring", () => {
    expect(ringBBox(SQUARE)).toEqual([0, 0, 10, 10]);
  });
});

describe("territory union boundary", () => {
  const square = (x: number, y: number, size: number): LngLat[] => [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
    [x, y],
  ];

  it("drops the shared edge of two adjacent regions and keeps the outer outline", () => {
    const segments = unionBoundarySegments([square(0, 0, 10), square(10, 0, 10)]);
    // 公共边（x = 10）被去掉，外侧仍为 6 条边。
    expect(segments).toHaveLength(6);
    expect(segments.some((segment) => segment.from[0] === 10 && segment.to[0] === 10)).toBe(false);
    // 外轮廓总长 = 两个正方形周长减去两条公共边 = 60。
    const length = segments.reduce(
      (sum, segment) =>
        sum + Math.hypot(segment.to[0] - segment.from[0], segment.to[1] - segment.from[1]),
      0,
    );
    expect(length).toBeCloseTo(60, 5);
  });

  it("keeps separate outlines for disconnected pieces", () => {
    const segments = unionBoundarySegments([square(0, 0, 5), square(20, 0, 5)]);
    expect(segments).toHaveLength(8);
  });

  it("orders boundary segments into closed loops for smoothing", () => {
    const joined = orderBoundarySegments(
      unionBoundarySegments([square(0, 0, 10), square(10, 0, 10)]),
    );
    expect(joined).toHaveLength(1);
    expect(joined[0][0]).toEqual(joined[0][joined[0].length - 1]);
    expect(joined[0].length).toBeGreaterThanOrEqual(7);

    const separate = orderBoundarySegments(
      unionBoundarySegments([square(0, 0, 5), square(20, 0, 5)]),
    );
    expect(separate).toHaveLength(2);
    for (const loop of separate) {
      expect(loop[0]).toEqual(loop[loop.length - 1]);
    }
  });
});
