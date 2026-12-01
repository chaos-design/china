import type { CSSProperties, ReactNode } from "react";

import { centroid, polygonPath, routePath, smoothPath } from "./board-geometry";
import { type BattleStep, BRANCH_LABEL, type MapScene, type Move, type UnitBranch } from "./types";

export interface SandTableProps {
  battle: MapScene;
  playing: boolean;
  step: BattleStep;
  view: "sand" | "top";
  zoom: number;
  speed: number;
}

/** 机动性质的军用读图口径：与 Move.kind 一一对应，不凭空添加战果。 */
const MOVE_KIND_LABEL: Record<Move["kind"], string> = {
  advance: "正面推进",
  flank: "侧翼迂回",
  feint: "佯动诱敌",
  pursuit: "乘势追击",
};

/** 线型弯度与 3D 行动箭一致：正面近乎直，迂回大弯，佯动中弯。 */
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
      <path d="M1 4 H12 M1 8.5 H12" />
      <path d="M11 1 L16 4.5 L11 8 Z" />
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
 * 参谋作业标图：一张平铺的作战地图，经纬网 + 地形晕渲为底，控区涂色、要地立标、
 * 令箭成牌、行动箭分层悬浮。全 SVG 渲染，明暗主题自动跟随，不依赖 WebGL。
 */
export function SandTable({ battle, playing, step, view, zoom }: SandTableProps) {
  const sceneStyle = { "--sunzi-zoom": zoom } as CSSProperties;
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

  return (
    <div
      aria-label={`${battle.name}，${step.title}参谋标图示意。${step.situation}当前部署：${deployment}。`}
      className="sunzi-board h-full w-full"
      data-playing={playing}
      data-testid="sunzi-board"
      data-view={view}
      role="img"
    >
      <div className="sunzi-board__scene" style={sceneStyle}>
        {/* 底图：经纬网、地形晕渲、控区、水系、要地与图廓。 */}
        <svg
          aria-hidden="true"
          className="sunzi-board__ground"
          preserveAspectRatio="xMidYMid meet"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          <defs>
            <pattern id="sunzi-graticule" height="80" patternUnits="userSpaceOnUse" width="80">
              <path d="M80 0 L0 0 0 80" fill="none" stroke="hsl(var(--ink))" strokeOpacity="0.12" />
            </pattern>
            <radialGradient id="sunzi-relief-n" cx="0.5" cy="0" r="0.85">
              <stop offset="0%" stopColor="hsl(var(--ink))" stopOpacity="0.14" />
              <stop offset="100%" stopColor="hsl(var(--ink))" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="sunzi-relief-s" cx="0.5" cy="1" r="0.8">
              <stop offset="0%" stopColor="hsl(var(--ink))" stopOpacity="0.12" />
              <stop offset="100%" stopColor="hsl(var(--ink))" stopOpacity="0" />
            </radialGradient>
            <pattern
              id="sunzi-hatch-a"
              height="9"
              patternTransform="rotate(45)"
              patternUnits="userSpaceOnUse"
              width="9"
            >
              <line
                stroke="hsl(var(--vermillion))"
                strokeOpacity="0.34"
                strokeWidth="1.4"
                x1="0"
                x2="0"
                y1="0"
                y2="9"
              />
            </pattern>
            <pattern
              id="sunzi-hatch-b"
              height="9"
              patternTransform="rotate(-45)"
              patternUnits="userSpaceOnUse"
              width="9"
            >
              <line
                stroke="hsl(var(--blueprint))"
                strokeOpacity="0.34"
                strokeWidth="1.4"
                x1="0"
                x2="0"
                y1="0"
                y2="9"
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
          {/* 图廓：外框双线，标注经纬。 */}
          <g className="sunzi-board__frame">
            <rect height={VIEW_HEIGHT - 24} rx="2" width={VIEW_WIDTH - 24} x="12" y="12" />
            <rect
              height={VIEW_HEIGHT - 44}
              rx="2"
              width={VIEW_WIDTH - 44}
              x="22"
              y="22"
              strokeDasharray="2 8"
              strokeOpacity="0.4"
            />
            {[200, 400, 600, 800].map((x) => (
              <line key={`fx-${x}`} x1={x} x2={x} y1={12} y2={22} />
            ))}
            {[160, 320, 480].map((y) => (
              <line key={`fy-${y}`} x1={12} x2={22} y1={y} y2={y} />
            ))}
          </g>

          {/* 地形晕渲：几道等高线示意北岭南原，不遮要地与行动。 */}
          <g className="sunzi-contour">
            <path d="M120 170 Q360 96 560 150 T940 132" />
            <path d="M120 210 Q360 136 560 190 T940 172" />
            <path d="M120 250 Q380 190 560 236 T940 214" />
            <path d="M160 470 Q400 540 620 486 T940 512" />
            <path d="M160 506 Q400 576 620 522 T940 548" />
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
                  <circle cx={place.x} cy={place.y} r="8" />
                  <circle cx={place.x} cy={place.y} r="3.4" />
                </g>
              ) : place.kind === "pass" ? (
                <path
                  className="sunzi-place sunzi-place--pass"
                  d={`M${place.x - 6} ${place.y - 7} L${place.x} ${place.y} L${place.x - 6} ${
                    place.y + 7
                  } M${place.x + 6} ${place.y - 7} L${place.x} ${place.y} L${place.x + 6} ${place.y + 7}`}
                />
              ) : (
                <circle className="sunzi-place" cx={place.x} cy={place.y} r="5" />
              )}
              <text className="sunzi-place-label" x={place.x + 12} y={place.y - 10}>
                {place.name}
              </text>
            </g>
          ))}

          {/* 图题 + 指北 + 比例尺：标图四要素。 */}
          <g className="sunzi-cartouche">
            <rect height="46" rx="3" width="184" x="44" y="40" />
            <text x="60" y="62">
              孙子兵法 · {battle.name}
            </text>
            <text className="sunzi-cartouche__sub" x="60" y="78">
              参谋标图 · 机理示意
            </text>
          </g>
          <g className="sunzi-compass">
            <circle cx={944} cy={64} r="26" />
            <path d="M944 40 L952 64 L944 58 L936 64 Z" />
            <text x="944" y="86">
              北
            </text>
          </g>
          <g className="sunzi-scalebar">
            <line x1="44" x2="144" y1="604" y2="604" />
            <line x1="44" x2="44" y1="599" y2="609" />
            <line x1="144" x2="144" y1="599" y2="609" />
            <rect height="5" width="50" x="44" y="601.5" />
            <text x="152" y="608">
              示意 · 非按比例
            </text>
          </g>
        </svg>

        {/* 行动箭：分层悬浮，朱为我军、黛为敌军；播放时流动。 */}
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

        {/* 令箭军牌：部队以军牌标注，兵种符号 + 标签 + 定位针。 */}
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
              transform={`translate(${unit.x} ${unit.y})`}
            >
              <circle className="sunzi-unit__pin" cx="0" cy="0" r="3.2" />
              <line className="sunzi-unit__leader" x1="0" x2="0" y1="0" y2="-14" />
              <g className="sunzi-unit__card" transform="translate(0 -14)">
                <rect
                  className="sunzi-unit__card-bg"
                  height="26"
                  rx="4"
                  width="62"
                  x="-31"
                  y="-26"
                />
                <circle className="sunzi-unit__badge" cx="-21" cy="-13" r="9" />
                <g className="sunzi-unit__glyph" transform="translate(-27 -19)">
                  <BranchGlyph branch={unit.branch} />
                </g>
                <text className="sunzi-unit__label" x="2" y="-8">
                  {unit.label}
                </text>
              </g>
              <text className="sunzi-branch-label" textAnchor="middle" x="0" y="18">
                {BRANCH_LABEL[unit.branch]}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div aria-hidden="true" className="sunzi-board__hint">
        参谋标图 · 滚轮缩放 · 视角切换
      </div>
      {/* 读图注释与两套渲染无关，常驻在画面上：阵营口径 + 线型画法 + 本幕机动性质。 */}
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
    </div>
  );
}
