import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useMemo,
  useRef,
  useState,
} from "react";

import { cn } from "../../../lib/utils";
import {
  buildEraBands,
  buildPeriodBands,
  type ChronicleEvent,
  formatYear,
  formatYearMonth,
  fromMonthIndex,
  getPeriodIndexForMonth,
  monthRatio,
} from "./chronicle-time";
import { type ChroniclePeriod, ERA_COLORS, ERA_LABELS } from "./types";

/**
 * 底部月度时间轴：
 * - 滑杆以「月」为最小单位，横跨全部 20 期；
 * - 朝代名按史实时长比例定位（随游标推进呈现「滚动」对齐），再用两行
 *   错行消解密集期的重叠；色带表达真实起止，引导线回指对应区间；
 * - 六段时代标签单独一行，居中显示；
 * - 期起点 / 战争 / 控制变更各有刻度，hover 显示对应时间信息。
 */

/** 速度 = 每步推进的月数：1=1 月，3=一季，6=半年，12=一年，24=两年… */
export const PLAY_SPEEDS = [1, 3, 6, 12, 24, 36, 48] as const;
export type PlaySpeed = (typeof PLAY_SPEEDS)[number];

interface HoverInfo {
  label: string;
  detail: string;
  ratio: number;
}

interface ChronicleTimelineProps {
  periods: readonly ChroniclePeriod[];
  events: readonly ChronicleEvent[];
  minMonth: number;
  maxMonth: number;
  month: number;
  playing: boolean;
  speed: PlaySpeed;
  /** 当前月在位君主（时间轴读数与 aria 说明同步显示）。 */
  monarchLabel?: string;
  onSeek: (month: number) => void;
  /**
   * 拖动轨道：指针按住滑动时按当前指针位置连续推进（页面侧按帧合并）。与 onSeek 分开，
   * 拖动期间不播换朝动画、不飞镜头；松手后由 onScrubEnd 收尾。
   */
  onScrub?: (month: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
  onStep: (months: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: PlaySpeed) => void;
}

/** 指针移动超过这个距离（px）才算拖动，否则仍按点击处理（跳转 / 跳期）。 */
const SCRUB_DRAG_THRESHOLD = 4;

/**
 * 按时间比例排列的朝代名做两行贪心避让。
 * 名字回到各自的时段中心（恢复「随时间滚动对齐」的语义），密集处只做
 * 垂直错行，不改动水平比例；这样既能看清名字，也不会歪曲时间轴刻度。
 */
export function placeTimelineLabels(
  items: readonly { id: string; center: number; width: number }[],
  rowCount = 2,
): Record<string, number> {
  const rows: Array<Array<{ start: number; end: number }>> = Array.from(
    { length: rowCount },
    () => [],
  );
  const result: Record<string, number> = {};
  for (const item of [...items].sort((a, b) => a.center - b.center)) {
    const start = item.center - item.width / 2;
    const end = item.center + item.width / 2;
    let bestRow = 0;
    let bestOverlap = Number.POSITIVE_INFINITY;
    for (let row = 0; row < rowCount; row += 1) {
      const overlap = rows[row].reduce((sum, box) => {
        const w = Math.min(end, box.end) - Math.max(start, box.start);
        return sum + (w > 0 ? w : 0);
      }, 0);
      if (overlap === 0) {
        bestRow = row;
        bestOverlap = 0;
        break;
      }
      if (overlap < bestOverlap) {
        bestOverlap = overlap;
        bestRow = row;
      }
    }
    rows[bestRow].push({ start, end });
    result[item.id] = bestRow;
  }
  return result;
}

/**
 * 轨道上的朝代短名：只取朝代主体（「唐·吐蕃·突厥」→「唐」），
 * 窄期再压到两字。完整名称仍由色带 hover、目录与读数承载。
 * 例外：分期标签（「春秋诸雄」「战国七雄」）截成「春秋」「战国」会
 * 丢掉「诸雄/七雄」语义，故这类 4 字分期名恒取全名；王朝类 4 字名
 * （如「五代十国」的 name、「北宋」等）仍按 narrow 压字，避免密集区
 * 名字过宽、两行错开后留下大间隙。
 */
function shortPeriodName(name: string, narrow: boolean): string {
  const main = name.split(/[·（(]/)[0].trim();
  if (main.length === 4 && /诸雄|七雄/.test(main)) return main;
  return narrow ? main.slice(0, 2) : main.slice(0, 3);
}

export function ChronicleTimeline({
  periods,
  events,
  minMonth,
  maxMonth,
  month,
  playing,
  speed,
  monarchLabel,
  onSeek,
  onScrub,
  onScrubStart,
  onScrubEnd,
  onStep,
  onTogglePlay,
  onSpeedChange,
}: ChronicleTimelineProps) {
  const [hover, setHover] = useState<HoverInfo | null>(null);
  // 整条轨道可拖：按下后移动超过阈值即进入拖动态，指针被轨道捕获——期间刻度 / 色带的
  // 点击跳转不再触发；松手后吞掉随后的 click，避免拖完又跳回按下处。
  const trackRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; scrubbing: boolean } | null>(
    null,
  );
  const swallowClickRef = useRef(false);
  const monthAt = (clientX: number): number => {
    const track = trackRef.current;
    if (!track) return month;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return Math.round(minMonth + ratio * (maxMonth - minMonth));
  };
  const onTrackPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // 新的一次按下从零开始：上一次拖动若没有跟着 click（触摸被系统取消），不吞这一次的点击。
    swallowClickRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrubbing: false,
    };
  };
  const onTrackPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.scrubbing) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < SCRUB_DRAG_THRESHOLD) {
        return;
      }
      drag.scrubbing = true;
      trackRef.current?.classList.add("is-scrubbing");
      trackRef.current?.setPointerCapture?.(event.pointerId);
      onScrubStart?.();
    }
    event.preventDefault();
    onScrub?.(monthAt(event.clientX));
  };
  const onTrackPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (!drag.scrubbing) return;
    trackRef.current?.classList.remove("is-scrubbing");
    swallowClickRef.current = true;
    onScrubEnd?.();
  };
  const onTrackClickCapture = (event: ReactMouseEvent<HTMLElement>) => {
    if (!swallowClickRef.current) return;
    swallowClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };
  // 朝代名与色带联动：hover 名字即高亮它在轨道上的完整起止范围。
  const [hoveredPeriod, setHoveredPeriod] = useState<string | null>(null);
  // 战役全部单独标出（有记载的都要可见），只有其他事件做同类去重。
  const warEvents = useMemo(() => events.filter((event) => event.kind === "war"), [events]);
  // 同一时间段的非战役事件会挤在一起：保留优先级最高的一个圆点，其余计入提示。
  const { visibleEvents, tickCounts } = useMemo(() => {
    const priority: Record<ChronicleEvent["kind"], number> = {
      period: 0,
      war: 1,
      control: 2,
      city: 3,
      zone: 4,
      interregnum: 1,
      transition: 2,
      territory: 3,
    };
    const kept: ChronicleEvent[] = [];
    const counts = new WeakMap<ChronicleEvent, number>();
    for (const event of events) {
      if (event.kind === "war") continue;
      const at = monthRatio(event.month, minMonth, maxMonth);
      const conflict = kept.find(
        (item) => Math.abs(monthRatio(item.month, minMonth, maxMonth) - at) < 0.006,
      );
      if (!conflict) {
        kept.push(event);
        continue;
      }
      counts.set(conflict, (counts.get(conflict) ?? 0) + 1);
      if (priority[event.kind] < priority[conflict.kind]) {
        const index = kept.indexOf(conflict);
        kept[index] = event;
        counts.set(event, (counts.get(conflict) ?? 0) + (counts.get(event) ?? 0));
        counts.delete(conflict);
      }
    }
    return { visibleEvents: kept, tickCounts: counts };
  }, [events, minMonth, maxMonth]);
  const eraBands = useMemo(() => buildEraBands(periods), [periods]);
  const periodBands = useMemo(() => buildPeriodBands(periods), [periods]);
  const labelRows = useMemo(() => {
    // 用 1000 宽的虚拟轨道计算错行，和引导线 SVG 的 viewBox 同尺度。
    return placeTimelineLabels(
      periodBands.map((band) => {
        const name = band.period.display ?? band.period.name;
        const width =
          monthRatio(band.endMonth, minMonth, maxMonth) * 1000 -
          monthRatio(band.startMonth, minMonth, maxMonth) * 1000;
        const text = shortPeriodName(name, width < 18);
        return {
          id: band.period.id,
          center:
            ((monthRatio(band.startMonth, minMonth, maxMonth) +
              monthRatio(band.endMonth, minMonth, maxMonth)) /
              2) *
            1000,
          width: Math.max(28, text.length * 11),
        };
      }),
    );
  }, [periodBands, minMonth, maxMonth]);
  const periodIndex = getPeriodIndexForMonth(periods, month);
  const period = periods[periodIndex];
  const date = fromMonthIndex(month);
  const ratio = monthRatio(month, minMonth, maxMonth);
  const currentEvent = useMemo(() => {
    // 最近一个 ≤ 当前月的事件（用于读出「当前节点」）
    let found: ChronicleEvent | null = null;
    for (const event of events) {
      if (event.month <= month) found = event;
      else break;
    }
    return found;
  }, [events, month]);

  const showHover = (info: Omit<HoverInfo, "ratio">, ratioValue: number) => {
    setHover({ ...info, ratio: ratioValue });
  };

  return (
    <footer className="tch-timeline">
      <div className="tch-timeline-controls">
        <button
          type="button"
          className="tch-tool-btn tch-step-btn"
          onClick={() => onStep(-1)}
          disabled={month <= minMonth}
          aria-label="上一档"
          title={`上一档 ${speed} 个月（←）`}
        >
          <PrevIcon />
        </button>
        <button
          type="button"
          className={cn("tch-tool-btn", "tch-play-btn", playing && "is-playing")}
          onClick={onTogglePlay}
          aria-label={playing ? "暂停" : "播放"}
          title={playing ? "暂停（空格）" : "播放（空格）"}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          className="tch-tool-btn tch-step-btn"
          onClick={() => onStep(1)}
          disabled={month >= maxMonth}
          aria-label="下一档"
          title={`下一档 ${speed} 个月（→）`}
        >
          <NextIcon />
        </button>
        <div className="tch-speed-row">
          <label className="tch-speed">
            <span className="sr-only">播放速度</span>
            <select
              value={speed}
              onChange={(event) => onSpeedChange(Number(event.target.value) as PlaySpeed)}
              aria-label="播放速度"
            >
              {PLAY_SPEEDS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <section
        ref={trackRef}
        className="tch-timeline-track"
        aria-label="编年进度轨道（可左右拖动）"
        onMouseLeave={() => setHover(null)}
        onPointerDown={onTrackPointerDown}
        onPointerMove={onTrackPointerMove}
        onPointerUp={onTrackPointerEnd}
        onPointerCancel={onTrackPointerEnd}
        onClickCapture={onTrackClickCapture}
      >
        {/* 时代范围括线：每段一条横线 + 两端下折，明确涵盖的起止 */}
        <svg
          className="tch-era-brackets"
          viewBox="0 0 1000 10"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {eraBands.map((band) => {
            const start = monthRatio(band.startMonth, minMonth, maxMonth) * 1000;
            const end = monthRatio(band.endMonth, minMonth, maxMonth) * 1000;
            return (
              <path
                key={`bracket-${band.era}`}
                d={`M ${start + 1} 9 L ${start + 1} 2 L ${Math.max(end - 1, start + 1)} 2 L ${Math.max(end - 1, start + 1)} 9`}
                fill="none"
                stroke={ERA_COLORS[band.era]}
                strokeWidth={1}
                opacity={0.8}
              />
            );
          })}
        </svg>
        <div className="tch-era-labels">
          {eraBands.map((band) => {
            const left = monthRatio(band.startMonth, minMonth, maxMonth) * 100;
            const width = monthRatio(band.endMonth, minMonth, maxMonth) * 100 - left;
            return (
              <button
                key={band.era}
                type="button"
                tabIndex={-1}
                aria-label={`${ERA_LABELS[band.era]} · ${formatYear(
                  fromMonthIndex(band.startMonth).year,
                )} — ${formatYear(fromMonthIndex(band.endMonth).year)}`}
                className="tch-era-label"
                onClick={() => onSeek(band.startMonth)}
                style={{
                  left: `${left}%`,
                  width: `${Math.max(width, 0)}%`,
                  color: ERA_COLORS[band.era],
                }}
                onMouseEnter={() =>
                  showHover(
                    {
                      label: ERA_LABELS[band.era],
                      detail: `${formatYear(fromMonthIndex(band.startMonth).year)} — ${formatYear(
                        fromMonthIndex(band.endMonth).year,
                      )}`,
                    },
                    left / 100,
                  )
                }
                onMouseLeave={() => setHover(null)}
              >
                {ERA_LABELS[band.era]}
              </button>
            );
          })}
        </div>

        {/* 朝代名回到各时段的中心，随游标推进呈现滚动对齐；引导线回指色带 */}
        <svg
          className="tch-period-leaders"
          viewBox="0 0 1000 60"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {periodBands.map((band) => {
            const center =
              ((monthRatio(band.startMonth, minMonth, maxMonth) +
                monthRatio(band.endMonth, minMonth, maxMonth)) /
                2) *
              1000;
            const row = labelRows[band.period.id] ?? 0;
            return (
              <line
                key={`leader-${band.period.id}`}
                x1={center}
                /* 从名字框下缘起线，避免竖线穿过文字 */
                y1={37 + row * 13}
                x2={center}
                y2={51}
                stroke={ERA_COLORS[band.era]}
                strokeWidth={1.2}
                opacity={hoveredPeriod === band.period.id ? 1 : 0.6}
              />
            );
          })}
        </svg>
        <div className="tch-period-labels" aria-hidden="true">
          {periodBands.map((band) => {
            const width =
              monthRatio(band.endMonth, minMonth, maxMonth) * 100 -
              monthRatio(band.startMonth, minMonth, maxMonth) * 100;
            const fullName = band.period.display ?? band.period.name;
            const center =
              ((monthRatio(band.startMonth, minMonth, maxMonth) +
                monthRatio(band.endMonth, minMonth, maxMonth)) /
                2) *
              100;
            return (
              <button
                key={`name-${band.period.id}`}
                type="button"
                tabIndex={-1}
                className={cn(
                  "tch-period-name",
                  band.periodIndex === periodIndex && "is-current",
                  hoveredPeriod === band.period.id && "is-hovered",
                )}
                style={{
                  left: `${center}%`,
                  top: `${(labelRows[band.period.id] ?? 0) * 13}px`,
                  color: ERA_COLORS[band.era],
                }}
                onClick={() => onSeek(band.startMonth)}
                onMouseEnter={() => setHoveredPeriod(band.period.id)}
                onMouseLeave={() => setHoveredPeriod(null)}
              >
                {shortPeriodName(fullName, width < 1.8)}
              </button>
            );
          })}
        </div>

        <div className="tch-period-bands">
          {periodBands.map((band) => {
            const left = monthRatio(band.startMonth, minMonth, maxMonth) * 100;
            const width = monthRatio(band.endMonth, minMonth, maxMonth) * 100 - left;
            const isCurrent = band.periodIndex === periodIndex;
            return (
              <button
                key={band.period.id}
                type="button"
                tabIndex={-1}
                aria-label={`跳到${band.period.display ?? band.period.name}（${band.period.yearLabel}）`}
                title={`跳到${band.period.display ?? band.period.name} · ${band.period.yearLabel}`}
                className={cn(
                  "tch-period-band",
                  isCurrent && "is-current",
                  hoveredPeriod === band.period.id && "is-hovered",
                )}
                data-era={band.era}
                onClick={() => onSeek(band.startMonth)}
                style={{
                  left: `${left}%`,
                  width: `${Math.max(width, 0.2)}%`,
                  ["--era-color" as string]: ERA_COLORS[band.era],
                }}
                onMouseEnter={() =>
                  showHover(
                    {
                      label: band.period.display ?? band.period.name,
                      detail: `${band.period.yearLabel} · ${band.period.polities.length} 政权 · ${band.period.wars.length} 战`,
                    },
                    left / 100,
                  )
                }
                onMouseLeave={() => setHover(null)}
              ></button>
            );
          })}
        </div>

        <input
          type="range"
          className="tch-range"
          min={minMonth}
          max={maxMonth}
          step={1}
          value={month}
          aria-label="推进时间轴（按月，可左右拖动）"
          aria-valuetext={`${formatYearMonth(date)} ${period.display ?? period.name}${
            monarchLabel ? ` · 在位 ${monarchLabel}` : ""
          }`}
          onChange={(event) => onSeek(Number(event.target.value))}
        />

        <div className="tch-ticks">
          {visibleEvents.map((event, index) => {
            const at = monthRatio(event.month, minMonth, maxMonth);
            const hidden = tickCounts.get(event) ?? 0;
            const extra = hidden > 0 ? ` · 附近另有 ${hidden} 起事件` : "";
            return (
              <button
                key={`${event.kind}-${event.month}-${index}`}
                type="button"
                tabIndex={-1}
                aria-label={`${event.label} · ${event.detail}${extra}`}
                title={`${event.detail}${extra}（点击跳转）`}
                className={cn(
                  "tch-tick",
                  `is-${event.kind}`,
                  event.month === month && "is-current",
                )}
                style={{ left: `${at * 100}%` }}
                onClick={() => onSeek(event.month)}
                onMouseEnter={() =>
                  showHover({ label: event.label, detail: `${event.detail}${extra}` }, at)
                }
                onFocus={() =>
                  showHover({ label: event.label, detail: `${event.detail}${extra}` }, at)
                }
                onBlur={() => setHover(null)}
              ></button>
            );
          })}
        </div>

        {/* 战役独立一层：每一场有记载的战役都标出，不参与上面的去重 */}
        <div className="tch-war-ticks">
          {warEvents.map((event, index) => {
            const at = monthRatio(event.month, minMonth, maxMonth);
            return (
              <button
                key={`war-all-${event.warId ?? "x"}-${event.month}-${index}`}
                type="button"
                tabIndex={-1}
                className={cn("tch-war-tick", event.month === month && "is-current")}
                style={{ left: `${at * 100}%` }}
                title={`${event.label} · ${event.detail}（点击跳转）`}
                aria-label={`战役 ${event.label} · ${event.detail}`}
                onClick={() => onSeek(event.month)}
                onMouseEnter={() => showHover({ label: event.label, detail: event.detail }, at)}
                onFocus={() => showHover({ label: event.label, detail: event.detail }, at)}
                onBlur={() => setHover(null)}
              />
            );
          })}
        </div>

        <div className="tch-cursor" aria-hidden="true" style={{ left: `${ratio * 100}%` }} />
        {(() => {
          // 读数卡常驻时间轴正中央（不再跟随游标 / 悬停横移），常显示当前指向的
          // 朝代与最近事件；手动悬停某时段时仍更新卡片内容，但位置保持居中不动。
          const label = hover ? hover.label : (period.display ?? period.name);
          const detail = hover
            ? hover.detail
            : (currentEvent?.label ?? `${period.polities.length} 政权 · ${period.wars.length} 战`);
          return (
            <div className="tch-timeline-tip is-pinned" role="status">
              <strong>{label}</strong>
              <span>{detail}</span>
            </div>
          );
        })()}
      </section>

      <div className="tch-timeline-readout">
        <strong className="tch-year">{formatYearMonth(date)}</strong>
        <span className="tch-stop-label">
          <i className={cn("tch-live-dot", !playing && "is-hidden")} aria-hidden="true" />
          {monarchLabel ? `君：${monarchLabel}` : (period.display ?? period.name)}
          {!monarchLabel && currentEvent ? ` · ${currentEvent.label}` : ""}
        </span>
      </div>
    </footer>
  );
}

function PrevIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M17 5.5v13L7 12l10-6.5z" fill="currentColor" />
      <rect x="4" y="5" width="2.6" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 5.5v13L17 12 7 5.5z" fill="currentColor" />
      <rect x="17.4" y="5" width="2.6" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="7" y="5" width="3.6" height="14" rx="1" fill="currentColor" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}
