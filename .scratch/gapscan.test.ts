import { describe, it } from "vitest";
import { CHRONICLE_PERIODS } from "../src/pages/ancient/china-territory/registry";
import { buildPolitySpecs } from "../src/pages/ancient/china-territory/territory-overlays";
import { toMonthIndex } from "../src/pages/ancient/china-territory/chronicle-time";
import { periodStartMonth } from "../src/pages/ancient/china-territory/chronicle-time";

function distPtRing(p: [number, number], ring: [number, number][]) {
  // p: [lng,lat], ring: [lng,lat]
  const cos = Math.cos((p[1] * Math.PI) / 180);
  let best = Infinity;
  for (let j = 1; j < ring.length; j += 2) {
    const a = ring[j - 1], b = ring[j];
    const ax = a[0] * cos, ay = a[1], bx = b[0] * cos, by = b[1];
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-9;
    let t = ((p[0] * cos - ax) * dx + (p[1] - ay) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(p[0] * cos - (ax + t * dx), p[1] - (ay + t * dy));
    if (d < best) best = d;
  }
  return best;
}

describe("gaps", () => {
  it("scan", () => {
    for (const period of CHRONICLE_PERIODS) {
      // sample 3 months: start, middle, end
      const start = periodStartMonth(period);
      const months = [start, toMonthIndex((period.startYear + period.endYear) / 2, 6), toMonthIndex(period.endYear, 12)];
      for (const month of months) {
        const specs = buildPolitySpecs(period, month).filter((s) => s.polygons.length > 0);
        const ringsOf = specs.map((s) => s.polygons.map((p) => p.outer.map(([la, ln]) => [ln, la] as [number, number])));
        for (let i = 0; i < specs.length; i++) for (let j = i + 1; j < specs.length; j++) {
          // sample along i's outer rings, find min distance to j
          let best = Infinity, where: [number, number] = [0, 0];
          for (const r of ringsOf[i]) for (let k = 0; k < r.length; k += 3) {
            const d = distPtRing(r[k], ringsOf[j].flat());
            if (d < best) { best = d; where = r[k]; }
          }
          // only report "near" borders: gap between 0.15 and 4 deg means they face each other but don't touch
          if (best > 0.15 && best < 4) {
            console.log(`${period.id} @${month} ${specs[i].name}->${specs[j].name} gap=${best.toFixed(2)}° at [${where[0].toFixed(1)},${where[1].toFixed(1)}]`);
          }
        }
      }
    }
  });
});
