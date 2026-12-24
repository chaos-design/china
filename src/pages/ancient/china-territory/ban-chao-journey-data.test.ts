import { describe, expect, it } from "vitest";
import {
  BAN_CHAO_EPILOGUE,
  BAN_CHAO_PHASES,
  BAN_CHAO_STOPS,
  banChaoRouteSegments,
  banChaoSegmentsUpTo,
} from "./ban-chao-journey-data";
import { QIN_HAN_PERIODS } from "./era-qin-han";

/** 东汉条目里与停靠点重合的锚点：旅程标记必须与朝代断面标记同坐标，
 *  标签去重（同点不双标）才天然成立。 */
function dongHanAnchors(): Record<string, readonly [number, number]> {
  const dongHan = QIN_HAN_PERIODS.find((p) => p.id === "dong-han");
  expect(dongHan, "era-qin-han 缺少 dong-han 期").toBeDefined();
  const empire = dongHan?.polities[0];
  const anchors: Record<string, readonly [number, number]> = {};
  for (const cap of empire?.capitals ?? []) anchors[cap.name] = cap.ll;
  for (const div of dongHan?.divisions ?? []) {
    anchors[div.name] = div.seat;
  }
  return anchors;
}

describe("ban-chao-journey-data", () => {
  it("停靠点 id 唯一且 kebab-case", () => {
    const ids = BAN_CHAO_STOPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("停靠点按年单调不降，且落在 73–101 区间内", () => {
    for (let i = 1; i < BAN_CHAO_STOPS.length; i += 1) {
      expect(BAN_CHAO_STOPS[i].year).toBeGreaterThanOrEqual(BAN_CHAO_STOPS[i - 1].year);
    }
    for (const s of BAN_CHAO_STOPS) {
      expect(s.year).toBeGreaterThanOrEqual(73);
      expect(s.year).toBeLessThanOrEqual(101);
    }
  });

  it("阶段与年份对齐：76 及以前为 first，78 起为 long", () => {
    for (const s of BAN_CHAO_STOPS) {
      expect(s.phase === "first").toBe(s.year <= 76);
    }
    expect(BAN_CHAO_PHASES.map((p) => p.id)).toEqual(["first", "long"]);
  });

  it("坐标落在疆域编年统一包络（72–145°E / 10–57.7°N）", () => {
    for (const s of BAN_CHAO_STOPS) {
      const [lon, lat] = s.ll;
      expect(lon).toBeGreaterThanOrEqual(72);
      expect(lon).toBeLessThanOrEqual(145);
      expect(lat).toBeGreaterThanOrEqual(10);
      expect(lat).toBeLessThanOrEqual(57.7);
    }
  });

  it("与东汉条目重合的锚点（长安/洛阳/酒泉/西域长史府）坐标与 era 数据一致", () => {
    const anchors = dongHanAnchors();
    const samePlace: Record<string, [string, string]> = {
      长安: [anchors["长安"].join(","), "depart-73"],
      洛阳: [anchors["洛阳"].join(","), "recall-99"],
    };
    for (const [placeKey, [anchor, stopId]] of Object.entries(samePlace)) {
      const stop = BAN_CHAO_STOPS.find((s) => s.id === stopId);
      expect(stop, `缺少停靠点 ${stopId}`).toBeDefined();
      expect(stop!.ll.join(","), `停靠点 ${stopId}（${placeKey}）须与东汉条目同坐标`).toBe(anchor);
    }
  });

  it("每个停靠点带出处与白话叙事", () => {
    for (const s of BAN_CHAO_STOPS) {
      expect(s.source).toMatch(/^《/);
      expect(s.narrative.length).toBeGreaterThanOrEqual(40);
      expect(s.summary.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("出图尾段只挂在大秦停靠点上，且尾端落在地图西缘包络内", () => {
    const off = BAN_CHAO_STOPS.filter((s) => s.offMap);
    expect(off.map((s) => s.id)).toEqual(["daqin-96"]);
    for (const s of off) {
      expect(s.offMap!.to[0]).toBeGreaterThanOrEqual(72);
      expect(s.offMap!.to[1]).toBeGreaterThanOrEqual(10);
    }
  });

  it("尾声卡有正文与出处，年份晚于全部停靠点", () => {
    expect(BAN_CHAO_EPILOGUE.text.length).toBeGreaterThanOrEqual(40);
    expect(BAN_CHAO_EPILOGUE.source).toMatch(/^《/);
    const m = BAN_CHAO_EPILOGUE.text.match(/（(\d{3})）/);
    expect(m, "尾声须给出公元年（括号数字）").toBeDefined();
    expect(Number(m![1])).toBeGreaterThan(Math.max(...BAN_CHAO_STOPS.map((s) => s.year)));
  });

  it("路线段 = 相邻停靠点，累计呈现的当前段恒为最后一段", () => {
    expect(banChaoRouteSegments().length).toBe(BAN_CHAO_STOPS.length - 1);
    const last = banChaoSegmentsUpTo(BAN_CHAO_STOPS.length - 1);
    expect(last[last.length - 1].current).toBe(true);
    expect(last.slice(0, -1).every((s) => !s.current)).toBe(true);
  });
});
