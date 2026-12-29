import { describe, expect, it } from "vitest";
import { toMonthIndex } from "./chronicle-time";
import { getChroniclePeriod } from "./registry";
import { pointInPolygon, ringArea, unionPolygons } from "./territory-geometry";
import { buildPolitySpecs } from "./territory-overlays";

function namesAt(periodId: string, year: number, month = 6): string[] {
  return buildPolitySpecs(getChroniclePeriod(periodId), toMonthIndex(year, month)).map(
    (spec) => spec.name,
  );
}

function ownersAt(
  periodId: string,
  year: number,
  ll: readonly [number, number],
  month = 6,
): string[] {
  const specs = buildPolitySpecs(getChroniclePeriod(periodId), toMonthIndex(year, month));
  const owners: string[] = [];
  for (const spec of specs) {
    for (const poly of spec.polygons) {
      const ring = poly.outer.map(([lat, lng]) => [lng, lat] as [number, number]);
      if (pointInPolygon(ll, [ring])) {
        owners.push(spec.name);
        break;
      }
    }
  }
  return owners;
}

/** 各政权最终面并集的内洞面积（不含微孔）：>0 即说明政权之间还留着未占领的空隙。 */
function unionHoleAreas(periodId: string, year: number, month = 6): number[] {
  const specs = buildPolitySpecs(getChroniclePeriod(periodId), toMonthIndex(year, month));
  const polygons = specs.flatMap((spec) =>
    spec.polygons.map((shape) => [
      shape.outer.map(([lat, lng]) => [lng, lat] as [number, number]),
      ...shape.holes.map((ring) => ring.map(([lat, lng]) => [lng, lat] as [number, number])),
    ]),
  );
  if (polygons.length === 0) return [];
  return unionPolygons(polygons)
    .flatMap((polygon) => polygon.slice(1))
    .map((ring) => ringArea(ring))
    .filter((area) => area >= 0.01);
}

describe("跨界政权与分阶段收复", () => {
  it("战国七雄与主要诸侯按接壤整块绘制", () => {
    const specs = buildPolitySpecs(getChroniclePeriod("zhanguo"), toMonthIndex(-350, 6));
    for (const name of ["秦国", "齐国", "楚国", "燕国", "赵国", "魏国", "韩国"]) {
      const spec = specs.find((entry) => entry.name === name);
      expect(spec, name).toBeTruthy();
      expect(spec?.polygons.length, `${name} 应为连续整块`).toBe(1);
    }
  }, 180_000);

  it("契丹、薛延陀、后突厥与回鹘在草原依次登场", () => {
    expect(namesAt("sui", 600)).toEqual(
      expect.arrayContaining(["东突厥", "吐谷浑", "高句丽", "流求"]),
    );
    expect(namesAt("sui", 600)).toContain("西突厥");
    expect(namesAt("tang", 618)).toContain("契丹·库莫奚");
    expect(namesAt("tang", 640)).toContain("薛延陀");
    expect(namesAt("tang", 630)).toContain("西突厥");
    expect(namesAt("tang", 660)).not.toContain("西突厥");
    expect(namesAt("tang", 700)).toContain("后突厥");
    expect(namesAt("tang", 800)).toContain("回纥（回鹘）");
    expect(namesAt("tang", 800)).not.toContain("后突厥");
  }, 180_000);

  it("蒙古高原在清以前由独立蒙古诸部占据，1691 年归清", () => {
    const ugt = [106.92, 47.92] as const;
    expect(ownersAt("ming", 1450, ugt)).toContain("鞑靼（北元·东蒙古）");
    expect(ownersAt("qing", 1660, ugt)).toEqual(["喀尔喀·漠南蒙古"]);
    expect(ownersAt("qing", 1700, ugt)).toContain("清朝");
  }, 180_000);

  it("北宋先有后蜀，965 年后才据巴蜀", () => {
    const chengdu = [104.07, 30.67] as const;
    expect(namesAt("beisong", 960)).toContain("后蜀");
    expect(ownersAt("beisong", 960, chengdu)).toEqual(["后蜀"]);
    expect(namesAt("beisong", 966)).not.toContain("后蜀");
    expect(ownersAt("beisong", 966, chengdu)).toContain("北宋");
  }, 180_000);

  it("明末后金先据建州，再取辽沈；清初南明尚据江南", () => {
    expect(namesAt("ming", 1616)).toContain("后金");
    expect(ownersAt("ming", 1616, [124.5, 41.7])).not.toContain("明朝");
    expect(ownersAt("qing", 1644, [121.47, 31.23])).toContain("南明");
    expect(ownersAt("qing", 1646, [121.47, 31.23])).toContain("清朝");
    expect(namesAt("qing", 1670)).toContain("东宁（郑氏台湾）");
  }, 180_000);

  it("清末外东北与台湾先后割让，领土收缩到近代范围", () => {
    const vladivostok = [131.89, 43.12] as const;
    expect(ownersAt("qing", 1850, vladivostok)).toContain("清朝");
    expect(ownersAt("qing", 1870, vladivostok)).not.toContain("清朝");
    const taipei = [121.56, 25.03] as const;
    expect(ownersAt("qing", 1880, taipei)).toContain("清朝");
    expect(ownersAt("qing", 1900, taipei)).not.toContain("清朝");
  }, 180_000);

  it("秦并六国后沿真实海岸渐次收复河南地与岭南，与匈奴、百越无缝接壤", () => {
    const xianyang = [108.72, 34.37] as const;
    const linzi = [118.35, 36.82] as const;
    const shouchun = [116.79, 32.58] as const;
    const ordos = [109.5, 38.4] as const;
    const panyu = [113.26, 23.13] as const;
    const hainan = [110.1, 19.2] as const;

    // 前 221：六国故地尽入秦，河南地尚属匈奴，岭南尚属百越（含海南）。
    expect(ownersAt("qin", -221, xianyang)).toEqual(["秦朝"]);
    expect(ownersAt("qin", -221, linzi)).toEqual(["秦朝"]);
    expect(ownersAt("qin", -221, shouchun)).toEqual(["秦朝"]);
    expect(ownersAt("qin", -221, ordos)).toEqual(["匈奴"]);
    expect(ownersAt("qin", -221, panyu)).toEqual(["百越"]);
    expect(ownersAt("qin", -221, hainan)).toEqual(["百越"]);

    // 前 215：蒙恬收河南地；前 214：平岭南，百越纳入郡县，海南归秦。
    expect(ownersAt("qin", -215, ordos)).toEqual(["秦朝"]);
    expect(ownersAt("qin", -215, panyu)).toEqual(["百越"]);
    expect(namesAt("qin", -214)).not.toContain("百越");
    expect(ownersAt("qin", -214, panyu)).toEqual(["秦朝"]);
    expect(ownersAt("qin", -214, hainan)).toEqual(["秦朝"]);

    for (const year of [-221, -215, -214]) {
      expect(unionHoleAreas("qin", year), `qin@${year}`).toEqual([]);
    }
  }, 180_000);

  it("相邻政权彼此接壤，并集内不留未占领的空隙", () => {
    for (const [periodId, year] of [
      ["zhanguo", -346],
      ["qin", -240],
      ["xi-han", -120],
      ["xi-jin", 291],
      ["tang", 763],
      ["wudai-shiguo", 947],
      ["beisong", 1044],
      ["nansong-jin", 1161],
      ["ming", 1476],
    ] as const) {
      expect(unionHoleAreas(periodId, year), `${periodId}@${year}`).toEqual([]);
    }
  }, 180_000);
});
