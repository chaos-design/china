import { describe, expect, it } from "vitest";

import { resolvePeriodAt } from "./chronicle-control";
import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { CHRONICLE_PERIODS, getChroniclePeriod } from "./registry";

/**
 * 朝代更替必须是「被占领」而不是「一换朝代」：每个更替的旧朝期都要有
 * 新兴势力地盘（地盘逐块扩大）和旧朝失地虚线，且旧朝疆域随时间收缩。
 */
describe("dynastic succession occupation layers", () => {
  it("ships staged successor zones for every major dynasty change", () => {
    const expected: Record<string, string> = {
      xia: "商汤伐夏军",
      shang: "周武王伐商军",
      "xi-zhou": "犬戎·申侯联军",
      qin: "反秦义军（陈胜·项羽·刘邦）",
      "xi-han": "绿林赤眉军",
      "dong-han": "曹操魏国（代汉）",
      "xi-jin": "汉赵（永嘉之乱）",
      "dongjin-shiliuguo": "刘裕宋军",
      sui: "瓦岗军·李渊唐军",
      tang: "朱温宣武军（后梁）",
      ming: "李自成大顺军",
    };
    for (const [periodId, zoneName] of Object.entries(expected)) {
      const period = getChroniclePeriod(periodId);
      expect(
        period.controlZones?.some(
          (zone) => zone.id.startsWith("succession-") && zone.name === zoneName,
        ),
        `${periodId} 缺少 ${zoneName} 的占领过渡层`,
      ).toBe(true);
    }
  });

  it("successor zones grow over time and belong to the old dynasty", () => {
    for (const period of CHRONICLE_PERIODS) {
      for (const zone of period.controlZones ?? []) {
        if (!zone.id.startsWith("succession-")) continue;
        const stages = zone.ringStages ?? [];
        expect(stages.length).toBeGreaterThanOrEqual(2);
        expect(period.polities.some((polity) => polity.id === zone.polityId)).toBe(true);
        const area = (box: readonly (readonly [number, number])[]) => {
          const lngs = box.map(([lng]) => lng);
          const lats = box.map(([, lat]) => lat);
          return (Math.max(...lngs) - Math.min(...lngs)) * (Math.max(...lats) - Math.min(...lats));
        };
        for (let i = 1; i < stages.length; i += 1) {
          expect(toMonthIndex(stages[i].year, stages[i].month ?? 1)).toBeGreaterThanOrEqual(
            toMonthIndex(stages[i - 1].year, stages[i - 1].month ?? 1),
          );
          expect(area(stages[i].ring)).toBeGreaterThan(area(stages[i - 1].ring));
        }
      }
    }
  });

  it("keeps the old capital as a dashed loss ring when the successor takes it", () => {
    for (const periodId of ["xia", "shang", "qin", "sui", "tang", "ming"]) {
      const period = getChroniclePeriod(periodId);
      const zone = period.controlZones?.find((entry) => entry.id.startsWith("succession-"));
      expect(zone, `${periodId} 缺少占领过渡层`).toBeDefined();
      const patch = period.territoryPatches?.find(
        (entry) => entry.id === `succession-loss-${zone!.id.replace("succession-", "")}`,
      );
      expect(patch, `${periodId} 缺少旧朝失地虚线`).toBeDefined();
      expect(patch!.fromPolityId).toBe(zone!.polityId);
      expect(patch!.ring.length).toBeGreaterThanOrEqual(3);

      const atStart = resolvePeriodAt(period, periodStartMonth(period));
      expect(
        atStart.polities.some((entry) => entry.polity.id === zone!.polityId),
        `${periodId} 期初旧朝应在场`,
      ).toBe(true);
      const atEnd = resolvePeriodAt(period, toMonthIndex(zone!.untilYear ?? 0, 12));
      expect(
        atEnd.zones.some((entry) => entry.zone.id === zone!.id),
        `${periodId} 期末新兴势力应在场`,
      ).toBe(true);
    }
  });
});
