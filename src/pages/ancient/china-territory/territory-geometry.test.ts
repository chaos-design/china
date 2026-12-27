import { describe, expect, it } from "vitest";
import { diffPolygons, type Polygon, ringArea } from "./territory-geometry";

/** 覆盖 `[x0,x1] × [y0,y1]` 的闭合矩形环（[lng, lat]）。 */
const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0],
];

const box = (x0: number, y0: number, x1: number, y1: number): Polygon => [rect(x0, y0, x1, y1)];

const areaOf = (polygons: readonly Polygon[]): number =>
  polygons.reduce((sum, polygon) => sum + ringArea(polygon[0]), 0);

describe("diffPolygons", () => {
  it("returns nothing when the territory did not change", () => {
    const shape = [box(100, 20, 110, 30)];
    const { added, removed } = diffPolygons(shape, shape);
    expect(added).toHaveLength(0);
    expect(removed).toHaveLength(0);
  });

  it("reports only the gained and lost strips when a block shifts", () => {
    const before = [box(100, 20, 110, 30)];
    const after = [box(105, 20, 115, 30)];
    const full = areaOf(before);
    const { added, removed } = diffPolygons(before, after);
    // 东移 5°：西边一条失去、东边一条新得，重叠的 105–110 不算变化。
    expect(areaOf(added)).toBeCloseTo(full / 2, 0);
    expect(areaOf(removed)).toBeCloseTo(full / 2, 0);
    for (const polygon of [...added, ...removed]) {
      const ring = polygon[0];
      expect(ring[0]).toEqual(ring[ring.length - 1]);
    }
  });

  it("reports whole shapes when territories do not overlap at all", () => {
    const before = [box(100, 20, 110, 30)];
    const after = [box(120, 20, 130, 30)];
    const { added, removed } = diffPolygons(before, after);
    expect(areaOf(added)).toBeCloseTo(areaOf(after), 0);
    expect(areaOf(removed)).toBeCloseTo(areaOf(before), 0);
  });

  it("a carved-out hole counts as removed land, not as an addition", () => {
    const before = [box(100, 20, 110, 30)];
    const hole = rect(104, 24, 106, 26);
    const after: Polygon[] = [[before[0][0], hole]];
    const { added, removed } = diffPolygons(before, after);
    expect(added).toHaveLength(0);
    expect(areaOf(removed)).toBeCloseTo(ringArea(hole), 1);
  });
});
