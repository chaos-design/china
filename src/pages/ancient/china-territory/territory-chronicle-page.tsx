import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { cn } from "../../../lib/utils";
import { activeUprisings, inventionsAtOrBefore } from "./chronicle-context";
import { resolvePeriodAt } from "./chronicle-control";
import { ChronicleMapPanel, type LayerVisibility } from "./chronicle-map-panel";
import { ChronicleMenu } from "./chronicle-menu";
import { monarchKindLabel, monarchsAt } from "./chronicle-stages";
import {
  annalsAtOrBefore,
  buildChronicleEvents,
  formatYearMonth,
  fromMonthIndex,
  getPeriodIndexForMonth,
  latestWarAtOrBeforeMonth,
  parseFormattedDate,
  pastWarsAtOrBeforeMonth,
  periodEndMonth,
  periodStartMonth,
  toMonthIndex,
  warStartMonth,
} from "./chronicle-time";
import { ChronicleTimeline, type PlaySpeed } from "./chronicle-timeline";
import { type ChronicleHover, PeriodDetail } from "./period-detail";
import { CHRONICLE_PERIODS } from "./registry";
import { parseWarYearRange } from "./territory-overlays";
import "./territory-chronicle.css";

/** 播放定时器步长（毫秒）；每步推进 speed 个月（1=1 月/步，12=12 月/步）。 */
const PLAY_TICK_MS = 250;

/**
 * 链接参数：?date=BC 221-03 / ?date=AD 1840-12（可读格式，首选）。
 * 兼容旧链接 ?month=<月序号> 与 ?year=<年>&m=<月>。
 * 播放/拖动时用 replaceState 写回可读的 date 参数，便于分享某一时刻。
 */
function readInitialMonth(min: number, max: number): number {
  if (typeof window === "undefined") return min;
  const params = new URLSearchParams(window.location.search);
  const clamp = (value: number) => Math.max(min, Math.min(max, Math.round(value)));
  const dateParam = params.get("date");
  if (dateParam) {
    const parsed = parseFormattedDate(dateParam);
    if (parsed) return clamp(toMonthIndex(parsed.year, parsed.month));
  }
  const monthParam = params.get("month");
  if (monthParam != null && monthParam !== "") {
    const value = Number(monthParam);
    if (Number.isFinite(value)) return clamp(value);
  }
  const yearParam = params.get("year");
  if (yearParam != null && yearParam !== "") {
    const year = Number(yearParam);
    const m = Number(params.get("m") ?? "1");
    if (Number.isFinite(year) && Number.isFinite(m)) return clamp(toMonthIndex(year, m));
  }
  return min;
}

/**
 * 历代疆域编年 · 卫星战争沙盘：左上悬浮编年目录、全幅卫星地图、右侧当朝
 * 详情，底部月度时间轴。时间轴以「月」为最小单位——疆域按当前月份的控制
 * 图绘制（被吞并政权的疆域转归接管方，同一区域不会同时属于两个政权），
 * 战役按开战月份上线，右侧编年速报随播放实时更新。
 */
export function TerritoryChroniclePage() {
  const minMonth = useMemo(() => periodStartMonth(CHRONICLE_PERIODS[0]), []);
  const maxMonth = useMemo(
    () => periodEndMonth(CHRONICLE_PERIODS[CHRONICLE_PERIODS.length - 1]),
    [],
  );
  const events = useMemo(() => buildChronicleEvents(CHRONICLE_PERIODS), []);
  const [month, setMonth] = useState(() => readInitialMonth(minMonth, maxMonth));
  const [selectedWarId, setSelectedWarId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaySpeed>(12);
  /** 播放中正在小地图里模拟的战役；模拟结束前时间轴停在本月。 */
  const [simulatingWarId, setSimulatingWarId] = useState<string | null>(null);
  const [hover, setHover] = useState<ChronicleHover | null>(null);
  /** 时间轴正在被拖动：期间地图不播换朝动画、不飞镜头（见 ChronicleMapPanel）。 */
  const [scrubbing, setScrubbing] = useState(false);
  const [layers, setLayers] = useState<LayerVisibility>({
    territory: true,
    capitals: true,
    divisions: true,
    defenses: true,
    wars: true,
    // 默认开启现代地名，便于对照今地；高德位图注记不参与 DOM 避让，
    // chip 上有叠字提示，可按需关闭。
    modernLabels: true,
  });

  const periodIndex = getPeriodIndexForMonth(CHRONICLE_PERIODS, month);
  const period = CHRONICLE_PERIODS[periodIndex];
  const resolved = useMemo(() => resolvePeriodAt(period, month), [period, month]);
  const date = fromMonthIndex(month);
  // 只在战争年份内挂载部署层：仗打完后箭头撤去，只留战地标记，
  // 不再让几百年前的进攻箭头一直压在当前疆域上。
  const autoWar = useMemo(() => {
    const latest = latestWarAtOrBeforeMonth(period, month);
    if (!latest) return null;
    const [start, end] = parseWarYearRange(latest.year);
    return date.year >= start && date.year <= end ? latest : null;
  }, [period, month, date.year]);
  const selectedWar = selectedWarId
    ? (period.wars.find((war) => war.id === selectedWarId) ?? null)
    : null;
  const activeWar = selectedWar ?? autoWar;
  const pastWars = useMemo(
    () => pastWarsAtOrBeforeMonth(period, month, activeWar?.id ?? null),
    [period, month, activeWar],
  );
  const annals = useMemo(() => annalsAtOrBefore(period, month), [period, month]);
  // 分裂期可能同时有多位君主 / 大汗，标题与读数按「名 · 号」全部列出。
  const monarchs = useMemo(() => monarchsAt(period.context, month), [period, month]);
  // 称谓统一按「汉族 = 皇帝 / 少数民族 = 大汗」：时间轴与面板共用同一套口径。
  const monarchLabel = useMemo(
    () =>
      monarchs.length > 0
        ? monarchs
            .map((entry) => {
              const polity = period.polities.find((item) => item.id === entry.polityId);
              return `${entry.name} · ${monarchKindLabel(entry, polity?.name)}`;
            })
            .join("；")
        : undefined,
    [monarchs, period],
  );
  const uprisings = useMemo(() => activeUprisings(period.context, month), [period, month]);
  const inventions = useMemo(() => inventionsAtOrBefore(period.context, month), [period, month]);

  const clampMonth = useCallback(
    (value: number) => Math.max(minMonth, Math.min(maxMonth, value)),
    [minMonth, maxMonth],
  );

  // 当前月份写回 URL，分享链接即可定位到同一编年时刻。
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const readable = formatYearMonth(fromMonthIndex(month));
    if (url.searchParams.get("date") === readable) return;
    url.searchParams.set("date", readable);
    // 清掉旧格式，避免分享链接里出现互相矛盾的两个参数
    url.searchParams.delete("month");
    url.searchParams.delete("year");
    url.searchParams.delete("m");
    window.history.replaceState(window.history.state, "", url);
  }, [month]);

  // 标签标题跟随当前年月读数。
  useEffect(() => {
    const focus = activeWar ? activeWar.name : period.name;
    document.title = `${formatYearMonth(date)} ${focus} · 历代疆域编年 · 中国古代全览`;
  }, [period, activeWar, date]);

  // 自动播放：平时按用户设定速度；遇到战争切成 2 月/步的细粒度推演，
  // 战争结束（activeWar 为空）自动回到原速度，外部时间轴与小地图同步。
  const warInProgress = useMemo(() => {
    if (!activeWar) return false;
    const [start, end] = parseWarYearRange(activeWar.year);
    return date.year >= start && date.year <= end;
  }, [activeWar, date.year]);
  const effectiveSpeed = warInProgress ? (2 as PlaySpeed) : speed;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setMonth((current) => Math.min(maxMonth, current + effectiveSpeed));
    }, PLAY_TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, effectiveSpeed, maxMonth]);

  // 自动播放遇到新战役：先让小地图把战役过程演完，再继续推进时间轴。
  const playingWarId = activeWar?.id ?? null;
  useEffect(() => {
    setSimulatingWarId(playing && playingWarId ? playingWarId : null);
  }, [playing, playingWarId]);

  // 战役推演只是速度切换：主时间轴始终按当前速度推进，推演结束仅清除标记。
  const finishSimulation = useCallback(() => setSimulatingWarId(null), []);

  useEffect(() => {
    if (month >= maxMonth) setPlaying(false);
  }, [month, maxMonth]);

  // 页面隐藏时暂停播放（后台标签页不推进）。
  useEffect(() => {
    if (!playing) return;
    const onVisibilityChange = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [playing]);

  // 键盘：←/→ 按当前速度推进、Space 播放暂停；焦点在控件上时让位给控件自身行为。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      // jsdom 在 window 上派发事件时 target 无 closest；真浏览器里 target 总是元素。
      if (
        element &&
        typeof element.closest === "function" &&
        element.closest("button, a, input, textarea, select, [contenteditable]")
      ) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPlaying(false);
        setSelectedWarId(null);
        setMonth((current) => Math.max(minMonth, current - speed));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setPlaying(false);
        setSelectedWarId(null);
        setMonth((current) => Math.min(maxMonth, current + speed));
      } else if (event.code === "Space") {
        event.preventDefault();
        setPlaying((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [minMonth, maxMonth, speed]);

  const seekMonth = useCallback(
    (value: number) => {
      setPlaying(false);
      setSelectedWarId(null);
      setMonth(clampMonth(value));
    },
    [clampMonth],
  );

  // 拖动时间轴：指针移动比几何重算快得多，按帧合并——只应用每一帧的最新位置，
  // 中间划过的月份不逐个重算疆域。
  const scrubFrameRef = useRef(0);
  const scrubTargetRef = useRef<number | null>(null);
  const scrubTo = useCallback(
    (value: number) => {
      scrubTargetRef.current = clampMonth(value);
      if (scrubFrameRef.current) return;
      scrubFrameRef.current = window.requestAnimationFrame(() => {
        scrubFrameRef.current = 0;
        const target = scrubTargetRef.current;
        if (target == null) return;
        setPlaying(false);
        setSelectedWarId(null);
        setMonth(target);
      });
    },
    [clampMonth],
  );
  useEffect(
    () => () => {
      if (scrubFrameRef.current) window.cancelAnimationFrame(scrubFrameRef.current);
    },
    [],
  );

  // 左右按钮/方向键的步长取自下方速度档（1 月 / 1 季 / 半年 / 1 年 / …）。
  const stepMonth = useCallback(
    (direction: number) => {
      setPlaying(false);
      setSelectedWarId(null);
      setMonth((current) => clampMonth(current + Math.sign(direction) * speed));
    },
    [clampMonth, speed],
  );

  const selectPeriod = useCallback(
    (index: number) => {
      const target = CHRONICLE_PERIODS[index];
      if (!target) return;
      setPlaying(false);
      setSelectedWarId(null);
      setMonth(clampMonth(periodStartMonth(target)));
    },
    [clampMonth],
  );

  const selectWar = useCallback(
    (warId: string | null) => {
      if (!warId) {
        setSelectedWarId(null);
        return;
      }
      const war = period.wars.find((entry) => entry.id === warId);
      if (!war) return;
      setPlaying(false);
      setSelectedWarId(warId);
      // 战争开始月份可能落在边界年份的另一侧（如夏末「约前1600」的鸣条之战
      // 与商期同起点），夹在本期的有效区间内才不会让选中战役因换期而丢失。
      const next = CHRONICLE_PERIODS[periodIndex + 1];
      const upper = next ? periodStartMonth(next) - 1 : periodEndMonth(period);
      setMonth(clampMonth(Math.min(upper, Math.max(periodStartMonth(period), warStartMonth(war)))));
    },
    [clampMonth, period, periodIndex],
  );

  const toggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((current) => ({ ...current, [key]: !current[key] }));
  }, []);

  return (
    <article className="tch-root" data-testid="territory-chronicle-root">
      <header className="tch-header">
        <div className="tch-header-title">
          <h1>中国历代疆域编年</h1>
          <p>边界为示意范围（据谭其骧《中国历史地图集》概化），非实测</p>
        </div>
        <fieldset className="tch-layer-chips">
          <legend className="sr-only">图层开关</legend>
          {(
            [
              ["territory", "疆域"],
              ["capitals", "都城"],
              ["divisions", "区划"],
              ["defenses", "边防"],
              ["wars", "战争"],
              ["modernLabels", "现代地名"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={cn("tch-chip", layers[key] && "is-on")}
              aria-pressed={layers[key]}
              title={
                key === "modernLabels"
                  ? "高德注记层为位图文字，打开后可能与古地名叠字；默认开启，可在此关闭"
                  : undefined
              }
              onClick={() => toggleLayer(key)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <div className="tch-legend">
          <span>
            <i className="tch-legend-star">★</i>都城
          </span>
          <span title="淡墨 = 进攻方（sideA）">
            <i className="tch-legend-arrow is-side1" />
            进攻
          </span>
          <span title="水青 = 防守方（sideB）">
            <i className="tch-legend-arrow is-side2" />
            防守
          </span>
          <span>
            <i className="tch-legend-cross">⚔</i>战场
          </span>
          <span>
            <i className="tch-legend-line" />
            边防
          </span>
          <span>
            <i className="tch-legend-old" />
            旧疆
          </span>
          <span>
            <i className="tch-legend-vassal" />
            藩属
          </span>
        </div>
        <Link className="tch-sources-link" to="/territory/sources">
          文献来源
        </Link>
      </header>

      <div className="tch-body">
        <ChronicleMenu
          periodIndex={periodIndex}
          polities={period.polities}
          onSelect={selectPeriod}
        />
        <ChronicleMapPanel
          period={period}
          month={month}
          resolved={resolved}
          activeWar={activeWar}
          pastWars={pastWars}
          layers={layers}
          simulatingWarId={simulatingWarId}
          scrubbing={scrubbing}
          onSimulationComplete={finishSimulation}
          onWarElementClick={(warId) => selectWar(warId)}
          onPolityHover={(info) => setHover(info ? { kind: "polity", info } : null)}
          onWarOpHover={(info) => setHover(info ? { kind: "war", info } : null)}
        />
        <PeriodDetail
          period={period}
          month={month}
          resolved={resolved}
          annals={annals}
          uprisings={uprisings}
          inventions={inventions}
          hover={hover}
          selectedWarId={selectedWarId}
          onSelectWar={(warId) => selectWar(warId === selectedWarId ? null : warId)}
        />
      </div>

      <ChronicleTimeline
        periods={CHRONICLE_PERIODS}
        events={events}
        minMonth={minMonth}
        maxMonth={maxMonth}
        month={month}
        playing={playing}
        speed={speed}
        monarchLabel={monarchLabel}
        onSeek={seekMonth}
        onScrub={scrubTo}
        onScrubStart={() => setScrubbing(true)}
        onScrubEnd={() => setScrubbing(false)}
        onStep={stepMonth}
        onTogglePlay={() => setPlaying((current) => !current)}
        onSpeedChange={setSpeed}
      />
    </article>
  );
}
