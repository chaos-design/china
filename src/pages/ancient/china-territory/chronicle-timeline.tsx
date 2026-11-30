import { useMemo, useState } from "react";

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
  onStep: (months: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: PlaySpeed) => void;
}

/**
 * 色带上的朝代短名：只取朝代主体（「唐·吐蕃·突厥」→「唐」）。
 * 色带越窄字越少（1～3 字），保证直接写在色带上也能读。
 */
function shortPeriodName(name: string, widthPercent: number): string {
  const main = name.split(/[·（(]/)[0].trim();
  if (widthPercent < 1.6) return main.slice(0, 1);
  if (widthPercent < 4) return main.slice(0, 2);
  return main.slice(0, 3);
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
  onStep,
  onTogglePlay,
  onSpeedChange,
}: ChronicleTimelineProps) {
  const [hover, setHover] = useState<HoverInfo | null>(null);
  // 朝代名与色带联动：hover 名字即高亮它在轨道上的完整起止范围。
  const [hoveredPeriod, setHoveredPeriod] = useState<string | null>(null);
  // 同一时间段的事件会挤在一起：保留优先级最高的一个圆点，其余计入提示，
  // 避免命中区互相覆盖、点不到（用户要求「需要区分」）。
  const { visibleEvents, tickCounts } = useMemo(() => {
    const priority: Record<ChronicleEvent["kind"], number> = {
      period: 0,
      war: 1,
      control: 2,
      city: 3,
      zone: 4,
    };
    const kept: ChronicleEvent[] = [];
    const counts = new WeakMap<ChronicleEvent, number>();
    for (const event of events) {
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
          aria-label="上一个月"
          title="上一个月（←）"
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
          aria-label="下一个月"
          title="下一个月（→）"
        >
          <NextIcon />
        </button>
        <div className="tch-speed-row">
          <label className="tch-speed">
            <span className="tch-speed-caption">速度</span>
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
        className="tch-timeline-track"
        aria-label="编年进度轨道"
        onMouseLeave={() => setHover(null)}
      >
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
                title={`跳到${ERA_LABELS[band.era]}`}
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

        {/* 朝代名直接写在色带上：完全贴合真实起止，去掉了上方独立名字行与引导线 */}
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
                onMouseEnter={() => {
                  setHoveredPeriod(band.period.id);
                  showHover(
                    {
                      label: band.period.display ?? band.period.name,
                      detail: `${band.period.yearLabel} · ${band.period.polities.length} 政权 · ${band.period.wars.length} 战`,
                    },
                    left / 100,
                  );
                }}
                onMouseLeave={() => {
                  setHoveredPeriod(null);
                  setHover(null);
                }}
              >
                <span className="tch-band-name">
                  {shortPeriodName(band.period.display ?? band.period.name, width)}
                </span>
              </button>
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
          aria-label="推进时间轴（按月）"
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

        <div className="tch-cursor" aria-hidden="true" style={{ left: `${ratio * 100}%` }} />
        {hover ? (
          <div className="tch-timeline-tip" style={{ left: "50%" }} role="status">
            <strong>{hover.label}</strong>
            <span>{hover.detail}</span>
          </div>
        ) : null}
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
