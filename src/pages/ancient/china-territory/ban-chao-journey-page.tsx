import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BAN_CHAO_EPILOGUE, BAN_CHAO_PHASES, BAN_CHAO_STOPS } from "./ban-chao-journey-data";
import { createJourneyLayers, type JourneyLayers } from "./ban-chao-journey-scene";
import { periodStartMonth } from "./chronicle-time";
import { createTerritoryScene, type TerritoryScene } from "./leaflet-scene";
import { RareName } from "./rare-pinyin";
import { getChroniclePeriod } from "./registry";
import "./territory-chronicle.css";
import "./ban-chao-journey.css";

/**
 * 班超 · 出使西域全流程（73 — 101 AD）。
 *
 * 一张常驻地图 + 14 个停靠点的「故事播放页」：底图是疆域编年同一套
 * Leaflet 卫星场景（东汉断面，`getChroniclePeriod("dong-han")`），旅程停靠点
 * 与累计路线挂在独立 pane（ban-chao-journey-scene），切停靠点只换月与图层、
 * 不重挂载地图。jsdom 验不了瓦片与布局——真实浏览器探针为准。
 */

const DONG_HAN = getChroniclePeriod("dong-han");
const TOTAL = BAN_CHAO_STOPS.length;
/** 停靠点 AD 年 → 场景全局月序（periodStartMonth + 年内月） */
function monthFor(year: number): number {
  return periodStartMonth(DONG_HAN) + (year - DONG_HAN.startYear) * 12;
}

export function BanChaoJourneyPage() {
  // ?stop=<id> 深链（同编年页 ?menu=1 / ?legend=1 口径）：直接落在指定停靠点。
  const [activeIndex, setActiveIndex] = useState(() => {
    if (typeof window === "undefined") return 0;
    const id = new URLSearchParams(window.location.search).get("stop");
    const i = BAN_CHAO_STOPS.findIndex((s) => s.id === id);
    return i === -1 ? 0 : i;
  });
  const initialIndexRef = useRef(activeIndex);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [ready, setReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<TerritoryScene | null>(null);
  const journeyRef = useRef<JourneyLayers | null>(null);
  const prevIndexRef = useRef<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(true);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // 场景 + 旅程图层：随页面挂载一次，destroy 随卸载。深链首帧即落在目标停靠点。
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const stop = BAN_CHAO_STOPS[initialIndexRef.current];
    const scene = createTerritoryScene(el, { onReady: () => setReady(true) });
    sceneRef.current = scene;
    scene.setPeriod(DONG_HAN, monthFor(stop.year), false);
    const journey = createJourneyLayers(scene, BAN_CHAO_STOPS, setHoverIndex);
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

  // 停靠点切换：换月（疆域阶段随之重解）+ 重绘旅程层。不逐站缩放：
  // 路线放大丢语境，取景保持全旅程框入（用户可手动拖拽 / 滚轮）。
  useEffect(() => {
    const scene = sceneRef.current;
    const journey = journeyRef.current;
    if (!scene || !journey || !ready) return;
    const stop = BAN_CHAO_STOPS[activeIndex];
    scene.setPeriod(DONG_HAN, monthFor(stop.year), true);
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

  const stop = BAN_CHAO_STOPS[activeIndex];
  const phase = BAN_CHAO_PHASES.find((p) => p.id === stop.phase) ?? BAN_CHAO_PHASES[0];
  const journey = journeyRef.current;

  return (
    <div className="tch-root tchj-root">
      <header className="tchj-header">
        <div className="tchj-header-left">
          <h1 className="tchj-title">
            <RareName name="班超" /> · 出使西域
          </h1>
          <p className="tchj-sub">
            73 — 101 · 东汉 · {TOTAL} 站 · 底图为疆域编年东汉断面（边界为示意口径）
          </p>
        </div>
        <div className="tchj-header-actions">
          <Link className="tch-sources-link" to="/territory/territory-chronicle">
            ← 编年沙盘
          </Link>
          <Link className="tch-sources-link" to="/territory/territory-sources">
            文献来源
          </Link>
        </div>
      </header>

      <div className="tchj-body">
        <div className="tchj-map-col">
          <div ref={containerRef} className="tchj-map" role="img" aria-label="班超西域之旅地图" />
          <div className="tchj-readout" aria-live="polite">
            <span className="tchj-readout-phase">{phase.name}</span>
            <span className="tchj-readout-idx">
              {activeIndex + 1}/{TOTAL}
            </span>
            <span className="tchj-readout-stop">
              {stop.year} · <RareName name={stop.title} />
            </span>
          </div>
          {hoverIndex !== null ? (
            <div className="tchj-hover-card" aria-live="polite">
              <b>
                {hoverIndex + 1} · <RareName name={BAN_CHAO_STOPS[hoverIndex].title} />
              </b>
              {BAN_CHAO_STOPS[hoverIndex].modern ? (
                <i>
                  今 <RareName name={BAN_CHAO_STOPS[hoverIndex].modern!} />
                </i>
              ) : null}
              <span>{BAN_CHAO_STOPS[hoverIndex].summary}</span>
            </div>
          ) : null}
          <button
            type="button"
            className="tchj-detail-toggle"
            aria-expanded={detailOpen}
            aria-label={detailOpen ? "收起详情" : "展开详情"}
            onClick={() => setDetailOpen((v) => !v)}
          >
            {detailOpen ? "详情 »" : "« 详情"}
          </button>
          <div className="tchj-controls">
            <button
              type="button"
              className="tchj-btn"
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
              className="tchj-btn is-primary"
              aria-label={playing ? "暂停" : "播放"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "暂停" : "播放"}
            </button>
            <button
              type="button"
              className="tchj-btn"
              aria-label="下一站"
              onClick={() => {
                setPlaying(false);
                setActiveIndex((i) => Math.min(i + 1, TOTAL - 1));
              }}
            >
              ›
            </button>
            <div className="tchj-progress" aria-hidden="true">
              <i style={{ width: `${((activeIndex + 1) / TOTAL) * 100}%` }} />
            </div>
            {[0.5, 1, 2].map((s) => (
              <button
                key={s}
                type="button"
                className={`tchj-speed${speed === s ? " is-active" : ""}`}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
            <button
              type="button"
              className="tchj-btn"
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
              className="tchj-btn tchj-recenter"
              aria-label="复位取景"
              onClick={() => journey?.fitAll()}
              disabled={!ready}
            >
              复位
            </button>
            <span className="tchj-legend" aria-hidden="true">
              <i className="tchj-legend-dot is-future" />
              未完成
              <i className="tchj-legend-dot is-past" />
              已完成
              <i className="tchj-legend-dot is-current" />
              当前
            </span>
          </div>
        </div>

        {detailOpen ? (
          <aside className="tchj-detail">
            <section className="tchj-stop-card">
              <div className="tchj-stop-meta">
                <span className="tchj-stop-num">{activeIndex + 1}</span>
                <span className="tchj-stop-year">AD {stop.year}</span>
                <span className="tchj-stop-phase">{phase.name}</span>
              </div>
              <h2 className="tchj-stop-title">
                <RareName name={stop.title} />
              </h2>
              <p className="tchj-stop-summary">{stop.summary}</p>
              {stop.modern ? (
                <p className="tchj-stop-modern">
                  今 <RareName name={stop.modern} />
                </p>
              ) : null}
              <p className="tchj-stop-narrative">{stop.narrative}</p>
              {stop.quote ? (
                <blockquote className="tchj-stop-quote">{stop.quote}</blockquote>
              ) : null}
              <p className="tchj-stop-source">{stop.source}</p>
              {stop.mapNote ? <p className="tchj-stop-mappnote">{stop.mapNote}</p> : null}
            </section>

            <nav className="tchj-stop-list" aria-label="停靠点列表">
              {BAN_CHAO_STOPS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`tchj-stop-row${i === activeIndex ? " is-current" : i < activeIndex ? " is-past" : ""}`}
                  aria-current={i === activeIndex ? "step" : undefined}
                  onClick={() => {
                    setPlaying(false);
                    setActiveIndex(i);
                  }}
                >
                  <span className="tchj-stop-row-idx">{i + 1}</span>
                  <span className="tchj-stop-row-year">{s.year}</span>
                  <span className="tchj-stop-row-title">
                    <RareName name={s.title} />
                  </span>
                </button>
              ))}
            </nav>

            <section className="tchj-epilogue">
              <h3>尾声 · 三绝三通</h3>
              <p>{BAN_CHAO_EPILOGUE.text}</p>
              <p className="tchj-stop-source">{BAN_CHAO_EPILOGUE.source}</p>
            </section>

            <section className="tchj-reading">
              <h3>读法</h3>
              <ul>
                <li>停靠点坐标为示意口径（谭其骧《中国历史地图集》），非实测定位；</li>
                <li>
                  路线段为方向性示意：前序暗细留痕、当前段加粗，整条路线框入取景，「复位」可回全览；停靠点
                  hover 展示现今对应位置；
                </li>
                <li>卫星瓦片需联网；断网时地图为空底，故事卡片仍可通读。</li>
              </ul>
            </section>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

export default BanChaoJourneyPage;
