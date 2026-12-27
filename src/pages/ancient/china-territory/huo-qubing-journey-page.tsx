import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { periodStartMonth } from "./chronicle-time";
import {
  HUO_QUBING_EPILOGUE,
  HUO_QUBING_PHASES,
  HUO_QUBING_STOPS,
} from "./huo-qubing-journey-data";
import {
  createHuoQubingJourneyLayers,
  type HuoQubingJourneyLayers,
} from "./huo-qubing-journey-scene";
import { createTerritoryScene, type TerritoryScene } from "./leaflet-scene";
import { RareName } from "./rare-pinyin";
import { getChroniclePeriod } from "./registry";
import "./territory-chronicle.css";
import "./huo-qubing-journey.css";

/**
 * 霍去病 · 封狼居胥全流程（前123 — 前117，西汉）。
 *
 * 一张常驻地图 + 8 个停靠点的「故事播放页」：底图是疆域编年同一套
 * Leaflet 卫星场景（西汉断面，`getChroniclePeriod("xi-han")`），旅程停靠点
 * 与累计路线挂在独立 pane（huo-qubing-journey-scene），切停靠点只换月与图层、
 * 不重挂载地图。攻占领地（河西）随停靠点年份由疆域层显影。
 * jsdom 验不了瓦片与布局——真实浏览器探针为准。
 */

const XI_HAN = getChroniclePeriod("xi-han");
const TOTAL = HUO_QUBING_STOPS.length;
/** 停靠点 BC 年（负数）→ 场景全局月序（periodStartMonth + 年内月） */
function monthFor(year: number): number {
  return periodStartMonth(XI_HAN) + (year - XI_HAN.startYear) * 12;
}

export function HuoQubingJourneyPage() {
  // ?stop=<id> 深链（同编年页 ?menu=1 / ?legend=1 口径）：直接落在指定停靠点。
  const [activeIndex, setActiveIndex] = useState(() => {
    if (typeof window === "undefined") return 0;
    const id = new URLSearchParams(window.location.search).get("stop");
    const i = HUO_QUBING_STOPS.findIndex((s) => s.id === id);
    return i === -1 ? 0 : i;
  });
  const initialIndexRef = useRef(activeIndex);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [ready, setReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<TerritoryScene | null>(null);
  const journeyRef = useRef<HuoQubingJourneyLayers | null>(null);
  const prevIndexRef = useRef<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(true);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // 场景 + 旅程图层：随页面挂载一次，destroy 随卸载。深链首帧即落在目标停靠点。
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const stop = HUO_QUBING_STOPS[initialIndexRef.current];
    const scene = createTerritoryScene(el, { onReady: () => setReady(true) });
    sceneRef.current = scene;
    scene.setPeriod(XI_HAN, monthFor(stop.year), false);
    const journey = createHuoQubingJourneyLayers(scene, HUO_QUBING_STOPS, setHoverIndex);
    journeyRef.current = journey;
    journey.renderUpTo(initialIndexRef.current);
    // 首取景 = 全旅程框入（不逐站放大，保证整条路线尽量在可视区内）
    journey.fitAll();
    return () => {
      journey.clear();
      journeyRef.current = null;
      scene.destroy();
      sceneRef.current = null;
    };
  }, []);

  // 停靠点切换：换月（疆域阶段随之重解，河西攻占领地自前121 起显影）+ 重绘旅程层。
  useEffect(() => {
    const scene = sceneRef.current;
    const journey = journeyRef.current;
    if (!scene || !journey || !ready) return;
    const stop = HUO_QUBING_STOPS[activeIndex];
    scene.setPeriod(XI_HAN, monthFor(stop.year), true);
    journey.renderUpTo(activeIndex);
    // 前进一站（播放 / → / 下一站）：行军点沿当前路段滑过去；后退 / 跳站不滑。
    if (prevIndexRef.current === activeIndex - 1) {
      journey.travel(prevIndexRef.current, activeIndex);
    }
    prevIndexRef.current = activeIndex;
  }, [activeIndex, ready]);

  // 播放：每个停靠点停留 5s（0.5× / 1× / 2× 变速），末站自停。
  useEffect(() => {
    if (!playing) return;
    if (activeIndex >= TOTAL - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setActiveIndex(activeIndex + 1), 5000 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, speed, activeIndex]);

  // 键盘：← / → 切站，空格起停。target 为 window（jsdom）或受控元素时跳过。
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (typeof target?.closest !== "function") return;
      if (target.closest("button, a, input, textarea, select")) return;
      if (event.key === "ArrowRight") {
        setPlaying(false);
        setActiveIndex((i) => Math.min(i + 1, TOTAL - 1));
      } else if (event.key === "ArrowLeft") {
        setPlaying(false);
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (event.key === " ") {
        event.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const stop = HUO_QUBING_STOPS[activeIndex];
  const phase = HUO_QUBING_PHASES.find((p) => p.id === stop.phase) ?? HUO_QUBING_PHASES[0];
  const journey = journeyRef.current;

  return (
    <div className="tch-root tchhq-root">
      <header className="tchhq-header">
        <div className="tchhq-header-left">
          <h1 className="tchhq-title">
            <RareName name="霍去病" /> · 封狼居胥
          </h1>
          <p className="tchhq-sub">
            前123 — 前117 · 西汉 · {TOTAL} 站 · 底图为疆域编年西汉断面（边界为示意口径）
          </p>
        </div>
        <div className="tchhq-header-actions">
          <Link className="tch-sources-link" to="/territory/chronicle">
            ← 编年沙盘
          </Link>
          <Link className="tch-sources-link" to="/territory/sources">
            文献来源
          </Link>
        </div>
      </header>

      <div className="tchhq-body">
        <div className="tchhq-map-col">
          <div
            ref={containerRef}
            className="tchhq-map"
            role="img"
            aria-label="霍去病封狼居胥地图"
          />
          <div className="tchhq-readout" aria-live="polite">
            <span className="tchhq-readout-phase">{phase.name}</span>
            <span className="tchhq-readout-idx">
              {activeIndex + 1}/{TOTAL}
            </span>
            <span className="tchhq-readout-stop">
              前{Math.abs(stop.year)} · <RareName name={stop.title} />
            </span>
          </div>
          {hoverIndex !== null ? (
            <div className="tchhq-hover-card" aria-live="polite">
              <b>
                {hoverIndex + 1} · <RareName name={HUO_QUBING_STOPS[hoverIndex].title} />
              </b>
              {HUO_QUBING_STOPS[hoverIndex].modern ? (
                <i>
                  今 <RareName name={HUO_QUBING_STOPS[hoverIndex].modern!} />
                </i>
              ) : null}
              <span>{HUO_QUBING_STOPS[hoverIndex].summary}</span>
            </div>
          ) : null}
          <button
            type="button"
            className="tchhq-detail-toggle"
            aria-expanded={detailOpen}
            aria-label={detailOpen ? "收起详情" : "展开详情"}
            onClick={() => setDetailOpen((v) => !v)}
          >
            {detailOpen ? "详情 »" : "« 详情"}
          </button>
          <div className="tchhq-controls">
            <button
              type="button"
              className="tchhq-btn"
              aria-label="上一站"
              onClick={() => {
                setPlaying(false);
                setActiveIndex((i) => Math.max(i - 1, 0));
              }}
            >
              ‹
            </button>
            <button
              type="button"
              className="tchhq-btn is-primary"
              aria-label={playing ? "暂停" : "播放"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "暂停" : "播放"}
            </button>
            <button
              type="button"
              className="tchhq-btn"
              aria-label="下一站"
              onClick={() => {
                setPlaying(false);
                setActiveIndex((i) => Math.min(i + 1, TOTAL - 1));
              }}
            >
              ›
            </button>
            <div className="tchhq-progress" aria-hidden="true">
              <i style={{ width: `${((activeIndex + 1) / TOTAL) * 100}%` }} />
            </div>
            {[0.5, 1, 2].map((s) => (
              <button
                key={s}
                type="button"
                className={`tchhq-speed${speed === s ? " is-active" : ""}`}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
            <button
              type="button"
              className="tchhq-btn"
              aria-label="重放"
              onClick={() => {
                setActiveIndex(0);
                setPlaying(true);
              }}
            >
              ⟲
            </button>
            <button
              type="button"
              className="tchhq-btn tchhq-recenter"
              aria-label="复位取景"
              onClick={() => journey?.fitAll()}
              disabled={!ready}
            >
              复位
            </button>
            <span className="tchhq-legend" aria-hidden="true">
              <i className="tchhq-legend-dot is-future" />
              未完成
              <i className="tchhq-legend-dot is-past" />
              已完成
              <i className="tchhq-legend-dot is-current" />
              当前
            </span>
          </div>
        </div>

        {detailOpen ? (
          <aside className="tchhq-detail">
            <section className="tchhq-stop-card">
              <div className="tchhq-stop-meta">
                <span className="tchhq-stop-num">{activeIndex + 1}</span>
                <span className="tchhq-stop-year">前{Math.abs(stop.year)}</span>
                <span className="tchhq-stop-phase">{phase.name}</span>
              </div>
              <h2 className="tchhq-stop-title">
                <RareName name={stop.title} />
              </h2>
              <p className="tchhq-stop-summary">{stop.summary}</p>
              {stop.modern ? (
                <p className="tchhq-stop-modern">
                  今 <RareName name={stop.modern} />
                </p>
              ) : null}
              {stop.territoryGain ? (
                <p className="tchhq-stop-gain">
                  <i>攻占领地</i>
                  {stop.territoryGain}
                </p>
              ) : null}
              <p className="tchhq-stop-narrative">{stop.narrative}</p>
              {stop.quote ? (
                <blockquote className="tchhq-stop-quote">{stop.quote}</blockquote>
              ) : null}
              <p className="tchhq-stop-source">{stop.source}</p>
              {stop.mapNote ? <p className="tchhq-stop-mappnote">{stop.mapNote}</p> : null}
            </section>

            <nav className="tchhq-stop-list" aria-label="停靠点列表">
              {HUO_QUBING_STOPS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`tchhq-stop-row${i === activeIndex ? " is-current" : i < activeIndex ? " is-past" : ""}`}
                  aria-current={i === activeIndex ? "step" : undefined}
                  onClick={() => {
                    setPlaying(false);
                    setActiveIndex(i);
                  }}
                >
                  <span className="tchhq-stop-row-idx">{i + 1}</span>
                  <span className="tchhq-stop-row-year">前{Math.abs(s.year)}</span>
                  <span className="tchhq-stop-row-title">
                    <RareName name={s.title} />
                  </span>
                </button>
              ))}
            </nav>

            <section className="tchhq-epilogue">
              <h3>尾声 · 祁连山冢</h3>
              <p>{HUO_QUBING_EPILOGUE.text}</p>
              <p className="tchhq-stop-source">{HUO_QUBING_EPILOGUE.source}</p>
            </section>

            <section className="tchhq-reading">
              <h3>读法</h3>
              <ul>
                <li>停靠点坐标为示意口径（谭其骧《中国历史地图集》），非实测定位；</li>
                <li>
                  路线段为方向性示意：前序暗细留痕、当前段加粗，整条路线框入取景，「复位」可回全览；
                </li>
                <li>
                  底图疆域层随停靠点年份显影：前121 起「河西」区域（攻占领地）出现在西汉版图上；
                </li>
                <li>《史记》《汉书》纪年互异处（如出陇西之役）已在停靠点注记中说明；</li>
                <li>卫星瓦片需联网；断网时地图为空底，故事卡片仍可通读。</li>
              </ul>
            </section>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

export default HuoQubingJourneyPage;
