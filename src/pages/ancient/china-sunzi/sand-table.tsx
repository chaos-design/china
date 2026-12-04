import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";

import { cn } from "../../../lib/utils";
import { centroid, polygonPath, routePath, smoothPath } from "./board-geometry";
import { createSunziDiorama, type DioramaHandle } from "./diorama-scene";
import {
  type BattleStep,
  BRANCH_LABEL,
  type MapScene,
  type Move,
  type Unit,
  type UnitBranch,
} from "./types";

export interface SandTableProps {
  battle: MapScene;
  playing: boolean;
  step: BattleStep;
  view: "sand" | "top";
  zoom: number;
  speed: number;
  /** 当前幕次（1 起）与总幕数：横幅按「第 N 幕」读，让行军有节拍。 */
  stepIndex: number;
  totalSteps: number;
}

/** 机动性质的军用读图口径：与 Move.kind 一一对应，不凭空添加战果。 */
const MOVE_KIND_LABEL: Record<Move["kind"], string> = {
  advance: "正面推进",
  flank: "侧翼迂回",
  feint: "佯动诱敌",
  pursuit: "乘势追击",
};

/** 线型弯度：正面近乎直，迂回大弯，佯动中弯。 */
const MOVE_BEND: Record<Move["kind"], number> = {
  advance: 0.08,
  flank: 0.34,
  feint: 0.22,
  pursuit: 0.12,
};

/** 军标小符（读图条用）：实线主攻、弧线迂回、断笔佯动、双线追击。 */
function KindGlyph({ kind }: { kind: keyof typeof MOVE_KIND_LABEL }) {
  if (kind === "advance") {
    return (
      <svg aria-hidden="true" className="sunzi-kind-glyph" viewBox="0 0 18 12">
        <path d="M1 6 H12" />
        <path d="M11 3 L16 6 L11 9 Z" />
      </svg>
    );
  }
  if (kind === "flank") {
    return (
      <svg aria-hidden="true" className="sunzi-kind-glyph" viewBox="0 0 18 12">
        <path d="M1 10 Q9 10 13 5" />
        <path d="M10 3 L15 4 L12 8 Z" />
      </svg>
    );
  }
  if (kind === "feint") {
    return (
      <svg aria-hidden="true" className="sunzi-kind-glyph" viewBox="0 0 18 12">
        <path d="M1 6 H4 M6 6 H9 M11 6 H12" />
        <path d="M11 3 L16 6 L11 9 Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="sunzi-kind-glyph" viewBox="0 0 18 12">
      {/* 追击：双线平行 + 箭尖同时夹住两条线（箭头居中于双线中缝），避免箭尖只咬住上沿。 */}
      <path d="M1 4 H12 M1 8 H12" />
      <path d="M11 1.5 L16 6 L11 10.5 Z" />
    </svg>
  );
}

/** 兵种军标：军牌内的小符号，16×16 视框，随阵营色描边。 */
function BranchGlyph({ branch }: { branch: UnitBranch }) {
  const glyph: Record<UnitBranch, ReactNode> = {
    infantry: <path d="M4 4 L12 12 M12 4 L4 12" />,
    crossbow: <circle cx="8" cy="8" r="4" />,
    cavalry: <path d="M4 12 L12 4" />,
    chariot: <path d="M5 4 L5 12 M11 4 L11 12" />,
    navy: <path d="M3.5 10.5 Q8 5 12.5 10.5" />,
  };
  return (
    <svg aria-hidden="true" className="sunzi-branch-glyph" viewBox="0 0 16 16">
      {glyph[branch]}
    </svg>
  );
}

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 640;

/**
 * 可读的作战沙盘：一张铺满舞台的平面战场，部队随四幕推进而**行军**，
 * 行动箭**画出并流动**指示攻向，控区随战局**换色**——看计谋是怎么一步步打出来的。
 * 全 SVG + CSS 过渡渲染，明暗主题自动跟随，不依赖 WebGL。
 */
export function SandTable({
  battle,
  playing,
  step,
  view,
  zoom,
  speed,
  stepIndex,
  totalSteps,
}: SandTableProps) {
  const sceneStyle = { "--sunzi-zoom": zoom, "--sunzi-speed": speed } as CSSProperties;
  const rivers = battle.rivers.map((river) => smoothPath(river.points));
  const deployment = step.units
    .map((unit) => `${unit.label}（${BRANCH_LABEL[unit.branch]}）`)
    .join("，");
  const forceName = (side: "a" | "b") =>
    battle.forces.find((force) => force.side === side)?.name ?? (side === "a" ? "我军" : "对方");
  const nearestPlace = (point: readonly [number, number]) =>
    battle.places.reduce<{ name: string; distance: number } | null>((best, place) => {
      const distance = Math.hypot(place.x - point[0], place.y - point[1]);
      if (distance > 130) return best;
      return best === null || distance < best.distance ? { name: place.name, distance } : best;
    }, null)?.name ?? null;

  // 有 WebGL 时挂 3D 立体沙盘，SVG 平面作为无 WebGL / jsdom 的回落。
  // WebGL 探测放到 useState 惰性初始化里**同步**完成：首帧就决定是否隐藏 2D 底图，
  // 避免「3D 加载中」先闪一下被 150% 放大的错乱 2D 平面底图（改由 __loading 占位承接）。
  const [three, setThree] = useState(() => {
    if (typeof document === "undefined" || typeof WebGLRenderingContext === "undefined") {
      return false;
    }
    try {
      const probe = document.createElement("canvas");
      return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
    } catch {
      return false;
    }
  });
  const [ready, setReady] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<DioramaHandle | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 场景建一次，后续全走 update()
  useEffect(() => {
    if (!three || !mountRef.current) return;
    const handle = createSunziDiorama(mountRef.current, {
      battle,
      playing,
      step,
      view,
      zoom,
      speed,
      // 首帧真正画完才撤占位：避免「空画布 + 3D 还没画」的割裂闪现。
      onFirstFrame: () => setReady(true),
    });
    handleRef.current = handle;
    if (!handle) {
      // 探测说有 WebGL 但实际建 3D 失败：回落到 2D 平面底图，不空着。
      setThree(false);
      setReady(true);
    }
    return () => {
      handle?.dispose();
      handleRef.current = null;
    };
  }, [three]);

  useEffect(() => {
    if (!ready) return;
    handleRef.current?.update({ battle, playing, step, view, zoom, speed });
  }, [ready, battle, playing, step, view, zoom, speed]);

  return (
    <div
      aria-label={`${battle.name}，第 ${stepIndex} 幕 ${step.title}。${step.situation}当前部署：${deployment}。`}
      className="sunzi-board h-full w-full"
      data-playing={playing}
      data-three={ready}
      data-testid="sunzi-board"
      data-view={view}
      role="img"
    >
      {three ? <div aria-hidden="true" className="sunzi-board__diorama" ref={mountRef} /> : null}
      {/* WebGL 可用（three）时，SVG 平面底图立即隐藏，交给 3D；否则才渲染 SVG 回落。
          加载中（three 且 !ready）给一块干净占位，替代过去「被 150% 放大的错乱 2D 底图」闪现。 */}
      <div
        aria-hidden={three}
        className={cn("sunzi-board__scene", three && "sunzi-board__scene--hidden")}
        style={sceneStyle}
      >
        {/* 底图：纸面、地形、控区、水系、要地。 */}
        <svg
          aria-hidden="true"
          className="sunzi-board__ground"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          <defs>
            <pattern id="sunzi-graticule" height="80" patternUnits="userSpaceOnUse" width="80">
              <path d="M80 0 L0 0 0 80" fill="none" stroke="hsl(var(--ink))" strokeOpacity="0.08" />
            </pattern>
            <radialGradient id="sunzi-relief-n" cx="0.5" cy="0" r="0.9">
              <stop offset="0%" stopColor="hsl(var(--ink))" stopOpacity="0.1" />
              <stop offset="100%" stopColor="hsl(var(--ink))" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="sunzi-relief-s" cx="0.5" cy="1" r="0.85">
              <stop offset="0%" stopColor="hsl(var(--ink))" stopOpacity="0.1" />
              <stop offset="100%" stopColor="hsl(var(--ink))" stopOpacity="0" />
            </radialGradient>
            <pattern
              id="sunzi-hatch-a"
              height="10"
              patternTransform="rotate(45)"
              patternUnits="userSpaceOnUse"
              width="10"
            >
              <line
                stroke="hsl(var(--vermillion))"
                strokeOpacity="0.3"
                strokeWidth="1.4"
                x1="0"
                x2="0"
                y1="0"
                y2="10"
              />
            </pattern>
            <pattern
              id="sunzi-hatch-b"
              height="10"
              patternTransform="rotate(-45)"
              patternUnits="userSpaceOnUse"
              width="10"
            >
              <line
                stroke="hsl(var(--blueprint))"
                strokeOpacity="0.3"
                strokeWidth="1.4"
                x1="0"
                x2="0"
                y1="0"
                y2="10"
              />
            </pattern>
          </defs>

          <rect
            className="sunzi-board__paper"
            height={VIEW_HEIGHT}
            width={VIEW_WIDTH}
            x="0"
            y="0"
          />
          <rect
            className="sunzi-board__relief"
            fill="url(#sunzi-relief-n)"
            height={360}
            width={VIEW_WIDTH}
            x="0"
            y="0"
          />
          <rect
            className="sunzi-board__relief"
            fill="url(#sunzi-relief-s)"
            height={320}
            width={VIEW_WIDTH}
            x="0"
            y="320"
          />
          <rect fill="url(#sunzi-graticule)" height={VIEW_HEIGHT} width={VIEW_WIDTH} x="0" y="0" />
          <g className="sunzi-board__frame">
            <rect height={VIEW_HEIGHT - 20} rx="3" width={VIEW_WIDTH - 20} x="10" y="10" />
            <rect
              height={VIEW_HEIGHT - 40}
              rx="3"
              width={VIEW_WIDTH - 40}
              x="20"
              y="20"
              strokeDasharray="2 8"
              strokeOpacity="0.3"
            />
          </g>

          {/* 地形：几道等高线示意，淡墨不遮战事。 */}
          <g className="sunzi-contour">
            <path d="M110 160 Q350 90 560 140 T950 120" />
            <path d="M110 200 Q360 130 560 180 T950 160" />
            <path d="M110 240 Q380 190 560 226 T950 204" />
            <path d="M150 470 Q400 540 620 486 T950 512" />
            <path d="M150 506 Q400 576 620 522 T950 548" />
          </g>

          {battle.regions.map((region) => {
            const [labelX, labelY] = centroid(region.points);
            const held = step.held.includes(region.id) ? "a" : "b";
            return (
              <g data-region={region.id} key={region.id}>
                <path className="sunzi-region" data-held={held} d={polygonPath(region.points)} />
                <path
                  className="sunzi-region__hatch"
                  data-held={held}
                  d={polygonPath(region.points)}
                  fill={`url(#sunzi-hatch-${held})`}
                />
                <text className="sunzi-region-label" data-held={held} x={labelX} y={labelY}>
                  {region.label}
                </text>
              </g>
            );
          })}

          {rivers.map((path, index) => (
            <g className="sunzi-ink-river" key={battle.rivers[index].id}>
              <path className="sunzi-ink-river__wash" d={path} />
              <path className="sunzi-ink-river__line" d={path} />
            </g>
          ))}

          {battle.places.map((place) => (
            <g data-place={place.id} key={place.id}>
              {place.kind === "capital" ? (
                <g className="sunzi-place sunzi-place--capital">
                  <circle cx={place.x} cy={place.y} r="9" />
                  <circle cx={place.x} cy={place.y} r="4" />
                </g>
              ) : place.kind === "pass" ? (
                <path
                  className="sunzi-place sunzi-place--pass"
                  d={`M${place.x - 7} ${place.y - 8} L${place.x} ${place.y} L${place.x - 7} ${
                    place.y + 8
                  } M${place.x + 7} ${place.y - 8} L${place.x} ${place.y} L${place.x + 7} ${
                    place.y + 8
                  }`}
                />
              ) : (
                <circle className="sunzi-place" cx={place.x} cy={place.y} r="5.5" />
              )}
              <text className="sunzi-place-label" x={place.x + 13} y={place.y - 11}>
                {place.name}
              </text>
            </g>
          ))}

          <g className="sunzi-compass">
            <circle cx="56" cy="64" r="24" />
            <path d="M56 42 L63 64 L56 58 L49 64 Z" />
            <text x="56" y="84">
              北
            </text>
          </g>
        </svg>

        {/* 行动箭：画入并流动，指示攻向；朱为我军、黛为敌军。 */}
        <svg
          aria-hidden="true"
          className="sunzi-board__moves"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          <defs>
            <marker
              id="sunzi-head-a"
              markerHeight="14"
              markerUnits="userSpaceOnUse"
              markerWidth="14"
              orient="auto"
              refX="9"
              refY="7"
            >
              <path className="sunzi-arrowhead" data-side="a" d="M0 0 L14 7 L0 14 L4 7 Z" />
            </marker>
            <marker
              id="sunzi-head-b"
              markerHeight="14"
              markerUnits="userSpaceOnUse"
              markerWidth="14"
              orient="auto"
              refX="9"
              refY="7"
            >
              <path className="sunzi-arrowhead" data-side="b" d="M0 0 L14 7 L0 14 L4 7 Z" />
            </marker>
          </defs>
          {/* 行动箭按「起点 → 当前幕」累计呈现：历史箭做暗、当前箭做亮，
              布防与前一幕的机动都留在图上，不随换幕消失。 */}
          {(() => {
            const stepNo = battle.steps.findIndex((current) => current.id === step.id);
            const cumulative = battle.steps
              .slice(0, stepNo + 1)
              .flatMap((s, i) =>
                s.moves.map((move) => ({ move, isCurrent: i === stepNo, stepIndex: i })),
              );
            return cumulative.map(({ move, isCurrent, stepIndex }) => {
              const path = routePath(move.from, move.to, MOVE_BEND[move.kind]);
              const key = `${stepIndex}-${move.id}`;
              const arrow = (offset: number, part: string) => (
                <path
                  className={cn("sunzi-arrow", !isCurrent && "sunzi-arrow--history")}
                  d={path}
                  data-kind={move.kind}
                  data-side={move.side}
                  key={`${key}-${part}`}
                  markerEnd={offset === 0 ? `url(#sunzi-head-${move.side})` : undefined}
                  transform={offset === 0 ? undefined : `translate(0 ${offset})`}
                />
              );
              return move.kind === "pursuit" ? (
                <g key={key}>
                  {arrow(-4, "upper")}
                  {arrow(4, "lower")}
                  {arrow(0, "head")}
                </g>
              ) : (
                arrow(0, "head")
              );
            });
          })()}
        </svg>

        {/* 部队：随四幕行军的军牌，阵营色圆牌 + 兵种符号 + 标签。
            兵力部署常驻：按「起点 → 当前幕」累计取每个部队的最后已知位置，
            布防过的部队不会随换幕消失，时刻显示部署情况。 */}
        <svg
          aria-hidden="true"
          className="sunzi-board__figures"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          {(() => {
            const stepNo = battle.steps.findIndex((current) => current.id === step.id);
            const lastPosition = new Map<string, Unit>();
            for (const s of battle.steps.slice(0, stepNo + 1)) {
              for (const u of s.units) lastPosition.set(u.id, u);
            }
            const units = Array.from(lastPosition.values());
            return units.map((unit) => (
              <g
                className="sunzi-unit"
                data-branch={unit.branch}
                data-kind="army-arrow"
                data-side={unit.side}
                data-unit={unit.id}
                key={unit.id}
                style={{ transform: `translate(${unit.x}px, ${unit.y}px)` }}
              >
                <g className="sunzi-unit__token">
                  <circle className="sunzi-unit__disc" cx="0" cy="0" r="15" />
                  <g className="sunzi-unit__glyph" transform="translate(-8 -8)">
                    <BranchGlyph branch={unit.branch} />
                  </g>
                </g>
                <g className="sunzi-unit__plaque">
                  <text className="sunzi-unit__label" textAnchor="middle" x="0" y="34">
                    {unit.label}
                  </text>
                  <text className="sunzi-branch-label" textAnchor="middle" x="0" y="50">
                    {BRANCH_LABEL[unit.branch]}
                  </text>
                </g>
              </g>
            ));
          })()}
        </svg>
      </div>

      {/* WebGL 加载中：3D 沙盘尚未就绪时给一块干净占位（纸面底色 + 中央呼吸提示），
          替代过去「被放大错乱的 2D 平面底图」先闪一下；ready 后随即淡出。 */}
      {three && !ready ? (
        <div aria-hidden="true" className="sunzi-board__loading" data-testid="sunzi-board-loading">
          <span className="sunzi-board__loading-pulse" />
          <p className="sunzi-board__loading-text">沙盘生成中…</p>
        </div>
      ) : null}

      {/* 读图区：右上角只留 幕次 + 本幕机动判读（阵营图例已上移到页面 header）。
          机动判读仅在「本幕确实执行了军令（有 moves）」时出现。 */}
      <div
        aria-hidden="true"
        className="sunzi-board__hud"
        data-testid="sunzi-board-hud"
        data-has-moves={step.moves.length > 0}
      >
        <div className="sunzi-board__phase" data-testid="sunzi-board-phase">
          <span className="sunzi-board__phase-step">
            第 {stepIndex} 幕 · 共 {totalSteps} 幕
          </span>
          <span className="sunzi-board__phase-name">
            {step.title}
            <em>{battle.name}</em>
          </span>
        </div>

        {step.moves.length > 0 ? (
          <div className="sunzi-board__readout" data-testid="sunzi-board-readout">
            <p className="sunzi-board__readout-head">
              本幕机动判读
              <span className="sunzi-board__held">
                我方控 {step.held.length} 区 · 敌方控 {battle.regions.length - step.held.length} 区
              </span>
            </p>
            <ul>
              {step.moves.map((move) => {
                const destination = nearestPlace(move.to);
                return (
                  <li data-side={move.side} key={move.id}>
                    <span className="sunzi-board__move-side">{forceName(move.side)}</span>
                    <KindGlyph kind={move.kind} />
                    <span className="sunzi-board__move-kind">{MOVE_KIND_LABEL[move.kind]}</span>
                    {destination ? (
                      <span className="sunzi-board__move-to">→ {destination}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
