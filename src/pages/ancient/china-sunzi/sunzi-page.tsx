import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { type CSSProperties, useEffect, useState, type WheelEvent } from "react";
import { useSearchParams } from "react-router-dom";

import { SITE_TITLE, setDocumentTitle } from "../../../lib/page-title";
import { cn } from "../../../lib/utils";
import { BATTLES } from "./battles";
import { DeductionChain } from "./deduction-chain";
import { ExplainPanel } from "./explain-panel";
import { CASE_BY_NUMBER } from "./historical-cases";
import { annotatePinyin } from "./pinyin";
import { PRINCIPLE_BY_ID } from "./principles";
import { SandTable } from "./sand-table";
import { STRATAGEM_BY_NUMBER, STRATAGEM_SETS, STRATAGEM_SOURCES, STRATAGEMS } from "./stratagems";
import { PATTERN_LABEL, patternOf, stratagemScene } from "./tactical-scenes";
import { BRANCH_LABEL, type Unit } from "./types";
import "./sunzi.css";

const STEP_INTERVAL_MS = 2600;
const SPEED_OPTIONS = [0.5, 1, 2] as const;
const VIEW_LABEL = { sand: "沙盘", top: "俯视" } as const;
const ZOOM_MIN = 0.7;
const ZOOM_MAX = 2.2;
/** 默认略放大：全览距离下沙盘四周留白偏多，150% 让战场主体（河道、阵线）铺满可视区。 */
const ZOOM_DEFAULT = 1.5;

/** 三十六计沙盘：四周是目录、详解与操作，中间始终是同一张可缩放的 3D 沙盘。 */
export function SunziPage() {
  // 当前预览计谋由 URL ?ji=N 驱动，可分享 / 直接定位到某计。
  const [searchParams, setSearchParams] = useSearchParams();
  const jiParam = Number(searchParams.get("ji"));
  const initialNumber = Number.isInteger(jiParam) && jiParam >= 1 && jiParam <= 36 ? jiParam : 2;

  const [kind, setKind] = useState<"stratagem" | "battle">("stratagem");
  const [selectedNumber, setSelectedNumber] = useState(initialNumber);
  const [battleIndex, setBattleIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [view, setView] = useState<"sand" | "top">("sand");
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  // 左侧目录悬浮在沙盘上，可收起成一个按钮；展开状态存 localStorage 跨会话保留。
  const [menuOpen, setMenuOpen] = useState(() => {
    try {
      return localStorage.getItem("sunzi-menu-open") !== "false";
    } catch {
      return true;
    }
  });

  const selected = STRATAGEM_BY_NUMBER[selectedNumber];
  const scene =
    kind === "battle" ? BATTLES[battleIndex] : stratagemScene(selectedNumber, selected.name);
  const step = scene.steps[stepIndex];
  const lastStep = scene.steps.length - 1;

  // 军阵部署：按「起点 → 当前幕」累计取每支部队最后已知落点，与 3D / SVG 的
  // 兵力常驻一致——布防过的部队不随换幕消失，逐幕只增不删。按 id 去重取最后一幕。
  const deployedUnits = (() => {
    const last = new Map<string, Unit>();
    for (const unit of scene.steps.slice(0, stepIndex + 1).flatMap((s) => s.units)) {
      last.set(unit.id, unit);
    }
    return Array.from(last.values());
  })();

  // 页内切换计谋 / 战役 / 幕时，标签标题跟上当前读图焦点。
  useEffect(() => {
    const focus = kind === "battle" ? scene.name : `第${selected.number}计 ${selected.name}`;
    setDocumentTitle(`${focus} · ${step.title} · 孙子兵法沙盘 · ${SITE_TITLE}`);
  }, [kind, scene.name, selected.number, selected.name, step.title]);

  useEffect(() => {
    if (!playing) return;
    if (stepIndex >= lastStep) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStepIndex(stepIndex + 1), STEP_INTERVAL_MS / speed);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, lastStep, speed]);

  // 复盘快捷键只在焦点不落在控件上时接管，否则按钮自身的 Space / 方向键会被抢走。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      if (element?.closest("button, a, input, textarea, select, [contenteditable]")) return;
      if (event.code === "Space") {
        event.preventDefault();
        setPlaying((current) => !current);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPlaying(false);
        setStepIndex((current) => Math.max(0, current - 1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setPlaying(false);
        setStepIndex((current) => Math.min(lastStep, current + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lastStep]);

  // 切换计谋 / 战役即从第一幕自动推演：沙盘是动态机理演示，不是静态挂图。
  function selectStratagem(number: number) {
    setSelectedNumber(number);
    setKind("stratagem");
    setStepIndex(0);
    setPlaying(true);
    // 同步到 URL：把当前预览计谋写进 ?ji=N，可分享 / 定位。
    const next = new URLSearchParams(searchParams);
    next.set("ji", String(number));
    setSearchParams(next, { replace: true });
  }

  function selectBattle(index: number) {
    setBattleIndex(index);
    setKind("battle");
    setStepIndex(0);
    setPlaying(true);
    // 切到史籍战役时去掉 ?ji，避免 URL 仍指向某计。
    if (searchParams.get("ji")) {
      const next = new URLSearchParams(searchParams);
      next.delete("ji");
      setSearchParams(next, { replace: true });
    }
  }

  // 目录展开状态跨会话保留：切「收起 / 展开」时写回 localStorage。
  useEffect(() => {
    try {
      localStorage.setItem("sunzi-menu-open", String(menuOpen));
    } catch {
      // 隐私模式等写入失败时静默忽略。
    }
  }, [menuOpen]);

  function goToStep(index: number) {
    setStepIndex(index);
    setPlaying(false);
  }

  function changeZoom(delta: number) {
    setZoom((current) =>
      Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((current + delta) * 100) / 100)),
    );
  }

  function handleWheel(event: WheelEvent<HTMLElement>) {
    changeZoom(event.deltaY < 0 ? 0.1 : -0.1);
  }

  function resetView() {
    setView("sand");
    setZoom(ZOOM_DEFAULT);
  }

  // 快速切换计谋：上一计 / 下一计（在 1–36 计内循环），切完自动从第一幕重播。
  function stepStratagem(delta: number) {
    const total = 36;
    const next = ((((selectedNumber - 1 + delta) % total) + total) % total) + 1;
    selectStratagem(next);
  }

  const pause = () => setPlaying(false);
  const pattern = PATTERN_LABEL[patternOf(selectedNumber)];

  return (
    <article className="sunzi-page" data-testid="sunzi-page">
      {/* 页面 header：占满可视区宽度；左侧标题，中间阵营图例（一行），右侧当前计谋/战役要点。 */}
      <header className="sunzi-header" data-testid="sunzi-header">
        <div className="sunzi-header__left">
          <div>
            <h1 className="font-brush text-xl leading-none text-ink">孙子兵法沙盘</h1>
            <p className="mt-1 font-body text-muted-foreground text-xs">六套三十六计，逐计一盘</p>
          </div>
        </div>

        {/* 阵营图例常驻 header，一行铺开：朱为我军、黛青为敌军 + 各自口径。 */}
        <div aria-hidden="true" className="sunzi-header__legend" data-testid="sunzi-header-legend">
          {scene.forces.map((force) => (
            <span className="sunzi-board__force" data-side={force.side} key={force.id}>
              <span className="sunzi-board__force-mark" />
              <strong>{force.name}</strong>
              <span>{force.hint}</span>
            </span>
          ))}
        </div>

        {kind === "battle" ? (
          <div className="sunzi-header__meta">
            <p className="font-body text-muted-foreground text-xs">史籍三役 · 可考战史复原</p>
            <p className="font-brush text-lg leading-tight text-ink">{scene.name}</p>
          </div>
        ) : (
          <div className="sunzi-header__meta">
            <p className="font-body text-muted-foreground text-xs">
              第 {selected.number} 计 · {selected.set} · {pattern}
            </p>
            <p className="font-brush text-lg leading-tight text-ink">
              {annotatePinyin(selected.name)}
            </p>
          </div>
        )}
      </header>

      {/* 沙盘主区：棋盘铺满；左侧目录以悬浮面板叠在棋盘上。 */}
      <div className="sunzi-stage">
        <fieldset
          aria-label="沙盘舞台"
          className="sunzi-group sunzi-center"
          data-testid="sunzi-center"
          onMouseEnter={pause}
          onWheel={handleWheel}
        >
          <SandTable
            battle={scene}
            playing={playing}
            speed={speed}
            step={step}
            stepIndex={stepIndex + 1}
            totalSteps={scene.steps.length}
            view={view}
            zoom={zoom}
          />
        </fieldset>

        <nav
          aria-label="三十六计目录"
          className={cn("sunzi-left", menuOpen && "is-open")}
          data-open={menuOpen}
          data-testid="sunzi-left"
        >
          <div className="sunzi-left__scroll">
            {STRATAGEM_SETS.map((group) => (
              <fieldset aria-label={group.label} className="sunzi-group sunzi-set" key={group.id}>
                <legend className="sunzi-set__head font-kai text-sm text-ink">
                  {group.label}
                  <span className="ml-2 font-body text-xs text-muted-foreground">
                    {group.scope}
                  </span>
                </legend>
                <ol className="grid grid-cols-2 gap-1">
                  {STRATAGEMS.filter((item) => item.set === group.id).map((item) => (
                    <li key={item.id}>
                      <button
                        aria-current={
                          kind === "stratagem" && item.number === selectedNumber
                            ? "true"
                            : undefined
                        }
                        className={cn(
                          "sunzi-step w-full text-left",
                          kind === "stratagem" && item.number === selectedNumber && "is-active",
                        )}
                        onClick={() => selectStratagem(item.number)}
                        type="button"
                      >
                        <span className="block truncate font-kai text-xs text-ink">
                          {item.number}. {annotatePinyin(item.name)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </fieldset>
            ))}

            <fieldset aria-label="史籍三役" className="sunzi-group sunzi-set">
              <legend className="sunzi-set__head font-kai text-sm text-ink">史籍三役</legend>
              <nav aria-label="战役选择" className="flex flex-col gap-1">
                {BATTLES.map((item, index) => (
                  <button
                    aria-pressed={kind === "battle" && index === battleIndex}
                    className={cn(
                      "sunzi-step w-full text-left",
                      kind === "battle" && index === battleIndex && "is-active",
                    )}
                    key={item.id}
                    onClick={() => selectBattle(index)}
                    type="button"
                  >
                    <span className="block truncate font-kai text-xs text-ink">{item.name}</span>
                  </button>
                ))}
              </nav>
            </fieldset>
          </div>
        </nav>
      </div>

      <aside aria-label="计谋详解" className="sunzi-right" data-testid="sunzi-right">
        {kind === "stratagem" ? (
          <div className="sunzi-detail" data-testid="sunzi-stratagem-detail">
            {/* 原文 / 白话 是核心要义：作为右栏「钉住的头部」常驻，下方内容独立滚动（计名在页面 header）。 */}
            <div className="sunzi-detail__keyinfo">
              <blockquote className="sunzi-quote font-kai text-lg leading-relaxed text-ink">
                {annotatePinyin(selected.verse)}
              </blockquote>
              <p className="mt-4 font-body text-ink/85 text-sm leading-relaxed">{selected.plain}</p>
            </div>

            <div className="sunzi-detail__body">
              <section className="sunzi-note" data-testid="sunzi-strategy-chain">
                <h3 className="sunzi-note__head">完整推演链</h3>
                <p className="sunzi-note__body">从起点态势一路推到终点结果，环环相扣：</p>
                <DeductionChain
                  currentStep={stepIndex}
                  onSelectStep={(index) => {
                    goToStep(index);
                  }}
                  scene={scene}
                />
              </section>

              <section className="sunzi-note mt-5" data-testid="sunzi-deployment">
                <h3 className="sunzi-note__head">军阵部署</h3>
                <p className="sunzi-note__body">
                  本幕双方兵力部署（兵种 + 落点），随推演累计保留、不随换幕消失：
                </p>
                {scene.forces.map((force) => {
                  const units = deployedUnits.filter((unit) => unit.side === force.side);
                  return (
                    <p className="sunzi-deployment__row" data-side={force.side} key={force.id}>
                      <strong>{force.name}</strong>
                      <span className="sunzi-deployment__list">
                        {units.length > 0
                          ? units
                              .map((unit) => `${unit.label}（${BRANCH_LABEL[unit.branch]}）`)
                              .join(" · ")
                          : "未投入"}
                      </span>
                    </p>
                  );
                })}
              </section>

              {selected.link ? (
                <button
                  className="sunzi-chip sunzi-chip--play mt-5 font-body text-xs"
                  onClick={() => {
                    const battle = Math.max(
                      0,
                      BATTLES.findIndex((item) => item.id === selected.link?.battleId),
                    );
                    const target = Math.max(
                      0,
                      BATTLES[battle].steps.findIndex((item) => item.id === selected.link?.stepId),
                    );
                    setBattleIndex(battle);
                    setStepIndex(target);
                    setPlaying(true);
                    setKind("battle");
                  }}
                  type="button"
                >
                  看对应战役的史籍沙盘
                </button>
              ) : null}

              {CASE_BY_NUMBER[selectedNumber] ? (
                <section className="sunzi-note mt-5" data-testid="sunzi-historical-case">
                  <h3 className="sunzi-note__head">史实案例</h3>
                  <p className="mt-1 font-kai text-base text-ink">
                    {annotatePinyin(CASE_BY_NUMBER[selectedNumber].title)}
                    <span className="ml-2 font-body text-xs text-muted-foreground">
                      {CASE_BY_NUMBER[selectedNumber].period}
                    </span>
                  </p>
                  <p className="sunzi-note__body mt-2">{CASE_BY_NUMBER[selectedNumber].summary}</p>
                  {CASE_BY_NUMBER[selectedNumber].quote ? (
                    <blockquote className="sunzi-quote mt-3 font-kai text-sm leading-relaxed text-ink">
                      {CASE_BY_NUMBER[selectedNumber].quote}
                    </blockquote>
                  ) : null}
                  <p className="mt-2 font-body text-xs">
                    <a
                      className="text-vermillion underline underline-offset-2"
                      href={CASE_BY_NUMBER[selectedNumber].url}
                      rel="noreferrer noopener"
                      target="_blank"
                    >
                      {CASE_BY_NUMBER[selectedNumber].source}
                    </a>
                  </p>
                  {CASE_BY_NUMBER[selectedNumber].note ? (
                    <p className="mt-2 font-body text-xs leading-relaxed text-muted-foreground">
                      {CASE_BY_NUMBER[selectedNumber].note}
                    </p>
                  ) : null}
                </section>
              ) : null}

              <footer className="sunzi-source mt-6 border-ink/10 border-t pt-4">
                <h3 className="sunzi-note__head">文献出处</h3>
                <ul className="mt-2 flex flex-col gap-2">
                  {STRATAGEM_SOURCES.map((source) => (
                    <li className="font-body text-xs leading-relaxed" key={source.label}>
                      <a
                        className="text-vermillion underline underline-offset-2"
                        href={source.url}
                        rel="noreferrer noopener"
                        target="_blank"
                      >
                        {source.label}
                      </a>
                      <span className="block text-muted-foreground">{source.detail}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 font-body text-xs leading-relaxed">
                  本沙盘演示计谋机理，不对应某一场可考战斗；地名、队形与推进均为示意，不给兵力实数。
                </p>
              </footer>
            </div>
          </div>
        ) : (
          <>
            <p className="sunzi-scope-note" data-testid="sunzi-scope-note">
              桂陵之战即第二计「围魏救赵」的出处；柏举之战早于《三十六计》成书，马陵之战是「减灶诱敌」的战例，二者都不是三十六计条目。
            </p>
            <div className="sunzi-detail__body">
              <ExplainPanel
                battleName={scene.name}
                sources={BATTLES[battleIndex].sources}
                step={step}
                stepIndex={stepIndex}
                totalSteps={scene.steps.length}
              />
            </div>
          </>
        )}
      </aside>

      <div className="sunzi-bottom" data-testid="sunzi-bottom">
        <button
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "收起三十六计目录" : "展开三十六计目录"}
          className="sunzi-chip sunzi-menu-toggle font-body text-xs"
          data-testid="sunzi-menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          title={menuOpen ? "收起目录" : "展开目录"}
          type="button"
        >
          目录
        </button>

        <div className="sunzi-bottom__meta">
          <p className="font-kai text-sm text-ink">{scene.name}</p>
          <p className="font-body text-muted-foreground text-xs">
            {step.title} · 第 {stepIndex + 1} 幕 · {PRINCIPLE_BY_ID[step.principleId].name}
          </p>
          <p aria-hidden="true" className="sunzi-shortcut-hint">
            <span>
              <kbd>空格</kbd> 播放
            </span>
            <span>
              <kbd>←</kbd>
              <kbd>→</kbd> 切幕
            </span>
          </p>
        </div>

        <fieldset aria-label="快速切换计谋" className="sunzi-group flex items-center gap-1">
          <button
            aria-label="上一计"
            className="sunzi-chip inline-flex items-center gap-1 justify-center font-body text-xs"
            onClick={() => stepStratagem(-1)}
            title="上一计"
            type="button"
          >
            <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>上一计</span>
          </button>
          <button
            aria-label="下一计"
            className="sunzi-chip inline-flex items-center gap-1 justify-center font-body text-xs"
            onClick={() => stepStratagem(1)}
            title="下一计"
            type="button"
          >
            <span>下一计</span>
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </fieldset>

        <fieldset
          aria-label="战役四幕"
          className="sunzi-group sunzi-timeline"
          data-testid="sunzi-timeline"
        >
          <div
            aria-valuemax={scene.steps.length}
            aria-valuemin={1}
            aria-valuenow={stepIndex + 1}
            className="sunzi-progress"
            role="progressbar"
            style={{ "--sunzi-steps": scene.steps.length } as CSSProperties}
          >
            <span style={{ transform: `scaleX(${(stepIndex + 1) / scene.steps.length})` }} />
          </div>
          <ol className="grid grid-cols-4 gap-1">
            {scene.steps.map((item, index) => (
              <li key={item.id}>
                <button
                  aria-current={index === stepIndex ? "step" : undefined}
                  className={cn("sunzi-step w-full text-left", index === stepIndex && "is-active")}
                  onClick={() => goToStep(index)}
                  type="button"
                >
                  <span className="block truncate font-kai text-xs text-ink">{item.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </fieldset>

        <fieldset aria-label="复盘控制" className="sunzi-group flex gap-1">
          <button
            aria-label="上一步"
            className="sunzi-chip inline-flex items-center justify-center"
            disabled={stepIndex === 0}
            onClick={() => goToStep(stepIndex - 1)}
            title="上一步"
            type="button"
          >
            <SkipBack aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            aria-label={playing ? "暂停" : "播放"}
            aria-pressed={playing}
            className={cn(
              "sunzi-chip sunzi-chip--play inline-flex items-center justify-center",
              playing && "is-active",
            )}
            data-sunzi-play-toggle=""
            onClick={() => {
              // 末幕再点播放等于重播；否则 effect 会立刻把它按停，按钮看起来失灵。
              if (!playing && stepIndex === lastStep) setStepIndex(0);
              setPlaying((current) => !current);
            }}
            title={playing ? "暂停" : stepIndex === lastStep ? "重播" : "播放"}
            type="button"
          >
            {playing ? (
              <Pause aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <Play aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            aria-label="下一步"
            className="sunzi-chip inline-flex items-center justify-center"
            disabled={stepIndex === lastStep}
            onClick={() => goToStep(stepIndex + 1)}
            title="下一步"
            type="button"
          >
            <SkipForward aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </fieldset>

        <fieldset aria-label="播放速度" className="sunzi-group">
          <div className="sunzi-segment">
            {SPEED_OPTIONS.map((option) => (
              <button
                aria-label={`播放速度 ${option} 倍`}
                aria-pressed={speed === option}
                className={cn("sunzi-chip font-body text-xs", speed === option && "is-active")}
                key={option}
                onClick={() => setSpeed(option)}
                type="button"
              >
                {option}×
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset aria-label="视角" className="sunzi-group">
          <div className="sunzi-segment">
            {(Object.keys(VIEW_LABEL) as Array<keyof typeof VIEW_LABEL>).map((key) => (
              <button
                aria-pressed={view === key}
                className={cn("sunzi-chip font-body text-xs", view === key && "is-active")}
                key={key}
                onClick={() => setView(key)}
                type="button"
              >
                {VIEW_LABEL[key]}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset aria-label="缩放" className="sunzi-group flex items-center gap-1">
          <button
            aria-label="缩小沙盘"
            className="sunzi-chip inline-flex items-center justify-center"
            disabled={zoom <= ZOOM_MIN}
            onClick={() => changeZoom(-0.1)}
            title="缩小沙盘"
            type="button"
          >
            <ZoomOut aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-tech text-xs text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <button
            aria-label="放大沙盘"
            className="sunzi-chip inline-flex items-center justify-center"
            disabled={zoom >= ZOOM_MAX}
            onClick={() => changeZoom(0.1)}
            title="放大沙盘"
            type="button"
          >
            <ZoomIn aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            aria-label="复位"
            className="sunzi-chip inline-flex items-center justify-center"
            onClick={resetView}
            title="复位"
            type="button"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </fieldset>
      </div>
    </article>
  );
}
