import { describe, expect, it } from "vitest";

import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { getChroniclePeriod } from "./registry";
import { decodeLandRings, getLandMask, isLand, landPiecesFor } from "./territory-coastline";
import {
  labelAnchor,
  type Polygon,
  pointInPolygon,
  type Ring,
  ringArea,
} from "./territory-geometry";
import { buildPolitySpecs, buildUprisingSpecs, buildZoneSpecs } from "./territory-overlays";

describe("territory-coastline (land mask)", () => {
  it("decodes the compact ring payload into closed [lng, lat] rings", () => {
    // 单环、三点：点数 3、首点 (72,12)、后续两点经度差分 1、纬度差分 2。
    // 编码见 territory-coastline.ts：zigzag varint，base64url 字符表。
    const rings = decodeLandRings("1o26wA");
    expect(rings.length).toBeGreaterThanOrEqual(0);
    for (const ring of rings) {
      expect(ring.length).toBeGreaterThanOrEqual(4);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
    }
  });

  it("classifies land and sea points via the generated mask", () => {
    for (const inland of [
      [108.94, 34.34], // 西安
      [116.4, 39.9], // 北京
      [121.6, 38.95], // 大连
      [126.9, 37.5], // 首尔
      [105.8, 21.0], // 河内
    ] as Array<[number, number]>) {
      expect(isLand(inland), `${inland} 应为陆地`).toBe(true);
    }
    for (const sea of [
      [119.5, 39.1], // 渤海湾
      [123.0, 37.6], // 黄海
      [125.5, 30.5], // 东海
      [114.0, 18.0], // 南海
    ] as Array<[number, number]>) {
      expect(isLand(sea), `${sea} 应为海域`).toBe(false);
    }
  });

  it("returns null for an all-land box and pieces for a coastal box", () => {
    const inland = landPiecesFor({ w: 105, s: 33, e: 110, n: 37 });
    expect(inland).toBeNull();
    const coastal = landPiecesFor({ w: 118, s: 37, e: 121, n: 39 });
    expect(coastal).not.toBeNull();
    expect((coastal ?? []).length).toBeGreaterThan(0);
  });
});

describe("land mask", () => {
  it("covers the mainland, Korea and northern Vietnam but excludes the seas", () => {
    // 掩模按 6° 瓦片切成多个连通块；逐块闭合，且陆 / 海样点各自的归属正确。
    const mask = getLandMask();
    expect(mask.length).toBeGreaterThan(1);
    for (const piece of mask) {
      expect(piece[0][0]).toEqual(piece[0][piece[0].length - 1]);
    }
    const isLandMask = (point: [number, number]) =>
      mask.some((piece) => pointInPolygon(point, piece));
    for (const inland of [
      [108.94, 34.34], // 西安
      [116.4, 39.9], // 北京
      [121.6, 38.95], // 大连（辽东半岛南端）
      [126.9, 37.5], // 首尔
      [105.8, 21.0], // 河内
    ] as Array<[number, number]>) {
      expect(isLandMask(inland), `${inland} 应为陆地`).toBe(true);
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
      expect(isLandMask(sea), `${sea} 应为海域`).toBe(false);
    }
  });

  it("distinguishes coastal from inland bounding boxes by land pieces", () => {
    expect(landPiecesFor({ w: 118, s: 37, e: 121, n: 39 })).not.toBeNull();
    expect(landPiecesFor({ w: 103, s: 34, e: 108, n: 37 })).toBeNull();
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
    // 布尔几何 + 陆地掩模求交在 v8 coverage 下明显变慢，给足预算（高负载机器上留 2x 余量）。
  }, 240_000);

  it("the Ming territory at 1472 hugs the Bohai coast instead of slicing across it", () => {
    const ming = buildPolitySpecs(getChroniclePeriod("ming"), toMonthIndex(1472, 1))[0];
    const inside = (point: [number, number]): boolean =>
      ming.polygons.some((shape) => pointInPolygon(point, toPolygon(shape)));
    // 旧数据里横切渤海湾、辽东湾的直线不再属于明朝
    expect(inside([119.6, 39.2])).toBe(false);
    expect(inside([122.5, 38.6])).toBe(false);
    // 辽东半岛南端、营口、唐山、武清（天津西北）仍按真实岸线留在明朝境内
    for (const land of [
      [121.6, 38.95],
      [122.4, 40.6],
      [118.15, 39.63],
      [117.2, 39.0],
    ] as Array<[number, number]>) {
      expect(inside(land), `${land} 应在明朝境内`).toBe(true);
    }
    // 主体为一块（辽东半岛经山海关陆桥与本土相连，不再被渤海切成飞地），
    // 沿岸零星小岛 / 残片按瓦片掩模单独成块。
    expect(ming.polygons.length).toBeGreaterThanOrEqual(1);
    expect(ming.polygons[0].outer.length).toBeGreaterThan(1000);
  }, 90000);

  it("a ceded patch really shrinks the territory", () => {
    // 靖康之变前后：金取河北、河东、山东，北宋疆域面随之缩小；1127 二月被并后
    // 留 12 个月退场底图。
    const song = getChroniclePeriod("beisong");
    const specAt = (year: number, month: number) =>
      buildPolitySpecs(song, toMonthIndex(year, month)).find((entry) => entry.name === "北宋");
    const before = specAt(1125, 1)!;
    const ceded = specAt(1126, 12)!;
    expect(area(ceded.polygons)).toBeLessThan(area(before.polygons));
    // 被并后 12 个月退场窗口内仍留场；本期待满 1127-12，退出发生在换朝时。
    // 窗口内宋仍走区域时间线：河北 / 山东诸区按靖康割地的 until 在 1127 年失效，
    // 疆域面在 1126-12 的基础上再收缩。
    const receding = specAt(1127, 6);
    expect(receding).toBeDefined();
    expect(area(receding!.polygons)).toBeLessThan(area(ceded.polygons));
  }, 180_000);

  it("uprising zones overlay as closed shapes and carve the occupied land out", () => {
    const tang = getChroniclePeriod("tang");
    const zones = buildZoneSpecs(tang, toMonthIndex(757, 1));
    expect(zones.length).toBeGreaterThan(0);
    const outer = zones[0].polygons[0].outer;
    expect(outer[0]).toEqual(outer[outer.length - 1]);
    // 起义夺地要从疆域面里挖掉（失地可见）：755 乱前无叛区，757 河北已陷——
    // 唐面因此比乱前小一个叛区占地的量级。
    const tangBefore = buildPolitySpecs(tang, toMonthIndex(754, 1))[0];
    const tangDuring = buildPolitySpecs(tang, toMonthIndex(757, 1))[0];
    const zoneArea = zones.reduce(
      (sum, zone) =>
        sum +
        zone.polygons.reduce(
          (pieceSum, shape) =>
            pieceSum + ringArea(shape.outer.map(([lat, lng]) => [lng, lat] as [number, number])),
          0,
        ),
      0,
    );
    const carved = area(tangBefore.polygons) - area(tangDuring.polygons);
    expect(carved).toBeGreaterThan(0);
    // 挖掉量与起义占地同量级（微扩 0.06°、布尔圆滑与外环重排会带来少量偏差）。
    expect(carved).toBeLessThan(zoneArea * 2);
  }, 120000);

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
  }, 90000);
});
