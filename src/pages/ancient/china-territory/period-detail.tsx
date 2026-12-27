import { useCallback, useState } from "react";
import { cn } from "../../../lib/utils";
import { DATA_CAVEATS, ERA_BIBLIOGRAPHY, GENERAL_BIBLIOGRAPHY } from "./chronicle-bibliography";
import type { ResolvedPeriod } from "./chronicle-control";
import { referencesFor } from "./chronicle-references";
import {
  becameRegularArmy,
  livingFiguresAt,
  monarchGroups,
  monarchKindLabel,
  TRANSITION_PHASE_COLORS,
  territoryRegionViews,
  territoryStageViews,
  transitionStageAt,
  UPRISING_PHASE_COLORS,
  uprisingStageAt,
  warTimeline,
} from "./chronicle-stages";
import {
  type AnnalView,
  formatBirthDeath,
  formatYear,
  formatYearMonth,
  fromMonthIndex,
  periodEndMonth,
  periodStartMonth,
  toMonthIndex,
} from "./chronicle-time";
import { FullmapLightbox } from "./fullmap-lightbox";
import type { PolityHoverInfo, WarOpHoverInfo } from "./leaflet-scene";
import { RareName } from "./rare-pinyin";
import { CHRONICLE_PERIODS } from "./registry";
import { type StageItem, StageTrack } from "./stage-track";
import { buildWarList, divisionsAt, polityColorMap } from "./territory-overlays";
import {
  type ChronicleFigure,
  type ChroniclePeriod,
  type DynasticTransition,
  ERA_LABELS,
  type PeriodInvention,
  type PeriodUprising,
  TRANSITION_PHASE_LABELS,
  UPRISING_KIND_LABELS,
  UPRISING_PHASE_LABELS,
  type WarEvent,
} from "./types";

/** 地图要素悬停的完整说明（tooltip 只留两行，全文进右栏）。 */
export type ChronicleHover =
  | { kind: "polity"; info: PolityHoverInfo }
  | { kind: "war"; info: WarOpHoverInfo };

/**
 * 右栏当期详情：顶部吸顶（朝代 / 当前年月 / 在场政权 / 最新控制变更），
 * 正文先给「编年速报」与「此刻控制」两块实时信息，再给疆域总述与战争；
 * 当朝统治 / 都城 / 核心地区 / 区划 / 边防 / 人物志 / 出处均为默认展开的
 * details（与页面测试一致），读者可自行折叠。
 */

interface PeriodDetailProps {
  period: ChroniclePeriod;
  /** 当前月份序号（编年时间轴读数）。 */
  month: number;
  /** 当前月份的控制解析结果。 */
  resolved: ResolvedPeriod;
  /** 截至当前月份的编年速报（倒序）。 */
  annals: AnnalView[];
  /** 当前月仍在处置的暴乱。 */
  uprisings: readonly PeriodUprising[];
  /** 截至当前月出现的改变历史进程的发明（倒序）。 */
  inventions: readonly PeriodInvention[];
  /** 地图要素悬停的完整说明（tooltip 只留两行）。 */
  hover: ChronicleHover | null;
  selectedWarId: string | null;
  onSelectWar: (warId: string | null) => void;
}

const ANNAL_KIND_LABEL: Record<AnnalView["kind"], string> = {
  capital: "都",
  war: "战",
  politics: "政",
  person: "人",
  territory: "疆",
};

const STANCE_LABEL: Record<ChronicleFigure["stance"], string> = {
  loyal: "忠",
  treacherous: "奸",
  notable: "要",
};

const TERRITORY_PHASE_LABEL: Record<"rise" | "peak" | "decline", string> = {
  rise: "扩张",
  peak: "鼎盛",
  decline: "收缩",
};

/** 阶段时间标签：有月写月，无月只写年，并注明「月无考」。 */
function stageDateLabel(year: number, month?: number): string {
  return month != null ? formatYearMonth({ year, month }) : `${formatYear(year)} 年`;
}

function uprisingItems(uprising: PeriodUprising, month: number): StageItem[] {
  const position = uprisingStageAt(uprising, month);
  return (uprising.stages ?? []).map((stage, index) => ({
    id: `${uprising.name}-${index}-${stage.year}`,
    dateLabel: stageDateLabel(stage.year, stage.month),
    phaseLabel: UPRISING_PHASE_LABELS[stage.phase],
    actor: stage.actor,
    note: stage.note,
    color: UPRISING_PHASE_COLORS[stage.phase],
    strength: stage.strength,
    source: stage.source,
    current: position.status === "active" && index === position.index,
    future: position.index >= 0 && index > position.index,
  }));
}

function transitionItems(transition: DynasticTransition, month: number): StageItem[] {
  const position = transitionStageAt(transition, month);
  return transition.stages.map((stage, index) => ({
    id: `${transition.id}-${index}-${stage.year}`,
    dateLabel: stageDateLabel(stage.year, stage.month),
    phaseLabel: TRANSITION_PHASE_LABELS[stage.phase],
    actor: stage.actor,
    note: stage.note,
    color: TRANSITION_PHASE_COLORS[stage.phase],
    source: stage.source,
    current: position.status === "active" && index === position.index,
    future: position.index >= 0 && index > position.index,
  }));
}

function warItems(war: WarEvent, month: number): StageItem[] {
  const timeline = warTimeline(war);
  let currentIndex = -1;
  for (let i = 0; i < timeline.length; i += 1) {
    if (timeline[i].month <= month) currentIndex = i;
  }
  return timeline.map((phase, index) => ({
    id: `${war.id}-phase-${index}`,
    dateLabel: phase.label,
    phaseLabel: "推进",
    actor: war.sideA,
    note: phase.text,
    color: "#7fa7d8",
    current: index === currentIndex,
    future: index > currentIndex,
  }));
}

export function PeriodDetail({
  period,
  month,
  resolved,
  annals,
  uprisings,
  inventions,
  hover,
  selectedWarId,
  onSelectWar,
}: PeriodDetailProps) {
  const warList = buildWarList(period);
  // 在场政权色块与地图同色（polityColors 会轻微挪开撞车的色相）。
  const palette = polityColorMap(period);
  const currentDivisions = divisionsAt(period, month);
  const date = fromMonthIndex(month);
  const dateText = formatYearMonth(date);
  const periodStart = periodStartMonth(period);
  const periodEnd = periodEndMonth(period);
  const periodSpan = Math.max(periodEnd - periodStart, 1);
  // 君主按政权分组：分裂期（宋辽夏金、五代十国）不把不同国家的君主混成一列。
  const groups = monarchGroups(period, month);
  const reigningGroups = groups.filter((group) => group.reigning.length > 0);
  const reigningCount = groups.reduce((sum, group) => sum + group.reigning.length, 0);
  const reignCount = groups.reduce((sum, group) => sum + group.all.length, 0);
  const transitions = period.transitions ?? [];
  const regionViews = territoryRegionViews(period, month);
  const regionGroups = new Map<string, typeof regionViews>();
  for (const view of regionViews) {
    const list = regionGroups.get(view.polityId) ?? [];
    list.push(view);
    regionGroups.set(view.polityId, list);
  }
  // 区域时间线优先；只有没有区域数据的政权才回落到「整块阶段环」。
  const stageViews = territoryStageViews(period, month).filter(
    (view) => !regionGroups.has(view.polityId),
  );
  const stageGroups = new Map<string, typeof stageViews>();
  for (const view of stageViews) {
    const list = stageGroups.get(view.polityId) ?? [];
    list.push(view);
    stageGroups.set(view.polityId, list);
  }
  const bibliography = [...ERA_BIBLIOGRAPHY[period.era], ...GENERAL_BIBLIOGRAPHY];
  const references = referencesFor(period.id);
  // 全疆域图灯箱：index 为当期在 CHRONICLE_PERIODS 中的位置，null 表示关闭。
  const [fullmapIndex, setFullmapIndex] = useState<number | null>(null);
  const closeFullmap = useCallback(() => setFullmapIndex(null), []);
  const openFullmap = useCallback(() => {
    const position = CHRONICLE_PERIODS.findIndex((entry) => entry.id === period.id);
    if (position >= 0) setFullmapIndex(position);
  }, [period.id]);
  const cursorLeft = ((month - periodStart) / periodSpan) * 100;
  const currentCapitalNames = resolved.cities
    .filter((city) => city.kind === "capital" && city.polity)
    .map((city) => city.name);
  const changedCities = resolved.cities.filter((city) => city.changed);
  const recentChange = resolved.controlHistory[0];
  const figures = period.figures ?? [];
  // 编年体人物状态：按生卒年推断当前月在世的人物，有纪年者排前。
  const livingFigures = livingFiguresAt(figures, date.year);
  const groupedFigures = (
    [
      {
        stance: "loyal",
        label: "忠臣 · 名将",
        items: figures.filter((figure) => figure.stance === "loyal"),
      },
      {
        stance: "treacherous",
        label: "权奸 · 乱政",
        items: figures.filter((figure) => figure.stance === "treacherous"),
      },
      {
        stance: "notable",
        label: "重要人物",
        items: figures.filter((figure) => figure.stance === "notable"),
      },
    ] satisfies Array<{
      stance: ChronicleFigure["stance"];
      label: string;
      items: ChronicleFigure[];
    }>
  ).filter((group) => group.items.length > 0);
  // 州府按古制层级分组呈现（郡 / 州 / 道 / 路 / 府 / 省 / 军镇…），不再混作一栏。
  const divisionGroups = new Map<string, Array<(typeof currentDivisions)[number]>>();
  for (const division of currentDivisions) {
    const list = divisionGroups.get(division.kind) ?? [];
    list.push(division);
    divisionGroups.set(division.kind, list);
  }

  return (
    <aside className="tch-detail" aria-label="当朝详情">
      <header className="tch-detail-head">
        <div className="tch-detail-title">
          <h2>{period.display ?? period.name}</h2>
          <button
            type="button"
            className="tch-fullmap-btn"
            title={`查看${period.display ?? period.name}全疆域图`}
            onClick={openFullmap}
          >
            打开大图
          </button>
          <span className="tch-detail-now">{dateText}</span>
        </div>
        <p className="tch-detail-years">
          {period.yearLabel} · {ERA_LABELS[period.era]}
        </p>
        <ul className="tch-owner-chips" aria-label="在场政权">
          {resolved.activePolities.map((entry) => (
            <li key={entry.polity.id}>
              <i style={{ background: palette.get(entry.polity.id) ?? entry.polity.color }} />
              <span>{entry.polity.name}</span>
              {entry.absorbedNames.length > 0 ? (
                <em title={entry.absorbedNames.join("、")}>+{entry.absorbedNames.length}</em>
              ) : null}
            </li>
          ))}
        </ul>
        {recentChange ? (
          <p className="tch-detail-change">
            最新控制变更：{formatYear(recentChange.year)} 年 · {recentChange.note}
          </p>
        ) : null}
      </header>

      <div className="tch-detail-body">
        <section className="tch-section tch-court" aria-label="当朝统治">
          <h3>
            当朝统治
            <span className="tch-section-meta">君王 · 大汗 · 暴乱 · 发明</span>
          </h3>
          {reigningGroups.length > 0 ? (
            <div className="tch-monarch-now">
              <span className="tch-monarch-label">在位 {reigningCount} 位</span>
              {reigningGroups.map((group) => (
                <section
                  key={`reign-${group.polityId ?? "other"}`}
                  className="tch-court-monarch-group"
                >
                  <h4>
                    <i style={{ background: group.color }} aria-hidden="true" />
                    {group.polityName}
                    <em>{group.reigning.length} 位在位</em>
                  </h4>
                  <ul className="tch-monarch-current">
                    {group.reigning.map((entry) => (
                      <li key={`${group.polityId ?? "other"}-${entry.name}-${entry.startYear}`}>
                        <i style={{ background: group.color }} aria-hidden="true" />
                        <strong>
                          <RareName name={entry.name} />
                        </strong>
                        <span>
                          {entry.title}
                          {entry.reignTitle ? ` · ${entry.reignTitle}` : ""} ·{" "}
                          {formatYear(entry.startYear)}—{formatYear(entry.endYear)}
                        </span>
                        <em className="tch-monarch-kind">
                          {monarchKindLabel(entry, group.polityName)}
                        </em>
                        <p>{entry.note}</p>
                        {entry.source ? <small>{entry.source}</small> : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <p className="tch-court-empty">此月无明确在位君主记载（君主更迭空档或史籍失载）。</p>
          )}

          {groups.length > 0 ? (
            <details open className="tch-fold tch-court-fold tch-reign">
              <summary>
                本期君主 / 大汗年表 <em>{reignCount} 位</em>
              </summary>
              <p className="tch-fold-note">
                按政权分组：同一时期不同国家的君主各成一组，不混作一栏；未即位的君主降透明度显示。
              </p>
              {groups.map((group) => (
                <section key={`series-${group.polityId ?? "other"}`} className="tch-reign-group">
                  <h4>
                    <i style={{ background: group.color }} aria-hidden="true" />
                    {group.polityName}
                    <em>{group.all.length} 位</em>
                  </h4>
                  <div
                    className="tch-reign-track"
                    role="img"
                    aria-label={`${group.polityName} ${group.all.length} 位君主在位条，当前 ${dateText}`}
                  >
                    {group.all.map((entry) => {
                      const start = Math.max(
                        periodStart,
                        toMonthIndex(entry.startYear, entry.startMonth ?? 1),
                      );
                      const end = Math.min(
                        periodEnd,
                        toMonthIndex(entry.endYear, entry.endMonth ?? 12),
                      );
                      const left = ((start - periodStart) / periodSpan) * 100;
                      const width = Math.max(((end - start + 1) / periodSpan) * 100, 0.7);
                      const isNow = group.reigning.some(
                        (current) =>
                          current.name === entry.name && current.startYear === entry.startYear,
                      );
                      return (
                        <span
                          key={`bar-${entry.name}-${entry.startYear}`}
                          className={cn("tch-reign-bar", isNow && "is-current")}
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            background: group.color,
                          }}
                          title={`${entry.title} ${entry.name}：${formatYear(
                            entry.startYear,
                          )}—${formatYear(entry.endYear)}`}
                        />
                      );
                    })}
                    <i
                      className="tch-reign-cursor"
                      style={{ left: `${cursorLeft}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <ol className="tch-court-list tch-reign-list">
                    {group.all.map((entry) => {
                      const isNow = group.reigning.some(
                        (current) =>
                          current.name === entry.name && current.startYear === entry.startYear,
                      );
                      const isFuture = toMonthIndex(entry.startYear, entry.startMonth ?? 1) > month;
                      return (
                        <li
                          key={`${entry.name}-${entry.startYear}`}
                          className={cn(isNow && "is-current", isFuture && "is-future")}
                        >
                          <strong>
                            <i
                              className="tch-reign-dot"
                              style={{ background: group.color }}
                              aria-hidden="true"
                            />
                            <RareName name={entry.name} />
                          </strong>
                          <span>
                            {entry.title} · {monarchKindLabel(entry, group.polityName)} ·{" "}
                            {formatYear(entry.startYear)}—{formatYear(entry.endYear)}
                            {entry.reignTitle ? ` · ${entry.reignTitle}` : ""}
                          </span>
                          <p>{entry.note}</p>
                          {entry.source ? <em>{entry.source}</em> : null}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
              <p className="tch-caliber-note">
                年世取正史本纪与《中国历史纪年表》通行纪年；先秦诸王多为后世推算，无载处标「待考」。
              </p>
            </details>
          ) : null}
        </section>

        {hover ? <HoverCard hover={hover} /> : null}

        <section className="tch-section tch-annals" aria-label="编年速报">
          <h3>
            编年速报
            <span className="tch-section-meta">截至 {dateText}</span>
          </h3>
          <ol className="tch-annal-list">
            {annals.slice(0, 16).map((entry) => {
              const at = fromMonthIndex(entry.month);
              const isNow = month - entry.month <= 12;
              return (
                <li
                  key={`${entry.month}-${entry.kind}-${entry.text}`}
                  className={cn("tch-annal", `is-${entry.kind}`, isNow && "is-now")}
                >
                  <span className="tch-annal-date">
                    {entry.monthKnown ? formatYearMonth(at) : formatYear(at.year)}
                  </span>
                  <span className="tch-annal-kind">{ANNAL_KIND_LABEL[entry.kind]}</span>
                  <span className="tch-annal-text">{entry.text}</span>
                </li>
              );
            })}
            {annals.length === 0 ? (
              <li className="tch-annal is-empty">本期尚未到有记载的编年事件。</li>
            ) : null}
          </ol>
        </section>

        {transitions.length > 0 ? (
          <section className="tch-section tch-transitions" aria-label="朝代更替">
            <h3>
              朝代更替
              <span className="tch-section-meta">起事 → 成军 → 立政 → 代立</span>
            </h3>
            {transitions.map((transition) => {
              const position = transitionStageAt(transition, month);
              const stage = position.stage;
              return (
                <article
                  key={transition.id}
                  className={cn(
                    "tch-transition",
                    position.status === "active" && "is-active",
                    position.status === "after" && "is-done",
                  )}
                >
                  <header className="tch-transition-head">
                    <strong>
                      {transition.fromName} → {transition.toName}
                    </strong>
                    <span>
                      {formatYear(transition.startYear)}—{formatYear(transition.endYear)}
                    </span>
                    {transition.certainty === "debated" ? (
                      <em className="tch-badge is-warn" title="年代或关键细节学界有争议">
                        待考
                      </em>
                    ) : null}
                  </header>
                  <p className="tch-transition-cause">起因：{transition.cause}</p>
                  {transition.uprisingName ? (
                    <p className="tch-transition-link">
                      对应起义：{transition.uprisingName}
                      {period.context?.uprisings?.some(
                        (entry) => entry.name === transition.uprisingName,
                      )
                        ? "（见下「暴乱处置」）"
                        : "（在本期前段或已跨期）"}
                    </p>
                  ) : null}
                  {position.status === "before" ? (
                    <p className="tch-transition-state">当前月份尚未进入此更替过程。</p>
                  ) : position.status === "after" ? (
                    <p className="tch-transition-state">
                      过程已结束（{formatYear(transition.endYear)}）：末阶段
                      <b>{stage ? TRANSITION_PHASE_LABELS[stage.phase] : ""}</b>
                      {stage ? ` · ${stage.actor}` : ""}
                    </p>
                  ) : stage ? (
                    <p className="tch-transition-state">
                      当前阶段：
                      <b>{TRANSITION_PHASE_LABELS[stage.phase]}</b> · {stage.actor} ·{" "}
                      {stageDateLabel(stage.year, stage.month)}
                    </p>
                  ) : null}
                  {becameRegularArmy(transition) ? (
                    <p className="tch-transition-path">
                      路径：民变起事 → 整编为正规军 → 建立政权 → 决战代立（逐阶段见下）
                    </p>
                  ) : null}
                  <StageTrack
                    label={`${transition.fromName}至${transition.toName}更替进程`}
                    items={transitionItems(transition, month)}
                  />
                  <p className="tch-transition-outcome">结果：{transition.outcome}</p>
                  <p className="tch-transition-sources">出处：{transition.sources.join("；")}</p>
                </article>
              );
            })}
          </section>
        ) : null}

        <section className="tch-section" aria-label="暴乱处置">
          <h3>
            暴乱处置
            <span className="tch-section-meta">
              {uprisings.length > 0 ? `${uprisings.length} 起进行中` : "本期无在办暴乱"}
            </span>
          </h3>
          {uprisings.length > 0 ? (
            <ul className="tch-uprising-list">
              {uprisings.map((uprising) => (
                <UprisingItem key={uprising.name} uprising={uprising} month={month} active />
              ))}
            </ul>
          ) : (
            <p className="tch-court-empty">当前月份没有正在处置的暴乱记录。</p>
          )}
          {(() => {
            const zones = resolved.zones;
            if (zones.length === 0) return null;
            return (
              <section className="tch-uprising-realm" aria-label="起义军与割据地盘演变">
                <h4>地盘演变 · 逐块夺取与丢失</h4>
                {zones.map((entry) => {
                  const regions = entry.zone.regions ?? [];
                  const activeCount = entry.rings.filter((ring) => ring.region).length;
                  return (
                    <div key={entry.zone.id} className="tch-zone-row">
                      <p>
                        <strong>{entry.zone.name}</strong>
                        <span>{entry.polity ? `现属${entry.polity.name}` : "叛军占据"}</span>
                        <em>
                          {regions.length > 0
                            ? `${activeCount}/${regions.length} 块在控`
                            : (entry.stageNote ?? "")}
                        </em>
                      </p>
                      {regions.length > 0 ? (
                        <ul className="tch-zone-regions">
                          {regions.map((region) => {
                            const start = toMonthIndex(region.sinceYear, region.sinceMonth ?? 1);
                            const end =
                              region.untilYear != null
                                ? toMonthIndex(region.untilYear, region.untilMonth ?? 12)
                                : periodEnd;
                            const status =
                              month < start ? "future" : month > end ? "lost" : "active";
                            return (
                              <li
                                key={region.id}
                                className={cn(
                                  status === "active" && "is-current",
                                  status === "lost" && "is-lost",
                                  status === "future" && "is-future",
                                )}
                              >
                                <span>{region.name}</span>
                                <em>
                                  {formatYear(region.sinceYear)} 取
                                  {region.untilYear != null
                                    ? ` — ${formatYear(region.untilYear)} 失`
                                    : " — 期末"}
                                </em>
                                <b>
                                  {status === "active"
                                    ? "在控"
                                    : status === "lost"
                                      ? "已失"
                                      : "未取"}
                                </b>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
              </section>
            );
          })()}
          {period.context?.uprisings && period.context.uprisings.length > uprisings.length ? (
            <details open className="tch-fold tch-court-fold">
              <summary>
                本期全部暴乱 <em>{period.context.uprisings.length}</em>
              </summary>
              <ul className="tch-uprising-list">
                {(period.context.uprisings ?? []).map((uprising) => (
                  <UprisingItem key={uprising.name} uprising={uprising} month={month} />
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        <section className="tch-section" aria-label="改变历史的发明">
          <h3>
            改变历史的发明
            <span className="tch-section-meta">截至 {dateText}</span>
          </h3>
          {inventions.length > 0 ? (
            <ul className="tch-invention-list">
              {inventions.slice(0, 3).map((invention) => (
                <li key={invention.name}>
                  <strong>
                    <RareName name={invention.name} />
                  </strong>
                  <span className="tch-invention-year">
                    {formatYear(invention.year)}
                    {invention.month != null ? `年${invention.month}月` : "年"}
                  </span>
                  <p>{invention.brief}</p>
                  <p className="tch-invention-impact">影响：{invention.impact}</p>
                  {invention.source ? <em>{invention.source}</em> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="tch-court-empty">本期在此前月份尚无已记载的重大发明。</p>
          )}
          {period.context?.inventions && period.context.inventions.length > 3 ? (
            <details open className="tch-fold tch-court-fold">
              <summary>
                本期全部发明 <em>{period.context.inventions.length}</em>
              </summary>
              <ul className="tch-invention-list">
                {(period.context.inventions ?? []).map((invention) => (
                  <li key={invention.name}>
                    <strong>
                      <RareName name={invention.name} />
                    </strong>
                    <span className="tch-invention-year">{formatYear(invention.year)}年</span>
                    <p>{invention.brief}</p>
                    <p className="tch-invention-impact">影响：{invention.impact}</p>
                    {invention.source ? <em>{invention.source}</em> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {period.context?.sources && period.context.sources.length > 0 ? (
            <p className="tch-caliber-note">背景出处：{period.context.sources.join("；")}</p>
          ) : null}
        </section>

        {livingFigures.length > 0 ? (
          <section className="tch-section tch-figures-live" aria-label="人物动态">
            <h3>
              人物动态
              <span className="tch-section-meta">在世 / 活跃 · {livingFigures.length} 人</span>
            </h3>
            <ul className="tch-live-figures">
              {livingFigures.slice(0, 8).map((figure) => (
                <li key={figure.name} className={cn(`is-${figure.stance}`)}>
                  <strong>
                    <RareName name={figure.name} />
                  </strong>
                  <span>{figure.role}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="tch-section" aria-label="此刻控制">
          <h3>
            此刻控制
            <span className="tch-section-meta">
              {resolved.activePolities.length} 政权
              {currentCapitalNames.length > 0 ? ` · ${currentCapitalNames.length} 都城` : ""}
            </span>
          </h3>
          <ul className="tch-now-list">
            {resolved.activePolities.map((entry) => {
              const capitals = resolved.cities.filter(
                (city) => city.kind === "capital" && city.polity?.id === entry.polity.id,
              );
              const cityCount = resolved.cities.filter(
                (city) => city.kind === "city" && city.polity?.id === entry.polity.id,
              ).length;
              return (
                <li key={entry.polity.id}>
                  <i style={{ background: entry.polity.color }} />
                  <strong>
                    <RareName name={entry.polity.name} />
                  </strong>
                  <span>
                    {capitals.length > 0
                      ? `都 ${capitals.map((city) => city.name).join("、")}`
                      : "无都城在控"}
                    {cityCount > 0 ? ` · ${cityCount} 重镇` : ""}
                    {entry.absorbedNames.length > 0
                      ? ` · 已并 ${entry.absorbedNames.join("、")}`
                      : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          {changedCities.length > 0 ? (
            <p className="tch-city-change">
              易主：
              {changedCities
                .slice(0, 4)
                .map(
                  (city) =>
                    `${city.name}（原属${city.originPolity.name} → ${
                      city.polity?.name ?? "失守"
                    }）`,
                )
                .join("；")}
            </p>
          ) : null}
        </section>

        <section className="tch-section" aria-label="疆域总述">
          <h3>疆域总述</h3>
          <p className="tch-summary">{period.summary}</p>
          <p className="tch-caliber-note">
            边界为示意范围，据谭其骧《中国历史地图集》概化，非实测边界；已并入的旧疆以虚线保留旧界、按接管方着色。
          </p>
        </section>

        {regionGroups.size > 0 || stageGroups.size > 0 ? (
          <details open className="tch-fold" aria-label="疆域演变">
            <summary>
              疆域演变{" "}
              <em>
                {regionViews.length > 0 ? `${regionViews.length} 区` : ""}
                {regionViews.length > 0 && stageViews.length > 0 ? " · " : ""}
                {stageViews.length > 0 ? `${stageViews.length} 阶段` : ""}
              </em>
            </summary>
            <p className="tch-fold-note">
              疆域按「取得 → 并集 →
              失去」逐块变化：地图只画当前月仍保有的区域，后取的并入、失去的移除，不会一上来就摊开极盛版图。
            </p>
            {[...regionGroups.entries()].map(([polityId, views]) => {
              const active = views.filter((view) => view.status === "active").length;
              return (
                <section key={`region-${polityId}`} className="tch-territory-series">
                  <h4>
                    <i style={{ background: views[0].color }} aria-hidden="true" />
                    {views[0].polityName}
                    <em>
                      {active}/{views.length} 区在控
                    </em>
                  </h4>
                  <ol>
                    {views.map((view) => {
                      const war = view.region.warId
                        ? period.wars.find((entry) => entry.id === view.region.warId)
                        : null;
                      return (
                        <li
                          key={`${view.polityId}-${view.region.id}`}
                          className={cn(
                            view.status === "active" && "is-current",
                            view.status === "lost" && "is-lost",
                            view.status === "future" && "is-future",
                          )}
                        >
                          <div className="tch-territory-range">
                            <span>
                              {formatYear(fromMonthIndex(view.startMonth).year)} 取
                              {view.region.untilYear != null
                                ? ` — ${formatYear(fromMonthIndex(view.endMonth).year)} 失`
                                : " — 期终保有"}
                            </span>
                            <em
                              className={cn(
                                "tch-badge",
                                view.status === "active" && "is-now",
                                view.status === "lost" && "is-lost",
                                view.status === "future" && "is-warn",
                              )}
                            >
                              {view.status === "active"
                                ? "在控"
                                : view.status === "lost"
                                  ? "已失"
                                  : "未取"}
                            </em>
                          </div>
                          <p>
                            <strong>{view.region.name}</strong>：
                            {view.status === "lost"
                              ? (view.region.untilNote ?? view.region.note)
                              : view.region.note}
                          </p>
                          {war ? <em className="tch-territory-war">关联战役：{war.name}</em> : null}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}
            {[...stageGroups.entries()].map(([polityId, views]) => (
              <section key={polityId} className="tch-territory-series">
                <h4>
                  <i style={{ background: views[0].color }} aria-hidden="true" />
                  {views[0].polityName}
                  <em>{views.length} 阶段</em>
                </h4>
                <ol>
                  {views.map((view) => {
                    const war = view.stage.warId
                      ? period.wars.find((entry) => entry.id === view.stage.warId)
                      : null;
                    return (
                      <li
                        key={`${view.polityId}-${view.stage.id}`}
                        className={cn(view.active && "is-current")}
                      >
                        <div className="tch-territory-range">
                          <span>
                            {formatYear(fromMonthIndex(view.startMonth).year)} 起
                            {view.endMonth < periodEnd
                              ? ` — ${formatYear(fromMonthIndex(view.endMonth).year)}`
                              : " — 期终"}
                          </span>
                          <em className="tch-badge is-territory">
                            {view.stage.phase ? TERRITORY_PHASE_LABEL[view.stage.phase] : "阶段"}
                          </em>
                          {view.active ? <em className="tch-badge is-now">当前</em> : null}
                        </div>
                        <p>{view.stage.note}</p>
                        {war ? <em className="tch-territory-war">关联战役：{war.name}</em> : null}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </details>
        ) : null}

        <details open className="tch-fold" aria-label="都城">
          <summary>
            都城 <em>{resolved.cities.filter((city) => city.kind === "capital").length}</em>
          </summary>
          <ul className="tch-point-list">
            {resolved.cities
              .filter((city) => city.kind === "capital")
              .map((city) => (
                <li key={city.name}>
                  <span
                    className={cn("tch-tag", city.capitalKind === "main" ? "is-main" : "is-sub")}
                  >
                    {city.capitalKind === "main" ? "都" : "陪"}
                  </span>
                  <strong>{city.name}</strong>
                  <span className="tch-point-note">
                    {city.polity?.name ?? "失守"}
                    {city.changed ? `（原属${city.originPolity.name}）` : ""}
                    {city.note ? `｜${city.note}` : ""}
                  </span>
                </li>
              ))}
          </ul>
        </details>

        {period.coreRegions.length > 0 ? (
          <details open className="tch-fold" aria-label="核心地区">
            <summary>
              核心地区 <em>{period.coreRegions.length}</em>
            </summary>
            <ul className="tch-point-list">
              {period.coreRegions.map((region) => (
                <li key={region.name}>
                  <span className="tch-tag is-core">枢</span>
                  <strong>{region.name}</strong>
                  <span className="tch-point-note">{region.note}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <details open className="tch-fold" aria-label="行政区划">
          <summary>
            行政区划（采样） <em>{currentDivisions.length}</em>
          </summary>
          <div className="tch-division-groups">
            {[...divisionGroups.entries()].map(([kind, items]) => (
              <section key={kind} className="tch-division-group">
                <h4>
                  {kind} <em>{items.length}</em>
                </h4>
                <ul className="tch-division-list">
                  {items.map((division) => (
                    <li key={division.name}>
                      <strong>{division.name}</strong>
                      <span className="tch-point-note">{division.note}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="tch-caliber-note">放大地图（≥6 级）可在沙盘上看到这些治所点位。</p>
        </details>

        {period.defenses.length > 0 ? (
          <details open className="tch-fold" aria-label="边防">
            <summary>
              边防与工程 <em>{period.defenses.length}</em>
            </summary>
            <ul className="tch-division-list">
              {period.defenses.map((defense) => (
                <li key={defense.id}>
                  <strong>{defense.name}</strong>
                  <span className="tch-tag is-kind">{defense.kind}</span>
                  <span className="tch-point-note">{defense.note}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <section className="tch-section" aria-label="战争">
          <h3>
            战争 <span className="tch-section-meta">{warList.length} 役</span>
          </h3>
          <ul className="tch-war-list">
            {warList.map((war) => {
              const isSelected = war.id === selectedWarId;
              const fullWar = period.wars.find((entry) => entry.id === war.id);
              const started = toMonthIndex(war.startYear, 1) <= month;
              return (
                <li key={war.id}>
                  <button
                    type="button"
                    className={cn(
                      "tch-war-item",
                      isSelected && "is-selected",
                      !started && "is-future",
                    )}
                    aria-pressed={isSelected}
                    onClick={() => onSelectWar(isSelected ? null : war.id)}
                  >
                    <span className="tch-war-head">
                      <strong>
                        <RareName name={war.name} />
                      </strong>
                      <span className="tch-war-year">
                        {war.year}
                        <em className={cn("tch-war-status", started ? "is-live" : "is-future")}>
                          {started ? "已开战" : "未及"}
                        </em>
                      </span>
                    </span>
                    <span className="tch-war-sides">
                      {war.sideA} <i>vs</i> {war.sideB}
                    </span>
                    <span className="tch-war-brief">{war.brief}</span>
                    <span className="tch-war-stats">
                      规模：{war.scale ?? "史无确数"} · 损失：{war.losses ?? "史无确数"}
                      {war.hasPhases ? " · 含推进阶段" : ""}
                    </span>
                    {isSelected ? (
                      <span className="tch-war-open-hint">地图已聚焦战场，再次点击取消</span>
                    ) : null}
                  </button>
                  {isSelected && fullWar ? (
                    <StageTrack
                      compact
                      label={`${war.name}推进进程`}
                      items={warItems(fullWar, month)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        {figures.length > 0 ? (
          <details open className="tch-fold tch-figures" aria-label="人物志">
            <summary>
              人物志 <em>{figures.length}</em>
            </summary>
            <div className="tch-figure-groups">
              {groupedFigures.map((group) => (
                <section
                  key={group.stance}
                  className={cn("tch-figure-group", `is-${group.stance}`)}
                >
                  <h4>{group.label}</h4>
                  <ul>
                    {group.items.map((figure) => {
                      const living = livingFigures.includes(figure);
                      return (
                        <li key={figure.name} className={cn("tch-figure", living && "is-living")}>
                          <div className="tch-figure-head">
                            <strong>
                              <RareName name={figure.name} />
                            </strong>
                            <span className={cn("tch-figure-role", `is-${figure.stance}`)}>
                              {STANCE_LABEL[figure.stance]} · {figure.role}
                              {living ? " · 在世" : ""}
                            </span>
                          </div>
                          <p className="tch-figure-dates">
                            {figure.birthYear != null
                              ? `生：${formatBirthDeath(figure.birthYear, figure.birthMonth)}`
                              : "生年：无记载"}
                            {" · "}
                            {figure.deathYear != null
                              ? `卒：${formatBirthDeath(figure.deathYear, figure.deathMonth)}`
                              : "卒年：无记载"}
                          </p>
                          <p className="tch-figure-life">{figure.life}</p>
                          <p className="tch-figure-fate">结局：{figure.fate}</p>
                          {figure.note ? (
                            <p className="tch-figure-note">注：{figure.note}</p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </details>
        ) : null}

        <details open className="tch-fold" aria-label="资料出处">
          <summary>资料出处与参考书目</summary>
          <h4 className="tch-source-heading">一手史籍 · 直达卷篇</h4>
          <ul className="tch-reference-list">
            {references.map((reference) => (
              <li key={reference.url}>
                <a href={reference.url} target="_blank" rel="noreferrer">
                  {reference.author}
                  {reference.title}
                </a>
                <span>
                  {reference.kind} · {reference.locator}
                </span>
              </li>
            ))}
          </ul>
          <h4 className="tch-source-heading">本页总体依据</h4>
          <ul className="tch-source-list">
            {period.sources.map((source) => (
              <li key={source}>{source}</li>
            ))}
          </ul>
          <h4 className="tch-source-heading">参考书目 · 作者 / 出版 / 定位</h4>
          <ul className="tch-biblio-list">
            {bibliography.map((entry) => (
              <li key={`${entry.author}-${entry.title}`}>
                <p>
                  <strong>
                    {entry.author}《{entry.title}》
                  </strong>
                  <span>
                    {entry.publisher}，{entry.year}
                  </span>
                  {entry.status === "pending" ? (
                    <em className="tch-badge is-warn" title="版次或页码待核">
                      待核
                    </em>
                  ) : null}
                </p>
                <p className="tch-biblio-locator">{entry.locator}</p>
                <p className="tch-biblio-usage">用于：{entry.usage}</p>
              </li>
            ))}
          </ul>
          <h4 className="tch-source-heading">待考与缺失说明</h4>
          <ul className="tch-caveat-list">
            {DATA_CAVEATS.map((caveat) => (
              <li key={caveat.topic}>
                <strong>{caveat.topic}</strong>
                <span>{caveat.note}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>
      {fullmapIndex != null ? (
        <FullmapLightbox
          index={fullmapIndex}
          onPrev={() =>
            setFullmapIndex((current) => (current != null && current > 0 ? current - 1 : current))
          }
          onNext={() =>
            setFullmapIndex((current) =>
              current != null && current < CHRONICLE_PERIODS.length - 1 ? current + 1 : current,
            )
          }
          onClose={closeFullmap}
        />
      ) : null}
    </aside>
  );
}

/** 一条起义 / 叛乱：起讫、性质、处置、结果与逐阶段进程。 */
function UprisingItem({
  uprising,
  month,
  active,
}: {
  uprising: PeriodUprising;
  month: number;
  active?: boolean;
}) {
  const position = uprisingStageAt(uprising, month);
  const stages = uprising.stages ?? [];
  return (
    <li className={cn("tch-uprising-item", active && "is-active")}>
      <div className="tch-uprising-head">
        <strong>
          <RareName name={uprising.name} />
        </strong>
        {uprising.kind ? (
          <em className={cn("tch-badge", `is-${uprising.kind}`)}>
            {UPRISING_KIND_LABELS[uprising.kind]}
          </em>
        ) : null}
        {uprising.result === "dynasty-change" && uprising.becameName ? (
          <em className="tch-badge is-change">→ {uprising.becameName}</em>
        ) : null}
        <span className="tch-uprising-years">
          {formatYear(uprising.startYear)}—{formatYear(uprising.endYear)}
        </span>
      </div>
      <p>{uprising.brief}</p>
      <p className="tch-uprising-way">处置：{uprising.suppression}</p>
      <p className="tch-uprising-result">结果：{uprising.outcome}</p>
      {stages.length > 0 ? (
        <>
          <p className="tch-uprising-progress">
            进程：{stages.length} 阶段
            {position.stage ? ` · 当前「${UPRISING_PHASE_LABELS[position.stage.phase]}」` : ""}
            {position.status === "after" ? " · 已结束" : ""}
            {position.status === "before" ? " · 尚未起事" : ""}
          </p>
          <StageTrack
            compact
            label={`${uprising.name}进程`}
            items={uprisingItems(uprising, month)}
          />
        </>
      ) : (
        <p className="tch-uprising-progress">
          进程：仅存起讫与结果，分阶段细节未见明确记载（待考）。
        </p>
      )}
      {uprising.ll ? <p className="tch-uprising-meta">策源地已标于地图。</p> : null}
      {uprising.source ? <em>{uprising.source}</em> : null}
    </li>
  );
}

/** 悬停详情卡：地图 tooltip 只留两行，完整说明在这里展开。 */
function HoverCard({ hover }: { hover: ChronicleHover }) {
  if (hover.kind === "polity") {
    const info = hover.info;
    return (
      <section className="tch-hover-card" aria-label="悬停详情">
        <h3>
          <i style={{ background: info.color }} />
          {info.name}
          <span className="tch-hover-kind">{info.kind === "absorbed" ? "旧疆" : "疆域"}</span>
        </h3>
        <p>{info.note}</p>
        {info.kind === "absorbed" && info.fromName ? (
          <p className="tch-hover-meta">
            原属{info.fromName}
            {info.sinceYear ? `，${formatYear(info.sinceYear)} 年并入` : ""}
          </p>
        ) : null}
        {info.absorbedNames.length > 0 ? (
          <p className="tch-hover-meta">已并入：{info.absorbedNames.join("、")}</p>
        ) : null}
      </section>
    );
  }
  const info = hover.info;
  const kindLabel =
    info.kind === "advance"
      ? "推进方向"
      : info.kind === "retreat"
        ? "撤退路线"
        : info.kind === "battle"
          ? "战场"
          : "包围圈";
  return (
    <section className="tch-hover-card" aria-label="悬停详情">
      <h3>
        {info.name}
        <span className="tch-hover-kind">
          {kindLabel} · {info.side === 1 ? "进攻" : "防守"}
        </span>
      </h3>
      <p>{info.note ?? "该要素属于当前战役的部署图；点击地图或右栏战役条目可聚焦战场。"}</p>
    </section>
  );
}
