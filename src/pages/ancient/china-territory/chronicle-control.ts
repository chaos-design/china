import { toMonthIndex } from "./chronicle-time";
import { clipRingToRect, clipRingToRegion } from "./territory-clip";
import { ringArea } from "./territory-geometry";
import { interpolateRing } from "./territory-interpolation";
import type {
  ChroniclePeriod,
  ChroniclePolity,
  CityChange,
  ControlChange,
  ControlZone,
  LngLat,
  LooseZone,
  TerritoryRegion,
  TerritoryStage,
} from "./types";

/**
 * 疆域控制解析：把「按年份记录的控制变更」折叠成当前月份的一张控制图。
 *
 * 规则（与用户口径一致）：
 * - 一个政权在某月被吞并后，它的疆域环整体转归接管方，不再单独绘制；
 *   接管方若后来又被吞并，则连同先前并入的疆域继续向上转移（链式）。
 * - 同一块区域在任一月份只有一个控制方，不会出现 A、B 同时控制。
 * - 城级变更只改城标注的归属（颜色 / 控制方 / 「易主」标签），
 *   疆域大环仍由政权级变更负责。
 */

export interface ResolvedRing {
  /** 当前控制方。 */
  polity: ChroniclePolity;
  ring: readonly LngLat[];
  /** own=原有；absorbed=吞并；gain=战争所得；loss=战争所失（虚线旧疆）。 */
  kind: "own" | "absorbed" | "gain" | "loss" | "island" | "sea";
  /** 原属政权 / 外部势力（absorbed、gain、loss 时）。 */
  fromPolity?: ChroniclePolity | null;
  /** 外部势力名（无对应 polity 时）。 */
  fromName?: string;
  /** 变更年份。 */
  sinceYear?: number;
  /** 关联战争 id。 */
  warId?: string;
  /** 一句话编年说明。 */
  note?: string;
  /** 当前阶段 id（疆域阶段演变时，用于签名与 tooltip）。 */
  stageId?: string;
  /** 插值进度键：过渡期内逐月变化，确保中间环触发地图重绘。 */
  ringKey?: string;
  /** 阶段性质：rise/peak/decline（读图着色）。 */
  phase?: "rise" | "peak" | "decline";
}

export interface ResolvedPolity {
  polity: ChroniclePolity;
  /** 当前有效疆域环（本政权 + 已吞并政权）。 */
  rings: ResolvedRing[];
  /** 已吞并政权名（按并入时间）。 */
  absorbedNames: string[];
  /** 当前是否仍在本期图面上（未被吞并）。 */
  active: boolean;
  /** 被谁吞并（active = false 时）。 */
  absorbedBy?: ChroniclePolity | null;
  /** 被吞并年份。 */
  absorbedYear?: number;
}

export interface ResolvedCity {
  name: string;
  ll: LngLat;
  note?: string;
  kind: "capital" | "city";
  /** 都城等级（kind = capital 时）。 */
  capitalKind?: "main" | "secondary";
  /** 当前控制方（可能为 null = 失守 / 无人控制）。 */
  polity: ChroniclePolity | null;
  /** 原属政权。 */
  originPolity: ChroniclePolity;
  /** 当前生效的最后一条城级变更。 */
  change?: CityChange;
  /** 是否已易主。 */
  changed: boolean;
}

export interface ResolvedZone {
  zone: ControlZone;
  /** 当前月份的最大一块范围（标签与兼容用途）。 */
  ring: readonly LngLat[];
  /** 当前月份的全部地块（区域时间线可能有多块）。 */
  rings: readonly { ring: readonly LngLat[]; region: TerritoryRegion | null }[];
  polity: ChroniclePolity | null;
  /** 当前生效的最后一条变更。 */
  change?: {
    year: number;
    month?: number;
    by: string | null;
    note?: string;
  };
  /** 当前范围阶段的说明（起义地盘从小到大的读图提示）。 */
  stageNote?: string;
}

export interface ResolvedPeriod {
  month: number;
  /** 当前仍存在的政权（含其已并入的疆域环）。 */
  activePolities: ResolvedPolity[];
  /** 全部政权（含已吞并），便于查色 / 显示「已并入」。 */
  polities: ResolvedPolity[];
  /** 当前月份的全部城（都城 + 重要城市）。 */
  cities: ResolvedCity[];
  /** 局部控制区。 */
  zones: ResolvedZone[];
  /** 截至当前月份的控制变更（倒序）。 */
  controlHistory: ControlChange[];
  /** 截至当前月份的城级变更（倒序）。 */
  cityHistory: CityChange[];
  /** 最近 12 个月内生效的变更（用于速报高亮）。 */
  recentChanges: ControlChange[];
}

function changeMonth(change: { year: number; month?: number }): number {
  return toMonthIndex(change.year, change.month ?? 1);
}

function endMonth(untilYear: number, untilMonth?: number): number {
  return toMonthIndex(untilYear, untilMonth ?? 12);
}

/** 阶段切换后用 12 个月把上一环连续生长到新环，而不是整块硬切。 */
const STAGE_TRANSITION_MONTHS = 12;

interface StageResolution {
  stage: TerritoryStage;
  ring: readonly LngLat[];
  ringKey: string;
}

/**
 * 疆域阶段：在 since(含)–until(含) 区间内取最后一个生效的阶段，
 * 并在生效后的 12 个月内与上一阶段环做几何插值，使疆域连续扩缩。
 */
function territoryStageAt(
  stages: readonly TerritoryStage[] | undefined,
  month: number,
): StageResolution | null {
  if (!stages?.length) return null;
  let found: TerritoryStage | null = null;
  let foundIndex = -1;
  for (let i = 0; i < stages.length; i += 1) {
    const stage = stages[i];
    if (toMonthIndex(stage.sinceYear, stage.sinceMonth ?? 1) > month) break;
    const until =
      stage.untilYear != null
        ? endMonth(stage.untilYear, stage.untilMonth)
        : Number.POSITIVE_INFINITY;
    if (month <= until) {
      found = stage;
      foundIndex = i;
    }
  }
  if (!found) return null;
  const start = toMonthIndex(found.sinceYear, found.sinceMonth ?? 1);
  const previous = foundIndex > 0 ? stages[foundIndex - 1] : null;
  if (previous && month >= start && month < start + STAGE_TRANSITION_MONTHS) {
    const progress = (month - start + 1) / STAGE_TRANSITION_MONTHS;
    return {
      stage: found,
      ring: interpolateRing(previous.ring, found.ring, progress),
      ringKey: `${found.id}:${progress.toFixed(2)}`,
    };
  }
  return { stage: found, ring: found.ring, ringKey: found.id };
}

/** 从按年月排列的环阶段中取当前月实际生效的环（缺省回落到 base）。 */
function stagedRingAt<T extends { year: number; month?: number; ring: readonly LngLat[] }>(
  stages: readonly T[] | undefined,
  month: number,
  base: readonly LngLat[],
): { ring: readonly LngLat[]; entry: T | null } {
  if (!stages?.length) return { ring: base, entry: null };
  let found: T | null = null;
  for (const stage of stages) {
    if (changeMonth(stage) <= month) found = stage;
    else break;
  }
  return found ? { ring: found.ring, entry: found } : { ring: base, entry: null };
}

/**
 * 当前月仍保有的疆域区域：取得年 ≤ 当前月 ≤ 失去年，逐块与最大疆域求交。
 * 返回 null 表示该政权没有区域时间线，交给阶段环逻辑处理。
 */
function activeRegionRings(
  polity: ChroniclePolity,
  month: number,
): { region: TerritoryRegion; ring: LngLat[] }[] | null {
  const regions = polity.territoryRegions;
  if (!regions?.length) return null;
  const active: { region: TerritoryRegion; ring: LngLat[] }[] = [];
  for (const region of regions) {
    if (toMonthIndex(region.sinceYear, region.sinceMonth ?? 1) > month) continue;
    if (
      region.untilYear != null &&
      month > toMonthIndex(region.untilYear, region.untilMonth ?? 12)
    ) {
      continue;
    }
    const pieces = clipRingToRegion(polity.territory, region);
    for (const ring of pieces) active.push({ region, ring });
  }
  return active;
}

/** 当前月生效的羁縻范围（时间窗按月份取舍）；全期的 looseTerritory 不在此列。 */
export function activeLooseZones(polity: ChroniclePolity, month: number): readonly LooseZone[] {
  return (polity.looseZones ?? []).filter((zone) => {
    if (zone.sinceYear != null && month < toMonthIndex(zone.sinceYear, zone.sinceMonth ?? 1)) {
      return false;
    }
    return !(zone.untilYear != null && month > endMonth(zone.untilYear, zone.untilMonth));
  });
}

/** 地盘的区域时间线：以当前阶段的势力轮廓为底图，只保留仍保有的分区。 */
function activeZoneRings(
  zone: ControlZone,
  month: number,
): { ring: LngLat[]; region: TerritoryRegion }[] | null {
  if (!zone.regions?.length) return null;
  // 裁剪底图取「当前阶段的势力轮廓」而不是最大外接矩形：分区矩形只负责
  // 圈出此刻还保有的地盘范围，外缘仍沿势力本身的轮廓走，不再是若干方块拼接。
  const { ring: base } = stagedRingAt(zone.ringStages, month, zone.ring);
  const active: { ring: LngLat[]; region: TerritoryRegion }[] = [];
  for (const region of zone.regions) {
    if (toMonthIndex(region.sinceYear, region.sinceMonth ?? 1) > month) continue;
    if (
      region.untilYear != null &&
      month > toMonthIndex(region.untilYear, region.untilMonth ?? 12)
    ) {
      continue;
    }
    const ring = clipRingToRect(base, region.clip);
    if (ring) active.push({ ring, region });
  }
  return active.length > 0 ? active : [];
}

/** 粗算环面积（包围盒），仅用于挑最大地块做标签锚点。 */
function ringAreaApprox(ring: readonly LngLat[]): number {
  const xs = ring.map((point) => point[0]);
  const ys = ring.map((point) => point[1]);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

/**
 * 解析结果缓存（按期对象 + 月份）：同一帧内主图、小地图、图例、右栏各自调用
 * buildCapitalSpecs / buildCitySpecs / buildPolitySpecs 等都会解析一次控制图，
 * 播放 / 拖动时逐月重复计算；缓存后只有新月份才真正解析。
 */
const resolvedCache = new WeakMap<ChroniclePeriod, Map<number, ResolvedPeriod>>();
const RESOLVED_CACHE_LIMIT = 256;

/** 解析某期在某月的控制状态。 */
export function resolvePeriodAt(period: ChroniclePeriod, month: number): ResolvedPeriod {
  let months = resolvedCache.get(period);
  if (!months) {
    months = new Map();
    resolvedCache.set(period, months);
  }
  const cached = months.get(month);
  if (cached) return cached;
  const resolved = resolvePeriodAtUncached(period, month);
  if (months.size >= RESOLVED_CACHE_LIMIT) {
    months.delete(months.keys().next().value as number);
  }
  months.set(month, resolved);
  return resolved;
}

function resolvePeriodAtUncached(period: ChroniclePeriod, month: number): ResolvedPeriod {
  const byId = new Map(period.polities.map((polity) => [polity.id, polity]));
  const changes = (period.control ?? [])
    .filter((change) => changeMonth(change) <= month)
    .sort((a, b) => changeMonth(a) - changeMonth(b));
  const absorbedAt = new Map<string, ControlChange>();
  for (const change of changes) absorbedAt.set(change.absorbed, change);

  /** 沿吞并链找最终控制方；null = 无人接管。 */
  function finalOwner(polityId: string): string | null {
    let current = polityId;
    const seen = new Set<string>();
    while (absorbedAt.has(current) && !seen.has(current)) {
      seen.add(current);
      const change = absorbedAt.get(current)!;
      if (change.by === null) return null;
      if (change.by === current) return current;
      current = change.by;
    }
    return current;
  }

  // 每个政权最终归属
  const ownerOf = new Map<string, string | null>();
  for (const polity of period.polities) {
    ownerOf.set(polity.id, absorbedAt.has(polity.id) ? finalOwner(polity.id) : polity.id);
  }

  const polities: ResolvedPolity[] = period.polities.map((polity) => {
    const absorbed = absorbedAt.get(polity.id);
    // 被有主吞并的政权在变更后 12 个月内仍留在图面，作「退场底图」：
    // 全疆域继续绘制，接管方逐月生长的环（absorbed）由场景的 claimed 机制从其
    // 填充里扣掉，色界逐月推移；无人接管（by: null，「退出图面」）不留场，
    // 变更当月即消失。
    const receding =
      absorbed?.by != null && month - changeMonth(absorbed) < STAGE_TRANSITION_MONTHS;
    const active = absorbed == null || receding;
    const absorbedBy = absorbed
      ? absorbed.by
        ? (byId.get(absorbed.by) ?? null)
        : null
      : undefined;
    // 疆域优先取「区域时间线」：只并集当前月已取得、且尚未失去的区域；
    // 没有区域数据时回落到阶段环 / 静态极盛环。
    const regions = activeRegionRings(polity, month);
    const stage = regions ? null : territoryStageAt(polity.territoryStages, month);
    const ownRings = regions
      ? regions.map(({ region, ring }) => ({
          polity,
          ring,
          kind: "own" as const,
          stageId: region.id,
          ringKey: `${region.id}:${region.sinceYear}`,
          note: region.note,
          sinceYear: region.sinceYear,
          warId: region.warId,
        }))
      : [
          {
            polity,
            ring: stage?.ring ?? polity.territory,
            kind: "own" as const,
            stageId: stage?.stage.id,
            ringKey: stage?.ringKey,
            phase: stage?.stage.phase,
            note: stage?.stage.note,
            sinceYear: stage?.stage.sinceYear,
          },
        ];
    // 岛屿 / 海域按归属时间窗生效：建国未必即实控（如台湾 1684 设府、1895 割日）。
    const islandRings = (polity.islands ?? [])
      .filter((region) => {
        if (
          region.sinceYear != null &&
          month < toMonthIndex(region.sinceYear, region.sinceMonth ?? 1)
        )
          return false;
        if (region.untilYear != null && month > endMonth(region.untilYear, region.untilMonth))
          return false;
        return true;
      })
      .map((region) => ({
        polity,
        ring: region.ring,
        kind: region.kind,
        fromName: region.name,
        note: region.note,
      }));
    return {
      polity,
      rings: [...ownRings, ...islandRings],
      absorbedNames: [],
      active,
      absorbedBy,
      absorbedYear: absorbed?.year,
    };
  });
  const resolvedById = new Map(polities.map((entry) => [entry.polity.id, entry]));

  // 把被吞并政权的环挂到最终控制方名下（链式）。
  // 换朝是双向的：变更后的 12 个月内（与阶段切换同窗口口径），
  // ① 接管方名下多出一组「生长中的被并环」——自接管方最大自有环几何插值
  //    逐月长满被并全环（如 1125 金灭辽：金块渐次长成辽全境，当月不整块跳变）；
  // ② 被并方按上文保留为退场底图，其全疆域填充被 ① 的环逐月扣掉（场景
  //    claimed 机制），色界随生长推移，图面不留空档。
  // 只有 own 环参与插值——岛屿 / 海域示意环按原样直接并入，不随生长变形。
  for (const polity of period.polities) {
    if (!absorbedAt.has(polity.id)) continue;
    const ownerId = ownerOf.get(polity.id) ?? null;
    if (!ownerId) continue;
    const owner = resolvedById.get(ownerId);
    if (!owner) continue;
    const absorbed = absorbedAt.get(polity.id)!;
    const entry = resolvedById.get(polity.id)!;
    const delta = month - changeMonth(absorbed);
    // 变更当月 p=0（被并环与接管方现状重合，形态不跳变），之后逐月长满全环；
    // 与阶段切换同 12 个月窗口，但起点不同——阶段切换当月已生效 1/12。
    const progress = delta / STAGE_TRANSITION_MONTHS;
    // 生长种子取接管方「最大自有环」：插值 t=0 时即接管方现状（被并环与其重合，
    // 不新增可见面积），t→1 长成被并全环。
    const seed =
      delta < STAGE_TRANSITION_MONTHS
        ? owner.rings
            .filter((ring) => ring.kind === "own")
            .reduce<readonly LngLat[] | null>(
              (largest, ring) =>
                largest == null || ringArea(ring.ring) > ringArea(largest) ? ring.ring : largest,
              null,
            )
        : null;
    for (const ring of entry.rings) {
      const interpolating = seed != null && ring.kind === "own";
      owner.rings.push({
        polity: owner.polity,
        ring: interpolating ? interpolateRing(seed, ring.ring, progress) : ring.ring,
        kind: ring.kind === "own" ? "absorbed" : ring.kind,
        ringKey: interpolating
          ? `absorbed:${polity.id}:${ring.ringKey ?? ring.stageId ?? "base"}:p${progress.toFixed(2)}`
          : ring.ringKey,
        fromPolity: polity,
        fromName: ring.fromName,
        note: ring.note,
        sinceYear: absorbed.year,
      });
    }
    owner.absorbedNames.push(polity.name);
    // 记录被并入者的最终归属，便于右侧显示
    entry.absorbedBy = owner.polity;
  }

  // 战争造成的局部增减：获得归接管方，失去以虚线旧疆保留在原生政权名下。
  // 带 stages 的 patch 按月份推进多个中间态（先战斗、再蚕食、后吞并/割让），
  // until 到期后自动失效（如起义军地盘被平叛收复）。
  for (const patch of period.territoryPatches ?? []) {
    if (changeMonth(patch) > month) continue;
    if (patch.untilYear != null && month > endMonth(patch.untilYear, patch.untilMonth)) continue;
    const from = resolvedById.get(patch.fromPolityId);
    if (!from) continue;
    const to = patch.toPolityId
      ? resolvedById.get(finalOwner(patch.toPolityId) ?? patch.toPolityId)
      : null;
    const { ring, entry } = stagedRingAt(patch.stages, month, patch.ring);
    const stageId = entry ? `${patch.id}:${entry.year}-${entry.month ?? 1}` : undefined;
    const note = entry?.note ?? patch.note;
    if (to) {
      to.rings.push({
        polity: to.polity,
        ring,
        kind: "gain",
        fromPolity: from.polity,
        fromName: patch.fromName,
        sinceYear: patch.year,
        warId: patch.warId,
        note,
        stageId,
      });
    } else {
      from.rings.push({
        polity: from.polity,
        ring,
        kind: "loss",
        fromPolity: patch.fromPolityId === patch.toPolityId ? from.polity : null,
        fromName: patch.fromName,
        sinceYear: patch.year,
        warId: patch.warId,
        note,
        stageId,
      });
    }
  }

  // 城级控制
  const cityChanges = (period.cityChanges ?? [])
    .filter((change) => changeMonth(change) <= month)
    .sort((a, b) => changeMonth(a) - changeMonth(b));
  const cityChangeByName = new Map<string, CityChange>();
  for (const change of cityChanges) cityChangeByName.set(change.city, change);

  const cities: ResolvedCity[] = [];
  const seenCities = new Set<string>();
  for (const polity of period.polities) {
    for (const capital of polity.capitals) {
      if (seenCities.has(capital.name)) continue;
      // 都城生效时间：期中才升格 / 建成的都邑（辽中京 1007、兴庆府 1033 等）不提前出现。
      if (capital.sinceYear != null && month < toMonthIndex(capital.sinceYear, 1)) continue;
      seenCities.add(capital.name);
      cities.push(
        resolveCity(capital.name, capital.ll, capital.note, "capital", capital.kind, polity),
      );
    }
    for (const city of polity.cities ?? []) {
      if (seenCities.has(city.name)) continue;
      seenCities.add(city.name);
      cities.push(resolveCity(city.name, city.ll, city.note, "city", undefined, polity));
    }
  }

  function resolveCity(
    name: string,
    ll: LngLat,
    note: string | undefined,
    kind: "capital" | "city",
    capitalKind: "main" | "secondary" | undefined,
    origin: ChroniclePolity,
  ): ResolvedCity {
    const change = cityChangeByName.get(name);
    const originOwnerId = ownerOf.get(origin.id) ?? null;
    const resolvedOwnerId = change ? change.by : originOwnerId;
    // 城的新主若后来又被吞并，沿吞并链归到最终控制方，避免城挂在不存在的政权下。
    const ownerId = resolvedOwnerId ? (finalOwner(resolvedOwnerId) ?? resolvedOwnerId) : null;
    const owner = ownerId ? (byId.get(ownerId) ?? null) : null;
    return {
      name,
      ll,
      note,
      kind,
      capitalKind,
      polity: owner,
      originPolity: origin,
      change,
      changed: owner?.id !== origin.id,
    };
  }

  // 局部控制区（含起义军 / 割据势力）：范围按阶段从小到大地演变，
  // 归属按 changes 迁移（平叛后归原主 / 无人控制）。
  const zones: ResolvedZone[] = (period.controlZones ?? [])
    .filter((zone) => {
      if (zone.sinceYear != null && month < toMonthIndex(zone.sinceYear, zone.sinceMonth ?? 1))
        return false;
      if (zone.untilYear != null && month > endMonth(zone.untilYear, zone.untilMonth)) return false;
      return true;
    })
    .map((zone) => {
      const changes = (zone.changes ?? [])
        .filter((change) => changeMonth(change) <= month)
        .sort((a, b) => changeMonth(a) - changeMonth(b));
      const change = changes[changes.length - 1];
      const rawOwnerId = change ? change.by : zone.polityId;
      const ownerId = rawOwnerId ? (finalOwner(rawOwnerId) ?? rawOwnerId) : null;
      const { ring: stagedRing, entry } = stagedRingAt(zone.ringStages, month, zone.ring);
      const regionRings = activeZoneRings(zone, month);
      const rings = regionRings ?? [{ ring: stagedRing, region: null }];
      // 多块地盘时取面积最大的一块作为标签锚点。
      const ring =
        [...rings].sort((a, b) => ringAreaApprox(b.ring) - ringAreaApprox(a.ring))[0]?.ring ??
        stagedRing;
      return {
        zone,
        ring,
        rings,
        polity: ownerId ? (byId.get(ownerId) ?? null) : null,
        change,
        stageNote: regionRings
          ? regionRings
              .map((item) => item.region?.name)
              .filter(Boolean)
              .join("、")
          : entry?.note,
      };
    });

  // 区域时间线尚未登场的政权（如春秋早期的吴、越）没有一块地在控，
  // 不应出现在「在场政权」和标签层里；等首块区域取得后再自动上线。
  const activePolities = polities.filter(
    (entry) => entry.active && (entry.rings.length > 0 || !entry.polity.territoryRegions?.length),
  );
  const controlHistory = changes.slice().reverse();
  const cityHistory = cityChanges.slice().reverse();
  const recentChanges = controlHistory.filter((change) => month - changeMonth(change) <= 12);

  return {
    month,
    activePolities,
    polities,
    cities,
    zones,
    controlHistory,
    cityHistory,
    recentChanges,
  };
}

/** 控制状态签名：只有控制图变化时才需要重建地图覆盖层。 */
export function controlSignature(resolved: ResolvedPeriod): string {
  const parts: string[] = [];
  for (const entry of resolved.activePolities) {
    parts.push(entry.polity.id);
    for (const ring of entry.rings) {
      parts.push(
        `${ring.kind}:${ring.fromPolity?.id ?? ring.warId ?? "own"}:${ring.sinceYear ?? ""}:${ring.ringKey ?? ring.stageId ?? ""}`,
      );
    }
    // 羁縻范围按时间窗出现 / 退出，同样要触发重绘。
    for (const zone of activeLooseZones(entry.polity, resolved.month)) {
      parts.push(`loose:${zone.id}`);
    }
  }
  for (const city of resolved.cities) {
    parts.push(`${city.name}:${city.polity?.id ?? "none"}`);
  }
  for (const zone of resolved.zones) {
    parts.push(`${zone.zone.id}:${zone.polity?.id ?? "none"}:${zone.stageNote ?? ""}`);
  }
  return parts.join("|");
}

/** 当前控制某城的政权（用于右侧「此刻」摘要）。 */
export function controllingPolities(resolved: ResolvedPeriod): ResolvedPolity[] {
  return resolved.activePolities.slice().sort((a, b) => b.rings.length - a.rings.length);
}

/** 某政权当前控制的都城（含已并入政权的旧都）。 */
export function capitalsOf(resolved: ResolvedPeriod, polityId: string): ResolvedCity[] {
  return resolved.cities.filter((city) => city.kind === "capital" && city.polity?.id === polityId);
}

/** 某政权当前控制的重要城市。 */
export function citiesOf(resolved: ResolvedPeriod, polityId: string): ResolvedCity[] {
  return resolved.cities.filter((city) => city.kind === "city" && city.polity?.id === polityId);
}
