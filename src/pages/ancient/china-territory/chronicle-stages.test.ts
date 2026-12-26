import { describe, expect, it } from "vitest";

import { ERA_BIBLIOGRAPHY, GENERAL_BIBLIOGRAPHY } from "./chronicle-bibliography";
import { CHRONICLE_REFERENCES } from "./chronicle-references";
import {
  becameRegularArmy,
  livingFiguresAt,
  monarchSequence,
  monarchsAt,
  territoryStageViews,
  transitionStageAt,
  transitionsOfPeriod,
  uprisingStageAt,
  warTimeline,
} from "./chronicle-stages";
import { toMonthIndex } from "./chronicle-time";
import { DYNASTIC_TRANSITIONS } from "./dynastic-transitions";
import { CHRONICLE_PERIODS } from "./registry";
import { TRANSITION_PHASE_LABELS, UPRISING_PHASE_LABELS } from "./types";
import { UPRISING_PROFILES } from "./uprising-profiles";

/**
 * 阶段化叙事的不变量：君主、起义、战争、更替都必须可按月解析，
 * 且阶段有序、有出处、指向真实政权；书目信息必须可复核。
 */

describe("staged chronicle narrative", () => {
  it("resolves concurrent monarchs / khans and prefers the principal dynasty", () => {
    const tang = CHRONICLE_PERIODS.find((period) => period.id === "tang")!;
    const at630 = monarchsAt(tang.context, toMonthIndex(630, 1)).map((entry) => entry.name);
    expect(at630).toContain("李世民");
    expect(at630).toContain("松赞干布");
    // 618 年唐、东突厥、吐蕃并立：三组各自列出，不合并成一位君主。
    const at618 = monarchsAt(tang.context, toMonthIndex(618, 1)).map((m) => m.name);
    expect(at618).toContain("李渊");
    expect(at618).toContain("始毕可汗");
    expect(at618).toContain("论赞弄囊");

    // 大汗 / 赞普 / 可汗有明确称号类别
    const khan = monarchSequence(tang).find((entry) => entry.name === "颉利可汗");
    expect(khan?.kind).toBe("khan");
    const tsenpo = monarchSequence(tang).find((entry) => entry.name === "松赞干布");
    expect(tsenpo?.kind).toBe("tsenpo");
  });

  it("every period lists a monarch sequence with valid polity colours", () => {
    for (const period of CHRONICLE_PERIODS) {
      const sequence = monarchSequence(period);
      expect(sequence.length, period.id).toBeGreaterThanOrEqual(3);
      const polityIds = new Set(period.polities.map((polity) => polity.id));
      for (const entry of sequence) {
        expect(entry.endYear).toBeGreaterThanOrEqual(entry.startYear);
        expect(entry.source?.length ?? 0).toBeGreaterThan(3);
        if (entry.polityId) {
          expect(polityIds.has(entry.polityId), `${period.id}: 未知政权 ${entry.polityId}`).toBe(
            true,
          );
        }
      }
      // 主朝读数必须能在本期解析出君主（除非该月确实无载）
      const start = toMonthIndex(period.startYear, 1);
      expect(monarchsAt(period.context, start).length).toBeGreaterThan(0);
    }
  });

  it("uprising profiles match real records and have ordered stages", () => {
    for (const period of CHRONICLE_PERIODS) {
      const names = new Set((period.context?.uprisings ?? []).map((entry) => entry.name));
      for (const [name, profile] of Object.entries(UPRISING_PROFILES[period.id] ?? {})) {
        expect(names.has(name), `${period.id}: 档案名与暴乱条目不符 ${name}`).toBe(true);
        const stages = profile.stages ?? [];
        expect(stages.length).toBeGreaterThanOrEqual(3);
        for (let i = 1; i < stages.length; i += 1) {
          expect(
            toMonthIndex(stages[i].year, stages[i].month ?? 1),
            `${name}: 阶段未按时间升序`,
          ).toBeGreaterThanOrEqual(toMonthIndex(stages[i - 1].year, stages[i - 1].month ?? 1));
        }
        for (const stage of stages) {
          expect(stage.actor.length).toBeGreaterThan(0);
          expect(stage.note.length).toBeGreaterThan(5);
          expect(UPRISING_PHASE_LABELS[stage.phase]).toBeTruthy();
          if (stage.month != null) {
            expect(stage.month).toBeGreaterThanOrEqual(1);
            expect(stage.month).toBeLessThanOrEqual(12);
          }
        }
      }
    }
  });

  it("resolves the current uprising stage by month", () => {
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin")!;
    const uprising = (qin.context?.uprisings ?? []).find((entry) => entry.name === "陈胜吴广起义");
    if (!uprising) throw new Error("缺少陈胜吴广起义档案");
    // 大泽乡起事与陈胜称王同在七月，故当月最新阶段是「建号」
    expect(uprising.stages?.[0].phase).toBe("outbreak");
    const atStart = uprisingStageAt(uprising, toMonthIndex(-209, 7));
    expect(atStart.stage?.phase).toBe("regime");
    expect(atStart.stage?.actor).toContain("陈胜");
    const late = uprisingStageAt(uprising, toMonthIndex(-208, 12));
    expect(["turning", "suppressed"]).toContain(late.stage?.phase);
    const after = uprisingStageAt(uprising, toMonthIndex(-100, 1));
    expect(after.status).toBe("after");
  });

  it("every dynastic transition is chronological, sourced and linked to real periods", () => {
    const periodIds = new Set(CHRONICLE_PERIODS.map((period) => period.id));
    expect(DYNASTIC_TRANSITIONS.length).toBeGreaterThanOrEqual(10);
    for (const transition of DYNASTIC_TRANSITIONS) {
      expect(periodIds.has(transition.fromPeriodId), transition.id).toBe(true);
      expect(periodIds.has(transition.toPeriodId), transition.id).toBe(true);
      expect(transition.sources.length).toBeGreaterThan(0);
      expect(transition.outcome.length).toBeGreaterThan(10);
      expect(transition.stages.length).toBeGreaterThanOrEqual(4);
      for (let i = 1; i < transition.stages.length; i += 1) {
        expect(
          toMonthIndex(transition.stages[i].year, transition.stages[i].month ?? 1),
          `${transition.id}: 阶段未按时间升序`,
        ).toBeGreaterThanOrEqual(
          toMonthIndex(transition.stages[i - 1].year, transition.stages[i - 1].month ?? 1),
        );
      }
      for (const stage of transition.stages) {
        expect(TRANSITION_PHASE_LABELS[stage.phase]).toBeTruthy();
        expect(stage.note.length).toBeGreaterThan(5);
      }
      // 由民变 / 兵变驱动的更替必须写出「起事 → 成军 → 代立」三步
      const phases = new Set(transition.stages.map((stage) => stage.phase));
      if (transition.uprisingName) {
        expect(phases.has("army"), `${transition.id}: 缺少成军阶段`).toBe(true);
        expect(phases.has("accession"), `${transition.id}: 缺少代立阶段`).toBe(true);
        expect(becameRegularArmy(transition)).toBe(true);
      }
      expect(phases.has("accession"), `${transition.id}: 缺少代立阶段`).toBe(true);
      for (const stage of transition.stages) {
        expect(stage.year).toBeGreaterThanOrEqual(transition.startYear);
        expect(stage.year).toBeLessThanOrEqual(transition.endYear);
      }
    }
  });

  it("maps transitions onto the periods that contain either end", () => {
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin")!;
    const han = CHRONICLE_PERIODS.find((period) => period.id === "xi-han")!;
    expect(transitionsOfPeriod(qin.transitions ?? [], "qin").map((t) => t.id)).toContain("qin-han");
    expect(transitionsOfPeriod(han.transitions ?? [], "xi-han").map((t) => t.id)).toContain(
      "qin-han",
    );
    const transition = DYNASTIC_TRANSITIONS.find((entry) => entry.id === "qin-han")!;
    expect(transitionStageAt(transition, toMonthIndex(-209, 7)).stage?.phase).toBe("regime");
    expect(transitionStageAt(transition, toMonthIndex(-202, 2)).stage?.phase).toBe("accession");
    expect(transitionStageAt(transition, toMonthIndex(-300, 1)).status).toBe("before");
  });

  it("splits territory stages into ordered, active ranges", () => {
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin")!;
    const views = territoryStageViews(qin, toMonthIndex(-214, 1));
    expect(views.length).toBeGreaterThanOrEqual(2);
    const active = views.filter((view) => view.active);
    expect(active).toHaveLength(1);
    expect(active[0].stage.id).toBe("qin-lingnan");
    for (let i = 1; i < views.length; i += 1) {
      expect(views[i].startMonth).toBeGreaterThanOrEqual(views[i - 1].startMonth);
    }
  });

  it("parses war phases into a chronological timeline", () => {
    // 秦灭六国（前230—前221）跨在战国末，归战国期（与同期的 control 灭国序列配对）。
    const zhanguo = CHRONICLE_PERIODS.find((period) => period.id === "zhanguo")!;
    const war = zhanguo.wars.find((entry) => entry.id === "qin-mie-liuguo")!;
    const timeline = warTimeline(war);
    expect(timeline.length).toBe(war.phases?.length);
    for (let i = 1; i < timeline.length; i += 1) {
      expect(timeline[i].month).toBeGreaterThan(timeline[i - 1].month);
    }
    expect(timeline[0].monthKnown).toBe(false);
  });

  it("keeps bibliography entries verifiable (author, publisher, locator)", () => {
    const entries = [...GENERAL_BIBLIOGRAPHY, ...Object.values(ERA_BIBLIOGRAPHY).flat()];
    expect(entries.length).toBeGreaterThanOrEqual(12);
    for (const entry of entries) {
      expect(entry.author.length).toBeGreaterThan(0);
      expect(entry.title.length).toBeGreaterThan(2);
      expect(entry.publisher.length).toBeGreaterThan(2);
      expect(entry.year.length).toBeGreaterThan(3);
      expect(entry.locator.length).toBeGreaterThan(3);
      expect(entry.usage.length).toBeGreaterThan(3);
    }
    // 一手文献必须带撰者与卷次定位
    for (const [periodId, refs] of Object.entries(CHRONICLE_REFERENCES)) {
      for (const ref of refs) {
        expect(ref.author.length, `${periodId}: ${ref.title}`).toBeGreaterThan(0);
        expect(ref.locator.length, `${periodId}: ${ref.title}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the late-Yuan leaders visible in the living-figure roster", () => {
    const yuan = CHRONICLE_PERIODS.find((period) => period.id === "yuan")!;
    const names = (year: number) => livingFiguresAt(yuan.figures ?? [], year).map((f) => f.name);
    // 元末群雄都在元期人物志里：地图上的四块地盘各自有主
    for (const name of ["朱元璋", "刘福通", "陈友谅", "张士诚"]) {
      expect(
        yuan.figures?.some((figure) => figure.name === name),
        name,
      ).toBe(true);
    }
    // 1360 年：朱元璋与陈友谅、张士诚排在「人物动态」前八位之内；忽必烈（1294 卒）不再占位
    const at1360 = names(1360);
    expect(at1360.slice(0, 8)).toEqual(
      expect.arrayContaining(["朱元璋", "陈友谅", "张士诚", "刘福通"]),
    );
    expect(at1360).not.toContain("忽必烈");
    expect(at1360).not.toContain("耶律楚材");
    // 朱元璋 1328 年生：此前不出现，1398 年后不出现
    expect(names(1320)).not.toContain("朱元璋");
    expect(names(1399)).not.toContain("朱元璋");
  });
});
