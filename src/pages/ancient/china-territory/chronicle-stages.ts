import { PERIOD_MONARCHS } from "./chronicle-monarchs";
import { toMonthIndex } from "./chronicle-time";
import type {
  ChronicleContext,
  ChronicleFigure,
  ChroniclePeriod,
  DynasticTransition,
  MonarchKind,
  PeriodMonarch,
  PeriodUprising,
  TerritoryRegion,
  TerritoryStage,
  TransitionPhase,
  TransitionStage,
  UprisingPhase,
  UprisingStage,
  WarEvent,
} from "./types";

/**
 * 阶段解析：把「起点—终点」的静态记录拆成时间轴上的当前阶段。
 *
 * 所有函数都以连续月份序号为输入（见 chronicle-time），月份缺失时按
 * 1 月 / 12 月处理，并在返回的 `monthKnown` 里如实说明，避免把「年」写成「月」。
 */

export const MONARCH_KIND_LABELS: Record<MonarchKind, string> = {
  emperor: "皇帝",
  khan: "可汗",
  khagan: "大汗",
  king: "王",
  tsenpo: "赞普",
  regent: "摄政",
  leader: "首领",
};

/**
 * 非汉族并立政权：君主称「大汗」而不称「皇帝」。
 *
 * 口径（与地图标注一致）：
 * - 汉族王朝（夏商周秦汉晋隋唐宋明…）→ 皇帝；
 * - 与中原并立的少数民族政权（辽、金、西夏、北魏、吐蕃、大理、匈奴、突厥…）
 *   → 大汗（吐蕃按数据保留「赞普」）；
 * - 元、清这类由少数民族建立、但完成统一的王朝仍称皇帝——此处不改成大汗。
 * 数据里显式写了 kind 的条目以数据为准（草原政权本来就标了可汗 / 大汗）。
 */
const NON_HAN_PEER_REGIME =
  /辽|契丹|西夏|党项|金|女真|北魏|东魏|西魏|北齐|北周|吐蕃|匈奴|突厥|回鹘|回纥|柔然|高昌|吐蕃|大理|南诏|高丽|高句丽|渤海|交趾|吐谷浑|鲜卑|乌孙|龟兹|于阗|楼兰|车师|敕勒|铁勒|薛延陀|黠戛斯|沙陀|瓦剌|鞑靼|准噶尔|高车|百济|新罗|林邑|占城/;

export function effectiveMonarchKind(
  monarch: Pick<PeriodMonarch, "kind" | "startYear">,
  polityName: string | null | undefined,
): MonarchKind {
  if (monarch.kind) return monarch.kind;
  if (polityName && NON_HAN_PEER_REGIME.test(polityName)) return "khagan";
  // 先秦未有「皇帝」之称：周天子与诸侯一律称王。
  if (monarch.startYear <= -221) return "king";
  return "emperor";
}

/** 君主称谓（皇帝 / 大汗 / 赞普 / 王…）：控制条、时间轴、君主表共用一套口径。 */
export function monarchKindLabel(
  monarch: Pick<PeriodMonarch, "kind" | "startYear">,
  polityName: string | null | undefined,
): string {
  return MONARCH_KIND_LABELS[effectiveMonarchKind(monarch, polityName)];
}

/** 事件类别色：与政权色分开，避免「起义」和「某政权」混色。 */
export const EVENT_COLORS = {
  uprising: "#e8734a",
  war: "#7fa7d8",
  transition: "#d8b25c",
  territory: "#8fbf9b",
  annex: "#9aa4b2",
} as const;

/** 人物立场色（与原 CSS 的 is-loyal / is-treacherous / is-notable 对应）。 */
export const FIGURE_COLORS = {
  loyal: "#6faf8f",
  treacherous: "#ff5c47",
  notable: "#58a6ff",
} as const;

/** 更替阶段色：从起事到代立，颜色由暖到冷，表示「民变 → 新朝」。 */
export const TRANSITION_PHASE_COLORS: Record<TransitionPhase, string> = {
  uprising: "#e8734a",
  spread: "#e0995a",
  army: "#d8b25c",
  regime: "#b9c46a",
  turning: "#9aa4b2",
  decisive: "#7fb7a6",
  accession: "#6f9fd8",
};

/** 起义阶段色。 */
export const UPRISING_PHASE_COLORS: Record<UprisingPhase, string> = {
  outbreak: "#e8734a",
  spread: "#dc8a52",
  army: "#d8b25c",
  regime: "#b9c46a",
  turning: "#9aa4b2",
  decisive: "#8fa8c8",
  suppressed: "#8b7f86",
  victory: "#6f9fd8",
};

/** 阶段解析结果。 */
export interface StagePosition<T> {
  /** 当前生效阶段（尚未开始 / 已结束后为 null）。 */
  stage: T | null;
  index: number;
  status: "before" | "active" | "after";
  /** 起止月份（用于进度条）。 */
  startMonth: number;
  endMonth: number;
  /** 0–1 进度。 */
  progress: number;
}

function monthOf(year: number, month?: number, fallback = 1): number {
  return toMonthIndex(year, month ?? fallback);
}

/** 当前月在位的全部君主（分裂期可能同时有多位；含大汗 / 赞普 / 摄政）。 */
export function monarchsAt(context: ChronicleContext | undefined, month: number): PeriodMonarch[] {
  const primary = context?.primaryPolityId;
  // 主朝君主排在并立政权之前：时间轴读数先读「唐高祖」，再读突厥可汗。
  const rank = (monarch: PeriodMonarch) =>
    monarch.polityId == null || monarch.polityId === primary ? 0 : 1;
  return (context?.monarchs ?? [])
    .filter(
      (monarch) =>
        monthOf(monarch.startYear, monarch.startMonth) <= month &&
        month <= monthOf(monarch.endYear, monarch.endMonth, 12),
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        monthOf(a.startYear, a.startMonth) - monthOf(b.startYear, b.startMonth),
    );
}

/** 按政权分组的君主：不同国家的君主不混在同一列（宋、辽、西夏各成一组）。 */
export interface MonarchGroup {
  polityId: string | null;
  polityName: string;
  color: string;
  /** 本月在位者。 */
  reigning: PeriodMonarch[];
  /** 本期全部君主（含未即位 / 已故），按即位时间排序。 */
  all: PeriodMonarch[];
}

export function monarchGroups(period: ChroniclePeriod, month: number): MonarchGroup[] {
  const sequence = monarchSequence(period);
  const reigning = new Set(monarchsAt(period.context, month));
  const groups: MonarchGroup[] = [];
  const byId = new Map<string | null, MonarchGroup>();
  // 先按本期政权顺序建组（主朝在前），再补无 polityId 的一组。
  const order = [...period.polities.map((polity) => polity.id), null];
  for (const id of order) {
    const polity = period.polities.find((entry) => entry.id === id) ?? null;
    const group: MonarchGroup = {
      polityId: id,
      polityName: polity?.name ?? "未标注政权",
      color: polity?.color ?? "#b08d57",
      reigning: [],
      all: [],
    };
    byId.set(id, group);
    groups.push(group);
  }
  for (const monarch of sequence) {
    const id = monarch.polityId ?? null;
    const group = byId.get(id);
    if (!group) continue;
    group.all.push(monarch);
    if (reigning.has(monarch)) group.reigning.push(monarch);
  }
  return groups.filter((group) => group.all.length > 0);
}

/** 某期全部君主（含尚未即位者），按即位时间排序；用于君主条与年表。 */
export function monarchSequence(period: ChroniclePeriod): readonly PeriodMonarch[] {
  const list = period.context?.monarchs ?? PERIOD_MONARCHS[period.id] ?? [];
  return list
    .slice()
    .sort((a, b) => monthOf(a.startYear, a.startMonth) - monthOf(b.startYear, b.startMonth));
}

/**
 * 某年在世的人物：生卒年与该年相抵者剔除；有纪年者排前（生卒俱全者再按生年），
 * 缺生卒年的「事迹在本期」人物保持档案顺序排后。右栏「人物动态」只列前几位，
 * 无纪年的人物不应把当月确实在世的人（如元末的朱元璋）挤出列表。
 */
export function livingFiguresAt(
  figures: readonly ChronicleFigure[],
  year: number,
): ChronicleFigure[] {
  const rank = (figure: ChronicleFigure) =>
    figure.birthYear != null && figure.deathYear != null
      ? 0
      : figure.birthYear != null || figure.deathYear != null
        ? 1
        : 2;
  const living = figures.filter(
    (figure) =>
      (figure.birthYear == null || figure.birthYear <= year) &&
      (figure.deathYear == null || figure.deathYear >= year),
  );
  return living
    .map((figure, index) => ({ figure, index }))
    .sort(
      (a, b) =>
        rank(a.figure) - rank(b.figure) ||
        (a.figure.birthYear ?? 0) - (b.figure.birthYear ?? 0) ||
        a.index - b.index,
    )
    .map((entry) => entry.figure);
}

/** 起义的当前阶段（按 stages 顺序解析）。 */
export function uprisingStageAt(
  uprising: PeriodUprising,
  month: number,
): StagePosition<UprisingStage> {
  const stages = uprising.stages ?? [];
  const first = stages[0];
  const startMonth = first
    ? monthOf(first.year, first.month)
    : monthOf(uprising.startYear, uprising.startMonth);
  const last = stages[stages.length - 1];
  const endMonth = last
    ? monthOf(last.year, last.month, 12)
    : monthOf(uprising.endYear, uprising.endMonth, 12);
  let index = -1;
  for (let i = 0; i < stages.length; i += 1) {
    if (monthOf(stages[i].year, stages[i].month) <= month) index = i;
    else break;
  }
  const status: StagePosition<UprisingStage>["status"] =
    stages.length === 0
      ? month < startMonth
        ? "before"
        : month > endMonth
          ? "after"
          : "active"
      : index < 0
        ? "before"
        : month > endMonth
          ? "after"
          : "active";
  return {
    stage: index >= 0 ? stages[index] : null,
    index,
    status,
    startMonth,
    endMonth,
    progress:
      endMonth > startMonth
        ? Math.max(0, Math.min(1, (month - startMonth) / (endMonth - startMonth)))
        : 1,
  };
}

/** 某期涉及的朝代更替（旧朝期或新朝期都返回）。 */
export function transitionsOfPeriod(
  transitions: readonly DynasticTransition[],
  periodId: string,
): DynasticTransition[] {
  return transitions.filter(
    (transition) => transition.fromPeriodId === periodId || transition.toPeriodId === periodId,
  );
}

/** 更替进程在当前月的阶段。 */
export function transitionStageAt(
  transition: DynasticTransition,
  month: number,
): StagePosition<TransitionStage> {
  const stages = transition.stages;
  const startMonth = monthOf(stages[0].year, stages[0].month);
  const last = stages[stages.length - 1];
  const endMonth = monthOf(last.year, last.month, 12);
  let index = -1;
  for (let i = 0; i < stages.length; i += 1) {
    if (monthOf(stages[i].year, stages[i].month) <= month) index = i;
    else break;
  }
  return {
    stage: index >= 0 ? stages[index] : null,
    index,
    status: index < 0 ? "before" : month > endMonth ? "after" : "active",
    startMonth,
    endMonth,
    progress:
      endMonth > startMonth
        ? Math.max(0, Math.min(1, (month - startMonth) / (endMonth - startMonth)))
        : 1,
  };
}

/** 「先起义、后成军、再立国」的判定：阶段里同时出现 army 与 regime/accession。 */
export function becameRegularArmy(transition: DynasticTransition): boolean {
  const phases = new Set(transition.stages.map((stage) => stage.phase));
  return phases.has("army") && (phases.has("regime") || phases.has("accession"));
}

/** 战役阶段的时间（解析「前230」「755 十一月」这类史书式表述）。 */
export interface ParsedWarPhase {
  month: number;
  label: string;
  text: string;
  monthKnown: boolean;
}

const CHINESE_MONTHS: Record<string, number> = {
  正: 1,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
  十一: 11,
  十二: 12,
};

/** 解析战役阶段年份；月无载时不猜测月份（month = 1，monthKnown = false）。 */
export function parseWarPhase(phase: { year: string; text: string }): ParsedWarPhase | null {
  const yearMatch = /(前|公元)?\s*(\d+)/.exec(phase.year);
  if (!yearMatch) return null;
  const year = yearMatch[1] === "前" ? -Number(yearMatch[2]) : Number(yearMatch[2]);
  const monthMatch = /(十一|十二|正|[一二三四五六七八九十])\s*月/.exec(phase.year);
  const month = monthMatch ? CHINESE_MONTHS[monthMatch[1]] : 1;
  return {
    month: toMonthIndex(year, month),
    label: phase.year,
    text: phase.text,
    monthKnown: Boolean(monthMatch),
  };
}

/** 战役按时间的阶段序列。 */
export function warTimeline(war: WarEvent): ParsedWarPhase[] {
  return (war.phases ?? [])
    .map(parseWarPhase)
    .filter((phase): phase is ParsedWarPhase => phase != null)
    .sort((a, b) => a.month - b.month);
}

/** 战役当前阶段（最后一个 ≤ 当前月者）。 */
export function warPhaseAt(war: WarEvent, month: number): ParsedWarPhase | null {
  let found: ParsedWarPhase | null = null;
  for (const phase of warTimeline(war)) {
    if (phase.month <= month) found = phase;
    else break;
  }
  return found;
}

/** 疆域阶段序列（按期、按政权）；active 标记当前月所处阶段。 */
export interface TerritoryStageView {
  polityId: string;
  polityName: string;
  color: string;
  stage: TerritoryStage;
  startMonth: number;
  endMonth: number;
  active: boolean;
}

/** 区域时间线视图：每一块地的取得 / 失去与当前状态。 */
export interface TerritoryRegionView {
  polityId: string;
  polityName: string;
  color: string;
  region: TerritoryRegion;
  startMonth: number;
  endMonth: number;
  status: "future" | "active" | "lost";
}

export function territoryRegionViews(
  period: ChroniclePeriod,
  month: number,
): TerritoryRegionView[] {
  const views: TerritoryRegionView[] = [];
  for (const polity of period.polities) {
    for (const region of polity.territoryRegions ?? []) {
      const startMonth = monthOf(region.sinceYear, region.sinceMonth);
      const endMonth =
        region.untilYear != null
          ? monthOf(region.untilYear, region.untilMonth, 12)
          : monthOf(period.endYear, 12, 12);
      const status: TerritoryRegionView["status"] =
        month < startMonth ? "future" : month > endMonth ? "lost" : "active";
      views.push({
        polityId: polity.id,
        polityName: polity.name,
        color: polity.color,
        region,
        startMonth,
        endMonth,
        status,
      });
    }
  }
  return views.sort((a, b) => a.startMonth - b.startMonth);
}

export function territoryStageViews(period: ChroniclePeriod, month: number): TerritoryStageView[] {
  const views: TerritoryStageView[] = [];
  for (const polity of period.polities) {
    const stages = polity.territoryStages ?? [];
    for (let i = 0; i < stages.length; i += 1) {
      const stage = stages[i];
      const next = stages[i + 1];
      const startMonth = monthOf(stage.sinceYear, stage.sinceMonth);
      const endMonth =
        stage.untilYear != null
          ? monthOf(stage.untilYear, stage.untilMonth, 12)
          : next
            ? monthOf(next.sinceYear, next.sinceMonth) - 1
            : monthOf(period.endYear, 12, 12);
      views.push({
        polityId: polity.id,
        polityName: polity.name,
        color: polity.color,
        stage,
        startMonth,
        endMonth,
        active: month >= startMonth && month <= endMonth,
      });
    }
  }
  return views.sort((a, b) => a.startMonth - b.startMonth);
}
