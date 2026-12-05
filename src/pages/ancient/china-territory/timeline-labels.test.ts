import { describe, expect, it } from "vitest";

import { placeTimelineLabels } from "./chronicle-timeline";

describe("placeTimelineLabels", () => {
  it("puts well-separated labels on the first row", () => {
    const rows = placeTimelineLabels([
      { id: "a", center: 100, width: 30 },
      { id: "b", center: 500, width: 30 },
    ]);
    expect(rows).toEqual({ a: 0, b: 0 });
  });

  it("staggers crowded labels across two rows", () => {
    const items = Array.from({ length: 12 }, (_, i) => ({
      id: `p${i}`,
      center: 400 + i * 20,
      width: 28,
    }));
    const rows = placeTimelineLabels(items);
    const rowCounts = [0, 1].map((row) => Object.values(rows).filter((r) => r === row).length);
    expect(rowCounts[0]).toBeGreaterThan(0);
    expect(rowCounts[1]).toBeGreaterThan(0);
    // 同一行内相邻标签不得相交
    for (const row of [0, 1]) {
      const boxes = items
        .filter((item) => rows[item.id] === row)
        .sort((a, b) => a.center - b.center);
      for (let i = 1; i < boxes.length; i += 1) {
        expect(boxes[i].center - boxes[i].width / 2).toBeGreaterThanOrEqual(
          boxes[i - 1].center + boxes[i - 1].width / 2,
        );
      }
    }
  });
});
