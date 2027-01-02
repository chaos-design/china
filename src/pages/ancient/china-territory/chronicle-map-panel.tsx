import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "../../../lib/utils";
import { controlSignature, type ResolvedPeriod } from "./chronicle-control";
import { monarchsAt, warPhaseAt } from "./chronicle-stages";
import { formatYearMonth, fromMonthIndex, warStartMonth } from "./chronicle-time";
import {
  type BattleInsetScene,
  createBattleInset,
  createTerritoryScene,
  type PolityHoverInfo,
  type TerritoryLayerKey,
  type TerritoryScene,
  type WarOpHoverInfo,
} from "./leaflet-scene";
import { RareName } from "./rare-pinyin";
import { buildCapitalSpecs, polityColorMap } from "./territory-overlays";
import type { ChroniclePeriod, WarEvent } from "./types";

/**
 * 地图宿主：命令式 Leaflet 场景的唯一 React 触点。
 * 场景实例入 state（与 use-rank-tree-scene 同构），让每个同步 effect
 * 在首次创建与后续更新时都会执行；容器尺寸由 Leaflet 自行接管。
 * 控制图只在「控制签名」变化时重建（月份推进但归属没变时不重绘），
 * 战争层随 activeWar/pastWars 重建；显式选中的战争触发 flyTo 聚焦。
 */

export interface LayerVisibility {
  territory: boolean;
  capitals: boolean;
  divisions: boolean;
  defenses: boolean;
  wars: boolean;
  modernLabels: boolean;
}

const LAYER_KEYS: readonly TerritoryLayerKey[] = [
  "territory",
  "capitals",
  "divisions",
  "defenses",
  "wars",
];

/** 拖动时间轴时，指针停顿多久才为新朝现算疆域几何（毫秒）。 */
const SCRUB_SETTLE_MS = 120;

interface ChronicleMapPanelProps {
  period: ChroniclePeriod;
  /** 当前月份序号。 */
  month: number;
  /** 当前月份的控制解析结果。 */
  resolved: ResolvedPeriod;
  activeWar: WarEvent | null;
  pastWars: readonly WarEvent[];
  /** 当前月在位君主（左上角可展开信息条）。 */
  monarchLabel?: string;
  /** 本期全部君主谱（展开后列出，含大汗）。 */
  layers: LayerVisibility;
  /** 正在小地图里逐阶段模拟的战役；结束后回调页面继续推进时间轴。 */
  simulatingWarId: string | null;
  /** 时间轴正在被拖动：疆域直接落终态、切期不飞镜头（松手后保持当前取景）。 */
  scrubbing?: boolean;
  onSimulationComplete: () => void;
  onWarElementClick: (warId: string) => void;
  onPolityHover: (info: PolityHoverInfo | null) => void;
  onWarOpHover: (info: WarOpHoverInfo | null) => void;
}

export function ChronicleMapPanel({
  period,
  month,
  resolved,
  activeWar,
  pastWars,
  layers,
  simulatingWarId,
  scrubbing = false,
  onSimulationComplete,
  onWarElementClick,
  onPolityHover,
  onWarOpHover,
}: ChronicleMapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const insetRef = useRef<HTMLDivElement>(null);
  // 场景实例入 state：同步 effect 依赖 scene，创建完成即触发首次 setPeriod。
  const [scene, setScene] = useState<TerritoryScene | null>(null);
  const [inset, setInset] = useState<BattleInsetScene | null>(null);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [insetOpen, setInsetOpen] = useState(true);
  // 记录「用户收起小窗」对应的战役；换战役后自动重新展开，无需额外 effect。
  const [closedBriefingFor, setClosedBriefingFor] = useState<string | null>(null);
  const clickRef = useRef(onWarElementClick);
  clickRef.current = onWarElementClick;
  const polityHoverRef = useRef(onPolityHover);
  polityHoverRef.current = onPolityHover;
  const warOpHoverRef = useRef(onWarOpHover);
  warOpHoverRef.current = onWarOpHover;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const instance = createTerritoryScene(container, {
      onWarElementClick: (warId) => clickRef.current(warId),
      onPolityHover: (info) => polityHoverRef.current(info),
      onWarOpHover: (info) => warOpHoverRef.current(info),
    });
    setScene(instance);
    return () => {
      instance.destroy();
      setScene(null);
    };
  }, []);

  // 战役局部放大（第二张小地图）：与主图独立取景，播放中自动跟随当前战役。
  useEffect(() => {
    const container = insetRef.current;
    if (!container) return;
    const instance = createBattleInset(container);
    setInset(instance);
    return () => {
      instance.destroy();
      setInset(null);
    };
  }, []);

  useEffect(() => {
    inset?.setWar(activeWar);
  }, [inset, activeWar]);

  // 小地图同步当前疆域范围、攻陷战场、防御设施与起义军地盘。
  // 带上控制签名：月份推进但归属没变时小地图不重建图层（播放 / 拖动时间轴时省下整轮重画）。
  const insetSignature = useMemo(() => controlSignature(resolved), [resolved]);
  useEffect(() => {
    inset?.setContext(period, month, insetSignature);
  }, [inset, period, month, insetSignature]);

  // 没有战役可放大时，小地图锁定当前朝代的国都区域，而不是留一块空白。
  const capital = useMemo(() => buildCapitalSpecs(period, month)[0] ?? null, [period, month]);
  useEffect(() => {
    inset?.setFallback(capital ? { name: capital.name, latlng: capital.latlng } : null);
  }, [inset, capital]);

  // 战役推演：小地图以 2 个月为一步（更细粒度），6 步 = 1 年；推演满一年后
  // 主时间轴同步前进一年。phase 按阶段轮播，无 phases 的战役也有提示。
  const WAR_STEP_MONTHS = 2;
  const WAR_SIM_STEPS = 6;
  const WAR_TICK_MS = 1400;
  const [insetMonth, setInsetMonth] = useState(month);
  const simulatingRef = useRef(simulatingWarId);
  simulatingRef.current = simulatingWarId;
  useEffect(() => {
    const warId = activeWar?.id ?? null;
    if (!warId) return;
    const phaseCount = Math.max(1, activeWar?.phases?.length ?? 1);
    setPhaseIndex(0);
    setInsetMonth(warStartMonth(activeWar!));
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      setPhaseIndex((step - 1) % phaseCount);
      setInsetMonth((current) => current + WAR_STEP_MONTHS);
      if (step >= WAR_SIM_STEPS) {
        window.clearInterval(timer);
        if (simulatingRef.current === warId) onSimulationComplete();
      }
    }, WAR_TICK_MS);
    return () => window.clearInterval(timer);
  }, [activeWar, onSimulationComplete]);

  // 控制图签名：月份推进但归属没变时不重建覆盖层（避免播放时每帧重绘）。
  const signature = insetSignature;
  const firstPeriodRef = useRef(true);
  const lastSignatureRef = useRef<string | null>(null);
  const lastPeriodRef = useRef<ChroniclePeriod | null>(null);
  useEffect(() => {
    if (!scene) return;
    const periodChanged = lastPeriodRef.current?.id !== period.id;
    const signatureChanged = lastSignatureRef.current !== signature;
    if (!periodChanged && !signatureChanged) return;
    const apply = () => {
      const first = firstPeriodRef.current;
      const animate = !first && !scrubbing && !prefersReducedMotion();
      firstPeriodRef.current = false;
      lastPeriodRef.current = period;
      lastSignatureRef.current = signature;
      scene.setPeriod(period, month, animate);
      // 只有切期才重新取景：首帧瞬时定位，之后平滑飞向新朝代的疆域；拖动时间轴划过
      // 多个朝代时镜头不飞——新朝大半落在视口外才瞬时对准，避免拖动中镜头来回猛跳。
      if (periodChanged) {
        scene.framePeriod(period, month, { animate, force: first });
      }
    };
    // 拖动中划到一个新朝 / 新归属：疆域几何要现算（冷启动几百毫秒到一两秒），指针
    // 每划过一朝就算一朝会把拖动卡成一顿一顿。等指针停顿 SCRUB_SETTLE_MS 再算，
    // 中途只更新读数；松手（scrubbing 复位）时本 effect 重跑，立刻补上最后一处。
    if (!scrubbing || firstPeriodRef.current) {
      apply();
      return;
    }
    const timer = window.setTimeout(apply, SCRUB_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [scene, period, month, signature, scrubbing]);

  // 年度推进的战争层：部署箭头随月份上线，历史战场累积保留。
  // 只有 activeWar / 历史战场集合 / 当前战役阶段变化时才重建（月份推进本身不重绘图层）。
  // 阶段变化要重建：战场与次要箭头按阶段逐个上场，白沟河要到 1400 年才亮起。
  const phaseMonth = activeWar ? (warPhaseAt(activeWar, month)?.month ?? -1) : -1;
  // 历史战场随年代褪去（战后 30 年起 40 年内渐隐），按年重建一次淡出程度即可。
  const fadeYear = pastWars.length > 0 ? fromMonthIndex(month).year : 0;
  const warSignature = `${activeWar?.id ?? ""}|${pastWars.map((war) => war.id).join(",")}|${phaseMonth}|${fadeYear}`;
  const lastWarSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    if (!scene) return;
    if (lastWarSignatureRef.current === warSignature) return;
    lastWarSignatureRef.current = warSignature;
    scene.setWarState(activeWar, pastWars, month);
  }, [scene, activeWar, pastWars, month, warSignature]);

  // 大地图保持全局视角：战役上线、显式选战都不再自动 flyToBounds。
  // 战斗过程与局部战场由右下小地图承载；只有用户在战役推进窗里点击
  // 「在地图上聚焦战场」才主动改变主图视角（见下方 WarBriefing）。

  // 图层开关逐键同步。
  useEffect(() => {
    if (!scene) return;
    for (const key of LAYER_KEYS) {
      scene.setLayerVisible(key, layers[key]);
    }
    scene.setModernLabels(layers.modernLabels);
  }, [scene, layers]);

  const date = fromMonthIndex(month);
  // ?briefing=0 直接以「收起战役推进」进入，便于分享一张不带浮窗的疆域图。
  const forceBriefingClosed =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("briefing") === "0";
  const briefingOpen = !forceBriefingClosed && closedBriefingFor !== (activeWar?.id ?? null);
  // 图例卡的年号：主朝当月在位君主的第一个年号，只写「某年间」——改元多在次年，
  // 以即位年推算年数会差一年，不补造具体年数。
  const reignEra = useMemo(() => {
    const primary = period.context?.primaryPolityId ?? period.polities[0]?.id;
    const monarch = monarchsAt(period.context, month).find(
      (entry) => (entry.polityId ?? primary) === primary && entry.reignTitle,
    );
    const title = monarch?.reignTitle?.split(" / ")[0];
    return title ? `${title}年间` : "";
  }, [period, month]);
  // 图例 / 读数章的色块必须与地图实际用色一致：地图按 `polityColorMap` 解析
  // 过色相（避免相邻政权撞色），直接读 `polity.color` 会和图面颜色对不上。
  const palette = useMemo(() => polityColorMap(period), [period]);
  const colorFor = (id: string, fallback: string) => palette.get(id) ?? fallback;
  const legendPolities = useMemo(() => {
    const capitals = buildCapitalSpecs(period, month);
    return resolved.activePolities.map((entry) => ({
      id: entry.polity.id,
      name: entry.polity.name,
      color: palette.get(entry.polity.id) ?? entry.polity.color,
      capital: capitals.find(
        (city) => city.polityName === entry.polity.name && city.kind === "main",
      )?.name,
    }));
  }, [period, month, resolved, palette]);
  return (
    <section className="tch-map-panel" aria-label="疆域沙盘地图">
      <div ref={containerRef} className="tch-map-container" />
      <button
        type="button"
        className="tch-reset-view"
        onClick={() => scene?.resetView()}
        title="回到本期全览视角"
      >
        复位视角
      </button>
      <div className="tch-north" role="img" aria-label="地图北方向" title="正北朝上">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2L8 13l4-3 4 3z" fill="#ff6b52" />
          <path d="M12 22l-4-11 4 3 4-3z" fill="#8b949e" />
        </svg>
        <span>N</span>
      </div>
      {/* 左上控制图例卡（原控制条 + 图例合并，保留展开/折叠）：
          折叠 = 原「读数章」：年月 + 在场政权 chip 行水平居中；
          展开 = 朝代标题（带年号）+ 各政权色块·都城 + 符号说明。 */}
      <details className="tch-map-legend" aria-label="疆域图例">
        <summary>
          {/* chips 单独成组内部换行；箭头是它旁边的固定项，永远停在主行最右，
              不会因 chip 过多被挤到第二行（原生 <details> 标记已用 CSS 隐藏）。 */}
          <div className="tch-control-chips">
            <span className="tch-control-date">{formatYearMonth(date)}</span>
            <span className="tch-control-names">
              {resolved.activePolities.map((entry) => (
                <span key={entry.polity.id} className="tch-control-chip">
                  <i style={{ background: colorFor(entry.polity.id, entry.polity.color) }} />
                  {entry.polity.name}
                  {entry.absorbedNames.length > 0 ? <em>+{entry.absorbedNames.length}</em> : null}
                </span>
              ))}
            </span>
            {/* 折叠态只展示前 3 个主要政权，其余以 +N 收拢；展开态显示全部。 */}
            {resolved.activePolities.length > 3 ? (
              <span className="tch-control-more">+{resolved.activePolities.length - 3}</span>
            ) : null}
            {simulatingWarId ? <span className="tch-control-sim">推演中</span> : null}
          </div>
          <span className="tch-control-expand" aria-hidden="true">
            ▾
          </span>
        </summary>
        {/* 展开正文收进 0fr→1fr 网格：开卡时高度/透明度 160ms 平滑展开，
            不做瞬时「弹出」，避免展开抖动。 */}
        <div className="tch-map-legend-body">
          <div className="tch-map-legend-body-inner">
            <h3>
              {period.display ?? period.name}
              {reignEra ? ` · ${reignEra}` : ""}
            </h3>
            <ul>
              {legendPolities.map((entry) => (
                <li key={entry.id}>
                  <i style={{ background: entry.color }} aria-hidden="true" />
                  <span>
                    <RareName name={entry.name} />
                    {entry.capital ? <em> · {entry.capital}</em> : null}
                  </span>
                </li>
              ))}
            </ul>
            <div className="tch-map-legend-symbols">
              <span>
                <i>★</i>都城
              </span>
              <span>
                <i>○</i>州府
              </span>
              <span>
                <i>▲</i>起义
              </span>
              <span>
                <i>⚔</i>战场
              </span>
              <span title="夯土墙身 + 外侧垛口">
                <i className="is-wall" />
                长城
              </span>
              <span>
                <i>◌</i>羁縻
              </span>
            </div>
          </div>
        </div>
      </details>
      <section
        className={cn("tch-battle-inset", !insetOpen && "is-collapsed")}
        aria-label={
          activeWar ? `${activeWar.name}战场放大图` : `${capital?.name ?? "国都"}区域放大图`
        }
      >
        <header key={activeWar?.id ?? capital?.name ?? "empty"}>
          <strong>{activeWar ? `⚔ ${activeWar.name}` : `★ 国都 · ${capital?.name ?? "—"}`}</strong>
          <span>
            {activeWar
              ? `${formatYearMonth(fromMonthIndex(insetMonth))} · ${activeWar.year}`
              : period.yearLabel}
          </span>
          <button
            type="button"
            className="tch-inset-toggle"
            onClick={() => setInsetOpen((current) => !current)}
            aria-label={insetOpen ? "收起战场放大" : "展开战场放大"}
            title={insetOpen ? "收起战场放大" : "展开战场放大"}
          >
            {insetOpen ? "▾" : "▴"}
          </button>
        </header>
        {activeWar?.phases?.length ? (
          <div key={`${activeWar.id}-${phaseIndex}`} className="tch-inset-phase" aria-live="off">
            <i aria-hidden="true" />
            <span className="tch-inset-phase-text">
              态势：{activeWar.phases[phaseIndex % activeWar.phases.length].year} ·{" "}
              {activeWar.phases[phaseIndex % activeWar.phases.length].text}
            </span>
          </div>
        ) : null}
        {activeWar ? (
          <div
            className="tch-inset-info"
            title={`${activeWar.sideA} vs ${activeWar.sideB}｜规模：${activeWar.scale ?? "史无确数"}｜损失：${activeWar.losses ?? "史无确数"}`}
          >
            规模：{activeWar.scale ?? "史无确数"} · 损失：{activeWar.losses ?? "史无确数"}
          </div>
        ) : null}
        <div ref={insetRef} className="tch-battle-inset-map" />
        <footer>
          {activeWar ? (
            <>
              <i className="is-side1" />
              进攻 {activeWar.sideA}
              <i className="is-side2" />
              防守 {activeWar.sideB}
              <i className="is-battle" />
              战场
              <i className="is-encircle" />
              包围
              <i className="is-front" />
              前锋
            </>
          ) : (
            `当前朝代国都区域 · ${capital?.polityName ?? period.name}`
          )}
        </footer>
      </section>
      {activeWar && briefingOpen ? (
        <WarBriefing
          war={activeWar}
          month={month}
          insetMonth={insetMonth}
          simulating={simulatingWarId === activeWar.id}
          onClose={() => setClosedBriefingFor(activeWar?.id ?? null)}
          onFocus={() => {
            if (scene && activeWar && !prefersReducedMotion()) scene.flyToWar(activeWar);
          }}
        />
      ) : null}
      {activeWar && !briefingOpen ? (
        <button
          type="button"
          className="tch-briefing-reopen"
          onClick={() => setClosedBriefingFor(null)}
          aria-label="展开战役推进"
          title="展开战役推进与阶段详情"
        >
          ⚔ 战役推进
        </button>
      ) : null}
    </section>
  );
}

/** 战役推进小窗：有 phases 的战争在地图右侧浮出（不压左侧目录与底部时间轴）。 */
function WarBriefing({
  war,
  month,
  insetMonth,
  simulating,
  onClose,
  onFocus,
}: {
  war: WarEvent;
  month: number;
  insetMonth: number;
  simulating: boolean;
  onClose: () => void;
  onFocus: () => void;
}) {
  const currentYear = fromMonthIndex(month).year;
  const phases = war.phases ?? [];
  // 当前月份已推进到的阶段（按阶段年份粗略匹配；阶段年份是文本，能解析则高亮）
  const currentPhaseIndex = phases.reduce((last, phase, index) => {
    const match = /(-?\d+)/.exec(phase.year.replace("前", "-"));
    if (match && Number(match[1]) <= currentYear) return index;
    return last;
  }, -1);
  // 时间推进到新阶段时，把该阶段滚入可视区（用 auto，嵌入式浏览器里 smooth 会失效）。
  const phaseRefs = useRef<Array<HTMLLIElement | null>>([]);
  useEffect(() => {
    if (currentPhaseIndex < 0) return;
    // jsdom 没有 scrollIntoView；浏览器里才真正滚动。
    const node = phaseRefs.current[currentPhaseIndex];
    if (typeof node?.scrollIntoView !== "function") return;
    node.scrollIntoView({ behavior: "auto", block: "nearest" });
  }, [currentPhaseIndex]);
  return (
    <aside className="tch-briefing" aria-label={`${war.name}战役推进`}>
      <header className="tch-briefing-head">
        <h3>
          ⚔ <RareName name={war.name} />
          <span className="tch-briefing-year">（{war.year}）</span>
        </h3>
        <button
          type="button"
          className="tch-briefing-close"
          onClick={onClose}
          aria-label="收起战役推进"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path
              d="M3.5 3.5l9 9M12.5 3.5l-9 9"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>
      </header>
      {simulating ? (
        <p className="tch-briefing-sim" role="status">
          ▶ 战役推演中 · 小地图每步推进 2 月，主时间轴满一年同步更新
          <br />
          小地图当前时间：<b>{formatYearMonth(fromMonthIndex(insetMonth))}</b>
        </p>
      ) : null}
      <p className="tch-briefing-sides">
        {war.sideA} <i>vs</i> {war.sideB}
      </p>
      <p className="tch-briefing-brief">{war.brief}</p>
      <div className="tch-briefing-stats">
        <span>
          规模 <strong>{war.scale ?? "史无确数"}</strong>
        </span>
        <span>
          损失 <strong>{war.losses ?? "史无确数"}</strong>
        </span>
      </div>
      <ol className="tch-briefing-phases">
        {phases.map((phase, index) => (
          <li
            key={phase.year + phase.text}
            ref={(node) => {
              phaseRefs.current[index] = node;
            }}
            className={index === currentPhaseIndex ? "is-current" : undefined}
          >
            <span className="tch-phase-year">{phase.year}</span>
            <span className="tch-phase-text">{phase.text}</span>
          </li>
        ))}
      </ol>
      <div className="tch-briefing-detail">
        <p>{war.detail}</p>
        <p className="tch-briefing-outcome">结局：{war.outcome}</p>
        <p className="tch-briefing-sources">出处：{war.sources.join("；")}</p>
      </div>
      <button type="button" className="tch-briefing-focus" onClick={onFocus}>
        在地图上聚焦战场
      </button>
    </aside>
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}
