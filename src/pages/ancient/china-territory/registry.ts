import { PERIOD_CONTEXTS } from "./chronicle-context";
import { CIVIL_PERIOD_FIGURES } from "./chronicle-figures-civil";
import { EXTRA_PERIOD_FIGURES } from "./chronicle-figures-extra";
import { MORE_PERIOD_FIGURES } from "./chronicle-figures-more";
import { PERIOD_MONARCHS } from "./chronicle-monarchs";
import { PERIOD_ANNALS, PERIOD_FIGURES } from "./chronicle-people";
import { toMonthIndex } from "./chronicle-time";
import { EXTRA_DEFENSES } from "./defense-extra";
import { DEFENSE_SCHEDULE } from "./defense-schedule";
import { EXTRA_DIVISIONS } from "./division-extra";
import { DYNASTIC_TRANSITIONS } from "./dynastic-transitions";
import { MING_QING_PERIODS } from "./era-ming-qing";
import { PRE_QIN_PERIODS } from "./era-pre-qin";
import { QIN_HAN_PERIODS } from "./era-qin-han";
import { SONG_YUAN_PERIODS } from "./era-song-yuan";
import { SUI_TANG_PERIODS } from "./era-sui-tang";
import { WEI_JIN_PERIODS } from "./era-wei-jin";
import { ISLAND_SEAS } from "./island-seas";
import { EXTRA_MONARCHS } from "./monarch-supplement";
import { SUCCESSION_PATCHES, SUCCESSION_ZONES } from "./succession-transitions";
import { SUPPLEMENT_CONTROL, SUPPLEMENT_POLITIES, SUPPLEMENT_REGIONS } from "./supplement-regimes";
import { TERRITORY_EVOLUTION } from "./territory-evolution";
import { TERRITORY_PATCHES } from "./territory-patches";
import { TERRITORY_REGIONS } from "./territory-regions";
import type { ChronicleEra, ChronicleFigure, ChroniclePeriod, TerritoryPatch } from "./types";
import { UPRISING_PROFILES } from "./uprising-profiles";
import { UPRISING_SITES } from "./uprising-sites";
import { WAR_STATS } from "./war-stats";
import { ZONE_REGIONS } from "./zone-regions";

/**
 * 历代疆域编年总注册表：20 期按编年排序（startYear 升序）。
 * 各时代文件按上述顺序拼接，测试锁定编年有序性，因此这里的顺序就是时间轴顺序。
 * 编年速报与人物志按期的 id 从 chronicle-people 并入，数据文件本身保持
 * 「一期一文件」的几何/政区职责，不重复粘贴叙事文本。
 */
const BASE_PERIODS: readonly ChroniclePeriod[] = [
  ...PRE_QIN_PERIODS,
  ...QIN_HAN_PERIODS,
  ...WEI_JIN_PERIODS,
  ...SUI_TANG_PERIODS,
  ...SONG_YUAN_PERIODS,
  ...MING_QING_PERIODS,
];

export const CHRONICLE_PERIODS: readonly ChroniclePeriod[] = BASE_PERIODS.map((period) => {
  // 疆域演变：阶段环 / 起义军地盘 / 渐进 patch 按 id 并入，evolution 优先。
  const evolution = TERRITORY_EVOLUTION[period.id] ?? {};
  const patches: TerritoryPatch[] = [];
  const patchIds = new Set<string>();
  for (const patch of [
    ...(evolution.patches ?? []),
    ...(SUCCESSION_PATCHES[period.id] ?? []),
    ...(period.territoryPatches ?? TERRITORY_PATCHES[period.id] ?? []),
  ]) {
    if (patchIds.has(patch.id)) continue;
    patchIds.add(patch.id);
    patches.push(patch);
  }
  return {
    ...period,
    annals: period.annals ?? PERIOD_ANNALS[period.id] ?? [],
    polities: [
      ...period.polities.map((polity) => {
        const names = new Set((polity.islands ?? []).map((region) => region.name));
        return {
          ...polity,
          territoryStages: polity.territoryStages ?? evolution.stages?.[polity.id],
          territoryRegions: [
            ...(polity.territoryRegions ?? TERRITORY_REGIONS[period.id]?.[polity.id] ?? []),
            ...(SUPPLEMENT_REGIONS[period.id]?.[polity.id] ?? []),
          ].sort((a, b) => a.sinceYear - b.sinceYear || (a.sinceMonth ?? 1) - (b.sinceMonth ?? 1)),
          islands: [
            ...(polity.islands ?? []),
            ...(ISLAND_SEAS[period.id]?.[polity.id] ?? []).filter(
              (region) => !names.has(region.name),
            ),
          ],
        };
      }),
      ...(SUPPLEMENT_POLITIES[period.id] ?? []),
    ],
    control: [...(period.control ?? []), ...(SUPPLEMENT_CONTROL[period.id] ?? [])].sort(
      (a, b) => toMonthIndex(a.year, a.month ?? 1) - toMonthIndex(b.year, b.month ?? 1),
    ),
    controlZones: [
      ...(period.controlZones ?? []),
      ...(evolution.zones ?? []),
      ...(SUCCESSION_ZONES[period.id] ?? []),
    ].map((zone) => {
      const regions = zone.regions ?? ZONE_REGIONS[period.id]?.[zone.id] ?? [];
      return {
        ...zone,
        regions: [...regions].sort(
          (a, b) => a.sinceYear - b.sinceYear || (a.sinceMonth ?? 1) - (b.sinceMonth ?? 1),
        ),
      };
    }),
    territoryPatches: patches,
    context: (() => {
      const context = period.context ?? PERIOD_CONTEXTS[period.id] ?? {};
      const sites = UPRISING_SITES[period.id] ?? {};
      const profiles = UPRISING_PROFILES[period.id] ?? {};
      const baseMonarchs = PERIOD_MONARCHS[period.id] ?? context.monarchs ?? [];
      const seenMonarchs = new Set<string>();
      const monarchs = [...baseMonarchs, ...(EXTRA_MONARCHS[period.id] ?? [])].filter((entry) => {
        const key = `${entry.name}-${entry.startYear}`;
        if (seenMonarchs.has(key)) return false;
        seenMonarchs.add(key);
        return true;
      });
      const uprisings = context.uprisings?.map((uprising) => {
        const profile = profiles[uprising.name];
        return {
          ...uprising,
          ...(profile ?? {}),
          ll: uprising.ll ?? sites[uprising.name],
        };
      });
      return {
        ...context,
        monarchs,
        uprisings,
        primaryPolityId: context.primaryPolityId ?? period.polities[0]?.id,
      };
    })(),
    // 更替过程跨期存在（如新莽介于两汉之间），旧朝期与新朝期都要能看到。
    transitions: DYNASTIC_TRANSITIONS.filter(
      (transition) => transition.fromPeriodId === period.id || transition.toPeriodId === period.id,
    ),
    divisions: (() => {
      const names = new Set(period.divisions.map((division) => division.name));
      return [
        ...period.divisions,
        ...(EXTRA_DIVISIONS[period.id] ?? []).filter((division) => !names.has(division.name)),
      ];
    })(),
    defenses: (() => {
      const ids = new Set(period.defenses.map((defense) => defense.id));
      return [
        ...period.defenses,
        ...(EXTRA_DEFENSES[period.id] ?? []).filter((defense) => !ids.has(defense.id)),
      ].map((defense) => ({
        ...defense,
        ...(DEFENSE_SCHEDULE[period.id]?.[defense.id] ?? {}),
      }));
    })(),
    // 主档案 + 朝堂 / 王室 / 意难平 + 将领文官第二批；同期内同名以先出现者为准。
    figures: (() => {
      const result: ChronicleFigure[] = [];
      const names = new Set<string>();
      for (const source of [
        PERIOD_FIGURES[period.id] ?? [],
        EXTRA_PERIOD_FIGURES[period.id] ?? [],
        MORE_PERIOD_FIGURES[period.id] ?? [],
        CIVIL_PERIOD_FIGURES[period.id] ?? [],
      ]) {
        for (const figure of source) {
          if (names.has(figure.name)) continue;
          names.add(figure.name);
          result.push(figure);
        }
      }
      return result;
    })(),
    wars: period.wars.map((war) => ({
      ...war,
      scale: war.scale ?? WAR_STATS[war.id]?.scale,
      losses: war.losses ?? WAR_STATS[war.id]?.losses,
    })),
  };
});

/** 按时代分组（左侧编年目录的分组结构，组内保持编年顺序）。 */
export const CHRONICLE_ERAS: readonly ChronicleEra[] = [
  "pre-qin",
  "qin-han",
  "wei-jin",
  "sui-tang",
  "song-yuan",
  "ming-qing",
];

export function periodsOfEra(era: ChronicleEra): ChroniclePeriod[] {
  return CHRONICLE_PERIODS.filter((period) => period.era === era);
}

export function getChroniclePeriod(id: string): ChroniclePeriod {
  const period = CHRONICLE_PERIODS.find((entry) => entry.id === id);
  if (!period) {
    throw new Error(`未知编年时期: ${id}`);
  }
  return period;
}
