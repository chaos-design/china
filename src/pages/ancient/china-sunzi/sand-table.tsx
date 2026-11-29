import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";

import { ArmyArrowGlyph } from "./army-arrow";
import { centroid, polygonPath, routePath, smoothPath } from "./board-geometry";
import { hashSeed, mistBands, pineClusters, ridgeLines, smoothInkPath } from "./ink-landscape";
import { createSandTableScene, type SceneHandle } from "./sand-table-scene";
import { type BattleStep, BRANCH_LABEL, type MapScene, type Move } from "./types";

export interface SandTableProps {
  battle: MapScene;
  playing: boolean;
  step: BattleStep;
  view: "sand" | "top";
  zoom: number;
  speed: number;
}

/** 机动性质的军用读图口径：与 Move.kind 一一对应，不凭空添加战果。 */
const MOVE_KIND_LABEL = {
  advance: "正面推进",
  flank: "侧翼迂回",
  feint: "佯动诱敌",
  pursuit: "乘势追击",
} as const;

/** 线型与主攻弯度与 3D 行动箭一致。 */
const MOVE_BEND: Record<Move["kind"], number> = {
  advance: 0.08,
  flank: 0.34,
  feint: 0.22,
  pursuit: 0.12,
};

/** 军标小符：实线主攻、弧线迂回、断笔佯动、双线追击。 */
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
      <path d="M1 4 H12 M1 8.5 H12" />
      <path d="M11 1 L16 4.5 L11 8 Z" />
    </svg>
  );
}

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 640;

/** The signature: one flat ink landscape that holds control, arrows and decisions for a step. */
export function SandTable({ battle, playing, step, view, zoom, speed }: SandTableProps) {
  const sceneStyle = { "--sunzi-zoom": zoom } as CSSProperties;
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SceneHandle | null>(null);
  const seed = useMemo(() => hashSeed(battle.id), [battle.id]);
  const ridges = useMemo(() => ridgeLines(seed), [seed]);
  const mists = useMemo(() => mistBands(seed), [seed]);
  const pines = useMemo(() => pineClusters(seed), [seed]);
  const rivers = useMemo(
    () => battle.rivers.map((river) => smoothInkPath(river.points)),
    [battle.rivers],
  );

  useEffect(() => {
    if (typeof WebGLRenderingContext === "undefined") {
      setWebgl(false);
      return;
    }
    try {
      const probe = document.createElement("canvas");
      setWebgl(Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl")));
    } catch {
      setWebgl(false);
    }
  }, []);

  // The WebGL scene is created once; every later change goes through update().
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional create-once lifecycle
  useEffect(() => {
    if (!webgl || !mountRef.current) return;
    const handle = createSandTableScene(mountRef.current, {
      battle,
      playing,
      step,
      view,
      zoom,
      speed,
    });
    handleRef.current = handle;
    setReady(Boolean(handle));
    return () => {
      handle?.dispose();
      handleRef.current = null;
    };
  }, [webgl]);

  useEffect(() => {
    if (!ready) return;
    handleRef.current?.update({ battle, playing, step, view, zoom, speed });
  }, [ready, battle, step, playing, view, zoom, speed]);

  const deployment = step.units
    .map((unit) => `${unit.label}（${BRANCH_LABEL[unit.branch]}）`)
    .join("，");
  const forceName = (side: "a" | "b") =>
    battle.forces.find((force) => force.side === side)?.name ?? (side === "a" ? "我方" : "对方");
  const nearestPlace = (point: readonly [number, number]) =>
    battle.places.reduce<{ name: string; distance: number } | null>((best, place) => {
      const distance = Math.hypot(place.x - point[0], place.y - point[1]);
      if (distance > 130) return best;
      return best === null || distance < best.distance ? { name: place.name, distance } : best;
    }, null)?.name ?? null;

  return (
    <div
      aria-label={`${battle.name}，${step.title}水墨山水舆图示意。${step.situation}当前部署：${deployment}。`}
      className="sunzi-board h-full w-full"
      data-playing={playing}
      data-testid="sunzi-board"
      data-three={ready}
      data-view={view}
      role="img"
    >
      {webgl ? <div aria-hidden="true" className="sunzi-board__webgl" ref={mountRef} /> : null}
      {ready ? (
        <p aria-hidden="true" className="sunzi-board__hint">
          水墨山川舆图 · 拖拽旋转 / 滚轮缩放
        </p>
      ) : null}
      {/* 读图注释与 3D / SVG 两套渲染无关，常驻在画面上：阵营口径 + 线型画法 + 本幕机动性质。 */}
      <div aria-hidden="true" className="sunzi-board__legend">
        {battle.forces.map((force) => (
          <p className="sunzi-board__force" data-side={force.side} key={force.id}>
            <span className="sunzi-board__force-mark" />
            <strong>{force.name}</strong>
            <span>{force.hint}</span>
          </p>
        ))}
        <p className="sunzi-board__legend-reading">
          箭头所指即进攻方向：朱为我军，黛青为敌军；实线主攻、虚线佯动、复线追击
        </p>
      </div>
      <div aria-hidden="true" className="sunzi-board__readout" data-testid="sunzi-board-readout">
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
                {destination ? <span className="sunzi-board__move-to">→ {destination}</span> : null}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="sunzi-board__scene" hidden={ready} style={sceneStyle}>
        <svg
          aria-hidden="true"
          className="sunzi-board__ground"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          <defs>
            <linearGradient id="sunzi-mist" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--paper))" stopOpacity="0" />
              <stop offset="50%" stopColor="hsl(var(--paper))" stopOpacity="0.9" />
              <stop offset="100%" stopColor="hsl(var(--paper))" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect className="sunzi-paper-wash" height={VIEW_HEIGHT} width={VIEW_WIDTH} x="0" y="0" />
          {ridges.map((ridge, ridgeIndex) => {
            const coordinates = ridge.points.map(
              ([x, y]) => [x * VIEW_WIDTH, y * VIEW_HEIGHT] as const,
            );
            const points = coordinates
              .map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`)
              .join(" L");
            const direction = ridgeIndex === 2 ? -1 : 1;
            const band = ridgeIndex === 1 ? 108 : 82;
            const [firstX, firstY] = coordinates[0];
            const [lastX, lastY] = coordinates[coordinates.length - 1];
            const cun = coordinates
              .filter((_, index) => index % 2 === 1)
              .map(
                ([x, y]) =>
                  `M${x.toFixed(1)} ${y.toFixed(1)} l${(-6).toFixed(1)} ${(direction * (18 + (x % 13))).toFixed(1)}`,
              )
              .join(" ");
            return (
              <g data-depth={ridgeIndex} key={`ridge-${ridgeIndex}`}>
                <path
                  className="sunzi-ink-wash"
                  d={`M${points} L${lastX.toFixed(1)} ${(lastY + direction * band).toFixed(1)} L${firstX.toFixed(1)} ${(firstY + direction * band).toFixed(1)} Z`}
                />
                <path className="sunzi-ink-cun" d={cun} />
                <path className="sunzi-ink-ridge" d={`M${points}`} />
              </g>
            );
          })}
          {mists.map((band, index) => (
            <rect
              className="sunzi-ink-mist"
              fill="url(#sunzi-mist)"
              height={band.height * VIEW_HEIGHT * 2}
              key={`mist-${index}`}
              opacity={band.alpha}
              width={VIEW_WIDTH}
              x="0"
              y={(band.y - band.height) * VIEW_HEIGHT}
            />
          ))}
          {pines.map((pine, index) => (
            <path
              className="sunzi-ink-pine"
              d={`M${pine.x * VIEW_WIDTH} ${pine.y * VIEW_HEIGHT}
                  l0 ${-9 * pine.scale}
                  m${-6 * pine.scale} ${4 * pine.scale} q${6 * pine.scale} ${-4 * pine.scale} ${12 * pine.scale} 0
                  m${-9 * pine.scale} ${4 * pine.scale} q${4 * pine.scale} ${-3 * pine.scale} ${8 * pine.scale} 0`}
              key={`pine-${index}`}
            />
          ))}
          {battle.regions.map((region) => {
            const [labelX, labelY] = centroid(region.points);
            return (
              <g key={region.id}>
                <path
                  className="sunzi-region"
                  d={polygonPath(region.points)}
                  data-held={step.held.includes(region.id) ? "a" : "b"}
                  data-region={region.id}
                />
                <text className="sunzi-region-label" x={labelX} y={labelY}>
                  {region.label}
                </text>
              </g>
            );
          })}
          {rivers.map((river, index) => {
            const path = smoothPath(river);
            return (
              <g className="sunzi-ink-river" key={battle.rivers[index].id}>
                <path className="sunzi-ink-river__wash" d={path} />
                <path className="sunzi-ink-river__line" d={path} />
              </g>
            );
          })}
          {battle.places.map((place) => (
            <g data-place={place.id} key={place.id}>
              <circle
                className={`sunzi-place sunzi-place--${place.kind}`}
                cx={place.x}
                cy={place.y}
                r={place.kind === "capital" ? 7 : 5}
              />
              <text className="sunzi-place-label" x={place.x + 11} y={place.y - 9}>
                {place.name}
              </text>
            </g>
          ))}
          <g className="sunzi-ink-cartouche">
            <rect height="150" rx="2" width="34" x={VIEW_WIDTH - 62} y="48" />
            <text x={VIEW_WIDTH - 45} y="80">
              山
            </text>
            <text x={VIEW_WIDTH - 45} y="105">
              水
            </text>
            <text x={VIEW_WIDTH - 45} y="130">
              形
            </text>
            <text x={VIEW_WIDTH - 45} y="155">
              胜
            </text>
            <text className="sunzi-ink-seal" x={VIEW_WIDTH - 45} y="188">
              兵
            </text>
          </g>
        </svg>

        <svg
          aria-hidden="true"
          className="sunzi-board__moves"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          <defs>
            <marker
              id="sunzi-head-a"
              markerHeight="12"
              markerUnits="userSpaceOnUse"
              markerWidth="12"
              orient="auto"
              refX="9"
              refY="6"
            >
              <path className="sunzi-arrowhead" data-side="a" d="M0 0 L12 6 L0 12 L3 6 Z" />
            </marker>
            <marker
              id="sunzi-head-b"
              markerHeight="12"
              markerUnits="userSpaceOnUse"
              markerWidth="12"
              orient="auto"
              refX="9"
              refY="6"
            >
              <path className="sunzi-arrowhead" data-side="b" d="M0 0 L12 6 L0 12 L3 6 Z" />
            </marker>
          </defs>
          {step.moves.map((move) => {
            const path = routePath(move.from, move.to, MOVE_BEND[move.kind]);
            const arrow = (offset: number, key: string) => (
              <path
                className="sunzi-arrow"
                d={path}
                data-kind={move.kind}
                data-side={move.side}
                key={key}
                markerEnd={offset === 0 ? `url(#sunzi-head-${move.side})` : undefined}
                transform={offset === 0 ? undefined : `translate(0 ${offset})`}
              />
            );
            return move.kind === "pursuit" ? (
              <g key={move.id}>
                {arrow(-4, `${move.id}-upper`)}
                {arrow(4, `${move.id}-lower`)}
                {arrow(0, `${move.id}-head`)}
              </g>
            ) : (
              arrow(0, move.id)
            );
          })}
        </svg>

        {/* Army markers float one layer above the move lines so the 3D depth is real, not painted. */}
        <svg
          aria-hidden="true"
          className="sunzi-board__figures"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          {step.units.map((unit) => (
            <g
              className="sunzi-unit"
              data-branch={unit.branch}
              data-kind="army-arrow"
              data-side={unit.side}
              data-unit={unit.id}
              key={unit.id}
              transform={`translate(${unit.x - 16} ${unit.y - 40})`}
            >
              <ellipse className="sunzi-unit__shadow" cx="16" cy="38" rx="13" ry="4" />
              <g className="sunzi-unit__figure">
                <ArmyArrowGlyph branch={unit.branch} />
              </g>
              <text className="sunzi-unit__label" x="16" y="52">
                {unit.label}
              </text>
              <text className="sunzi-branch-label" x="16" y="66">
                {BRANCH_LABEL[unit.branch]}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div aria-hidden="true" className="sunzi-board__north">
        <svg viewBox="0 0 24 30">
          <title>北</title>
          <path d="M12 2 L18 22 L12 17 L6 22 Z" fill="currentColor" />
          <text x="12" y="29" textAnchor="middle">
            北
          </text>
        </svg>
      </div>
      <p aria-hidden="true" className="sunzi-board__scale">
        示意，非按比例
      </p>
    </div>
  );
}
