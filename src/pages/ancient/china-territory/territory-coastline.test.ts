import { describe, expect, it } from "vitest";

import { CHINA_COASTLINES, nearestCoast, snapRingToCoast } from "./territory-coastline";

describe("territory-coastline", () => {
  it("keeps three separate coast polylines so no chord crosses the 渤海", () => {
    expect(CHINA_COASTLINES).toHaveLength(3);
    for (const line of CHINA_COASTLINES) {
      expect(line.length).toBeGreaterThan(4);
    }
  });

  it("measures distance to the nearest coast segment", () => {
    // 青岛外海 ~0.1°，应命中山东半岛南岸
    const { distance } = nearestCoast([120.6, 35.9]);
    expect(distance).toBeLessThan(0.4);
    // 西安距海 800km 以上
    expect(nearestCoast([108.94, 34.34]).distance).toBeGreaterThan(6);
  });

  it("snaps coastal vertices onto the coastline and leaves inland ones alone", () => {
    const ring: Array<[number, number]> = [
      [120.8, 35.4], // 近岸（原本切进黄海）
      [120.8, 35.2],
      [110.0, 34.0], // 内陆
      [110.0, 34.4],
      [120.8, 35.4],
    ];
    const snapped = snapRingToCoast(ring);
    expect(snapped).toHaveLength(ring.length);
    // 近岸点被拉向岸线：距离显著变小（平面近似下的余差 < 0.2°）
    expect(nearestCoast(snapped[0]).distance).toBeLessThan(nearestCoast(ring[0]).distance);
    expect(nearestCoast(snapped[0]).distance).toBeLessThan(0.2);
    expect(nearestCoast(snapped[1]).distance).toBeLessThan(nearestCoast(ring[1]).distance);
    // 内陆点原样保留
    expect(snapped[2]).toEqual([110.0, 34.0]);
    expect(snapped[3]).toEqual([110.0, 34.4]);
  });

  it("falls back to the original point when nothing is near", () => {
    const far = snapRingToCoast([[90.0, 40.0]]);
    expect(far[0]).toEqual([90.0, 40.0]);
  });
});
