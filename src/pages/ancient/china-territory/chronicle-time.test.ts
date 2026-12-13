import { describe, expect, it } from "vitest";

import {
  annalsAtOrBefore,
  buildChronicleEvents,
  buildEraBands,
  buildPeriodBands,
  formatBirthDeath,
  formatYear,
  formatYearMonth,
  fromMonthIndex,
  getPeriodForMonth,
  latestWarAtOrBeforeMonth,
  monthRatio,
  parseFormattedDate,
  pastWarsAtOrBeforeMonth,
  periodEndMonth,
  periodStartMonth,
  toMonthIndex,
  warStartMonth,
  zoneStageEntries,
} from "./chronicle-time";
import { CHRONICLE_PERIODS } from "./registry";
import type { ChroniclePeriod, WarEvent } from "./types";

/** 时间模型以「月」为最小单位，且历史纪年没有公元 0 年。 */
describe("chronicle time model", () => {
  it("round-trips month indices across the BCE/CE boundary", () => {
    expect(toMonthIndex(-1, 12)).toBe(11);
    expect(toMonthIndex(1, 1)).toBe(12);
    expect(fromMonthIndex(11)).toEqual({ year: -1, month: 12 });
    expect(fromMonthIndex(12)).toEqual({ year: 1, month: 1 });
    for (const year of [-2070, -221, -1, 1, 202, 1840]) {
      for (const month of [1, 6, 12]) {
        expect(fromMonthIndex(toMonthIndex(year, month))).toEqual({ year, month });
      }
    }
  });

  it("formats years without a year zero", () => {
    expect(formatYear(-2070)).toBe("BC 2070");
    expect(formatYear(1840)).toBe("AD 1840");
    expect(formatYearMonth({ year: -221, month: 3 })).toBe("BC 221-03");
    expect(formatYearMonth({ year: 1840, month: 12 })).toBe("AD 1840-12");
    expect(formatBirthDeath(-259, 5)).toBe("BC 259-05");
    expect(formatBirthDeath(181)).toBe("AD 181年（月无考）");
    expect(formatBirthDeath(undefined, 3)).toBe("生卒年无考");
    expect(parseFormattedDate("BC 221-03")).toEqual({ year: -221, month: 3 });
    expect(parseFormattedDate("AD 1840-12")).toEqual({ year: 1840, month: 12 });
    expect(fromMonthIndex(toMonthIndex(parseFormattedDate("BC 356-01")!.year, 1))).toEqual({
      year: -356,
      month: 1,
    });
    expect(parseFormattedDate("前221年3月")).toBeNull();
    expect(parseFormattedDate("BC 221-13")).toBeNull();
  });

  it("parses war start years with BCE, CE and approximate prefixes", () => {
    const war = (year: string): WarEvent => ({
      id: "x",
      name: "x",
      year,
      sideA: "a",
      sideB: "b",
      center: [110, 35],
      brief: "b",
      detail: "d",
      outcome: "o",
      sources: ["s"],
    });
    expect(warStartMonth(war("约前1600"))).toBe(toMonthIndex(-1600, 1));
    expect(warStartMonth(war("前230 — 前221"))).toBe(toMonthIndex(-230, 1));
    expect(warStartMonth(war("前202 — 公元8"))).toBe(toMonthIndex(-202, 1));
    expect(warStartMonth(war("755 — 763"))).toBe(toMonthIndex(755, 1));
    expect(warStartMonth(war("无年份"))).toBe(0);
  });

  it("maps any month to the last period whose start is not later", () => {
    expect(getPeriodForMonth(CHRONICLE_PERIODS, periodStartMonth(CHRONICLE_PERIODS[0])).id).toBe(
      "xia",
    );
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin")!;
    expect(getPeriodForMonth(CHRONICLE_PERIODS, periodStartMonth(qin)).id).toBe("qin");
    // 边界年：商期起点即夏期终点年，归属商期
    const shang = CHRONICLE_PERIODS.find((period) => period.id === "shang")!;
    expect(getPeriodForMonth(CHRONICLE_PERIODS, periodStartMonth(shang)).id).toBe("shang");
  });

  it("builds touching period bands and covers era bands without overlap", () => {
    const bands = buildPeriodBands(CHRONICLE_PERIODS);
    expect(bands).toHaveLength(CHRONICLE_PERIODS.length);
    for (let i = 1; i < bands.length; i += 1) {
      expect(bands[i].startMonth).toBeGreaterThan(bands[i - 1].startMonth);
      expect(bands[i - 1].endMonth).toBe(bands[i].startMonth - 1);
    }
    const eras = buildEraBands(CHRONICLE_PERIODS);
    expect(eras).toHaveLength(6);
    for (let i = 1; i < eras.length; i += 1) {
      expect(eras[i].startMonth).toBeGreaterThan(eras[i - 1].endMonth);
    }
    expect(eras[eras.length - 1].endMonth).toBe(
      periodEndMonth(CHRONICLE_PERIODS[CHRONICLE_PERIODS.length - 1]),
    );
  });

  it("builds sorted events with month-level annotations", () => {
    const events = buildChronicleEvents(CHRONICLE_PERIODS);
    expect(events.length).toBeGreaterThan(40);
    for (let i = 1; i < events.length; i += 1) {
      expect(events[i].month).toBeGreaterThanOrEqual(events[i - 1].month);
    }
    expect(events.some((event) => event.kind === "control")).toBe(true);
    expect(events.some((event) => event.kind === "interregnum")).toBe(true);
    expect(events.some((event) => event.kind === "city")).toBe(true);
    expect(events.find((event) => event.kind === "control")?.detail).toMatch(/\d+-\d{2}/);
  });

  it("reports stage-ring zones on the timeline and in the annals", () => {
    const yuan = CHRONICLE_PERIODS.find((period) => period.id === "yuan")!;
    const zoneOf = (id: string) => (yuan.controlZones ?? []).find((zone) => zone.id === id)!;
    // 朱元璋（西吴）：首阶段（1356-03 取集庆）已由生效年月与首条易主记录表达，不重复
    const stages = zoneStageEntries(zoneOf("zhuwu-realm"));
    // 鄱阳湖（1363-08）后武昌仍由陈理据守，1364-02 城降才并入陈汉故地
    expect(stages.map((stage) => `${stage.year}-${stage.month}`)).toEqual([
      "1359-1",
      "1361-8",
      "1364-2",
      "1367-10",
    ]);
    expect(stages.every((stage) => stage.change === "扩张")).toBe(true);
    // 陈友谅（陈汉）：1360-06 称帝与易主记录同月不重复，1361 年失江西之后是收缩
    expect(zoneStageEntries(zoneOf("chenhan-realm")).map((stage) => stage.change)).toEqual([
      "扩张",
      "收缩",
      "收缩",
    ]);
    // 有逐块分区的地盘不走阶段环，同一件事不报两遍
    expect(zoneStageEntries(zoneOf("hongjin-realm"))).toEqual([]);

    const events = buildChronicleEvents(CHRONICLE_PERIODS);
    const expansion = events.find(
      (event) => event.kind === "zone" && event.detail.startsWith("AD 1361-08"),
    );
    expect(expansion?.label).toBe("朱元璋（西吴）扩张");
    expect(expansion?.detail).toContain("江西州郡望风归附");

    const annals = annalsAtOrBefore(yuan, toMonthIndex(1361, 9));
    expect(annals.find((entry) => entry.text.startsWith("朱元璋（西吴）扩张："))).toMatchObject({
      year: 1361,
      monthKnown: true,
      kind: "politics",
    });
    // 1360 年还看不到 1361 年的西征
    const earlier = annalsAtOrBefore(yuan, toMonthIndex(1360, 12));
    expect(earlier.some((entry) => entry.text.includes("西征破安庆"))).toBe(false);
  });

  it("returns only wars and annals already started by the current month", () => {
    const period: ChroniclePeriod = {
      id: "test",
      name: "测试",
      yearLabel: "前230 — 前221",
      startYear: -230,
      endYear: -221,
      era: "qin-han",
      summary: "test",
      polities: [],
      coreRegions: [],
      divisions: [],
      defenses: [],
      sources: ["s"],
      focus: { center: [110, 35], zoom: 4 },
      annals: [
        { year: -230, month: 3, kind: "politics", text: "甲" },
        { year: -225, kind: "war", text: "乙" },
      ],
      wars: [
        {
          id: "early",
          name: "早战",
          year: "前230 — 前229",
          sideA: "a",
          sideB: "b",
          center: [110, 35],
          brief: "b",
          detail: "d",
          outcome: "o",
          sources: ["s"],
        },
        {
          id: "late",
          name: "晚战",
          year: "前223",
          sideA: "a",
          sideB: "b",
          center: [110, 35],
          brief: "b",
          detail: "d",
          outcome: "o",
          sources: ["s"],
        },
      ],
      control: [{ year: -228, month: 10, by: "a", absorbed: "b", note: "并" }],
      cityChanges: [{ year: -227, city: "X", by: "a", note: "易主" }],
    };
    const atStart = periodStartMonth(period);
    expect(latestWarAtOrBeforeMonth(period, atStart)?.id).toBe("early");
    expect(pastWarsAtOrBeforeMonth(period, atStart, null)).toHaveLength(1);
    expect(annalsAtOrBefore(period, atStart).some((entry) => entry.text === "乙")).toBe(false);
    const later = toMonthIndex(-227, 1);
    const annals = annalsAtOrBefore(period, later);
    expect(annals[0].text).toMatch(/易主/);
    expect(annals.some((entry) => entry.monthKnown === false)).toBe(true);
    expect(annals.every((entry) => entry.month <= later)).toBe(true);
  });

  it("clamps month ratios", () => {
    expect(monthRatio(5, 0, 10)).toBe(0.5);
    expect(monthRatio(-5, 0, 10)).toBe(0);
    expect(monthRatio(20, 0, 10)).toBe(1);
    expect(monthRatio(1, 1, 1)).toBe(0);
  });
});
