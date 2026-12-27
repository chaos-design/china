import { describe, expect, it } from "vitest";
import { QIN_HAN_PERIODS } from "./era-qin-han";
import {
  HUO_QUBING_EPILOGUE,
  HUO_QUBING_PHASES,
  HUO_QUBING_STOPS,
  huoQubingRouteSegments,
  huoQubingSegmentsUpTo,
} from "./huo-qubing-journey-data";

/** 西汉条目里与停靠点重合的锚点：旅程标记必须与朝代断面标记同坐标，
 *  标签去重（同点不双标）才天然成立。 */
function xiHanAnchors(): Record<string, readonly [number, number]> {
  const xiHan = QIN_HAN_PERIODS.find((p) => p.id === "xi-han");
  expect(xiHan, "era-qin-han 缺少 xi-han 期").toBeDefined();
  const empire = xiHan?.polities[0];
  const anchors: Record<string, readonly [number, number]> = {};
  for (const cap of empire?.capitals ?? []) anchors[cap.name] = cap.ll;
  for (const div of xiHan?.divisions ?? []) {
    anchors[div.name] = div.seat;
  }
  return anchors;
}

describe("huo-qubing-journey-data", () => {
  it("停靠点 id 唯一且 kebab-case", () => {
    const ids = HUO_QUBING_STOPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("停靠点按年单调不降（BC 负年：前123 → 前117），且落在前123–前117 区间", () => {
    for (let i = 1; i < HUO_QUBING_STOPS.length; i += 1) {
      expect(HUO_QUBING_STOPS[i].year).toBeGreaterThanOrEqual(HUO_QUBING_STOPS[i - 1].year);
    }
    for (const s of HUO_QUBING_STOPS) {
      expect(s.year).toBeGreaterThanOrEqual(-123);
      expect(s.year).toBeLessThanOrEqual(-117);
    }
  });

  it("阶段与年份对齐：前123 为 first，前121 为 hexi，前119 及以后为 bei", () => {
    for (const s of HUO_QUBING_STOPS) {
      if (s.year === -123) expect(s.phase).toBe("first");
      else if (s.year === -121) expect(s.phase).toBe("hexi");
      else expect(s.phase).toBe("bei");
    }
    expect(HUO_QUBING_PHASES.map((p) => p.id)).toEqual(["first", "hexi", "bei"]);
  });

  it("坐标落在疆域编年统一包络（72–145°E / 10–57.7°N）", () => {
    for (const s of HUO_QUBING_STOPS) {
      const [lon, lat] = s.ll;
      expect(lon).toBeGreaterThanOrEqual(72);
      expect(lon).toBeLessThanOrEqual(145);
      expect(lat).toBeGreaterThanOrEqual(10);
      expect(lat).toBeLessThanOrEqual(57.7);
    }
  });

  it("与西汉条目重合的锚点（长安/张掖郡/武威郡）坐标与 era 数据一致", () => {
    const anchors = xiHanAnchors();
    const samePlace: Record<string, [string, string]> = {
      长安: [anchors["长安"].join(","), "changan-117"],
      张掖郡: [anchors["张掖郡"].join(","), "gaolan-121"],
      武威郡: [anchors["武威郡"].join(","), "hexi-121"],
    };
    for (const [placeKey, [anchor, stopId]] of Object.entries(samePlace)) {
      const stop = HUO_QUBING_STOPS.find((s) => s.id === stopId);
      expect(stop, `缺少停靠点 ${stopId}`).toBeDefined();
      expect(stop!.ll.join(","), `停靠点 ${stopId}（${placeKey}）须与西汉条目同坐标`).toBe(anchor);
    }
  });

  it("每个停靠点带出处与白话叙事", () => {
    for (const s of HUO_QUBING_STOPS) {
      expect(s.source).toMatch(/^《/);
      expect(s.narrative.length).toBeGreaterThanOrEqual(40);
      expect(s.summary.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("攻占领地（territoryGain）只挂在河西置郡停靠点上", () => {
    const withGain = HUO_QUBING_STOPS.filter((s) => s.territoryGain).map((s) => s.id);
    expect(withGain).toEqual(["hexi-121"]);
  });

  it("尾声卡有正文与出处", () => {
    expect(HUO_QUBING_EPILOGUE.text.length).toBeGreaterThanOrEqual(40);
    expect(HUO_QUBING_EPILOGUE.source).toMatch(/^《/);
  });

  it("路线段 = 相邻停靠点，累计呈现的当前段恒为最后一段", () => {
    expect(huoQubingRouteSegments().length).toBe(HUO_QUBING_STOPS.length - 1);
    const last = huoQubingSegmentsUpTo(HUO_QUBING_STOPS.length - 1);
    expect(last[last.length - 1].current).toBe(true);
    expect(last.slice(0, -1).every((s) => !s.current)).toBe(true);
  });
});
