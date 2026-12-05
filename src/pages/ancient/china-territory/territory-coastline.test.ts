import { describe, expect, it } from "vitest";

import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { getChroniclePeriod } from "./registry";
import {
  bboxNearCoast,
  CHINA_COASTLINES,
  getLandMask,
  nearestCoast,
  snapRingToCoast,
} from "./territory-coastline";
import {
  labelAnchor,
  type Polygon,
  pointInPolygon,
  type Ring,
  ringArea,
} from "./territory-geometry";
import { buildPolitySpecs, buildUprisingSpecs, buildZoneSpecs } from "./territory-overlays";

describe("territory-coastline", () => {
  it("keeps three separate coast polylines so no chord crosses the 渤海", () => {
    expect(CHINA_COASTLINES).toHaveLength(3);
    for (const line of CHINA_COASTLINES) {
      expect(line.length).toBeGreaterThan(4);
    }
    // 三段首尾按海岸走向依次衔接：鄂霍次克海—朝鲜—辽东—渤海西岸在 A，
    // 黄河口—山东半岛在 B，苏北以南到越南在 C。
    const [a, b, c] = CHINA_COASTLINES;
    expect(a[0][0]).toBeGreaterThan(140);
    expect(a[a.length - 1][0]).toBeCloseTo(117.7, 2);
    expect(b[0][1]).toBeCloseTo(38.6, 2);
    expect(b[b.length - 1][1]).toBeCloseTo(35.4, 2);
    expect(c[c.length - 1][0]).toBeCloseTo(108.3, 2);
  });

  it("measures distance to the nearest coast segment", () => {
    // 青岛外海 ~0.1°，应命中山东半岛南岸
    const { distance } = nearestCoast([120.6, 35.9]);
    expect(distance).toBeLessThan(0.4);
    // 西安距海 800km 以上
    expect(nearestCoast([108.94, 34.34]).distance).toBeGreaterThan(6);
    // 渤海湾中心（唐山湾外）离最近的岸不到 0.6°，说明渤海湾已被岸线包住
    expect(nearestCoast([118.6, 38.95]).distance).toBeLessThan(0.6);
  });

  it("snaps coastal vertices onto the coastline and leaves inland ones alone", () => {
    const ring: Array<[number, number]> = [
      [119.65, 35.05], // 日照外海（原本切进黄海）
      [120.9, 36.0], // 青岛外海
      [110.0, 34.0], // 内陆
      [110.0, 34.4],
      [119.65, 35.05],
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

describe("land mask", () => {
  it("covers the mainland, Korea and northern Vietnam but excludes the seas", () => {
    const mask = getLandMask();
    expect(mask).toHaveLength(1);
    expect(mask[0][0][0]).toEqual(mask[0][0][mask[0][0].length - 1]);
    for (const inland of [
      [108.94, 34.34], // 西安
      [116.4, 39.9], // 北京
      [121.6, 38.95], // 大连（辽东半岛南端）
      [126.9, 37.5], // 首尔
      [105.8, 21.0], // 河内
    ] as Array<[number, number]>) {
      expect(pointInPolygon(inland, mask[0]), `${inland} 应为陆地`).toBe(true);
    }
    for (const sea of [
      [119.5, 39.1], // 渤海湾
      [122.5, 38.6], // 辽东半岛以南的黄海
      [123.0, 37.6], // 黄海
      [125.5, 30.5], // 东海
      [114.0, 18.0], // 南海
      [108.0, 20.4], // 北部湾
      [141.0, 49.5], // 鞑靼海峡
    ] as Array<[number, number]>) {
      expect(pointInPolygon(sea, mask[0]), `${sea} 应为海域`).toBe(false);
    }
  });

  it("flags coastal bounding boxes and skips inland ones", () => {
    expect(bboxNearCoast({ w: 118, s: 37, e: 121, n: 39 })).toBe(true);
    expect(bboxNearCoast({ w: 103, s: 34, e: 108, n: 37 })).toBe(false);
  });
});

describe("territory shapes are clean, disjoint and land-bound", () => {
  /** ShapeSpec（[lat, lng]）→ 布尔几何多边形（[lng, lat]，外环 + 洞）。 */
  const toPolygon = (shape: {
    outer: Array<[number, number]>;
    holes: Array<Array<[number, number]>>;
  }): Polygon =>
    [shape.outer, ...shape.holes].map(
      (ring) => ring.map(([lat, lng]) => [lng, lat] as [number, number]) as Ring,
    );
  const area = (
    shapes: Array<{ outer: Array<[number, number]>; holes: Array<Array<[number, number]>> }>,
  ): number => shapes.reduce((sum, shape) => sum + ringArea(toPolygon(shape)[0]), 0);

  it("polity territories of the same month never overlap each other", () => {
    for (const period of ["zhanguo", "sanguo", "beisong", "nansong-jin", "wudai-shiguo"]) {
      const specs = buildPolitySpecs(getChroniclePeriod(period));
      for (let j = 1; j < specs.length; j += 1) {
        // 每块疆域取一个严格落在内部的点（标签锚点），它不能落进任何别的政权疆域里。
        const anchor = toPolygon({
          outer: specs[j].polygons[0].outer,
          holes: specs[j].polygons[0].holes,
        });
        const [lng, lat] = labelAnchor([anchor]);
        for (let i = 0; i < specs.length; i += 1) {
          if (i === j) continue;
          expect(
            specs[i].polygons.some((other) => pointInPolygon([lng, lat], toPolygon(other))),
            `${period}: ${specs[i].name} 与 ${specs[j].name} 重叠`,
          ).toBe(false);
        }
      }
    }
  });

  it("the Ming territory at 1472 hugs the Bohai coast instead of slicing across it", () => {
    const ming = buildPolitySpecs(getChroniclePeriod("ming"), toMonthIndex(1472, 1))[0];
    const inside = (point: [number, number]): boolean =>
      ming.polygons.some((shape) => pointInPolygon(point, toPolygon(shape)));
    // 旧数据里横切渤海湾、辽东湾的直线不再属于明朝
    expect(inside([119.6, 39.2])).toBe(false);
    expect(inside([122.5, 38.6])).toBe(false);
    // 金州（大连北）、营口、唐山、武清（天津西北）仍按真实岸线留在明朝境内
    for (const land of [
      [121.7, 39.05],
      [122.4, 40.6],
      [118.15, 39.63],
      [117.2, 39.0],
    ] as Array<[number, number]>) {
      expect(inside(land), `${land} 应在明朝境内`).toBe(true);
    }
    // 疆域只剩一整块：辽东半岛经山海关陆桥与本土相连，不再被渤海切成飞地
    expect(ming.polygons.length).toBe(1);
  });

  it("a ceded patch really shrinks the territory and the uprising zone is carved out", () => {
    const tang = getChroniclePeriod("tang");
    const before = buildPolitySpecs(tang, toMonthIndex(754, 1))[0];
    const after = buildPolitySpecs(tang, toMonthIndex(757, 1))[0];
    expect(area(after.polygons)).toBeLessThan(area(before.polygons));
    // 安史叛军地盘同时出现在图面上，且是闭合环
    const zones = buildZoneSpecs(tang, toMonthIndex(757, 1));
    expect(zones.length).toBeGreaterThan(0);
    const outer = zones[0].polygons[0].outer;
    expect(outer[0]).toEqual(outer[outer.length - 1]);
  });

  it("uprising markers follow the timeline", () => {
    const ming = getChroniclePeriod("ming");
    // 1472 年没有进行中的起义；靖难期间与明末各有起义标在图上
    expect(buildUprisingSpecs(ming, toMonthIndex(1472, 1))).toHaveLength(0);
    expect(buildUprisingSpecs(ming, toMonthIndex(1400, 6)).map((u) => u.name)).toContain(
      "靖难之役",
    );
    expect(buildUprisingSpecs(ming, toMonthIndex(1640, 1)).map((u) => u.name)).toContain(
      "李自成起义",
    );
    // 不给月份则返回全期（图例 / 测试口径）
    expect(buildUprisingSpecs(ming).length).toBeGreaterThanOrEqual(2);
    expect(buildUprisingSpecs(ming, periodStartMonth(ming)).length).toBe(0);
  });
});
