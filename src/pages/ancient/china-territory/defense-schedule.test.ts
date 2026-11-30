import { describe, expect, it } from "vitest";

import { toMonthIndex } from "./chronicle-time";
import { CHRONICLE_PERIODS } from "./registry";
import { buildDefenseSpecs } from "./territory-overlays";

/** 边防 / 长城随时间出现：没修之前不画，修好后出现，未给月份时返回全期。 */
describe("defense schedule", () => {
  it("hides the Qin wall before it was built and shows it after", () => {
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin")!;
    const before = buildDefenseSpecs(qin, toMonthIndex(-221, 1)).map((spec) => spec.id);
    const after = buildDefenseSpecs(qin, toMonthIndex(-210, 1)).map((spec) => spec.id);
    expect(before).not.toContain("qin-changcheng");
    expect(after).toContain("qin-changcheng");
    // 灵渠开凿于南征百越期间，统一当年还没有。
    expect(before).not.toContain("lingqu");
    expect(after).toContain("lingqu");
  });

  it("shows the Ming frontier wall and the nine garrisons only after they were set up", () => {
    const ming = CHRONICLE_PERIODS.find((period) => period.id === "ming")!;
    const early = buildDefenseSpecs(ming, toMonthIndex(1370, 1)).map((spec) => spec.id);
    const late = buildDefenseSpecs(ming, toMonthIndex(1500, 1)).map((spec) => spec.id);
    expect(early).toContain("ming-changcheng");
    expect(early).not.toContain("jiubian-yansui");
    expect(late).toContain("jiubian-yansui");
    expect(late).toContain("jiubian-guyuan");
  });

  it("keeps the full-period list when no month is supplied", () => {
    for (const period of CHRONICLE_PERIODS) {
      expect(buildDefenseSpecs(period)).toHaveLength(period.defenses.length);
    }
  });
});
