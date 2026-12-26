import { describe, expect, it } from "vitest";

import { capitalsOf, citiesOf, controlSignature, resolvePeriodAt } from "./chronicle-control";
import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { CHRONICLE_PERIODS } from "./registry";
import type { ChroniclePeriod } from "./types";

function makePeriod(): ChroniclePeriod {
  const polity = (id: string, x: number, name = id): ChroniclePeriod["polities"][number] => ({
    id,
    name,
    color: "#123456",
    note: `${name} note`,
    territory: [
      [x, 30],
      [x + 1, 30],
      [x + 1, 31],
      [x + 1, 31],
      [x, 30],
    ],
    capitals: [{ name: `${name}都`, ll: [x + 0.5, 30.5], kind: "main" }],
    cities: [{ name: `${name}城`, ll: [x + 0.6, 30.6] }],
    sources: ["s"],
  });
  return {
    id: "test",
    name: "测试",
    yearLabel: "100 — 200",
    startYear: 100,
    endYear: 200,
    era: "sui-tang",
    summary: "test",
    polities: [polity("a", 100), polity("b", 110), polity("c", 120)],
    coreRegions: [],
    divisions: [],
    defenses: [],
    wars: [],
    sources: ["s"],
    focus: { center: [110, 30], zoom: 4 },
    control: [
      { year: 120, month: 6, by: "b", absorbed: "a", note: "b 并 a" },
      { year: 150, month: 3, by: "c", absorbed: "b", note: "c 并 b" },
    ],
    cityChanges: [
      { year: 130, city: "c城", by: "a", note: "c城归 a" },
      { year: 160, city: "c城", by: "b", note: "c城归 b" },
    ],
  };
}

describe("chronicle control resolution", () => {
  it("keeps every polity separate before any change", () => {
    const resolved = resolvePeriodAt(makePeriod(), toMonthIndex(100, 1));
    expect(resolved.activePolities).toHaveLength(3);
    expect(resolved.controlHistory).toEqual([]);
    expect(resolved.cities).toHaveLength(6);
    expect(resolved.cities.every((city) => !city.changed)).toBe(true);
    expect(controlSignature(resolved)).toContain("a|");
  });

  it("transfers absorbed territory to the taker and never double-counts it", () => {
    const period = makePeriod();
    const afterA = resolvePeriodAt(period, toMonthIndex(120, 6));
    // 变更当月（delta 0 < 12 窗口）：a 留场作退场底图；窗口结束（121-06）后退出
    expect(afterA.activePolities.map((entry) => entry.polity.id)).toEqual(["a", "b", "c"]);
    expect(
      resolvePeriodAt(period, toMonthIndex(121, 6)).activePolities.map((entry) => entry.polity.id),
    ).toEqual(["b", "c"]);
    const b = afterA.polities.find((entry) => entry.polity.id === "b")!;
    expect(b.absorbedNames).toEqual(["a"]);
    expect(b.rings).toHaveLength(2);
    expect(b.rings[1].kind).toBe("absorbed");
    expect(b.rings[1].fromPolity?.id).toBe("a");
    expect(b.rings[1].sinceYear).toBe(120);
    // a 的都城随疆域一并转归 b
    expect(capitalsOf(afterA, "b").map((city) => city.name)).toContain("a都");
    expect(capitalsOf(afterA, "a")).toHaveLength(0);
  });

  it("grows absorbed rings over the 12 months after a change instead of jumping", () => {
    const period = makePeriod();
    // 变更当月（120-06，p=0）：被并环与接管方现状重合，环为种子环的重采样，带进度键
    const atChange = resolvePeriodAt(period, toMonthIndex(120, 6));
    const bAtChange = atChange.polities.find((entry) => entry.polity.id === "b")!;
    expect(bAtChange.rings[1].ringKey).toBe("absorbed:a:base:p0.00");
    expect(bAtChange.rings[1].ring).toHaveLength(49);
    // 窗口中部（120-12，p=0.50）：进度键逐月推进
    const midWindow = resolvePeriodAt(period, toMonthIndex(120, 12));
    const bMid = midWindow.polities.find((entry) => entry.polity.id === "b")!;
    expect(bMid.rings[1].ringKey).toBe("absorbed:a:base:p0.50");
    // 窗口结束（121-06 起，p=1）：恢复被并方原始全环，不再带进度键
    const afterWindow = resolvePeriodAt(period, toMonthIndex(121, 6));
    const bAfter = afterWindow.polities.find((entry) => entry.polity.id === "b")!;
    expect(bAfter.rings[1].ringKey).toBeUndefined();
    expect(bAfter.rings[1].ring).toEqual(period.polities.find((p) => p.id === "a")!.territory);
    // 窗口内签名逐月变化（驱动逐月重绘），窗口后稳定
    const sigAt = (month: number) => controlSignature(resolvePeriodAt(period, month));
    expect(sigAt(toMonthIndex(120, 7))).not.toBe(sigAt(toMonthIndex(120, 8)));
    expect(sigAt(toMonthIndex(121, 7))).toBe(sigAt(toMonthIndex(121, 8)));
  });

  it("keeps the absorbed target on the map as a receding underlay during the handover window", () => {
    const song = CHRONICLE_PERIODS.find((period) => period.id === "beisong")!;
    const activeIds = (year: number, month: number) =>
      resolvePeriodAt(song, toMonthIndex(year, month)).activePolities.map(
        (entry) => entry.polity.id,
      );
    // 变更前：辽在场。
    expect(activeIds(1124, 12)).toContain("liao-1105");
    // 12 个月窗口内：辽留场作退场底图——其全疆域仍绘制，金逐月生长的被并环
    // 由场景 claimed 机制从辽的填充里扣掉，色界逐月推移，图面不留空档。
    expect(activeIds(1125, 8)).toContain("liao-1105");
    // 窗口结束：辽退出图面，金的被并环已长满辽全境。
    expect(activeIds(1126, 3)).not.toContain("liao-1105");
  });

  it("chains successive annexations to the final owner", () => {
    const period = makePeriod();
    const resolved = resolvePeriodAt(period, toMonthIndex(150, 3));
    // b 在 150-03 变更当月留场作退场底图；a 的窗口早已结束，只剩最终控制方 c
    expect(resolved.activePolities.map((entry) => entry.polity.id)).toEqual(["b", "c"]);
    expect(
      resolvePeriodAt(period, toMonthIndex(151, 3)).activePolities.map((entry) => entry.polity.id),
    ).toEqual(["c"]);
    const c = resolved.polities.find((entry) => entry.polity.id === "c")!;
    expect(c.rings).toHaveLength(3);
    expect(c.absorbedNames).toEqual(["a", "b"]);
    // 原本属于 b 的都城与城，连同其吞并的 a 都归最终控制方 c
    expect(capitalsOf(resolved, "c").map((city) => city.name)).toEqual(["a都", "b都", "c都"]);
    expect(resolved.cities.find((city) => city.name === "b都")?.polity?.id).toBe("c");
    expect(citiesOf(resolved, "c").map((city) => city.name)).toEqual(["a城", "b城", "c城"]);
  });

  it("follows city changes through later annexations", () => {
    const period = makePeriod();
    const resolved = resolvePeriodAt(period, toMonthIndex(160, 1));
    const city = resolved.cities.find((entry) => entry.name === "c城")!;
    expect(city.polity?.id).toBe("c");
    expect(city.originPolity.id).toBe("c");
    // 城经 a → b 易主，但 b 最终被 c 吞并，城又回到原主 c 名下，不再标「易主」
    expect(city.changed).toBe(false);
    expect(city.change?.year).toBe(160);
    expect(resolved.cityHistory[0].year).toBe(160);
    // 最近 12 个月窗口内的控制变更
    const recent = resolvePeriodAt(period, toMonthIndex(151, 1));
    expect(recent.recentChanges.map((change) => change.year)).toEqual([150]);
  });

  it("handles unclaimed annexation and local control zones", () => {
    const period = makePeriod();
    period.control = [{ year: 120, by: null, absorbed: "a", note: "a 退出图面" }];
    period.controlZones = [
      {
        id: "z",
        name: "飞地",
        ring: [
          [105, 30],
          [106, 30],
          [106, 31],
          [105, 30],
        ],
        polityId: "a",
        note: "zone",
        changes: [{ year: 130, by: "b", note: "转归 b" }],
      },
    ];
    const before = resolvePeriodAt(period, toMonthIndex(119, 12));
    expect(before.activePolities).toHaveLength(3);
    expect(before.zones[0].polity?.id).toBe("a");
    // 无人接管（by: null）不享受退场底图留场：变更当月 a 即退出图面
    expect(
      resolvePeriodAt(period, toMonthIndex(120, 6)).activePolities.map((entry) => entry.polity.id),
    ).toEqual(["b", "c"]);
    const after = resolvePeriodAt(period, toMonthIndex(130, 1));
    expect(after.activePolities.map((entry) => entry.polity.id)).toEqual(["b", "c"]);
    expect(after.zones[0].polity?.id).toBe("b");
    expect(after.polities.find((entry) => entry.polity.id === "a")?.absorbedBy).toBeNull();
  });

  it("applies war-driven territory gains and losses at their months", () => {
    const period: ChroniclePeriod = {
      ...makePeriod(),
      territoryPatches: [
        {
          id: "gain",
          year: 120,
          month: 6,
          fromPolityId: "c",
          toPolityId: "b",
          fromName: "外部",
          ring: [
            [100, 30],
            [101, 30],
            [101, 31],
            [100, 30],
          ],
          warId: "w1",
          note: "夺得一块地",
        },
        {
          id: "lose",
          year: 130,
          month: 3,
          fromPolityId: "b",
          toPolityId: null,
          fromName: "敌国",
          ring: [
            [102, 30],
            [103, 30],
            [103, 31],
            [102, 30],
          ],
          note: "割让一块地",
        },
      ],
    };
    const before = resolvePeriodAt(period, toMonthIndex(120, 5));
    expect(
      before.polities
        .find((entry) => entry.polity.id === "b")
        ?.rings.some((r) => r.kind === "gain"),
    ).toBe(false);
    const gained = resolvePeriodAt(period, toMonthIndex(120, 6));
    const b = gained.polities.find((entry) => entry.polity.id === "b")!;
    expect(b.rings.some((ring) => ring.kind === "gain" && ring.warId === "w1")).toBe(true);
    const lost = resolvePeriodAt(period, toMonthIndex(130, 3));
    expect(
      lost.polities
        .find((entry) => entry.polity.id === "b")
        ?.rings.some((ring) => ring.kind === "loss"),
    ).toBe(true);
  });

  it("evolves territory rings by stage and rolls uprising zones from rise to suppression", () => {
    const tang = CHRONICLE_PERIODS.find((period) => period.id === "tang")!;
    const early = resolvePeriodAt(tang, toMonthIndex(755, 12));
    const peak = resolvePeriodAt(tang, toMonthIndex(756, 6));
    const after = resolvePeriodAt(tang, toMonthIndex(764, 1));
    const zone = (resolved: typeof early) =>
      resolved.zones.find((z) => z.zone.id === "anshi-realm");
    // 叛军地盘随战事扩大：从河北到两京之间。
    expect(zone(early)?.ring).toBeDefined();
    expect(zone(peak)?.ring).toBeDefined();
    expect(zone(peak)?.stageNote).toMatch(/河北|河南/);
    // 区域时间线：叛军同时保有多块地盘，而不是一整块大环。
    expect(zone(peak)?.rings.length).toBeGreaterThan(1);
    // 平叛后地盘退出图面。
    expect(zone(after)).toBeUndefined();
    // 朝代主疆域本身也随阶段演变（西汉河西 → 西域都护）。
    const han = CHRONICLE_PERIODS.find((period) => period.id === "xi-han")!;
    const ownRings = (month: number) =>
      resolvePeriodAt(han, month)
        .polities.find((entry) => entry.polity.id === "han-empire")!
        .rings.filter((ring) => ring.kind === "own");
    // 河西、西域是先后「并入」的区域：后一年在控区域集合更大。
    expect(ownRings(toMonthIndex(-110, 1)).some((ring) => ring.stageId === "wh-hexi")).toBe(true);
    expect(ownRings(toMonthIndex(-50, 1)).some((ring) => ring.stageId === "wh-xiyu")).toBe(true);
    expect(ownRings(toMonthIndex(-50, 1)).length).toBeGreaterThan(
      ownRings(toMonthIndex(-110, 1)).length,
    );
  });

  it("adds and removes territory regions by month instead of resizing one block", () => {
    const han = CHRONICLE_PERIODS.find((period) => period.id === "xi-han")!;
    const own = (year: number, month: number) =>
      resolvePeriodAt(han, toMonthIndex(year, month))
        .polities.find((entry) => entry.polity.id === "han-empire")!
        .rings.filter((ring) => ring.kind === "own");
    // 前 121 年取河西之前没有河西；之后有；前 60 年再并西域。
    expect(own(-130, 1).some((ring) => ring.stageId === "wh-hexi")).toBe(false);
    expect(own(-120, 1).some((ring) => ring.stageId === "wh-hexi")).toBe(true);
    expect(own(-50, 1).some((ring) => ring.stageId === "wh-xiyu")).toBe(true);
    // 区域 ID 进入签名，新增地块会触发重绘。
    expect(own(-120, 1).map((ring) => ring.stageId)).not.toEqual(
      own(-50, 1).map((ring) => ring.stageId),
    );
  });

  it("advances staged war patches (ceded territory grows then stops)", () => {
    const qing = CHRONICLE_PERIODS.find((period) => period.id === "qing")!;
    const at1842 = resolvePeriodAt(qing, toMonthIndex(1842, 9));
    const at1898 = resolvePeriodAt(qing, toMonthIndex(1898, 7));
    const loss = (resolved: typeof at1842) =>
      resolved.polities
        .find((entry) => entry.polity.id === "qing-empire")!
        .rings.filter((ring) => ring.kind === "loss");
    expect(loss(at1842).some((ring) => ring.stageId?.includes("1842"))).toBe(true);
    expect(loss(at1898).some((ring) => ring.stageId?.includes("1898"))).toBe(true);
  });

  it("gates islands by their ownership window (taiwan only 清 1684–1895, sakhalin ≤1858)", () => {
    const islandNames = (periodId: string, polityId: string, year: number, month: number) =>
      resolvePeriodAt(
        CHRONICLE_PERIODS.find((period) => period.id === periodId)!,
        toMonthIndex(year, month),
      )
        .polities.find((entry) => entry.polity.id === polityId)!
        .rings.filter((ring) => ring.kind === "island")
        .map((ring) => ring.fromName);
    // 台湾岛：清 1684 设府起、1895《马关》割日止，前后均不在图面
    expect(islandNames("qing", "qing-empire", 1650, 1)).not.toContain("台湾岛");
    expect(islandNames("qing", "qing-empire", 1700, 1)).toContain("台湾岛");
    expect(islandNames("qing", "qing-empire", 1900, 1)).not.toContain("台湾岛");
    // 库页岛：1858《瑷珲》后随外东北割俄，退出图面
    expect(islandNames("qing", "qing-empire", 1700, 1)).toContain("库页岛");
    expect(islandNames("qing", "qing-empire", 1870, 1)).not.toContain("库页岛");
    // 元/明仅有澎湖巡检司，未实际管辖台湾本岛
    expect(islandNames("yuan", "yuan-empire", 1300, 1)).not.toContain("台湾岛");
    expect(islandNames("ming", "ming-empire", 1400, 1)).not.toContain("台湾岛");
    // 库页岛：明 1412 奴儿干都司羁縻一度及岛，1434 亦失哈返京后渐废退出图面
    expect(islandNames("ming", "ming-empire", 1410, 1)).not.toContain("库页岛");
    expect(islandNames("ming", "ming-empire", 1420, 1)).toContain("库页岛");
    expect(islandNames("ming", "ming-empire", 1500, 1)).not.toContain("库页岛");
  });

  it("亦力把里退出图面后由叶尔羌汗国接力（1514）", () => {
    const activeIds = (year: number, month: number) =>
      resolvePeriodAt(
        CHRONICLE_PERIODS.find((period) => period.id === "ming")!,
        toMonthIndex(year, month),
      ).activePolities.map((entry) => entry.polity.id);
    // 1513 及以前：亦力把里在场；1514 起：亦力把里退出、叶尔羌登场
    expect(activeIds(1500, 1)).toContain("yilibali");
    expect(activeIds(1500, 1)).not.toContain("yierqiang");
    expect(activeIds(1514, 6)).not.toContain("yilibali");
    expect(activeIds(1514, 6)).toContain("yierqiang");
  });

  it("resolves every shipped period without overlapping control", () => {
    for (const period of CHRONICLE_PERIODS) {
      for (const month of [
        periodStartMonth(period),
        toMonthIndex(Math.round((period.startYear + period.endYear) / 2), 6),
      ]) {
        const resolved = resolvePeriodAt(period, month);
        // 每个疆域环恰好挂在一个在场政权名下
        const activeIds = new Set(resolved.activePolities.map((entry) => entry.polity.id));
        for (const active of resolved.activePolities) {
          expect(active.rings.length).toBeGreaterThan(0);
          for (const ring of active.rings) {
            expect(activeIds.has(ring.polity.id)).toBe(true);
          }
        }
        expect(controlSignature(resolved)).toBe(controlSignature(resolvePeriodAt(period, month)));
      }
    }
  });
});
