import { describe, expect, it } from "vitest";

import { estimateLabelWidth, type LabelItem, placeMapLabels } from "./map-label-layout";

const item = (
  id: string,
  x: number,
  y: number,
  priority: number,
  width = 40,
  height = 16,
): LabelItem => ({ id, x, y, width, height, priority });

describe("map label layout", () => {
  it("keeps isolated labels at their anchors", () => {
    const result = placeMapLabels([item("a", 100, 100, 0), item("b", 400, 200, 1)], 800, 400);
    expect(result).toEqual([
      { id: "a", dx: 0, dy: 0, visible: true },
      { id: "b", dx: 0, dy: 0, visible: true },
    ]);
  });

  it("moves a lower-priority label away instead of overlapping", () => {
    const result = placeMapLabels(
      [item("capital", 200, 200, 1), item("city", 205, 202, 3)],
      800,
      400,
    );
    expect(result[0]).toMatchObject({ id: "capital", dx: 0, dy: 0 });
    const city = result[1];
    expect(city.visible).toBe(true);
    expect(Math.hypot(city.dx, city.dy)).toBeGreaterThan(0);
  });

  it("separates labels anchored at the exact same point", () => {
    const result = placeMapLabels(
      [item("fallback", 200, 200, 0, 120, 20), item("capital", 200, 200, 1, 80, 18)],
      800,
      400,
    );
    expect(result[0]).toMatchObject({ id: "fallback", dx: 0, dy: 0, visible: true });
    expect(result[1].visible).toBe(true);
    expect(Math.hypot(result[1].dx, result[1].dy)).toBeGreaterThan(0);
  });

  it("uses horizontal space when the vertical neighbours are blocked", () => {
    const result = placeMapLabels([item("city", 200, 200, 3)], 800, 400, [
      { x: 200, y: 176, width: 60, height: 40 },
      { x: 200, y: 224, width: 60, height: 40 },
    ]);
    expect(result[0].visible).toBe(true);
    expect(Math.abs(result[0].dx)).toBeGreaterThan(0);
  });

  it("hides a low-priority label only when no candidate is clear", () => {
    const crowded = Array.from({ length: 40 }, (_, index) =>
      item(`n${index}`, 200 + (index % 8) * 4, 200 + Math.floor(index / 8) * 4, 5),
    );
    const result = placeMapLabels(crowded, 240, 240);
    expect(result.some((placement) => !placement.visible)).toBe(true);
  });

  it("moves labels away from fixed obstacles", () => {
    const result = placeMapLabels([item("city", 200, 200, 3)], 800, 400, [
      { x: 200, y: 200, width: 18, height: 18 },
    ]);
    expect(result[0].visible).toBe(true);
    expect(Math.hypot(result[0].dx, result[0].dy)).toBeGreaterThan(0);
  });

  it("estimates CJK and ASCII widths differently", () => {
    expect(estimateLabelWidth("长安", 12)).toBeGreaterThan(estimateLabelWidth("AB", 12));
  });
});
