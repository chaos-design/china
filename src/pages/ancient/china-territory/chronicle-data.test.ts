import { describe, expect, it } from "vitest";

import { toMonthIndex } from "./chronicle-time";
import { CHRONICLE_ERAS, CHRONICLE_PERIODS, getChroniclePeriod, periodsOfEra } from "./registry";
import { pointInPolygon } from "./territory-geometry";
import { buildPolitySpecs, divisionsAt } from "./territory-overlays";
import { ERA_LABELS } from "./types";

/**
 * 编年数据不变量：20 期、唯一 id、编年有序；每期每个政权的多边形必须是
 * 单一闭合环（≥3 顶点、首尾重合、不自检出的重复段）；所有坐标落在东亚
 * 合理范围内；每期与每场战争必须携带出处。
 */

const LON_MIN = 72;
const LON_MAX = 145;
const LAT_MIN = 10;
const LAT_MAX = 58;

function isLngLatInBounds(ll: readonly [number, number]): boolean {
  return ll[0] >= LON_MIN && ll[0] <= LON_MAX && ll[1] >= LAT_MIN && ll[1] <= LAT_MAX;
}

/** 线段相交检测（不含共享端点的相邻边）。用于捕获「双环/自粘贴」式自相交。 */
function segmentsIntersect(
  a1: readonly [number, number],
  a2: readonly [number, number],
  b1: readonly [number, number],
  b2: readonly [number, number],
): boolean {
  const d1 = crossProduct(a1, a2, b1);
  const d2 = crossProduct(a1, a2, b2);
  const d3 = crossProduct(b1, b2, a1);
  const d4 = crossProduct(b1, b2, a2);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return false;
}

function crossProduct(
  o: readonly [number, number],
  a: readonly [number, number],
  b: readonly [number, number],
): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function findSelfIntersection(ring: readonly (readonly [number, number])[]): string | null {
  const n = ring.length;
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = i + 2; j < n - 1; j += 1) {
      // 跳过相邻边与闭合边共享端点的情况
      if (i === 0 && j === n - 2) continue;
      if (segmentsIntersect(ring[i], ring[i + 1], ring[j], ring[j + 1])) {
        return `边 ${i}(${ring[i].join(",")}) 与边 ${j}(${ring[j].join(",")}) 相交`;
      }
    }
  }
  return null;
}

function forEachPoint(
  period: (typeof CHRONICLE_PERIODS)[number],
  visit: (ll: readonly [number, number], where: string) => void,
) {
  for (const polity of period.polities) {
    for (const [index, ll] of polity.territory.entries()) {
      visit(ll, `${polity.id}.territory[${index}]`);
    }
    for (const [index, ll] of (polity.looseTerritory ?? []).entries()) {
      visit(ll, `${polity.id}.looseTerritory[${index}]`);
    }
    for (const zone of polity.looseZones ?? []) {
      for (const [index, ll] of zone.ring.entries()) {
        visit(ll, `${polity.id}.looseZones(${zone.id}).ring[${index}]`);
      }
    }
    for (const stage of polity.territoryStages ?? []) {
      for (const [index, ll] of stage.ring.entries()) {
        visit(ll, `${polity.id}.territoryStages(${stage.id}).ring[${index}]`);
      }
    }
    for (const region of polity.territoryRegions ?? []) {
      for (const [index, ll] of (region.ring ?? []).entries()) {
        visit(ll, `${polity.id}.territoryRegions(${region.id}).ring[${index}]`);
      }
    }
    for (const island of polity.islands ?? []) {
      for (const [index, ll] of island.ring.entries()) {
        visit(ll, `${polity.id}.islands(${island.name}).ring[${index}]`);
      }
    }
    for (const capital of polity.capitals) {
      visit(capital.ll, `${polity.id}.capital(${capital.name})`);
    }
  }
  for (const patch of period.territoryPatches ?? []) {
    for (const [index, ll] of patch.ring.entries()) {
      visit(ll, `territoryPatches(${patch.id}).ring[${index}]`);
    }
    for (const [index, stage] of (patch.stages ?? []).entries()) {
      for (const [pointIndex, ll] of stage.ring.entries()) {
        visit(ll, `territoryPatches(${patch.id}).stages[${index}].ring[${pointIndex}]`);
      }
    }
  }
  for (const region of period.coreRegions) {
    visit(region.ll, `coreRegion(${region.name})`);
    for (const [index, ll] of (region.polygon ?? []).entries()) {
      visit(ll, `coreRegion(${region.name}).polygon[${index}]`);
    }
  }
  for (const division of period.divisions) {
    visit(division.seat, `division(${division.name})`);
  }
  for (const defense of period.defenses) {
    for (const [index, ll] of (defense.points ?? []).entries()) {
      visit(ll, `defense(${defense.name}).points[${index}]`);
    }
    if (defense.ll) visit(defense.ll, `defense(${defense.name})`);
  }
  for (const war of period.wars) {
    visit(war.center, `war(${war.name}).center`);
    for (const [index, op] of (war.ops ?? []).entries()) {
      for (const [pointIndex, ll] of (op.points ?? []).entries()) {
        visit(ll, `war(${war.name}).ops[${index}].points[${pointIndex}]`);
      }
      if (op.ll) visit(op.ll, `war(${war.name}).ops[${index}](${op.name})`);
    }
  }
}

describe("chronicle data invariants", () => {
  it("exactly 20 periods ordered chronologically by startYear", () => {
    expect(CHRONICLE_PERIODS).toHaveLength(20);
    const starts = CHRONICLE_PERIODS.map((period) => period.startYear);
    for (let i = 1; i < starts.length; i += 1) {
      expect(starts[i]).toBeGreaterThan(starts[i - 1]);
    }
    // 起点为夏（约 BC 2070），终点为清（至 1912 宣统退位）
    expect(CHRONICLE_PERIODS[0].id).toBe("xia");
    expect(CHRONICLE_PERIODS[19].id).toBe("qing");
    expect(CHRONICLE_PERIODS[19].endYear).toBe(1912);
  });

  it("period ids are unique and era grouping is consistent", () => {
    const ids = CHRONICLE_PERIODS.map((period) => period.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(CHRONICLE_ERAS)).toEqual(
      new Set(["pre-qin", "qin-han", "wei-jin", "sui-tang", "song-yuan", "ming-qing"]),
    );
    for (const era of CHRONICLE_ERAS) {
      const eraPeriods = periodsOfEra(era);
      expect(eraPeriods.length).toBeGreaterThan(0);
      for (const period of eraPeriods) {
        expect(period.era).toBe(era);
      }
    }
    // 每组按编年有序
    for (const era of CHRONICLE_ERAS) {
      const starts = periodsOfEra(era).map((period) => period.startYear);
      for (let i = 1; i < starts.length; i += 1) {
        expect(starts[i]).toBeGreaterThan(starts[i - 1]);
      }
    }
  });

  it("every period carries era label coverage, summary, sources and a focus", () => {
    for (const period of CHRONICLE_PERIODS) {
      expect(ERA_LABELS[period.era]).toBeTruthy();
      expect(period.summary.length).toBeGreaterThan(30);
      expect(period.sources.length).toBeGreaterThan(0);
      expect(period.yearLabel).toMatch(/前|—/);
      expect(period.focus.zoom).toBeGreaterThanOrEqual(3);
      expect(period.focus.zoom).toBeLessThanOrEqual(8);
      expect(isLngLatInBounds(period.focus.center)).toBe(true);
    }
  });

  it("territory polygons are simple closed rings within bounds", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      for (const polity of period.polities) {
        const tag = `${period.id}/${polity.id}`;
        expect(polity.name.length).toBeGreaterThan(0);
        expect(polity.color).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(polity.territory.length).toBeGreaterThanOrEqual(3);
        const first = polity.territory[0];
        const last = polity.territory[polity.territory.length - 1];
        expect(last[0]).toBe(first[0]);
        expect(last[1]).toBe(first[1]);
        // 无重复顶点段（防双环/自粘贴）；闭合点是首点重合，先去掉再查
        const key = (ll: readonly [number, number]) => `${ll[0]},${ll[1]}`;
        const keys = polity.territory.slice(0, -1).map(key);
        if (new Set(keys).size !== keys.length) {
          const seen = new Set<string>();
          for (const k of keys) {
            if (seen.has(k)) offenders.push(`${tag}: 重复顶点 ${k}`);
            seen.add(k);
          }
        }
        const crossing = findSelfIntersection(polity.territory);
        if (crossing) offenders.push(`${tag}: 自相交 ${crossing}`);
        for (const ll of polity.territory) {
          if (!isLngLatInBounds(ll)) offenders.push(`${tag}: 越界 ${ll.join(",")}`);
        }
        // 每个都城必须在主疆域环的包围盒内（粗粒度一致性）
        const xs = polity.territory.map((ll) => ll[0]);
        const ys = polity.territory.map((ll) => ll[1]);
        const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
        for (const capital of polity.capitals) {
          expect(capital.name.length).toBeGreaterThan(0);
          expect(isLngLatInBounds(capital.ll)).toBe(true);
          if (
            capital.ll[0] < bbox[0] - 0.5 ||
            capital.ll[0] > bbox[2] + 0.5 ||
            capital.ll[1] < bbox[1] - 0.5 ||
            capital.ll[1] > bbox[3] + 0.5
          ) {
            offenders.push(`${tag}: 都城 ${capital.name} ${capital.ll.join(",")} 超出疆域包围盒`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("every coordinate on the map stays within East Asia bounds", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      forEachPoint(period, (ll, where) => {
        if (!isLngLatInBounds(ll)) offenders.push(`${period.id}/${where} = ${ll.join(",")}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  /** 射线法点在闭合环内判定（[lng,lat]）。 */
  function insideRing(
    pt: readonly [number, number],
    ring: ReadonlyArray<readonly [number, number]>,
  ): boolean {
    const [x, y] = pt;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  it("qing peak ring holds the pre-1858 Amur/Coast claims but excludes Korea, Japan and the Kazakh steppe", () => {
    const qing = CHRONICLE_PERIODS.find((period) => period.id === "qing")!;
    const ring = qing.polities.find((polity) => polity.id === "qing-empire")!.territory!;
    // 1858/1860 割让前属清的外东北与沿海（真实数据：《尼布楚条约》1689—瑷珲1858—北京1860）。
    expect(insideRing([135.1, 48.5], ring)).toBe(true); // 阿穆尔（黑龙江）流域
    expect(insideRing([131.9, 43.1], ring)).toBe(true); // 日本海沿岸
    expect(insideRing([141.5, 50.0], ring)).toBe(true); // 库页岛西缘（名义版图）
    expect(insideRing([81.3, 43.9], ring)).toBe(true); // 伊犁
    expect(insideRing([87.6, 43.8], ring)).toBe(true); // 乌鲁木齐
    expect(insideRing([75.99, 39.47], ring)).toBe(true); // 喀什
    expect(insideRing([91.1, 29.65], ring)).toBe(true); // 拉萨
    expect(insideRing([97.17, 31.14], ring)).toBe(true); // 昌都
    // 朝鲜是藩属而非清朝实控疆域；日本列岛与斋桑泊以西草原同样不在环内。
    expect(insideRing([127.0, 39.0], ring)).toBe(false); // 平壤
    expect(insideRing([139.8, 41.0], ring)).toBe(false); // 本州
    expect(insideRing([76.0, 48.0], ring)).toBe(false); // 巴尔喀什湖以西
  });

  const ringOf = (periodId: string, polityId: string) =>
    CHRONICLE_PERIODS.find((period) => period.id === periodId)!.polities.find(
      (polity) => polity.id === polityId,
    )!.territory!;

  it("tang ring keeps the Hexi corridor connected to the Western Regions and stops at Silla", () => {
    const ring = ringOf("tang", "tang-empire");
    for (const [name, ll] of [
      ["凉州", [102.64, 37.93]],
      ["张掖", [100.45, 38.93]],
      ["酒泉", [98.49, 39.73]],
      ["敦煌", [94.66, 40.14]],
      ["玉门", [97.05, 40.29]],
      ["北庭", [87.6, 43.8]],
      ["疏勒", [75.99, 39.47]],
    ] as const) {
      expect(insideRing(ll, ring), `${name} 应在唐河西—西域之内`).toBe(true);
    }
    expect(insideRing([126.98, 37.57], ring)).toBe(false); // 新罗汉城
  });

  it("sui ring reaches Qiemo and Jiaozhou but not the Western Regions", () => {
    const ring = ringOf("sui", "sui-empire");
    expect(insideRing([85.53, 38.13], ring)).toBe(true); // 且末
    expect(insideRing([94.66, 40.14], ring)).toBe(true); // 敦煌
    expect(insideRing([105.85, 21.03], ring)).toBe(true); // 交州
    expect(insideRing([87.6, 43.8], ring)).toBe(false); // 北庭（隋未及）
  });

  it("xixia ring covers the four Hexi prefectures in both snapshots", () => {
    for (const ring of [ringOf("beisong", "xixia"), ringOf("nansong-jin", "xixia-1206")]) {
      for (const ll of [
        [94.66, 40.14],
        [95.77, 40.52],
        [100.45, 38.93],
        [102.64, 37.93],
        [106.27, 38.47],
      ] as const) {
        expect(insideRing(ll, ring)).toBe(true);
      }
    }
  });

  it("北宋 southeast coast includes the prefectures Song actually held", () => {
    // 海岸示意点曾画在离岸数公里处，宁波、台州、福州、泉州等被漏出版图。
    const song = buildPolitySpecs(getChroniclePeriod("beisong"), toMonthIndex(1105, 1))[0];
    const contains = (ll: readonly [number, number]) =>
      song.polygons.some((poly) =>
        pointInPolygon(ll, [poly.outer.map(([lat, lng]) => [lng, lat] as [number, number])]),
      );
    for (const [name, ll] of [
      ["扬州", [119.42, 32.39]],
      ["上海", [121.47, 31.23]],
      ["宁波", [121.55, 29.87]],
      ["台州", [121.42, 28.66]],
      ["温州", [120.7, 28.0]],
      ["福州", [119.3, 26.08]],
      ["泉州", [118.58, 24.91]],
    ] as const) {
      expect(contains(ll), `${name} 应在北宋实控疆域内`).toBe(true);
    }
  }, 60_000); // buildPolitySpecs 走陆地掩模求交 + 圆滑，重载 / 开 coverage 时易超默认 20s，给足余量

  it("金 appears in the beisong period from 1115 and takes over Liao and Song", () => {
    const period = getChroniclePeriod("beisong");
    // 建国前无金；联金灭辽（1123—1125）与靖康之变（1126—1127）期间金在图上。
    expect(buildPolitySpecs(period, toMonthIndex(1105, 1)).map((s) => s.name)).not.toContain("金");
    const forYear = (year: number) => buildPolitySpecs(period, toMonthIndex(year, 6));
    expect(forYear(1123).map((s) => s.name)).toContain("金");
    expect(forYear(1123).map((s) => s.name)).toContain("辽");
    // 1125 灭辽、1127 灭北宋后，二者疆域归于金
    expect(forYear(1126).map((s) => s.name)).not.toContain("辽");
    expect(forYear(1128).map((s) => s.name)).toEqual([
      "金",
      "西夏",
      "大理",
      "西州回鹘（高昌）",
      "喀喇汗国",
      "吐蕃诸部",
      "交趾（大瞿越）",
      "高丽",
      "流求",
    ]);
  }, 180_000); // 单用例内连跑 5 次 buildPolitySpecs，coverage 插桩后易超默认 60s

  it("yuan ring includes the Xuanzheng Yuan Tibetan plateau west of Chengdu", () => {
    const ring = ringOf("yuan", "yuan-empire");
    for (const ll of [
      [91.1, 29.65], // 拉萨
      [88.0, 28.9], // 宣政院辖地治所
      [94.0, 30.0],
      [82.0, 31.5],
    ] as const) {
      expect(insideRing(ll, ring), `宣政院辖地 ${ll} 应在元朝疆域内`).toBe(true);
    }
  });

  it("menggu 1206 ring spans the Mongolian plateau without taking Yanjing yet", () => {
    const ring = ringOf("nansong-jin", "menggu-1206");
    for (const ll of [
      [102.8, 47.2],
      [88.0, 47.0],
      [118.0, 47.0],
      [110.0, 48.0],
    ] as const) {
      expect(insideRing(ll, ring)).toBe(true);
    }
    expect(insideRing([116.4, 39.9], ring)).toBe(false); // 燕京 1215 才取
  });

  it("rouran ring covers the steppe from the Altai to the Khingan", () => {
    const ring = ringOf("nanbeichao", "rouran");
    for (const ll of [
      [102.8, 47.2],
      [110.0, 49.0],
      [95.0, 46.0],
      [118.0, 45.0],
    ] as const) {
      expect(insideRing(ll, ring)).toBe(true);
    }
  });

  it("wars carry sides, dates, outcome and sources; ops are well formed", () => {
    for (const period of CHRONICLE_PERIODS) {
      expect(period.wars.length).toBeGreaterThanOrEqual(1);
      const warIds = period.wars.map((war) => war.id);
      expect(new Set(warIds).size).toBe(warIds.length);
      for (const war of period.wars) {
        expect(war.name.length).toBeGreaterThan(1);
        expect(war.sideA.length).toBeGreaterThan(0);
        expect(war.sideB.length).toBeGreaterThan(0);
        expect(war.year).not.toBe("");
        expect(war.brief.length).toBeGreaterThan(8);
        expect(war.detail.length).toBeGreaterThan(20);
        expect(war.outcome.length).toBeGreaterThan(0);
        expect(war.scale?.length ?? 0).toBeGreaterThan(3);
        expect(war.losses?.length ?? 0).toBeGreaterThan(3);
        expect(war.sources.length).toBeGreaterThan(0);
        expect(isLngLatInBounds(war.center)).toBe(true);
        for (const op of war.ops ?? []) {
          expect([1, 2]).toContain(op.side);
          expect(op.name.length).toBeGreaterThan(0);
          if (op.kind === "arrow" || op.kind === "encircle") {
            expect(op.points?.length).toBeGreaterThanOrEqual(2);
          } else {
            expect(op.ll).toBeTruthy();
          }
        }
      }
    }
  });

  it("divisions and defenses are populated with notes", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      expect(period.divisions.length).toBeGreaterThanOrEqual(3);
      for (const division of period.divisions) {
        expect(division.name.length).toBeGreaterThan(0);
        expect(division.kind.length).toBeGreaterThan(0);
        if (division.note.length <= 2)
          offenders.push(`${period.id}/division(${division.name}): 注释过短`);
        if (!isLngLatInBounds(division.seat))
          offenders.push(`${period.id}/division(${division.name}): 越界`);
      }
      for (const defense of period.defenses) {
        expect(defense.name.length).toBeGreaterThan(0);
        expect(defense.kind.length).toBeGreaterThan(0);
        if (defense.note.length <= 4)
          offenders.push(`${period.id}/defense(${defense.name}): 注释过短`);
        if (defense.points) expect(defense.points.length).toBeGreaterThanOrEqual(2);
        else expect(defense.ll).toBeTruthy();
      }
    }
    expect(offenders).toEqual([]);
    // 重点期锁数量：秦 36 郡采样≥16、明两京十三司+羁縻≥18、清十八省+将军辖区≥25
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin");
    expect(qin?.divisions.length).toBeGreaterThanOrEqual(16);
    const ming = CHRONICLE_PERIODS.find((period) => period.id === "ming");
    expect(ming?.divisions.length).toBeGreaterThanOrEqual(18);
    const qing = CHRONICLE_PERIODS.find((period) => period.id === "qing");
    expect(qing?.divisions.length).toBeGreaterThanOrEqual(25);
    expect(
      qing?.divisions.filter((division) => division.kind === "将军辖区").length,
    ).toBeGreaterThanOrEqual(5);
  });

  it("islands and sea areas are attached to real polities with closed rings", () => {
    let total = 0;
    for (const period of CHRONICLE_PERIODS) {
      for (const polity of period.polities) {
        for (const region of polity.islands ?? []) {
          total += 1;
          expect(["island", "sea"]).toContain(region.kind);
          expect(region.name.length).toBeGreaterThan(0);
          expect(region.ring.length).toBeGreaterThanOrEqual(3);
          expect(region.ring[0]).toEqual(region.ring[region.ring.length - 1]);
          for (const ll of region.ring) expect(isLngLatInBounds(ll)).toBe(true);
        }
      }
    }
    expect(total).toBeGreaterThanOrEqual(20);
    const qing = CHRONICLE_PERIODS.find((period) => period.id === "qing")!;
    const names = qing.polities.flatMap((polity) => (polity.islands ?? []).map((r) => r.name));
    expect(names).toContain("海南岛");
    expect(names).toContain("台湾岛");
    expect(names.some((name) => name.includes("南海"))).toBe(true);
  });

  it("dated administrative divisions appear only after their setup year", () => {
    const ming = CHRONICLE_PERIODS.find((period) => period.id === "ming")!;
    const before = toMonthIndex(1380, 1);
    const after = toMonthIndex(1420, 1);
    expect(ming.divisions.some((division) => division.name === "北直隶")).toBe(true);
    expect(divisionsAt(ming, before).some((division) => division.name === "北直隶")).toBe(false);
    expect(divisionsAt(ming, after).some((division) => division.name === "北直隶")).toBe(true);
    for (const division of ming.divisions) {
      if (division.untilYear != null) {
        expect(division.untilYear).toBeGreaterThanOrEqual(division.sinceYear ?? ming.startYear);
      }
    }
  });

  it("war-driven territory patches are closed, dated and linked to real actors", () => {
    const allWarIds = new Set(
      CHRONICLE_PERIODS.flatMap((period) => period.wars.map((war) => war.id)),
    );
    let total = 0;
    for (const period of CHRONICLE_PERIODS) {
      const ids = new Set(period.polities.map((polity) => polity.id));
      for (const patch of period.territoryPatches ?? []) {
        total += 1;
        expect(ids.has(patch.fromPolityId), `${period.id}: 未知 orig ${patch.fromPolityId}`).toBe(
          true,
        );
        if (patch.toPolityId) {
          expect(ids.has(patch.toPolityId), `${period.id}: 未知接收方 ${patch.toPolityId}`).toBe(
            true,
          );
        }
        expect(patch.ring.length).toBeGreaterThanOrEqual(3);
        expect(patch.ring[0]).toEqual(patch.ring[patch.ring.length - 1]);
        for (const ll of patch.ring) expect(isLngLatInBounds(ll)).toBe(true);
        if (patch.warId) expect(allWarIds.has(patch.warId)).toBe(true);
        expect(patch.note.length).toBeGreaterThan(3);
      }
    }
    expect(total).toBeGreaterThanOrEqual(6);
  });

  it("division and defense samples carry reference places and sourced notes", () => {
    for (const period of CHRONICLE_PERIODS) {
      expect(period.divisions.length).toBeGreaterThanOrEqual(5);
      const names = new Set<string>();
      for (const division of period.divisions) {
        expect(names.has(division.name), `${period.id}: 政区重复 ${division.name}`).toBe(false);
        names.add(division.name);
        expect(division.kind.length).toBeGreaterThan(0);
        expect(division.note.length).toBeGreaterThan(2);
        expect(isLngLatInBounds(division.seat)).toBe(true);
        if (division.modern != null) expect(division.modern.length).toBeGreaterThan(2);
      }
      expect(period.defenses.length).toBeGreaterThanOrEqual(1);
      const ids = new Set<string>();
      for (const defense of period.defenses) {
        expect(ids.has(defense.id), `${period.id}: 防御要素重复 ${defense.id}`).toBe(false);
        ids.add(defense.id);
        expect(defense.kind.length).toBeGreaterThan(0);
        expect(defense.note.length).toBeGreaterThan(4);
        if (defense.points) {
          expect(defense.points.length).toBeGreaterThanOrEqual(2);
          for (const ll of defense.points) expect(isLngLatInBounds(ll)).toBe(true);
        } else if (defense.ll) {
          expect(isLngLatInBounds(defense.ll)).toBe(true);
        } else {
          throw new Error(`${period.id}/${defense.id}: 缺少几何`);
        }
      }
    }
  });

  it("split-era periods present multiple polities", () => {
    const expectations: Record<string, number> = {
      chunqiu: 19,
      zhanguo: 20,
      sanguo: 10,
      "dongjin-shiliuguo": 28,
      nanbeichao: 23,
      "wudai-shiguo": 30,
      beisong: 21,
      "nansong-jin": 11,
      ming: 17,
    };
    for (const [id, count] of Object.entries(expectations)) {
      const period = CHRONICLE_PERIODS.find((entry) => entry.id === id);
      expect(period?.polities.length).toBe(count);
    }
  });

  it("control and city changes reference real polities, cities and ordered dates", () => {
    for (const period of CHRONICLE_PERIODS) {
      const ids = new Set(period.polities.map((polity) => polity.id));
      const cityNames = new Set(
        period.polities.flatMap((polity) => [
          ...polity.capitals.map((capital) => capital.name),
          ...(polity.cities ?? []).map((city) => city.name),
        ]),
      );
      let lastMonth = -Infinity;
      for (const change of period.control ?? []) {
        expect(ids.has(change.absorbed), `${period.id}: 未知被吞并政权 ${change.absorbed}`).toBe(
          true,
        );
        if (change.by) {
          expect(ids.has(change.by), `${period.id}: 未知接管方 ${change.by}`).toBe(true);
        }
        expect(change.note.length).toBeGreaterThan(3);
        expect(change.month ?? 1).toBeGreaterThanOrEqual(1);
        expect(change.month ?? 1).toBeLessThanOrEqual(12);
        const month = toMonthIndex(change.year, change.month ?? 1);
        expect(month).toBeGreaterThanOrEqual(lastMonth);
        lastMonth = month;
      }
      for (const change of period.cityChanges ?? []) {
        expect(cityNames.has(change.city), `${period.id}: 未知城市 ${change.city}`).toBe(true);
        if (change.by) expect(ids.has(change.by)).toBe(true);
        expect(change.note.length).toBeGreaterThan(3);
      }
      for (const zone of period.controlZones ?? []) {
        expect(ids.has(zone.polityId)).toBe(true);
        expect(zone.ring.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("territory stages and zone ranges are chronological within their period", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      for (const polity of period.polities) {
        const stages = polity.territoryStages ?? [];
        for (let i = 1; i < stages.length; i += 1) {
          const prev = toMonthIndex(stages[i - 1].sinceYear, stages[i - 1].sinceMonth ?? 1);
          const next = toMonthIndex(stages[i].sinceYear, stages[i].sinceMonth ?? 1);
          if (next < prev)
            offenders.push(`${period.id}/${polity.id}: 阶段 ${stages[i].id} 早于前一阶段`);
        }
        for (const stage of stages) {
          if (stage.sinceYear < period.startYear || stage.sinceYear > period.endYear) {
            offenders.push(`${period.id}/${polity.id}: 阶段 ${stage.id} 越出本期`);
          }
          // 阶段结束年若填写，必须晚于起年
          if (stage.untilYear != null && stage.untilYear < stage.sinceYear) {
            offenders.push(`${period.id}/${polity.id}: 阶段 ${stage.id} 止年早于起年`);
          }
        }
      }
      for (const zone of period.controlZones ?? []) {
        const stages = zone.ringStages ?? [];
        for (let i = 1; i < stages.length; i += 1) {
          if (
            toMonthIndex(stages[i].year, stages[i].month ?? 1) <
            toMonthIndex(stages[i - 1].year, stages[i - 1].month ?? 1)
          ) {
            offenders.push(`${period.id}/${zone.id}: 地盘阶段未按时间升序`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("every period carries annals and figures with sourced, ordered records", () => {
    for (const period of CHRONICLE_PERIODS) {
      const annals = period.annals ?? [];
      expect(annals.length).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < annals.length; i += 1) {
        expect(annals[i].year).toBeGreaterThanOrEqual(annals[i - 1].year);
      }
      for (const annal of annals) {
        expect(annal.text.length).toBeGreaterThan(5);
        expect(["capital", "war", "politics", "person", "territory"]).toContain(annal.kind);
        if (annal.month != null) {
          expect(annal.month).toBeGreaterThanOrEqual(1);
          expect(annal.month).toBeLessThanOrEqual(12);
        }
        if (annal.polityId) {
          expect(period.polities.some((polity) => polity.id === annal.polityId)).toBe(true);
        }
      }
      const figures = period.figures ?? [];
      expect(figures.length).toBeGreaterThanOrEqual(3);
      const names = new Set<string>();
      for (const figure of figures) {
        expect(names.has(figure.name), `${period.id}: 人物重复 ${figure.name}`).toBe(false);
        names.add(figure.name);
        expect(figure.role.length).toBeGreaterThan(0);
        expect(figure.life.length).toBeGreaterThan(5);
        expect(figure.fate.length).toBeGreaterThan(2);
        expect(["loyal", "treacherous", "notable"]).toContain(figure.stance);
        if (figure.birthYear != null && figure.deathYear != null) {
          expect(figure.deathYear).toBeGreaterThan(figure.birthYear);
        }
        if (figure.birthMonth != null) {
          expect(figure.birthMonth).toBeGreaterThanOrEqual(1);
          expect(figure.birthMonth).toBeLessThanOrEqual(12);
        }
        if (figure.deathMonth != null) {
          expect(figure.deathMonth).toBeGreaterThanOrEqual(1);
          expect(figure.deathMonth).toBeLessThanOrEqual(12);
        }
      }
      // 正统与乱政两端都要有选例（先秦等无「奸臣」概念者用 notable 兜底）
      expect(new Set(figures.map((figure) => figure.stance)).size).toBeGreaterThanOrEqual(2);
    }
    // 宋朝帝姬按史实列在南宋期
    expect(
      CHRONICLE_PERIODS.find((period) => period.id === "nansong-jin")?.figures?.some(
        (figure) => figure.role === "帝姬",
      ),
    ).toBe(true);
  });
});
