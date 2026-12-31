import { DYNASTIC_TRANSITIONS } from "./dynastic-transitions";
import { INTERREGNUMS } from "./interregnums";
import type {
  ChronicleAnnal,
  ChronicleEra,
  ChroniclePeriod,
  ControlZone,
  LngLat,
  WarEvent,
} from "./types";

/**
 * 编年时间模型：把「公元前 / 公元」年份换算成连续的**月份序号**。
 *
 * ── BC / AD 是什么 ────────────────────────────────────────────────────────
 * BC（Before Christ，公元前）与 AD（Anno Domini，公元后）是公元纪年的两个
 * 方向：BC 数字越大越早（BC 2070 早于 BC 221），AD 数字越大越晚。内部用
 * **负年份**表示 BC（BC 221 → year = -221），非负年份表示 AD。
 * 历史纪年**没有公元 0 年**：BC 1 的下一年的就是 AD 1。因此不能直接把
 * 年份当整数轴——那样 BC 1 → AD 1 之间会多出一个不存在的「0 年」，整条
 * 时间轴会错位一年。
 *
 * ── 计时（月份序号）从哪里开始、怎么算 ────────────────────────────────────
 * 1. 内部坐标不是「年」，而是**连续月份序号 monthIndex**，一月一格。
 * 2. 消掉「无 0 年」空洞的平移：year < 0（BC）时 shiftedYear = year + 1，
 *    否则 shiftedYear = year。于是 BC 1-12 → shiftedYear 0，AD 1-01 →
 *    shiftedYear 1，两者正好相邻，中间没有空洞。
 * 3. monthIndex = shiftedYear × 12 + (month - 1)。
 *    - 起点：本编年第一期「夏」startYear = -2070，即 BC 2070-01，
 *      monthIndex = (-2070 + 1) × 12 = **-24828**。
 *    - 终点：末期「清」endYear = 1912（宣统退位），AD 1912-12，
 *      monthIndex = 1912 × 12 + 11 = **22955**。
 *    - 全程约 47784 个月（约 3982 年），滑杆 min/max 就是这两个端点。
 * 4. 反向换算（fromMonthIndex）先 floor(index / 12) 得 shiftedYear，再在
 *    shiftedYear ≤ 0 时减 1 还原成 BC 年份——保证从序号还原出的年份永远
 *    不会是 0，且 BC/AD 交界严格连续。
 * 5. 所有推进（滑杆拖动、←/→ 逐月、播放定时器、URL ?date=）都只增减这个
 *    月份序号，再由 fromMonthIndex 翻译回可读的 BC/AD 年月；战役上线、
 *    控制变更、城池易主、疆域演变也都统一把日期折成 monthIndex 来比较。
 *    播放速度档是「每 250ms 推进几个月」（1/3/6/12/24/36/48），
 *    默认 12 即每步一年（约 4 年/秒）；这不是「每秒月数」。
 */

export interface ChronicleDate {
  /** 负数 = 公元前（如 -2070 = 前 2070 年），无 0 年。 */
  year: number;
  /** 1–12。 */
  month: number;
}

export const MONTHS_PER_YEAR = 12;

/** 年份 + 月份 → 连续月份序号（可跨公元前 / 公元后）。 */
export function toMonthIndex(year: number, month = 1): number {
  const shiftedYear = year < 0 ? year + 1 : year;
  return shiftedYear * MONTHS_PER_YEAR + (month - 1);
}

/** 连续月份序号 → 历史年月（无 0 年）。 */
export function fromMonthIndex(index: number): ChronicleDate {
  const shiftedYear = Math.floor(index / MONTHS_PER_YEAR);
  const month = (((index % MONTHS_PER_YEAR) + MONTHS_PER_YEAR) % MONTHS_PER_YEAR) + 1;
  const year = shiftedYear <= 0 ? shiftedYear - 1 : shiftedYear;
  return { year, month };
}

/** 年份显示：公元前用 BC、公元后用 AD（无公元 0 年）。 */
export function formatYear(year: number): string {
  return year < 0 ? `BC ${-year}` : `AD ${year}`;
}

/**
 * 解析可读日期（链接参数用）：`BC 221-03` / `AD 1840-12`。
 * 无公元 0 年，BC 年份内部用负数表示。
 */
export function parseFormattedDate(text: string): ChronicleDate | null {
  const match = /^(BC|AD)\s+(\d+)-(\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const month = Number(match[3]);
  if (month < 1 || month > 12) return null;
  return { year: match[1] === "BC" ? -Number(match[2]) : Number(match[2]), month };
}

/** 紧凑月份：AD 1840-12 / BC 221-03。 */
export function formatYearMonth(date: ChronicleDate): string {
  const month = String(date.month).padStart(2, "0");
  return `${formatYear(date.year)}-${month}`;
}

/** 人物生卒显示：有月份写「BC 259-05」，无考写「BC 259年（月无考）」。 */
export function formatBirthDeath(year: number | undefined, month?: number): string {
  if (year == null) return "生卒年无考";
  return month != null
    ? `${formatYear(year)}-${String(month).padStart(2, "0")}`
    : `${formatYear(year)}年（月无考）`;
}

/** 年 + 可选月 → 月份序号。 */
export function dateToMonth(year: number, month = 1): number {
  return toMonthIndex(year, month);
}

/**
 * 战争起始月份（战争数据只有年份，统一按当年 1 月上线）。
 * 解析口径与 territory-overlays 的 parseWarYearRange 一致：支持
 * 「约前1600」「前230 — 前221」「前202 — 公元8」，取第一个年份。
 */
export function warStartMonth(war: WarEvent): number {
  const re = /(前|公元)?\s*(\d+)/g;
  const match = re.exec(war.year);
  if (!match) return 0;
  const value = Number(match[2]);
  return toMonthIndex(match[1] === "前" ? -value : value, 1);
}

/** 期起始月份。 */
export function periodStartMonth(period: ChroniclePeriod): number {
  return toMonthIndex(period.startYear, 1);
}

/** 期结束月份（含当年 12 月）。 */
export function periodEndMonth(period: ChroniclePeriod): number {
  return toMonthIndex(period.endYear, 12);
}

/** 某月所属的期下标（最后一个 startMonth ≤ month 的期）。 */
export function getPeriodIndexForMonth(periods: readonly ChroniclePeriod[], month: number): number {
  let index = 0;
  for (let i = 0; i < periods.length; i += 1) {
    if (periodStartMonth(periods[i]) <= month) index = i;
  }
  return index;
}

/** 某月所属的期。 */
export function getPeriodForMonth(
  periods: readonly ChroniclePeriod[],
  month: number,
): ChroniclePeriod {
  return periods[getPeriodIndexForMonth(periods, month)];
}

/** 编年时间轴事件类型。 */
export type ChronicleEventKind =
  | "period"
  | "war"
  | "control"
  | "city"
  | "zone"
  | "interregnum"
  | "transition"
  | "territory";

export interface ChronicleEvent {
  month: number;
  kind: ChronicleEventKind;
  /** 全局期下标。 */
  periodIndex: number;
  /** 时间轴 hover 标题（短）。 */
  label: string;
  /** 时间轴 hover 说明（长）。 */
  detail: string;
  /** 关联政权（着色）。 */
  polityId?: string;
  /** 关联战争 id（点选跳转）。 */
  warId?: string;
}

/** 时代色带（底部进度条与速报标签共用）。 */
export interface EraBand {
  era: ChronicleEra;
  startMonth: number;
  endMonth: number;
}

/** 一期在时间轴上的色带（朝代进度）。 */
export interface PeriodBand {
  period: ChroniclePeriod;
  periodIndex: number;
  era: ChronicleEra;
  startMonth: number;
  endMonth: number;
}

/** 时代色带：从该时代第一期的起始月到最后一期的有效结束月。 */
export function buildEraBands(periods: readonly ChroniclePeriod[]): EraBand[] {
  const bands = new Map<ChronicleEra, EraBand>();
  for (const band of buildPeriodBands(periods)) {
    const current = bands.get(band.era);
    if (!current) {
      bands.set(band.era, {
        era: band.era,
        startMonth: band.startMonth,
        endMonth: band.endMonth,
      });
    } else {
      current.startMonth = Math.min(current.startMonth, band.startMonth);
      current.endMonth = Math.max(current.endMonth, band.endMonth);
    }
  }
  return [...bands.values()].sort((a, b) => a.startMonth - b.startMonth);
}

/**
 * 朝代色带：每期一条，按编年顺序。
 * 有效结束月取「下一期起始月 - 1」，与 getPeriodIndexForMonth 的归属规则
 * 完全一致——相邻色带首尾相接、不重叠，也不会出现「当前期在色带之外」。
 * 末期用自身 endYear 的 12 月收尾。
 */
export function buildPeriodBands(periods: readonly ChroniclePeriod[]): PeriodBand[] {
  return periods.map((period, periodIndex) => {
    const startMonth = periodStartMonth(period);
    const next = periods[periodIndex + 1];
    const endMonth = next
      ? Math.max(startMonth, periodStartMonth(next) - 1)
      : periodEndMonth(period);
    return {
      period,
      periodIndex,
      era: period.era,
      startMonth,
      endMonth,
    };
  });
}

/** 按阶段环演变的地盘：一个阶段一条进度记录（时间轴刻度与编年速报共用）。 */
export interface ZoneStageEntry {
  year: number;
  /** 原始阶段是否带月份；缺省时界面只显示年份。 */
  month: number | undefined;
  at: number;
  note: string;
  /** 相对上一阶段是扩大还是缩小。 */
  change: "扩张" | "收缩";
}

/** 经纬度多边形的有向面积（只用于比较阶段环的大小，不作实际面积）。 */
function ringArea(ring: readonly LngLat[]): number {
  let total = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    total += x1 * y2 - x2 * y1;
  }
  return Math.abs(total) / 2;
}

/**
 * 无逐块分区数据的地盘改按阶段环报进度，时间轴与编年速报上同样能看到
 * 「哪年扩到哪、哪年缩回去」。地盘出现的那个月已由生效年月与首条易主
 * 记录表达，同期同月的阶段不再重复。
 */
export function zoneStageEntries(zone: ControlZone): ZoneStageEntry[] {
  if (zone.regions?.length) return [];
  const covered = new Set(
    [
      zone.sinceYear != null ? `${zone.sinceYear}-${zone.sinceMonth ?? 1}` : null,
      ...(zone.changes ?? []).map((change) => `${change.year}-${change.month ?? 1}`),
    ].filter((key): key is string => key != null),
  );
  const entries: ZoneStageEntry[] = [];
  let previousArea = Number.POSITIVE_INFINITY;
  for (const stage of zone.ringStages ?? []) {
    const area = ringArea(stage.ring);
    if (stage.note && !covered.has(`${stage.year}-${stage.month ?? 1}`)) {
      entries.push({
        year: stage.year,
        month: stage.month,
        at: toMonthIndex(stage.year, stage.month ?? 1),
        note: stage.note,
        change: area >= previousArea ? "扩张" : "收缩",
      });
    }
    previousArea = area;
  }
  return entries;
}

/** 全站编年事件（时间轴刻度 + hover 提示）。 */
export function buildChronicleEvents(periods: readonly ChroniclePeriod[]): ChronicleEvent[] {
  const events: ChronicleEvent[] = [];
  periods.forEach((period, periodIndex) => {
    const start = periodStartMonth(period);
    events.push({
      month: start,
      kind: "period",
      periodIndex,
      label: period.display ?? period.name,
      detail: `${period.yearLabel} · ${period.polities.length} 政权`,
    });
    // 疆域区域：取得 / 失去各成一个刻度，时间轴上能直接看到「哪年多了哪块」。
    for (const polity of period.polities) {
      for (const region of polity.territoryRegions ?? []) {
        const gained = toMonthIndex(region.sinceYear, region.sinceMonth ?? 1);
        if (gained >= start) {
          events.push({
            month: gained,
            kind: "territory",
            periodIndex,
            label: `${polity.name} 取 ${region.name}`,
            detail: `${formatYear(region.sinceYear)} · ${region.note}`,
            polityId: polity.id,
          });
        }
        if (region.untilYear != null) {
          const lost = toMonthIndex(region.untilYear, region.untilMonth ?? 12);
          events.push({
            month: lost,
            kind: "territory",
            periodIndex,
            label: `${polity.name} 失 ${region.name}`,
            detail: `${formatYear(region.untilYear)} · ${region.untilNote ?? region.note}`,
            polityId: polity.id,
          });
        }
      }
    }
    for (const war of period.wars) {
      events.push({
        month: clampedWarEventMonth(periods, periodIndex, war),
        kind: "war",
        periodIndex,
        label: war.name,
        detail: `${war.year} · ${war.sideA} vs ${war.sideB}`,
        warId: war.id,
      });
    }
    for (const change of period.control ?? []) {
      events.push({
        month: toMonthIndex(change.year, change.month ?? 1),
        kind: "control",
        periodIndex,
        label: change.note,
        detail: `${formatYearMonth({ year: change.year, month: change.month ?? 1 })} · ${change.note}`,
        polityId: change.by ?? change.absorbed,
      });
    }
    for (const change of period.cityChanges ?? []) {
      events.push({
        month: toMonthIndex(change.year, change.month ?? 1),
        kind: "city",
        periodIndex,
        label: `${change.city}易主`,
        detail: `${formatYearMonth({ year: change.year, month: change.month ?? 1 })} · ${change.note}`,
        polityId: change.by ?? undefined,
      });
    }
    for (const zone of period.controlZones ?? []) {
      // 起义地盘逐块夺取 / 丢失：时间轴上标出「哪年打下哪块」。
      for (const region of zone.regions ?? []) {
        const gained = toMonthIndex(region.sinceYear, region.sinceMonth ?? 1);
        if (gained >= start) {
          events.push({
            month: gained,
            kind: "zone",
            periodIndex,
            label: `${zone.name} 取 ${region.name}`,
            detail: `${formatYear(region.sinceYear)} · ${region.note}`,
          });
        }
        if (region.untilYear != null) {
          events.push({
            month: toMonthIndex(region.untilYear, region.untilMonth ?? 12),
            kind: "zone",
            periodIndex,
            label: `${zone.name} 失 ${region.name}`,
            detail: `${formatYear(region.untilYear)} · ${region.untilNote ?? region.note}`,
          });
        }
      }
      for (const change of zone.changes ?? []) {
        events.push({
          month: toMonthIndex(change.year, change.month ?? 1),
          kind: "zone",
          periodIndex,
          label: `${zone.name}易主`,
          detail: `${formatYearMonth({ year: change.year, month: change.month ?? 1 })} · ${change.note ?? zone.note}`,
          polityId: change.by ?? undefined,
        });
      }
      for (const stage of zoneStageEntries(zone)) {
        if (stage.at < start) continue;
        events.push({
          month: stage.at,
          kind: "zone",
          periodIndex,
          label: `${zone.name}${stage.change}`,
          detail: `${stage.month != null ? formatYearMonth({ year: stage.year, month: stage.month }) : formatYear(stage.year)} · ${stage.note}`,
        });
      }
    }
  });
  // 朝代更替：只标「旧朝灭亡 / 新朝代立」那一步，避免与各阶段重复。
  for (const transition of DYNASTIC_TRANSITIONS) {
    const accession = [...transition.stages].reverse().find((stage) => stage.phase === "accession");
    if (!accession) continue;
    const at = toMonthIndex(accession.year, accession.month ?? 1);
    events.push({
      month: at,
      kind: "transition",
      periodIndex: getPeriodIndexForMonth(periods, at),
      label: `${transition.fromName} → ${transition.toName}`,
      detail: `${formatYear(transition.startYear)}—${formatYear(transition.endYear)} · ${transition.cause}`,
    });
  }
  // 交错期：起义 / 篡位起，到新朝真正站稳，显式标在两朝之间。
  for (const inter of INTERREGNUMS) {
    events.push({
      month: toMonthIndex(inter.year, 1),
      kind: "interregnum",
      periodIndex: getPeriodIndexForMonth(periods, toMonthIndex(inter.year, 1)),
      label: inter.label,
      detail: `${formatYear(inter.year)} — ${formatYear(inter.endYear)} · ${inter.detail}`,
    });
  }
  return events.sort((a, b) => a.month - b.month);
}

/** 期内「截至某月」最新开战的战争。 */
export function latestWarAtOrBeforeMonth(period: ChroniclePeriod, month: number): WarEvent | null {
  let found: WarEvent | null = null;
  for (const war of period.wars) {
    const start = warStartMonth(war);
    if (start <= month) {
      if (!found || start > warStartMonth(found)) found = war;
    }
  }
  return found;
}

/**
 * 战役在时间轴刻度上的落点：起始月 clamp 到所挂期（主朝代）的色带范围。
 * 楚汉诸役挂在秦期、官渡赤壁挂在三国期——历史上的开战年月早于主朝代立国，
 * 但用户读图时战役要跟随主朝代（起义 / 平叛 / 开疆拓土都在主朝代区段推进），
 * 刻度因此收进色带内；战役上线 / due 判断仍用真实 warStartMonth。
 */
export function clampedWarEventMonth(
  periods: readonly ChroniclePeriod[],
  periodIndex: number,
  war: WarEvent,
): number {
  const period = periods[periodIndex];
  const next = periods[periodIndex + 1];
  const endMonth = next ? periodStartMonth(next) - 1 : periodEndMonth(period);
  return Math.min(Math.max(warStartMonth(war), periodStartMonth(period)), endMonth);
}

/** 期内「截至某月」已开战但非当前部署的战争。 */
export function pastWarsAtOrBeforeMonth(
  period: ChroniclePeriod,
  month: number,
  activeId: string | null,
): WarEvent[] {
  return period.wars.filter((war) => war.id !== activeId && warStartMonth(war) <= month);
}

/** 编年速报视图条目。 */
export interface AnnalView extends ChronicleAnnal {
  month: number;
  /** 原始数据是否带月份（无月份时 UI 只显示年份，避免伪造「1 月」）。 */
  monthKnown: boolean;
}

/** 截至某月的编年速报（逆序：最新在上），并合并战争起始。 */
export function annalsAtOrBefore(period: ChroniclePeriod, month: number): AnnalView[] {
  const entries: AnnalView[] = [];
  for (const annal of period.annals ?? []) {
    const at = toMonthIndex(annal.year, annal.month ?? 1);
    if (at <= month) entries.push({ ...annal, month: at, monthKnown: annal.month != null });
  }
  for (const war of period.wars) {
    const at = warStartMonth(war);
    if (at > month) continue;
    entries.push({
      year: fromMonthIndex(at).year,
      month: at,
      monthKnown: false,
      kind: "war",
      text: `${war.name}：${war.brief}`,
      polityId: undefined,
    });
  }
  // 交错期只在本期时间范围内出现在速报里，避免每条都被各期重复列出。
  for (const inter of INTERREGNUMS) {
    const at = toMonthIndex(inter.year, 1);
    if (at < periodStartMonth(period) || at > periodEndMonth(period)) continue;
    if (at > month) continue;
    entries.push({
      year: inter.year,
      month: at,
      monthKnown: false,
      kind: "politics",
      text: `${inter.label}：${inter.detail}`,
      polityId: undefined,
    });
  }
  // 更替进程：速报只收「代立」这一决定性节点，完整阶段在右栏「朝代更替」里读，
  // 避免六七个阶段把当期速报占满、挤掉其他事件。
  for (const transition of DYNASTIC_TRANSITIONS) {
    if (transition.fromPeriodId !== period.id && transition.toPeriodId !== period.id) continue;
    const accession = [...transition.stages].reverse().find((stage) => stage.phase === "accession");
    if (!accession) continue;
    const at = toMonthIndex(accession.year, accession.month ?? 1);
    if (at < periodStartMonth(period) || at > periodEndMonth(period) || at > month) continue;
    entries.push({
      year: accession.year,
      month: at,
      monthKnown: accession.month != null,
      kind: "politics",
      text: `${transition.fromName}→${transition.toName}：${accession.note}`,
      polityId: undefined,
    });
  }
  // 疆域得失：与速报同权，按月份先后进入编年。
  for (const polity of period.polities) {
    for (const region of polity.territoryRegions ?? []) {
      const gained = toMonthIndex(region.sinceYear, region.sinceMonth ?? 1);
      if (gained >= periodStartMonth(period) && gained <= month) {
        entries.push({
          year: region.sinceYear,
          month: gained,
          monthKnown: region.sinceMonth != null,
          kind: "territory",
          text: `${polity.name}取${region.name}：${region.note}`,
          polityId: polity.id,
        });
      }
      if (region.untilYear != null) {
        const lost = toMonthIndex(region.untilYear, region.untilMonth ?? 12);
        if (lost >= periodStartMonth(period) && lost <= month) {
          entries.push({
            year: region.untilYear,
            month: lost,
            monthKnown: region.untilMonth != null,
            kind: "territory",
            text: `${polity.name}失${region.name}：${region.untilNote ?? region.note}`,
            polityId: polity.id,
          });
        }
      }
    }
  }
  // 起义地盘：逐块取得 / 丢失并入速报（与疆域得失同权）。
  for (const zone of period.controlZones ?? []) {
    for (const region of zone.regions ?? []) {
      const gained = toMonthIndex(region.sinceYear, region.sinceMonth ?? 1);
      if (gained >= periodStartMonth(period) && gained <= month) {
        entries.push({
          year: region.sinceYear,
          month: gained,
          monthKnown: region.sinceMonth != null,
          kind: "politics",
          text: `${zone.name}取${region.name}：${region.note}`,
          polityId: zone.polityId,
        });
      }
      if (region.untilYear != null) {
        const lost = toMonthIndex(region.untilYear, region.untilMonth ?? 12);
        if (lost >= periodStartMonth(period) && lost <= month) {
          entries.push({
            year: region.untilYear,
            month: lost,
            monthKnown: region.untilMonth != null,
            kind: "politics",
            text: `${zone.name}失${region.name}：${region.untilNote ?? region.note}`,
            polityId: zone.polityId,
          });
        }
      }
    }
    // 按阶段环演变的地盘：每个阶段的扩张 / 收缩与逐块得失同权进速报。
    for (const stage of zoneStageEntries(zone)) {
      if (stage.at >= periodStartMonth(period) && stage.at <= month) {
        entries.push({
          year: stage.year,
          month: stage.at,
          monthKnown: stage.month != null,
          kind: "politics",
          text: `${zone.name}${stage.change}：${stage.note}`,
          polityId: zone.polityId,
        });
      }
    }
  }
  for (const change of period.control ?? []) {
    const at = toMonthIndex(change.year, change.month ?? 1);
    if (at > month) continue;
    entries.push({
      year: change.year,
      month: at,
      monthKnown: change.month != null,
      kind: "territory",
      text: change.note,
      polityId: change.by ?? change.absorbed,
    });
  }
  for (const change of period.cityChanges ?? []) {
    const at = toMonthIndex(change.year, change.month ?? 1);
    if (at > month) continue;
    entries.push({
      year: change.year,
      month: at,
      monthKnown: change.month != null,
      kind: "territory",
      text: `${change.city}：${change.note}`,
      polityId: change.by ?? undefined,
    });
  }
  // 去重（同一月同一文本），按月份倒序
  const seen = new Set<string>();
  return entries
    .sort((a, b) => b.month - a.month)
    .filter((entry) => {
      const key = `${entry.month}/${entry.kind}/${entry.text}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** 月份在 [min, max] 内的比例（0–1）。 */
export function monthRatio(month: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.max(0, Math.min(1, (month - min) / (max - min)));
}
