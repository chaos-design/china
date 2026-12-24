import { describe, expect, it } from "vitest";

import {
  clipRingToRect,
  clipRingToRegion,
  orderBoundarySegments,
  ringBBox,
  unionBoundarySegments,
} from "./territory-clip";
import type { LngLat, TerritoryRegion } from "./types";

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

describe("territory region clip", () => {
  const region = (shape: [number, number, number, number] | LngLat[], id = "r"): TerritoryRegion =>
    typeof shape[0] === "number"
      ? { id, name: id, clip: shape as [number, number, number, number], sinceYear: 1, note: "" }
      : {
          id,
          name: id,
          clip: ringBBox(shape as LngLat[]),
          ring: shape as LngLat[],
          sinceYear: 1,
          note: "",
        };

  it("falls back to the rect window when the region has no ring", () => {
    const pieces = clipRingToRegion(SQUARE, region([0, 0, 5, 5]));
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toEqual(clipRingToRect(SQUARE, [0, 0, 5, 5]));
  });

  it("intersects the max territory with the region ring, keeping outer rings only", () => {
    // 区域环伸到最大疆域之外：多出来的部分被切掉，只留右半边。
    const rightHalf: LngLat[] = [
      [5, -5],
      [15, -5],
      [15, 15],
      [5, 15],
      [5, -5],
    ];
    const pieces = clipRingToRegion(SQUARE, region(rightHalf));
    expect(pieces).toHaveLength(1);
    const [west, south, east, north] = ringBBox(pieces[0]);
    expect([west, south, east, north]).toEqual([5, 0, 10, 10]);
    expect(pieces[0][pieces[0].length - 1]).toEqual(pieces[0][0]);
  });

  it("returns one ring per disconnected piece", () => {
    // U 形疆域（中间有一道豁口）被顶部横带区域裁剪，得到左右两条互不相连的竖条。
    const uShape: LngLat[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [6, 10],
      [6, 4],
      [4, 4],
      [4, 10],
      [0, 10],
      [0, 0],
    ];
    const topBand: LngLat[] = [
      [-1, 8],
      [11, 8],
      [11, 11],
      [-1, 11],
      [-1, 8],
    ];
    const pieces = clipRingToRegion(uShape, region(topBand));
    expect(pieces).toHaveLength(2);
    const centers = pieces.map((ring) => {
      const [w, , e] = ringBBox(ring);
      return (w + e) / 2;
    });
    expect(centers[0]).toBeLessThan(5);
    expect(centers[1]).toBeGreaterThan(5);
  });

  it("reuses the clipped geometry of the same region object", () => {
    const shape: LngLat[] = [
      [0, 0],
      [20, 0],
      [20, 20],
      [0, 20],
      [0, 0],
    ];
    const same = region(shape);
    expect(clipRingToRegion(SQUARE, same)).toBe(clipRingToRegion(SQUARE, same));
    expect(clipRingToRegion(SQUARE, region(shape))).not.toBe(clipRingToRegion(SQUARE, same));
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
