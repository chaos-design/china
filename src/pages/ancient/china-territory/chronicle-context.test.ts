import { describe, expect, it } from "vitest";

import {
  activeUprisings,
  inventionsAtOrBefore,
  monarchAt,
  PERIOD_CONTEXTS,
} from "./chronicle-context";
import { toMonthIndex } from "./chronicle-time";
import { CHRONICLE_PERIODS } from "./registry";

/** 当朝背景按月解析：君王交接、暴乱处置与发明上线。 */
describe("chronicle context", () => {
  it("every period carries monarchs, uprisings, inventions and sources", () => {
    for (const period of CHRONICLE_PERIODS) {
      const context = period.context ?? PERIOD_CONTEXTS[period.id];
      expect(context).toBeTruthy();
      expect(context.monarchs?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(context.uprisings?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(context.inventions?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(context.sources?.length ?? 0).toBeGreaterThanOrEqual(1);
      for (const monarch of context.monarchs ?? []) {
        expect(monarch.endYear).toBeGreaterThanOrEqual(monarch.startYear);
        expect(monarch.note.length).toBeGreaterThan(5);
      }
      for (const uprising of context.uprisings ?? []) {
        expect(uprising.endYear).toBeGreaterThanOrEqual(uprising.startYear);
        expect(uprising.suppression.length).toBeGreaterThan(3);
        expect(uprising.outcome.length).toBeGreaterThan(3);
      }
      for (const invention of context.inventions ?? []) {
        expect(invention.brief.length).toBeGreaterThan(5);
        expect(invention.impact.length).toBeGreaterThan(5);
      }
    }
  });

  it("resolves the ruler on and between reign boundaries", () => {
    const tang = CHRONICLE_PERIODS.find((period) => period.id === "tang")!;
    expect(monarchAt(tang.context, toMonthIndex(630, 1))?.name).toBe("李世民");
    // 交接年按月份：高祖禅位在 626 年，9 月前仍为高祖
    expect(monarchAt(tang.context, toMonthIndex(626, 1))?.name).toBe("李渊");
    expect(monarchAt(tang.context, toMonthIndex(626, 12))?.name).toBe("李世民");
  });

  it("filters ongoing uprisings and inventions already appeared", () => {
    const tang = CHRONICLE_PERIODS.find((period) => period.id === "tang")!;
    expect(activeUprisings(tang.context, toMonthIndex(700, 1)).map((u) => u.name)).not.toContain(
      "安史之乱",
    );
    expect(activeUprisings(tang.context, toMonthIndex(758, 1)).map((u) => u.name)).toContain(
      "安史之乱",
    );
    const before = inventionsAtOrBefore(tang.context, toMonthIndex(700, 1)).map((i) => i.name);
    const after = inventionsAtOrBefore(tang.context, toMonthIndex(810, 1)).map((i) => i.name);
    expect(before).toContain("雕版印刷");
    expect(after.length).toBeGreaterThan(before.length);
    expect(inventionsAtOrBefore(tang.context, toMonthIndex(610, 1))).toEqual([]);
  });
});
