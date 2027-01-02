import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  formatYearMonth,
  fromMonthIndex,
  monthRatio,
  periodEndMonth,
  periodStartMonth,
} from "./chronicle-time";
import {
  estimateLabelWidth,
  type LabelItem,
  type LabelObstacle,
  placeMapLabels,
} from "./map-label-layout";
import { type Polygon, pointInPolygon, ringBBox, subtractPolygons } from "./territory-geometry";
import type { DefenseSpec, ShapeSpec } from "./territory-overlays";
import {
  buildCapitalSpecs,
  buildCitySpecs,
  buildCoreRegionSpecs,
  buildDefenseSpecs,
  buildDivisionRegions,
  buildDivisionSpecs,
  buildPolitySpecs,
  buildUprisingSpecs,
  buildWarSpec,
  buildZoneSpecs,
  CITY_ZOOM,
  DEFENSE_ZOOM,
  DIVISION_ZOOM,
  getPeriodBounds,
  parseWarYearRange,
} from "./territory-overlays";
import type { ChroniclePeriod, WarEvent } from "./types";

/** 箭头双色：进攻方用淡墨色、防守方用水青色，红蓝仍用于战场与徽标。 */
const SIDE_COLORS: Record<1 | 2, string> = { 1: "#e2563c", 2: "#3f8ecf" };

/** 按比例混合两个 hex 颜色（amount 0–1）：疆域色带提亮 / 细线压暗都走这里。 */
function mixHex(hex: string, target: [number, number, number], amount: number): string {
  const value = hex.replace("#", "");
  const mix = (index: number) =>
    Math.max(
      0,
      Math.min(
        255,
        Math.round(
          parseInt(value.slice(index, index + 2), 16) * (1 - amount) + target[index / 2] * amount,
        ),
      ),
    )
      .toString(16)
      .padStart(2, "0");
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

/** 压暗一个 hex 颜色（0–1）：给缎带箭头描一圈深色边，像沙盘上的立体箭片。 */
function darkenHex(hex: string, amount: number): string {
  return mixHex(hex, [0, 0, 0], amount);
}
/** 提亮一个 hex 颜色（0–1）：疆域外圈色带用主色的提亮版，细线用压暗版。 */
function lightenHex(hex: string, amount: number): string {
  return mixHex(hex, [255, 255, 255], amount);
}
/** 羁縻 / 附属藩国的专属色（与实控疆域、进攻防守箭头均不同）。 */
const VASSEL_COLOR = "#b58cff";
/** 海域名标注：参考图集在海面上以疏排斜体标「渤 海」「东 海」，不画任何海域填充面。 */
const SEA_LABELS: readonly { name: string; ll: [number, number] }[] = [
  { name: "渤海", ll: [38.72, 119.55] },
  { name: "黄海", ll: [36.3, 122.9] },
  { name: "东海", ll: [29.2, 125.2] },
  { name: "南海", ll: [16.8, 114.6] },
  { name: "台湾海峡", ll: [24.1, 119.9] },
  { name: "北部湾", ll: [19.6, 108.1] },
];

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/**
 * Leaflet 场景层（命令式，jsdom 无真实瓦片环境，coverage 排除）。
 * React 侧只通过这一层操作地图：按月份重建控制图、选战争飞行聚焦、
 * 图层开关、缩放渐进显隐。瓦片源沿用四渡赤水沙盘已验证的
 * Esri World Imagery + 高德中文注记组合。
 *
 * 视觉约定：
 * - 已并入的旧疆域用接管方颜色 + 细虚线绘制，保留旧界但不另立颜色；
 * - 军事箭头宽度按屏幕像素锁定（随缩放重算），主攻粗、次要细；
 * - 所有 tooltip 统一向下、无小箭头、限宽两行，完整内容交给右侧面板。
 */

export type TerritoryLayerKey = "territory" | "capitals" | "divisions" | "defenses" | "wars";

export interface PolityHoverInfo {
  polityId: string;
  name: string;
  color: string;
  note: string;
  kind: "own" | "absorbed" | "gain" | "loss" | "island" | "sea";
  fromName?: string;
  sinceYear?: number;
  absorbedNames: string[];
}

export interface WarOpHoverInfo {
  warId: string;
  name: string;
  side: 1 | 2;
  kind: "advance" | "retreat" | "battle" | "encircle";
  note?: string;
}

export interface TerritorySceneCallbacks {
  /** 战争图上要素被点击（战场标记 / 箭头）。 */
  onWarElementClick?: (warId: string) => void;
  /** 政权疆域悬停（完整内容交给右侧面板）。 */
  onPolityHover?: (info: PolityHoverInfo | null) => void;
  /** 军事要素悬停（完整内容交给右侧面板）。 */
  onWarOpHover?: (info: WarOpHoverInfo | null) => void;
  /** 地图初始化完成。 */
  onReady?: () => void;
}

export interface TerritoryScene {
  /** 按月份重建控制图；只有控制状态变化时才需要调用（由 React 侧去重）。 */
  setPeriod(period: ChroniclePeriod, month: number, animate: boolean): void;
  /**
   * 切期时把整个朝代疆域框进取景：animate=true 走平滑飞行；force=true（首帧）无条件瞬时
   * 定位；两者皆否时（拖动时间轴）只有新朝疆域大半落在视口外才瞬时对准，否则镜头不动。
   */
  framePeriod(
    period: ChroniclePeriod,
    month: number,
    options: { animate: boolean; force: boolean },
  ): void;
  /** 年度推进的战争层：activeWar 画完整部署（箭头/包围圈/战场），pastWars 只留战场标记。 */
  setWarState(activeWar: WarEvent | null, pastWars: readonly WarEvent[], month: number): void;
  setLayerVisible(key: TerritoryLayerKey, visible: boolean): void;
  setModernLabels(visible: boolean): void;
  flyToWar(war: WarEvent): void;
  /** 自动播放中把当前战役的战场与部署大致框进取景。 */
  fitWarArea(war: WarEvent): void;
  resetView(): void;
  destroy(): void;
}

const MAP_VIEW = { center: [35.5, 105] as [number, number], zoom: 4.4 };
/**
 * 小地图取景上限：在「看得到大部分疆域 / 战场」的前提下尽量放大内容。
 * 取 9（而非 7）让小窗内的疆域 / 战场更大，同时 flyToBounds 仍会把整体
 * 边界收进视口，不至于放大到只剩一小块。
 */
const INSET_FIT_MAX_ZOOM = 9;
/**
 * 切期不重取景的覆盖率门槛：新朝取景包围盒与当前视口的交集占目标包围盒的
 * 比例达到此值，就认为新旧朝代核心区在同一片视口里，保持镜头不动
 * （见 framePeriod / viewportCoverage）。
 */
const PERIOD_REFIT_COVER = 0.55;
const ESRI_ATTRIBUTION = "© Esri, Maxar, Earthstar Geographics";
/** 州府「示意辖区」环的显示阈值：比州府点位更晚出现，避免概览尺度上被误读成边界。 */
const DIVISION_REGION_ZOOM = 6;
const AMAP_ATTRIBUTION = "© AutoNavi (高德地图)";
/**
 * 右侧浮窗列（战役推进 + 战场小地图）的占位宽度。主图是满幅的，浮窗直接压在
 * 地图右缘；取景若按画布全宽居中，东岸 / 渤海一带就会缩到浮窗底下。量出小地图
 * 的实际宽度（与推进窗同宽，随视口 clamp）并加右缘与呼吸间距，作为取景的右留白。
 */
function overlayRightInset(map: L.Map): number {
  const panel = map.getContainer().closest(".tch-map-panel");
  const inset = panel?.querySelector<HTMLElement>(".tch-battle-inset");
  const width = inset?.getBoundingClientRect().width ?? 0;
  if (!width) return 0;
  return Math.ceil(width + 24);
}

/**
 * 主图取景：边距按容器边长取 3%（最少 10px、最多 28px），而不是固定 150px。
 * ——地图面板本身已随视口收缩（右栏宽度另行自适应），固定边距会在窄屏上
 * 吃掉三成画布，把疆域挤小；按比例留白才能「看到大部分疆域的前提下尽量放大」。
 * 右留白另加浮窗列宽度，保证疆域整体落在浮窗左侧的可见区域。
 */
function periodFitOptions(map: L.Map): L.FitBoundsOptions {
  const size = map.getSize();
  const padX = Math.max(10, Math.min(28, Math.round(size.x * 0.03)));
  const padY = Math.max(10, Math.min(28, Math.round(size.y * 0.03)));
  // 窄屏上浮窗几乎占满半幅地图，不能把整条右留白都扣掉，否则疆域被挤成一条；
  // 上限取画布宽度的 45%，优先保住疆域本身的可读尺寸。
  const overlayRight = Math.min(overlayRightInset(map), Math.round(size.x * 0.45));
  return {
    paddingTopLeft: [padX, padY],
    paddingBottomRight: [Math.max(padX, overlayRight), padY],
    maxZoom: 7.2,
    animate: false,
  };
}

/** 王朝最后 15% 的时间里把疆域色渐混向灰，表达旧朝褪色、让位给交错期。 */
function fadeTowardLate(hex: string, t: number): string {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  const gray = [139, 148, 158];
  const mix = (c: number, target: number) => Math.round(c + (target - c) * t);
  return `#${[mix(r, gray[0]), mix(g, gray[1]), mix(b, gray[2])]
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clampText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function tooltipHtml(title: string, note?: string, meta?: string): string {
  const titleHtml = `<div class="tch-tip-name">${escapeHtml(title)}</div>`;
  const noteHtml = note ? `<div class="tch-tip-note">${escapeHtml(note)}</div>` : "";
  const metaHtml = meta ? `<div class="tch-tip-meta">${escapeHtml(meta)}</div>` : "";
  return `${titleHtml}${noteHtml}${metaHtml}`;
}

/** 把去重叠得到的像素偏移写进标签 span（覆盖 CSS 的默认居中 transform）。 */
function labelOffsetStyle(dx: number, dy: number): string {
  return dx === 0 && dy === 0
    ? ""
    : `transform:translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px));`;
}

/** 同一地点重复登记标注时按经纬度近似判等（坐标来自同一份数据源）。 */
function sameLatLng(a: readonly [number, number], b: readonly [number, number]): boolean {
  return Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[1] - b[1]) < 1e-4;
}

/** 小地图战场名：默认贴在双刀图标右侧，避让时再叠加屏幕偏移。 */
function insetBattleNameIcon(name: string, dx = 0, dy = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-inset-battle-name" style="transform:translate(calc(-50% + ${8 + dx}px),calc(-50% + ${dy}px))">⚔ ${escapeHtml(name)}</span>`,
  });
}

function polityLabelIcon(
  name: string,
  color: string,
  absorbed: boolean,
  dx = 0,
  dy = 0,
): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-polity-label${absorbed ? " is-absorbed" : ""}" style="--polity-color:${color};${labelOffsetStyle(dx, dy)}">${escapeHtml(name)}</span>`,
  });
}

/** 势力归属注记：仅写势力名，字号小于政权标签，避免喧宾夺主。 */
function zoneLabelIcon(name: string, color: string, dx = 0, dy = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-zone-label" style="--polity-color:${color};${labelOffsetStyle(dx, dy)}">${escapeHtml(name)}</span>`,
  });
}

function capitalIcon(
  color: string,
  kind: "main" | "secondary",
  name: string,
  changed: boolean,
  dx = 0,
  dy = 0,
): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-capital ${kind === "main" ? "is-main" : "is-secondary"}${changed ? " is-changed" : ""}" style="--polity-color:${color};${labelOffsetStyle(dx, dy)}"><i>★</i>${escapeHtml(name)}</span>`,
  });
}

function coreRegionIcon(name: string, dx = 0, dy = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-core-label" style="${labelOffsetStyle(dx, dy)}">${escapeHtml(name)}</span>`,
  });
}

function cityIcon(name: string, color: string, changed: boolean, dx = 0, dy = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-city${changed ? " is-changed" : ""}" style="--polity-color:${color};${labelOffsetStyle(dx, dy)}"><i></i>${escapeHtml(name)}</span>`,
  });
}

/** 古代政区层级按「郡州 / 道路 / 府省 / 军镇」分色分符号，避免混成一片。 */
function divisionKindClass(kind: string): string {
  if (/郡|县|州/.test(kind)) return "jun";
  if (/道|路/.test(kind)) return "dao";
  if (/府|省|京/.test(kind)) return "fu";
  if (/节度|经略|都护|军镇|将军|司/.test(kind)) return "zhen";
  return "other";
}

function divisionIcon(name: string, kind: string, dx = 0, dy = 0): L.DivIcon {
  const cls = divisionKindClass(kind);
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-division is-${cls}" style="${labelOffsetStyle(dx, dy)}"><i></i>${escapeHtml(name)}<em>${escapeHtml(kind)}</em></span>`,
  });
}

function defensePointIcon(name: string, kind: string, dx = 0, dy = 0): L.DivIcon {
  const glyph = /长城|边墙|界壕|墙/.test(kind)
    ? "▱"
    : /关隘|关口|渡口|海口/.test(kind)
      ? "◆"
      : /都护府|将军|都司/.test(kind)
        ? "◎"
        : /炮台|战场/.test(kind)
          ? "✦"
          : "■";
  const cls = /长城|边墙|界壕/.test(kind)
    ? "is-wall"
    : /关隘|关口/.test(kind)
      ? "is-pass"
      : /都护府|将军|都司/.test(kind)
        ? "is-seat"
        : "is-fort";
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-defense-point ${cls}" style="${labelOffsetStyle(dx, dy)}"><i>${glyph}</i>${escapeHtml(name)}<em>${escapeHtml(kind)}</em></span>`,
  });
}

/** 长城 / 边墙 / 界壕 归为「墙体」：双层描边（夯土基座 + 上部垛口虚线）读作城墙符号。 */
function isWallKind(kind: string): boolean {
  return /长城|边墙|界壕/.test(kind);
}

/** 海域名：疏排斜体，像图集上「东 海」那样把字拉开写在海面上。 */
function seaLabelIcon(name: string, dx = 0, dy = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-sea-label" style="${labelOffsetStyle(dx, dy)}">${escapeHtml(name)}</span>`,
  });
}

interface DefenseLineStyle {
  weight: number;
  opacity: number;
  /** 非墙体线状要素（运河 / 驿道）是否走虚线。 */
  dashed?: boolean;
  /** 顶层线是否可交互（主图挂 hover tooltip；小地图保持纯展示）。默认可交互。 */
  interactive?: boolean;
}

/**
 * 城墙符号：沿墙体按屏幕像素等距（spacingPx）生出一排朝外的短齿（垛口），
 * 这是地图学上长城的经典画法——一条有厚度的墙体，外侧一排垂直小齿。
 * 按屏幕像素而非经纬度取间距：任何缩放级别下齿距恒定，放大后齿数自然变多。
 */
function wallCrenellations(
  map: L.Map,
  line: Array<[number, number]>,
  spacingPx: number,
  tickPx: number,
): Array<[L.LatLng, L.LatLng]> {
  if (line.length < 2 || pxPerDegree(map) <= 0) return [];
  const points = line.map((latlng) => map.latLngToContainerPoint(latlng));
  const segments: Array<[L.LatLng, L.LatLng]> = [];
  let carry = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const len = a.distanceTo(b);
    if (!len) continue;
    const dir = b.subtract(a).divideBy(len);
    // 齿统一朝屏幕上方（北方 / 塞外），不随线段方向来回翻转。
    const normal = new L.Point(-dir.y, dir.x);
    const outward = normal.y <= 0 ? normal : normal.multiplyBy(-1);
    let d = spacingPx - carry;
    while (d <= len) {
      const base = a.add(dir.multiplyBy(d));
      const tip = base.add(outward.multiplyBy(tickPx));
      segments.push([map.containerPointToLatLng(base), map.containerPointToLatLng(tip)]);
      d += spacingPx;
    }
    carry = len - (d - spacingPx);
  }
  return segments;
}

/**
 * 边防线性要素：墙体画成「投影 + 夯土墙身 + 浅色墙顶 + 外侧垛口齿 + 墩台」，
 * 远看即知是长城，而不是一条虚线；其余（运河 / 驿道）单条线，主图实线、
 * 小地图虚线。tooltip 挂在顶层。
 */
function drawDefenseLine(
  map: L.Map,
  group: L.LayerGroup,
  defense: DefenseSpec,
  style: DefenseLineStyle,
): L.Polyline {
  const line = defense.line!;
  const wall = isWallKind(defense.kind);
  const interactive = style.interactive ?? true;
  if (wall) {
    // 长城墙体：投在地面的暗影 → 夯土墙身。厚度按比例叠，读起来是「一段有厚度的墙」。
    L.polyline(line, {
      color: "#2b2114",
      weight: style.weight * 3.6,
      opacity: style.opacity * 0.32,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(group);
    L.polyline(line, {
      color: "#a9894f",
      weight: style.weight * 2.6,
      opacity: Math.min(1, style.opacity * 1.05),
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(group);
    // 垛口：小地图里不画（墙太短、齿距太小），主图上每 7px 一齿。
    if (interactive) {
      const crenels = wallCrenellations(map, line, 7, 3.6);
      if (crenels.length > 0) {
        L.polyline(crenels, {
          color: "#f7ecd2",
          weight: 1.1,
          opacity: style.opacity * 0.9,
          lineCap: "butt",
          interactive: false,
        }).addTo(group);
      }
    }
  }
  // 墙顶浅色细线即交互层（tooltip 挂在这里）；运河 / 驿道只有这一条线。
  const core = L.polyline(
    line,
    wall
      ? {
          color: "#f7ecd2",
          weight: Math.max(1.6, style.weight * 0.7),
          opacity: style.opacity,
          lineCap: "round",
          lineJoin: "round",
          interactive,
        }
      : {
          color: "#ffb347",
          weight: style.weight,
          opacity: style.opacity,
          dashArray: style.dashed ? "5 4" : undefined,
          interactive,
        },
  );
  // 烽堠 / 关城：主图上的长城沿线每 ~92px 点缀一座方形墩台。
  if (wall && interactive) {
    for (const [at] of wallCrenellations(map, line, 92, 0)) {
      L.marker(at, {
        icon: L.divIcon({
          className: "tch-label-anchor",
          html: '<span class="tch-wall-tower"></span>',
          iconSize: [6, 6],
        }),
        interactive: false,
      }).addTo(group);
    }
  }
  if (interactive) {
    core.bindTooltip(
      tooltipHtml(`${defense.name} · ${defense.kind}`, clampText(defense.note, 42)),
      {
        className: "tch-tip",
        sticky: true,
        direction: "bottom",
        opacity: 1,
      },
    );
  }
  core.addTo(group);
  return core;
}

/** 起义 / 叛乱用火焰标，区别于战争的双刀与防御的方形寨堡。 */
function uprisingIcon(name: string, dx = 0, dy = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-uprising" style="${labelOffsetStyle(dx, dy)}"><i>▲</i>${escapeHtml(name)}</span>`,
  });
}

/** 战场用双刀交叉图标（矢量、16px）；小地图内额外加脉冲环表达战斗态势。 */
function battleIcon(side: 1 | 2, pulse = false, past = false): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-battle is-side${side}${pulse ? " is-pulsing" : ""}${past ? " is-past" : ""}">${
      pulse ? '<b class="tch-battle-ring"></b>' : ""
    }<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3.5l3.2 3.2 9.1 9.1 2.1 2.1-1.6 1.6-2.1-2.1-9.1-9.1L4 16.6V3.5zm16 0v13.1l-2.6-2.6-9.1-9.1L5.8 6.3l9.1 9.1L17.7 18l1.6-1.6-2.1-2.1-9.1-9.1L20 3.5z" fill="currentColor"/></svg></span>`,
  });
}

function arrowTipIcon(side: 1 | 2, angleDeg: number, priority: 1 | 2, variant = 0): L.DivIcon {
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<span class="tch-arrow-tip is-side${side}${priority === 2 ? " is-secondary" : ""}${
      variant > 0 ? ` is-shift-${variant}` : ""
    }" style="--tip-angle:${angleDeg.toFixed(1)}deg"></span>`,
  });
}

/** 沿折线按比例插值，给「推进前锋」动画用。 */
function pointAlongPath(path: Array<[number, number]>, ratio: number): [number, number] {
  if (path.length === 0) return [0, 0];
  if (path.length === 1) return path[0];
  const lens = [0];
  for (let i = 1; i < path.length; i += 1) {
    lens.push(lens[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  }
  const target = ratio * lens[lens.length - 1];
  let seg = 1;
  while (seg < lens.length - 1 && lens[seg] < target) seg += 1;
  const t = (target - lens[seg - 1]) / Math.max(1e-9, lens[seg] - lens[seg - 1]);
  return [
    path[seg - 1][0] + (path[seg][0] - path[seg - 1][0]) * t,
    path[seg - 1][1] + (path[seg][1] - path[seg - 1][1]) * t,
  ];
}

/**
 * 疆域面的两种坐标口径互转：spec 用 Leaflet 的 [lat, lng]，布尔几何用
 * [lng, lat]。差集只关心形状，不需要在这里做投影。
 */
function shapeToPolygon(shape: ShapeSpec): Polygon {
  return [shape.outer, ...shape.holes].map((ring) =>
    ring.map(([lat, lng]) => [lng, lat] as [number, number]),
  );
}

function polygonsToShapes(polygons: readonly Polygon[]): ShapeSpec[] {
  return polygons
    .filter((polygon) => (polygon[0]?.length ?? 0) >= 4)
    .map((polygon) => ({
      outer: polygon[0].map(([lng, lat]) => [lat, lng] as [number, number]),
      holes: polygon
        .slice(1)
        .map((ring) => ring.map(([lng, lat]) => [lat, lng] as [number, number])),
    }));
}

/**
 * 缓慢沿进攻路线移动的前锋军旗（与箭头尖端异色，避免混淆）。
 * 旗面 = 燕尾战旗，颜色取自 --front-color；旗杆独立浅色，保证暗底可读。
 */
function startFrontAnimation(
  group: L.LayerGroup,
  path: Array<[number, number]>,
  color: string,
  pane: string,
): { stop: () => void } {
  if (path.length < 2 || !isFiniteLatLng(path[0])) return { stop: () => undefined };
  const marker = L.marker(path[0], {
    // 压到战争 icon 同层，盖过普通都城 / 州府标记。主图 / Inset 各自传自己的
    // 战争顶层 pane（Leaflet 找不到该地图实例上的 pane 会在 appendChild 处崩）。
    pane,
    icon: L.divIcon({
      className: "tch-label-anchor",
      html: `<span class="tch-front" style="--front-color:${color}"><svg viewBox="0 0 16 22" aria-hidden="true"><line x1="3" y1="1" x2="3" y2="21.5" stroke="#e8d8a8" stroke-width="1.4"/><path d="M4.5 2.5H14v12.5l-4.75-3.5L4.5 15z" fill="currentColor"/></svg></span>`,
    }),
    interactive: false,
  });
  marker.addTo(group);
  let progress = 0;
  const timer = window.setInterval(() => {
    progress = (progress + 0.02) % 1;
    const next = pointAlongPath(path, progress);
    if (isFiniteLatLng(next)) marker.setLatLng(next);
  }, 120);
  return {
    stop() {
      window.clearInterval(timer);
      marker.remove();
    },
  };
}

/** 当前缩放级别下 1° 经度对应的屏幕像素。 */
function pxPerDegree(map: L.Map): number {
  // zoom 为 NaN/undefined 时返回 0（调用侧用真值判断回落到固定宽度），
  // 避免把 NaN 宽度喂给箭头多边形产生 (NaN, NaN)。
  const zoom = map.getZoom();
  return Number.isFinite(zoom) ? (256 * 2 ** zoom) / 360 : 0;
}

/** 单个 [lat, lng] 是否两端都是有限数（Leaflet 拿到 NaN 会抛 Invalid LatLng）。 */
function isFiniteLatLng(ll: readonly [number, number] | null | undefined): boolean {
  return !!ll && Number.isFinite(ll[0]) && Number.isFinite(ll[1]);
}

/** 历史战场标记的透明度：战后 30 年内保持 0.42，之后 40 年渐隐到 0。 */
function pastWarFade(past: WarEvent, yearNow: number): number {
  const [, endYear] = parseWarYearRange(past.year);
  const age = yearNow - endYear;
  return age <= 30 ? 0.42 : Math.max(0, 0.42 * (1 - (age - 30) / 40));
}

/** flyToBounds / fitBounds 的 [[s,w],[n,e]] 是否四个数都有限。 */
function isFiniteBounds(bounds: L.LatLngBoundsExpression | null | undefined): boolean {
  if (!Array.isArray(bounds) || bounds.length !== 2) return false;
  const a = bounds[0] as [number, number];
  const b = bounds[1] as [number, number];
  return (
    Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(b[0]) && Number.isFinite(b[1])
  );
}

/** flyToBounds 的安全包装：bounds 里出现 NaN 时直接跳过，避免抛 Invalid LatLng。 */
function safeFlyToBounds(
  map: L.Map,
  bounds: L.LatLngBoundsExpression,
  options: L.FitBoundsOptions,
) {
  if (isFiniteBounds(bounds)) map.flyToBounds(bounds, options);
}

/**
 * 当前视口对新朝取景包围盒的覆盖率：交集面积 / 目标包围盒面积。
 * 覆盖率高说明新旧朝代的核心区本就在同一片视口里，切期不必重取景——
 * 疆域本体的渐隐渐显即可完成「一国替换一国」；只有目标大半落在视口外
 * （跨区域跳转，如偏安江南→重回中原）才值得移动镜头。
 */
function viewportCoverage(map: L.Map, bounds: [[number, number], [number, number]]): number {
  if (!isFiniteBounds(bounds)) return 0;
  const [s, w] = bounds[0];
  const [n, e] = bounds[1];
  const view = map.getBounds();
  const iWest = Math.max(w, view.getWest());
  const iEast = Math.min(e, view.getEast());
  const iSouth = Math.max(s, view.getSouth());
  const iNorth = Math.min(n, view.getNorth());
  if (iEast <= iWest || iNorth <= iSouth) return 0;
  const targetArea = (e - w) * (n - s);
  if (targetArea <= 0) return 0;
  return ((iEast - iWest) * (iNorth - iSouth)) / targetArea;
}

/** fitBounds 的安全包装（同上）。 */
function safeFitBounds(map: L.Map, bounds: L.LatLngBoundsExpression, options: L.FitBoundsOptions) {
  if (isFiniteBounds(bounds)) map.fitBounds(bounds, options);
}

export function createTerritoryScene(
  container: HTMLElement,
  callbacks: TerritorySceneCallbacks,
): TerritoryScene {
  const map = L.map(container, {
    center: MAP_VIEW.center,
    zoom: MAP_VIEW.zoom,
    minZoom: 3,
    maxZoom: 12,
    zoomControl: false,
    attributionControl: true,
    preferCanvas: true,
    zoomSnap: 0.25,
  });
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 18,
      attribution: ESRI_ATTRIBUTION,
    },
  ).addTo(map);
  const modernLabels = L.tileLayer(
    "https://webst0{s}.is.autonavi.com/appmaptile?x={x}&y={y}&z={z}&lang=zh_cn&size=1&scale=1&style=8",
    { maxZoom: 18, subdomains: ["1", "2", "3", "4"], opacity: 0.5, attribution: AMAP_ATTRIBUTION },
  ).addTo(map);

  // 旧疆残影层：扩张 / 收缩 / 割让 / 改朝换代时淡出，与新区缓慢交接。
  // 图层顺序：疆域(overlayPane) → 行政辖区 → 军事部署 → 都城/标记。
  map.createPane("tchDivisionPane");
  const divisionPane = map.getPane("tchDivisionPane");
  if (divisionPane) divisionPane.style.zIndex = "430";
  const divisionRenderer = L.canvas({ pane: "tchDivisionPane", padding: 0.5 });
  const ghostGroup = L.layerGroup().addTo(map);
  /** 上一帧各政权的完整疆域面：差集动画只看真正增减的那部分。 */
  let previousPolities: Array<{ id: string; color: string; shapes: ShapeSpec[] }> = [];
  const baseGroup = L.layerGroup().addTo(map);
  const defenseGroup = L.layerGroup().addTo(map);
  const divisionGroup = L.layerGroup().addTo(map);
  // 城市注记单独成层：概览尺度（zoom < CITY_ZOOM）先藏起，放大到能看清时才补齐，
  // 避免多国并立期小图上一屏城市标签互相压盖。标签在渲染时全部登记，显隐由
  // layoutLabels 按当前缩放决定——放大后城市 / 州府才会出现，缩小后再让位。
  const cityGroup = L.layerGroup();
  // 州府「示意辖区」单独成层：只在放大到能看清一州一府时才出现。
  // 概览尺度下画一圈圈虚线圆，会被读成「伪造的边界」，与真实疆域打架。
  const divisionRegionGroup = L.layerGroup();
  // 引线单独成层：每次重排先清空再画，不与上一次缩放级别的引线叠在一起。
  const leaderGroup = L.layerGroup().addTo(map);
  // 战争缎带 / 包围圈压过疆域(400)、区划(430)、都城标签(600)，尽量靠最上，
  // 仅低于 hover 气泡(tooltipPane 700) 与战场 icon(tchWarTopPane 650)。
  map.createPane("tchWarPane");
  const warPane = map.getPane("tchWarPane");
  if (warPane) warPane.style.zIndex = "640";
  const warGroup = L.layerGroup().addTo(map);
  // 战场 / 箭头尖 / 前锋等「战争 icon」放在默认 markerPane(600) 之上、tooltip 之下，
  // 保证永远压住疆域面(400)、区划(430)、边防线与都城 / 地名标签(600)。
  map.createPane("tchWarTopPane");
  const warTopPane = map.getPane("tchWarTopPane");
  if (warTopPane) warTopPane.style.zIndex = "660";
  // hover tooltip 层级最高：提到 tooltipPane(700)，压过战争 icon(660)/区划/标记。
  const tooltipPane = map.getPane("tooltipPane");
  if (tooltipPane) tooltipPane.style.zIndex = "700";

  const layerVisible: Record<TerritoryLayerKey, boolean> = {
    territory: true,
    capitals: true,
    divisions: true,
    defenses: true,
    wars: true,
  };
  let currentPeriod: ChroniclePeriod | null = null;
  let currentMonth = 0;
  let currentActiveWar: WarEvent | null = null;
  let currentPastWars: readonly WarEvent[] = [];
  let hasWarContent = false;
  let frontAnim: { stop: () => void } | null = null;
  /**
   * 战争要素布局签名：当前战役 id + 已上场要素数（或可见历史战场数）。
   * 月度推进只有 fade 像素在变、要素布局没变——签名不变就跳过
   * renderPeriod 全量重排，只在战场出现 / 消失时才重排标签。
   */
  let lastWarLayoutKey = "";

  /**
   * 疆域缓变：Leaflet 走 canvas 渲染，CSS className 动画对矢量层无效，
   * 因此按帧真改进退透明度与顶点位置。旧疆淡出、新块从自身中心长出，
   * 比整块瞬间替换（或等 1.4s 再突然清掉残影）顺滑得多。
   *
   * 残影（旧疆淡出，ghostGroup）与新块进场（baseGroup 图层）分开管理：
   * - 残影一旦开始淡出就独立走完，不因换月 / 缩放触发的重排（renderPeriod）
   *   被打断——「旧朝逐块丢地」不会被下一帧重建一把掐断；
   * - 新块以绝对时间（startedAt + delay）计时；换朝后若因缩放重排、
   *   清晰度重绘而重建图层，新图层按同一时间轴接着当前进度继续长出，
   *   不再从终态「啪」地出现。朝代切换因此是连续生长，而非瞬换。
   */
  interface GhostTransition {
    layer: L.Polygon;
    fromOpacity: number;
    toOpacity: number;
    fromFill: number;
    toFill: number;
    startedAt: number;
    duration: number;
  }
  interface EnterTransition {
    layer: L.Polygon | L.Polyline;
    fromOpacity: number;
    toOpacity: number;
    fromFill: number;
    toFill: number;
    startedAt: number;
    delay: number;
    duration: number;
  }
  let ghostItems: GhostTransition[] = [];
  let ghostFrame = 0;
  let enterItems: EnterTransition[] = [];
  let enterFrame = 0;
  /** 最近一次换朝动画的起始时刻（ms）；0 = 当前没有换朝动画。 */
  let periodSwitchAt = 0;
  /** 最近一次期内疆域变化的起始时刻（ms）；缩放重排时据此续播，不重头开始。 */
  let enterAnchorAt = 0;
  /** 期内疆域变化（区域取得 / 丢失）的淡入淡出时长。 */
  const ENTER_DURATION = 1200;
  /** 换朝：按同色区域差集做本体交叉淡入淡出，不做任何几何缩放。 */
  const SWITCH_DURATION = 1800;
  /** 自西向东的错峰总跨度：读起来像区域逐块易手，而非整块同时闪换。 */
  const SWITCH_STAGGER_SPAN = 360;
  const SWITCH_WINDOW = SWITCH_STAGGER_SPAN + SWITCH_DURATION;

  // easeInOutCubic：起步慢、中段快、收住缓；easeOutCubic：入场快出、尾段收住。
  const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const easeOut = (t: number) => 1 - (1 - t) ** 3;

  /** 按区域所处的经度给一个自西向东的错峰延迟（ms），同一块地的旧疆与新疆同步交接。 */
  function regionDelay(shape: ShapeSpec, span: number): number {
    let sumLng = 0;
    for (const [, lng] of shape.outer) sumLng += lng;
    const lng = sumLng / Math.max(1, shape.outer.length);
    return Math.max(0, Math.min(1, (lng - 75) / 70)) * span;
  }

  function finishGhostFade(): void {
    if (ghostFrame) window.cancelAnimationFrame(ghostFrame);
    ghostFrame = 0;
    ghostItems = [];
    ghostGroup.clearLayers();
  }

  function startGhostFade(items: GhostTransition[]): void {
    if (items.length === 0) return;
    if (prefersReducedMotion()) {
      ghostGroup.clearLayers();
      ghostItems = [];
      return;
    }
    ghostItems = ghostItems.concat(items);
    if (ghostFrame) return;
    const tick = () => {
      const now = Date.now();
      const alive: GhostTransition[] = [];
      for (const item of ghostItems) {
        const t = Math.min(1, Math.max(0, (now - item.startedAt) / Math.max(1, item.duration)));
        if (t >= 1) {
          item.layer.remove();
          continue;
        }
        alive.push(item);
        const k = easeInOut(t);
        item.layer.setStyle({
          opacity: item.fromOpacity + (item.toOpacity - item.fromOpacity) * k,
          fillOpacity: item.fromFill + (item.toFill - item.fromFill) * k,
        });
      }
      ghostItems = alive;
      if (alive.length > 0) {
        ghostFrame = window.requestAnimationFrame(tick);
      } else {
        ghostFrame = 0;
        ghostGroup.clearLayers();
      }
    };
    ghostFrame = window.requestAnimationFrame(tick);
  }

  function finishEnterTransition(): void {
    if (enterFrame) window.cancelAnimationFrame(enterFrame);
    enterFrame = 0;
    for (const item of enterItems) {
      item.layer.setStyle({ opacity: item.toOpacity, fillOpacity: item.toFill });
    }
    enterItems = [];
  }

  function startEnterTransition(items: EnterTransition[]): void {
    if (items.length === 0) return;
    if (prefersReducedMotion()) {
      finishEnterTransition();
      for (const item of items) {
        item.layer.setStyle({ opacity: item.toOpacity, fillOpacity: item.toFill });
      }
      return;
    }
    // 旧 items 指向已被 baseGroup.clearLayers() 撤下的图层，直接丢弃；
    // 新 items 带着原来的绝对时间轴，从当前进度继续。
    enterItems = items;
    if (enterFrame) return;
    const tick = () => {
      const now = Date.now();
      let active = 0;
      for (const item of enterItems) {
        const t = Math.min(
          1,
          Math.max(0, (now - item.startedAt - item.delay) / Math.max(1, item.duration)),
        );
        if (t <= 0) {
          active += 1;
          continue;
        }
        const k = easeOut(t);
        item.layer.setStyle({
          opacity: item.fromOpacity + (item.toOpacity - item.fromOpacity) * k,
          fillOpacity: item.fromFill + (item.toFill - item.fromFill) * k,
        });
        if (t < 1) active += 1;
      }
      if (active > 0) {
        enterFrame = window.requestAnimationFrame(tick);
      } else {
        enterFrame = 0;
        enterItems = [];
      }
    };
    enterFrame = window.requestAnimationFrame(tick);
  }

  function applyGroupVisibility(): void {
    const zoom = map.getZoom();
    defenseGroup[layerVisible.defenses && zoom >= DEFENSE_ZOOM ? "addTo" : "removeFrom"](map);
    // 城市注记随「区划」开关：它与州府点位同属聚落地名层，不随边防开关。
    cityGroup[layerVisible.divisions && zoom >= CITY_ZOOM ? "addTo" : "removeFrom"](map);
    divisionGroup[layerVisible.divisions && zoom >= DIVISION_ZOOM ? "addTo" : "removeFrom"](map);
    divisionRegionGroup[
      layerVisible.divisions && zoom >= DIVISION_REGION_ZOOM ? "addTo" : "removeFrom"
    ](map);
    baseGroup[layerVisible.territory ? "addTo" : "removeFrom"](map);
    warGroup[layerVisible.wars && hasWarContent ? "addTo" : "removeFrom"](map);
  }

  /**
   * 渲染前的边界加密：布尔几何输出的环顶点间距约 0.2°（海岸线更密），在 zoom ≥ 8 时
   * 每段就是几十上百像素的直弦，放大后边界读成折线。Catmull-Rom 过顶点插值把长段
   * 细分，任何缩放级别都是过原顶点的圆滑曲线；短于 0.06° 的段（真实岸线）原样保留。
   */
  function refineLatLngs(
    ring: ReadonlyArray<readonly [number, number]>,
    closed: boolean,
    segments = 3,
  ): Array<[number, number]> {
    if (ring.length < 3) return ring.map((point) => [point[0], point[1]]);
    const points =
      closed && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
        ? ring.slice(0, -1)
        : ring;
    const n = points.length;
    const out: Array<[number, number]> = [];
    const at = (index: number) => points[((index % n) + n) % n];
    const count = closed ? n : n - 1;
    for (let i = 0; i < count; i += 1) {
      const p0 = closed ? at(i - 1) : points[Math.max(0, i - 1)];
      const p1 = at(i);
      const p2 = at(i + 1);
      const p3 = closed ? at(i + 2) : points[Math.min(n - 1, i + 2)];
      const dx = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      // 纬向 1° 与经向 cos(lat)° 等距；短段不细分。
      const length = Math.hypot(dx * Math.cos((p1[1] * Math.PI) / 180), dy);
      if (length < 0.06) {
        out.push([p1[0], p1[1]]);
        continue;
      }
      for (let s = 0; s < segments; s += 1) {
        const t = s / segments;
        const t2 = t * t;
        const t3 = t2 * t;
        const blend = (a: number, b: number, c: number, d: number) =>
          0.5 *
          (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([blend(p0[0], p1[0], p2[0], p3[0]), blend(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    if (!closed) out.push([points[n - 1][0], points[n - 1][1]]);
    else out.push([out[0][0], out[0][1]]);
    return out;
  }

  /** 疆域面渲染用坐标：外环与洞都做样条加密。 */
  function refineShape(shape: ShapeSpec): Array<Array<[number, number]>> {
    return [
      refineLatLngs(shape.outer, true),
      ...shape.holes.map((hole) => refineLatLngs(hole, true)),
    ];
  }

  /** 外圈色带 / 细描边的像素宽度随缩放收放：缩小时色带不吞掉小国，放大时不显得单薄。 */
  function bandWeight(): number {
    const zoom = map.getZoom();
    return zoom >= 6 ? 5 : zoom >= 5 ? 4 : 3.2;
  }

  function lineWeight(): number {
    const zoom = map.getZoom();
    return zoom >= 6 ? 1.4 : 1.1;
  }

  function renderWarState(
    activeWar: WarEvent | null,
    pastWars: readonly WarEvent[],
    month: number,
  ): void {
    currentActiveWar = activeWar;
    currentPastWars = pastWars;
    currentMonth = month;
    frontAnim?.stop();
    frontAnim = null;
    warGroup.clearLayers();
    // 历史战场：淡化圆点累积显示，标记「打过哪里」；但会随年代褪去——
    // 战后 30 年内保持 0.42，之后 40 年内渐隐到 0，不让几百年前的战场永远钉在图上。
    const yearNow = fromMonthIndex(month).year;
    for (const past of pastWars) {
      const fade = pastWarFade(past, yearNow);
      if (fade <= 0.02) continue;
      const spec = buildWarSpec(past, { pxPerDegree: pxPerDegree(map) });
      for (const battle of spec.battles) {
        if (!isFiniteLatLng(battle.latlng)) continue;
        // 历史战场不再按 fade 直接压到近乎透明（0.42 以下在半透明红疆上会被
        // 读成「被疆域 / 标签压在下面」）：保底 0.72 不透明度、实心圆章 + 暗色
        // 外环，随年代仅做轻微褪色，且始终在 tchWarTopPane(660) 压住边墙与地名。
        const marker = L.marker(battle.latlng, {
          icon: battleIcon(battle.side, false, true),
          opacity: 0.72 + 0.28 * Math.min(1, fade / 0.42),
          pane: "tchWarTopPane",
        });
        marker.bindTooltip(tooltipHtml(`${battle.name}（${past.year}）`, undefined, "历史战场"), {
          className: "tch-tip",
          direction: "bottom",
          offset: [0, 10],
          opacity: 1,
        });
        marker.on("mouseover", () =>
          callbacks.onWarOpHover?.({
            warId: past.id,
            name: battle.name,
            side: battle.side,
            kind: "battle",
            note: battle.note,
          }),
        );
        marker.on("mouseout", () => callbacks.onWarOpHover?.(null));
        warGroup.addLayer(marker);
      }
    }
    if (!activeWar) {
      hasWarContent = pastWars.length > 0;
      applyGroupVisibility();
      // 战场图标变化后重排标签，让地名避开历史战场标记；只打过的仗还在图上、
      // 可见数量没变时（月度推进）布局没变，跳过全量重排。
      const layoutKey = `past:${pastWars.filter((war) => pastWarFade(war, yearNow) > 0.02).length}`;
      if (layoutKey !== lastWarLayoutKey) {
        lastWarLayoutKey = layoutKey;
        if (currentPeriod) {
          renderPeriod(currentPeriod, currentMonth, false, { preserveTransition: true });
        }
      }
      return;
    }
    hasWarContent = true;
    const spec = buildWarSpec(activeWar, {
      pxPerDegree: pxPerDegree(map),
      // 沙盘式缎带箭头：主攻 ~12px 宽、次要 ~8px（随后续缩放重建保持屏幕宽度）。
      primaryWidthPx: 12,
      secondaryWidthPx: 8,
    });
    // 战役要素按阶段逐个上场：白沟河之战要到 1400 年才亮起，而不是开战即满图。
    const due = <T extends { sinceMonth?: number }>(item: T): boolean =>
      item.sinceMonth == null || item.sinceMonth <= month;
    // 军事推进：细虚线只示方向沿完整路线流动，短箭头在中段指向、
    // 不落到具体城池；淡墨=进攻、水青=防守，尖端带呼吸动画便于辨认。
    const placedTips: Array<[number, number]> = [];
    for (const arrow of spec.arrows.filter(due)) {
      const color = SIDE_COLORS[arrow.side];
      const primary = arrow.priority === 1;
      const sideLabel = arrow.side === 1 ? `进攻 ${spec.sideA}` : `防守 ${spec.sideB}`;
      const detailMeta = `${sideLabel} · ${primary ? "主攻" : "次要"}${
        arrow.kind === "retreat" ? "撤退" : "方向"
      }`;
      // 进攻箭头本体就是一条粗缎带，不再叠虚线引导线与小三角（两者叠在一起
      // 会让箭头看起来像「细线 + 碎三角」，与沙盘上的整片箭头相差很远）。
      if (arrow.kind === "advance" && arrow.ring) {
        const polygon = L.polygon(arrow.ring, {
          pane: "tchWarPane",
          color: darkenHex(color, 0.45),
          weight: primary ? 1.4 : 1.1,
          opacity: primary ? 0.95 : 0.85,
          fillColor: color,
          fillOpacity: primary ? 0.94 : 0.82,
          className: `tch-arrow is-side${arrow.side} ${primary ? "tch-arrow-primary" : "tch-arrow-secondary"}`,
        });
        polygon.bindTooltip(tooltipHtml(arrow.name, arrow.note, detailMeta), {
          className: "tch-tip",
          sticky: true,
          direction: "bottom",
          offset: [0, 10],
          opacity: 1,
        });
        polygon.on("click", () => callbacks.onWarElementClick?.(activeWar.id));
        polygon.on("mouseover", () =>
          callbacks.onWarOpHover?.({
            warId: activeWar.id,
            name: arrow.name,
            side: arrow.side,
            kind: "advance",
            note: arrow.note,
          }),
        );
        polygon.on("mouseout", () => callbacks.onWarOpHover?.(null));
        warGroup.addLayer(polygon);
      } else {
        const line = L.polyline(arrow.path, {
          pane: "tchWarPane",
          color,
          weight: primary ? 2 : 1.4,
          opacity: primary ? 0.9 : 0.75,
          dashArray: "7 6",
          className: `tch-arrow-line is-side${arrow.side}`,
        });
        line.bindTooltip(tooltipHtml(arrow.name, arrow.note, detailMeta), {
          className: "tch-tip",
          direction: "bottom",
          offset: [0, 10],
          opacity: 1,
        });
        line.on("click", () => callbacks.onWarElementClick?.(activeWar.id));
        line.on("mouseover", () =>
          callbacks.onWarOpHover?.({
            warId: activeWar.id,
            name: arrow.name,
            side: arrow.side,
            kind: "retreat",
            note: arrow.note,
          }),
        );
        line.on("mouseout", () => callbacks.onWarOpHover?.(null));
        warGroup.addLayer(line);
      }
      // 多个箭头尖端落点相近时错开摆放，避免三角形互相叠住或压在战场图标上。
      let variant = 0;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const collides = placedTips.some(
          (point) => Math.hypot(arrow.tipAt[0] - point[0], arrow.tipAt[1] - point[1]) < 0.32,
        );
        if (!collides) break;
        variant = (variant + 1) % 4;
        if (variant === 0) break;
      }
      placedTips.push(arrow.tipAt);
      // 缎带箭头自带箭头尖；只有无面状的撤退 / 方向线才需要单独的小三角。
      if (isFiniteLatLng(arrow.tipAt) && !(arrow.kind === "advance" && arrow.ring)) {
        const tip = L.marker(arrow.tipAt, {
          icon: arrowTipIcon(arrow.side, arrow.tipAngleDeg, arrow.priority, variant),
          interactive: false,
          pane: "tchWarTopPane",
        });
        warGroup.addLayer(tip);
      }
    }
    for (const encircle of spec.encircles) {
      const ring = L.polygon(encircle.latlngs, {
        pane: "tchWarPane",
        color: "#ff6b52",
        weight: 1.6,
        fill: false,
        dashArray: "6 6",
        opacity: 0.85,
        className: "tch-encircle",
      });
      ring.bindTooltip(tooltipHtml(encircle.name, undefined, "包围圈"), {
        className: "tch-tip",
        direction: "bottom",
        offset: [0, 10],
        opacity: 1,
      });
      ring.on("click", () => callbacks.onWarElementClick?.(activeWar.id));
      ring.on("mouseover", () =>
        callbacks.onWarOpHover?.({
          warId: activeWar.id,
          name: encircle.name,
          side: 1,
          kind: "encircle",
        }),
      );
      ring.on("mouseout", () => callbacks.onWarOpHover?.(null));
      warGroup.addLayer(ring);
    }
    for (const battle of spec.battles.filter(due)) {
      if (!isFiniteLatLng(battle.latlng)) continue;
      const marker = L.marker(battle.latlng, {
        icon: battleIcon(battle.side),
        pane: "tchWarTopPane",
      });
      marker.bindTooltip(tooltipHtml(battle.name, undefined, "战场"), {
        className: "tch-tip",
        direction: "bottom",
        offset: [0, 8],
        opacity: 1,
      });
      marker.on("click", () => callbacks.onWarElementClick?.(activeWar.id));
      marker.on("mouseover", () =>
        callbacks.onWarOpHover?.({
          warId: activeWar.id,
          name: battle.name,
          side: battle.side,
          kind: "battle",
          note: battle.note,
        }),
      );
      marker.on("mouseout", () => callbacks.onWarOpHover?.(null));
      warGroup.addLayer(marker);
    }
    const primary = spec.arrows.find((arrow) => arrow.kind === "advance" && arrow.priority === 1);
    if (primary) {
      frontAnim = startFrontAnimation(warGroup, primary.path, "#f3c46b", "tchWarTopPane");
    }
    applyGroupVisibility();
    // 当前战役的战场/箭头尖已就位，重排标签使其绕开这些固定图标；
    // 战役未变且要素没有新增上场（月度推进）时布局不变，跳过全量重排。
    const layoutKey = `${activeWar.id}:${spec.arrows.filter(due).length}:${spec.battles.filter(due).length}`;
    if (layoutKey !== lastWarLayoutKey) {
      lastWarLayoutKey = layoutKey;
      if (currentPeriod) {
        renderPeriod(currentPeriod, currentMonth, false, { preserveTransition: true });
      }
    }
  }

  /**
   * 本帧登记的全部标签（addLabel 写入）：缩放 / 平移结束后 layoutLabels 按当前视口
   * 重新分配位置与显隐，不必重建图层。
   */
  interface LabelEntry {
    marker: L.Marker;
    latlng: [number, number];
    text: string;
    fontSize: number;
    priority: number;
    leaderColor: string;
    makeIcon: (dx: number, dy: number) => L.DivIcon;
    group: L.LayerGroup;
    /** 开始出现的缩放级别；与图层门槛一致。 */
    minZoom: number;
    /** 上次排布落到的偏移（NaN = 尚未做过图标）。 */
    dx: number;
    dy: number;
  }
  let labelEntries: LabelEntry[] = [];
  let layoutFrame = 0;

  /**
   * 战场图标 / 箭头尖是固定军事符号：它们占屏幕空间但不移动，
   * 地名标签要绕开它们，否则「长安」会被双刀图标压住。
   */
  function warObstacles(): LabelObstacle[] {
    const obstacles: LabelObstacle[] = [];
    const occupy = (latlng: [number, number]) => {
      if (!isFiniteLatLng(latlng)) return;
      const p = map.latLngToContainerPoint(latlng);
      obstacles.push({ x: p.x, y: p.y, width: 18, height: 18 });
    };
    if (currentActiveWar) {
      const warSpec = buildWarSpec(currentActiveWar, { pxPerDegree: pxPerDegree(map) });
      for (const battle of warSpec.battles) occupy(battle.latlng);
      for (const arrow of warSpec.arrows) occupy(arrow.tipAt);
    } else {
      // 没有进行中的战役时，图上留的是历史战场标记：地盘名同样要绕开它，
      // 否则「张士诚（东吴）」会压在高邮战场图标上。
      const yearNow = fromMonthIndex(currentMonth).year;
      for (const past of currentPastWars) {
        if (pastWarFade(past, yearNow) <= 0.02) continue;
        const spec = buildWarSpec(past, { pxPerDegree: pxPerDegree(map) });
        for (const battle of spec.battles) occupy(battle.latlng);
      }
    }
    return obstacles;
  }

  /** 缩放 / 平移结束后按当前视口重排：各级缩放下都只有不叠字的那批标签在图上。 */
  function layoutLabels(): void {
    layoutFrame = 0;
    const size = map.getSize();
    if (!size.x || !size.y) return;
    const zoom = map.getZoom();
    const obstacles = warObstacles();
    const items: LabelItem[] = [];
    const active: LabelEntry[] = [];
    // 视口外留一段余量：候选位可以把标签挪出锚点几十像素。
    const margin = 160;
    for (const entry of labelEntries) {
      if (zoom < entry.minZoom) {
        entry.marker.remove();
        continue;
      }
      const point = map.latLngToContainerPoint(entry.latlng);
      if (
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y) ||
        point.x < -margin ||
        point.y < -margin ||
        point.x > size.x + margin ||
        point.y > size.y + margin
      ) {
        entry.marker.remove();
        continue;
      }
      active.push(entry);
      items.push({
        id: String(active.length - 1),
        x: point.x,
        y: point.y,
        width: estimateLabelWidth(entry.text, entry.fontSize),
        height: entry.fontSize + 8,
        priority: entry.priority,
      });
    }
    const placements = placeMapLabels(items, size.x, size.y, obstacles);
    leaderGroup.clearLayers();
    active.forEach((entry, index) => {
      const placement = placements[index];
      if (!placement.visible) {
        entry.marker.remove();
        return;
      }
      // 曾因缩放 / 避让隐藏的标签重新归位时仍需挂回图层（已在图层上时 addTo 是空操作）。
      entry.marker.addTo(entry.group);
      // 偏移没变就不重做图标：每次 moveend 全量重排时，大多数标签的落点与上次相同。
      if (entry.dx !== placement.dx || entry.dy !== placement.dy) {
        entry.marker.setIcon(entry.makeIcon(placement.dx, placement.dy));
        entry.dx = placement.dx;
        entry.dy = placement.dy;
      }
      if (placement.dx === 0 && placement.dy === 0) return;
      // 引线连回锚点，挪位后仍能认出对应地点。
      const target = map.containerPointToLatLng([
        items[index].x + placement.dx,
        items[index].y + placement.dy,
      ]);
      // 地图处于 0 尺寸 / 无 view 的瞬态时 containerPointToLatLng 会算出 NaN，
      // 此时跳过引线（label 本体仍留在锚点），避免抛 Invalid LatLng object。
      if (!Number.isFinite(target.lat) || !Number.isFinite(target.lng)) return;
      L.polyline([entry.latlng, [target.lat, target.lng]], {
        color: entry.leaderColor,
        weight: 1.4,
        opacity: 0.8,
        interactive: false,
      }).addTo(leaderGroup);
    });
  }

  function scheduleLayout(): void {
    if (layoutFrame) return;
    layoutFrame = window.requestAnimationFrame(() => layoutLabels());
  }

  /** 缩放结束后同步疆域色带 / 描边的像素宽度（图层不重建，只改样式）。 */
  function restyleTerritoryStrokes(): void {
    const band = bandWeight();
    const line = lineWeight();
    baseGroup.eachLayer((layer) => {
      const path = layer as L.Polygon;
      if (typeof path.setStyle !== "function") return;
      const className = path.options.className ?? "";
      if (className.includes("tch-territory-band")) path.setStyle({ weight: band });
      else if (className.includes("tch-territory")) path.setStyle({ weight: line });
    });
    ghostGroup.eachLayer((layer) => {
      const path = layer as L.Polygon;
      if (typeof path.setStyle === "function") path.setStyle({ weight: line });
    });
  }

  function renderPeriod(
    period: ChroniclePeriod,
    month: number,
    animate: boolean,
    options: { periodSwitch?: boolean; preserveTransition?: boolean } = {},
  ): void {
    // 王朝末期（最后 15%）疆域渐混向灰，与交错期的朱色刻度衔接。
    const span = monthRatio(month, periodStartMonth(period), periodEndMonth(period));
    // 只在本朝最后 6% 的时间里轻褪一层灰（提示旧朝将终），褪色幅度克制，
    // 免得王朝末年整幅地图被洗成灰褐色、连疆域色都分不清。
    const lateFade = span > 0.94 ? (span - 0.94) / 0.06 : 0;
    const now = Date.now();
    // 换朝（期 id 变化）与期内推演不同：先让旧政权逐块丢地，新政权随后才长出，
    // 读起来是「王朝更替」而不是「地图一下变成另一个朝代」。
    const periodSwitch = options.periodSwitch === true;
    const preserve = options.preserveTransition === true;
    if (!preserve) {
      finishEnterTransition();
      enterAnchorAt = now;
    }
    if (periodSwitch && animate && !prefersReducedMotion()) periodSwitchAt = now;
    // 换朝动画进行中（含被缩放 / 重排触发的重建）：新朝疆域沿同一时间轴继续长出。
    const liveSwitch =
      periodSwitchAt > 0 && !prefersReducedMotion() && now - periodSwitchAt < SWITCH_WINDOW;
    const switching = periodSwitch
      ? animate && !prefersReducedMotion()
      : liveSwitch && (animate || preserve);
    if (!switching && !liveSwitch) periodSwitchAt = 0;
    /** 换朝时按区块经度错峰；期内变化按区块经度小幅错峰，保证同一块地旧淡出、新淡入同步。 */
    const timingFor = (shape: ShapeSpec) => {
      const span = switching ? SWITCH_STAGGER_SPAN : 120;
      const delay = regionDelay(shape, span);
      return switching
        ? { startedAt: periodSwitchAt, delay, duration: SWITCH_DURATION }
        : { startedAt: enterAnchorAt || now, delay, duration: ENTER_DURATION };
    };
    const leaving: GhostTransition[] = [];
    const entering: EnterTransition[] = [];
    const fadeOut = (
      color: string,
      shape: ShapeSpec,
      timing: { startedAt: number; delay: number; duration: number },
    ): void => {
      const polygon = L.polygon(refineShape(shape), {
        color,
        weight: lineWeight(),
        opacity: 0.95,
        fillColor: color,
        fillOpacity: 0.5,
        interactive: false,
        className: "tch-territory is-leaving",
      }).addTo(ghostGroup);
      leaving.push({
        layer: polygon,
        fromOpacity: 0.95,
        toOpacity: 0,
        fromFill: 0.5,
        toFill: 0,
        startedAt: timing.startedAt + timing.delay,
        duration: timing.duration,
      });
    };
    /** 只改进退透明度，不改顶点：疆域在终态几何上淡入，杜绝缩放跳动与接缝抖动。 */
    const reveal = (
      layer: L.Polygon | L.Polyline,
      opacity: number,
      fillOpacity: number,
      timing?: { startedAt: number; delay: number; duration: number },
    ): void => {
      if (!timing && !animate) return;
      const startedAt = timing?.startedAt ?? now;
      const delay = timing?.delay ?? 0;
      const duration = timing?.duration ?? ENTER_DURATION;
      const progress = Math.max(0, Math.min(1, (now - startedAt - delay) / duration));
      const k = easeOut(progress);
      if (k <= 0) layer.setStyle({ opacity: 0, fillOpacity: 0 });
      else layer.setStyle({ opacity: opacity * k, fillOpacity: fillOpacity * k });
      entering.push({
        layer,
        fromOpacity: 0,
        toOpacity: opacity,
        fromFill: 0,
        toFill: fillOpacity,
        startedAt,
        delay,
        duration,
      });
    };
    baseGroup.clearLayers();
    defenseGroup.clearLayers();
    divisionGroup.clearLayers();
    cityGroup.clearLayers();
    leaderGroup.clearLayers();

    // ── 统一标签去重叠：所有类别在渲染时全部登记（城市 / 州府也登记），位置与显隐由
    // layoutLabels 按**当前缩放与视口**分配，并在每次缩放 / 平移结束后重排——放大后
    // 城市、州府、边防逐级出现，缩小后让位给大国名与都城；引线每次重画。────────────
    labelEntries = [];
    // 同一地点只留一条最高优先级的注记：都城（★）压过州府 / 政区 / 城塞点，
    // 避免「★ 大都」旁边再挂「大都城 都城」、「东京开封府」旁边再挂「开封府」。
    const capitalSpecs = buildCapitalSpecs(period, month);
    const citySpecs = buildCitySpecs(period, month);
    const divisionSpecs = buildDivisionSpecs(period, month);
    const capitalAnchors = capitalSpecs.map((capital) => capital.latlng);
    const cityAnchors = citySpecs.map((city) => city.latlng);
    const placeAnchors: Array<[number, number]> = [...capitalAnchors, ...cityAnchors];
    const nearAny = (ll: readonly [number, number], anchors: readonly [number, number][]) =>
      anchors.some(([lat, lng]) => Math.abs(lat - ll[0]) <= 0.16 && Math.abs(lng - ll[1]) <= 0.2);
    /** minZoom：该类别开始出现的缩放级别（与 applyGroupVisibility 的图层门槛一致）。 */
    function addLabel(
      group: L.LayerGroup,
      latlng: [number, number],
      text: string,
      fontSize: number,
      priority: number,
      leaderColor: string,
      makeIcon: (dx: number, dy: number) => L.DivIcon,
      minZoom = Number.NEGATIVE_INFINITY,
    ): L.Marker {
      const marker = L.marker(latlng, { icon: makeIcon(0, 0) });
      labelEntries.push({
        marker,
        latlng,
        text,
        fontSize,
        priority,
        leaderColor,
        makeIcon,
        group,
        minZoom,
        dx: Number.NaN,
        dy: Number.NaN,
      });
      return marker;
    }

    // ── 疆域：参考《中国历史地图集》的图面结构 ───────────────────────────────
    // 每国一整块实色面 + 粗色带外圈 + 细暗线；大国先画、小国后画。几何层面
    // 已保证互不重叠、不越过海岸线，这里只负责图面表达。
    const shapeArea = (ring: Array<[number, number]>): number => {
      let sum = 0;
      const cosLat = Math.cos(
        ((ring.reduce((total, p) => total + p[0], 0) / Math.max(1, ring.length)) * Math.PI) / 180,
      );
      for (let i = 1; i < ring.length; i += 1) {
        sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
      }
      return Math.abs((sum / 2) * cosLat);
    };
    const politySpecs = buildPolitySpecs(period, month)
      .slice()
      .sort(
        (a, b) =>
          b.polygons.reduce((sum, shape) => sum + shapeArea(shape.outer), 0) -
          a.polygons.reduce((sum, shape) => sum + shapeArea(shape.outer), 0),
      );
    const nextPolities = politySpecs.map((polity) => ({
      id: polity.id,
      color: polity.color,
      shapes: polity.polygons,
    }));
    /**
     * 同色区域差集：与「按政权 id 配对」不同，跨朝时政权 id 全变（北宋→南宋、
     * 辽→金），但疆域颜色常沿用，同色区域完全静止；只有真正易色 / 增减的地块
     * 才做旧色淡出 + 新色淡入的本体交叉渐变，不缩放、不闪跳。
     */
    const groupByColor = (entries: typeof nextPolities) => {
      const map = new Map<string, Polygon[]>();
      for (const entry of entries) {
        const list = map.get(entry.color) ?? [];
        for (const shape of entry.shapes) list.push(shapeToPolygon(shape));
        map.set(entry.color, list);
      }
      return map;
    };
    const prevByColor = groupByColor(previousPolities);
    const nextByColor = groupByColor(nextPolities);
    /** 每个政权当期「新增 / 易色」的地块，按经度错峰淡入；同色未变区域完全静止。 */
    const enteringByPolity = new Map<string, Array<{ shape: ShapeSpec; whole: boolean }>>();
    if (animate || switching) {
      for (const next of nextPolities) {
        const prevSame = prevByColor.get(next.color) ?? [];
        const pieces: Array<{ shape: ShapeSpec; whole: boolean }> = [];
        for (const shape of next.shapes) {
          const poly = shapeToPolygon(shape);
          const gained = subtractPolygons([poly], prevSame);
          const ratio = gained.length
            ? gained.reduce((sum, p) => sum + shapeArea(p[0]), 0) /
              Math.max(1e-6, shapeArea(poly[0]))
            : 0;
          if (ratio > 0.98) pieces.push({ shape, whole: true });
          else if (ratio > 0.002) {
            pieces.push(
              ...polygonsToShapes(gained).map((patch) => ({ shape: patch, whole: false })),
            );
          }
        }
        enteringByPolity.set(next.id, pieces);
      }
      // 上一帧中不再由同色政权覆盖的地块：按经度错峰淡出，与对应新色地块同步交接。
      for (const previous of previousPolities) {
        const nextSame = nextByColor.get(previous.color) ?? [];
        const lost = subtractPolygons(previous.shapes.map(shapeToPolygon), nextSame);
        for (const shape of polygonsToShapes(lost)) {
          fadeOut(previous.color, shape, timingFor(shape));
        }
      }
    }
    // 羁縻 / 藩属范围先铺在最底层：只描边不填充，实控疆域压在上面，不再叠出深色。
    // 互不相连的几片羁縻地各描一环，「藩属」标签只标在最大的一片上。
    for (const polity of politySpecs) {
      for (const looseRing of polity.looseRings) {
        const loose = L.polygon(looseRing, {
          color: VASSEL_COLOR,
          weight: 1.3,
          opacity: 0.55,
          fill: false,
          dashArray: "6 6",
          interactive: false,
          className: "tch-territory is-vassal",
        }).addTo(baseGroup);
        reveal(loose, 0.55, 0);
      }
      if (!polity.looseRing) continue;
      const vassalText = `藩属 · ${polity.name}`;
      addLabel(
        baseGroup,
        bboxCenterLatLng(polity.looseRing),
        vassalText,
        12,
        3,
        "rgba(181,140,255,.4)",
        (dx, dy) => polityLabelIcon(vassalText, VASSEL_COLOR, true, dx, dy),
      );
    }
    politySpecs.forEach((polity, polityRank) => {
      const late = lateFade > 0;
      // 同一政权只保留「核心」注记：各附加环/故地不再逐块重画同名文字，
      // 读图时一个政权一个核心标签，旧疆悬停可查。去重键按归属名归一
      // （「金旧疆」「金故地」同算「金」），避免同一块失地名不副实地标两次。
      const labelSeen = new Set<string>();
      const labelKey = (text: string): string => text.replace(/(旧疆|故地)$/, "");
      const labelOnce = (text: string): boolean => {
        const key = labelKey(text);
        if (labelSeen.has(key)) return false;
        labelSeen.add(key);
        return true;
      };
      labelSeen.add(labelKey(polity.name));
      const fillColor = late ? fadeTowardLate(polity.color, lateFade * 0.35) : polity.color;
      const bandColor = late
        ? fadeTowardLate(lightenHex(polity.color, 0.2), lateFade * 0.35)
        : lightenHex(polity.color, 0.2);
      const lineColor = darkenHex(fillColor, 0.42);
      const dim = late ? 1 - lateFade * 0.22 : 1;
      // 每块疆域按「同色差集」决定是否淡入：同色未变区域完全静止，
      // 新增 / 易色区域在终态几何上淡入，与旧色残影同步交接，不做任何缩放。
      const enteringPieces = enteringByPolity.get(polity.id) ?? [];
      const wholePieces = new Set(enteringPieces.filter((p) => p.whole).map((p) => p.shape));
      const patchPieces = enteringPieces.filter((p) => !p.whole).map((p) => p.shape);
      const hoverInfo: PolityHoverInfo = {
        polityId: polity.id,
        name: polity.name,
        color: fillColor,
        note: polity.note,
        kind: "own",
        absorbedNames: polity.absorbedNames,
      };
      for (const shape of polity.polygons) {
        // 渲染前对边界做样条加密：放大后长直段不再是几十像素的折线。
        const latlngs = refineShape(shape);
        // 外圈色带：主色提亮后加粗描一圈，像图集上疆域外围那道宽色带。
        const band = L.polygon(latlngs, {
          color: bandColor,
          weight: bandWeight(),
          opacity: 0.5 * dim,
          fill: false,
          interactive: false,
          className: "tch-territory-band",
        }).addTo(baseGroup);
        const polygon = L.polygon(latlngs, {
          color: lineColor,
          weight: lineWeight(),
          opacity: 0.95,
          fillColor,
          fillOpacity: 0.68 * dim,
          className: "tch-territory is-own",
        });
        polygon.bindTooltip(
          tooltipHtml(polity.name, clampText(polity.note, 48), "点击右侧查看完整说明"),
          { className: "tch-tip tch-tip-polity", sticky: true, direction: "bottom", opacity: 1 },
        );
        polygon.on("mouseover", () => callbacks.onPolityHover?.(hoverInfo));
        polygon.on("mouseout", () => callbacks.onPolityHover?.(null));
        baseGroup.addLayer(polygon);
        if (wholePieces.has(shape) && (animate || switching)) {
          const timing = timingFor(shape);
          reveal(polygon, 0.95, 0.68 * dim, timing);
          reveal(band, 0.5 * dim, 0, timing);
        }
      }
      // 局部扩张（同色政权新得一小块）：在既有疆域上叠一层提亮面淡入，
      // 不整块重绘，未变化国土保持静止。
      for (const shape of animate || switching ? patchPieces : []) {
        const color = lightenHex(polity.color, 0.18);
        const layer = L.polygon([shape.outer, ...shape.holes], {
          color: darkenHex(color, 0.2),
          weight: 1.6,
          opacity: 0,
          fillColor: color,
          fillOpacity: 0,
          interactive: false,
          className: "tch-territory is-gain",
        }).addTo(baseGroup);
        reveal(layer, 0.9, 0.42, timingFor(shape));
      }
      // 附加环：loss = 战争所失（虚线旧疆）；sea = 海域示意（只描边）。
      // 岛屿 / 战争所得已并入 polygons（gains 另叠高亮）；「故地」文字见 marks。
      for (const ring of polity.rings) {
        const text = ring.fromName
          ? ring.kind === "loss"
            ? `${ring.fromName}所据`
            : ring.fromName
          : polity.name;
        const color = ring.kind === "loss" ? "#8b949e" : "#4aa3ff";
        const extra = L.polygon(ring.ring, {
          color,
          weight: 1.2,
          opacity: 0.6,
          fillColor: color,
          fillOpacity: 0,
          dashArray: ring.kind === "sea" ? "4 5" : "3 5",
          className: `tch-territory is-${ring.kind}`,
        });
        extra.bindTooltip(
          tooltipHtml(
            text,
            ring.note ? clampText(ring.note, 48) : undefined,
            ring.kind === "sea"
              ? "海域示意 · 非实测边界"
              : `旧界 · ${ring.sinceYear ? formatYearMonth({ year: ring.sinceYear, month: 1 }) : ""}已失`,
          ),
          { className: "tch-tip", sticky: true, direction: "bottom", opacity: 1 },
        );
        if (ring.kind === "loss") {
          extra.on("mouseover", () =>
            callbacks.onPolityHover?.({
              polityId: polity.id,
              name: text,
              color,
              note: ring.note ?? polity.note,
              kind: ring.kind,
              fromName: ring.fromName,
              sinceYear: ring.sinceYear,
              absorbedNames: polity.absorbedNames,
            }),
          );
          extra.on("mouseout", () => callbacks.onPolityHover?.(null));
        }
        baseGroup.addLayer(extra);
        reveal(extra, 0.6, 0);
        // 同名旧疆/故地只标一次：多块旧疆不再满屏重复同一文字。
        if (!labelOnce(text)) continue;
        addLabel(
          baseGroup,
          bboxCenterLatLng(ring.ring),
          text,
          12,
          1,
          "rgba(255,255,255,.35)",
          (dx, dy) => polityLabelIcon(text, color, true, dx, dy),
        );
      }
      // 战争所得已并入 polygons：叠一层浅色高亮，让「这一仗打下来的地」读得出来。
      for (const shape of polity.gains) {
        L.polygon([shape.outer, ...shape.holes], {
          color: "#f3c46b",
          weight: 1,
          opacity: 0.5,
          fill: false,
          interactive: false,
          className: "tch-territory is-gain",
        }).addTo(baseGroup);
      }
      // 核心注记：一个政权只画一次（占掉同名文字），附加环/故地不再重画。
      // 面积前六的政权名优先级 0（缩小时也永远显示），更小的政权为 1——缩小时让位、
      // 放大后重新出现，避免多国并立期小图上一屏国名叠成一团。
      const labelText = polity.name;
      addLabel(
        baseGroup,
        polity.labelAt,
        labelText,
        14,
        polityRank < 6 ? 0 : 1,
        "rgba(255,255,255,.4)",
        (dx, dy) => polityLabelIcon(labelText, polity.color, false, dx, dy),
      );
      labelOnce(labelText);
      // 吞并 / 战争所得的「故地」文字标注：同名已有核心注记时不重画。
      for (const mark of polity.marks) {
        if (!labelOnce(mark.text)) continue;
        addLabel(baseGroup, mark.at, mark.text, 12, 1, "rgba(255,255,255,.35)", (dx, dy) =>
          polityLabelIcon(mark.text, polity.color, true, dx, dy),
        );
      }
    });
    previousPolities = nextPolities;

    // 起义军 / 割据势力地盘：默认朱色（起义）/紫色（割据）虚线环；势力自带
    // color 时按其色渲染（如元末 西吴·陈汉·东吴 分色，避免同期并立同色）。
    // 几何上已从各政权疆域中挖出（fillPolityGaps 保洞），地块以势力色铺实，
    // 读作「这块领土已被占领」，而不是叠在旧朝疆域上的一层薄纱。
    for (const zone of buildZoneSpecs(period, month)) {
      const color = zone.color;
      for (const shape of zone.polygons) {
        const polygon = L.polygon(refineShape(shape), {
          pane: "tchWarPane",
          color,
          weight: 1.8,
          opacity: 0.9,
          fillColor: color,
          fillOpacity: 0.5,
          dashArray: "5 4",
          interactive: false,
          className: "tch-territory is-uprising-zone",
        }).addTo(baseGroup);
        reveal(polygon, 0.9, 0.5, timingFor(shape));
      }
      // 只标注归属，不叠「割据 / ▲」等定性前缀；字号缩放至次级注记，避免压过政权的标签。
      const zoneText = zone.name;
      addLabel(
        baseGroup,
        bboxCenterLatLng(zone.ring),
        zoneText,
        10,
        2,
        "rgba(224,83,63,.35)",
        (dx, dy) => zoneLabelIcon(zoneText, color, dx, dy),
      );
    }

    // 海域名：只写字、不画面——海域保持卫星底图的本色，与图集一致。
    for (const sea of SEA_LABELS) {
      addLabel(baseGroup, sea.ll, sea.name, 12, 7, "rgba(74,163,255,.4)", (dx, dy) =>
        seaLabelIcon(sea.name, dx, dy),
      );
    }

    for (const core of buildCoreRegionSpecs(period)) {
      // 核心地区只留文字注记：手绘的示意环叠在已着色的疆域上会像一块块
      // 金色补丁，与政区边界混淆。
      const label = addLabel(
        baseGroup,
        core.latlng,
        core.name,
        12,
        2,
        "rgba(245,198,107,.45)",
        (dx, dy) => coreRegionIcon(core.name, dx, dy),
      );
      label.bindTooltip(tooltipHtml(core.name, clampText(core.note, 42), "核心地区"), {
        className: "tch-tip",
        direction: "bottom",
        opacity: 1,
      });
    }

    for (const capital of capitalSpecs) {
      const marker = addLabel(
        baseGroup,
        capital.latlng,
        capital.name,
        12,
        1,
        "rgba(255,243,220,.45)",
        (dx, dy) => capitalIcon(capital.color, capital.kind, capital.name, capital.changed, dx, dy),
      );
      const kindLabel = capital.kind === "main" ? "都城" : "陪都";
      marker.bindTooltip(
        tooltipHtml(
          `${capital.name} · ${capital.polityName}`,
          clampText(capital.note ?? "", 42),
          capital.changed ? `${kindLabel} · 原属${capital.originName}` : kindLabel,
        ),
        { className: "tch-tip", direction: "bottom", offset: [0, 8], opacity: 1 },
      );
      baseGroup.addLayer(marker);
    }

    // 当前疆域（含合围、海岸裁剪后的真实面）：边防 / 军镇点位若已不在本国
    // 境内（如唐后期安西、河西陷蕃后），随疆域收缩一并隐去，避免把敌境重镇
    // 仍标成自家军镇。
    const territoryHitPolys = politySpecs.flatMap((polity) =>
      polity.polygons.map((shape) => shapeToPolygon(shape)),
    );
    // 包围盒预筛：密点疆域面的点内判断不便宜，先按包围盒排除绝大多数无关点位。
    const territoryBoxes = territoryHitPolys.map((polygon) => ringBBox(polygon[0]));
    const nearTerritory = (ll: readonly [number, number]): boolean => {
      const [lat, lng] = ll;
      for (const [dLat, dLng] of [
        [0, 0],
        [0.28, 0],
        [-0.28, 0],
        [0, 0.32],
        [0, -0.32],
        [0.2, 0.24],
        [0.2, -0.24],
        [-0.2, 0.24],
        [-0.2, -0.24],
      ]) {
        const point: [number, number] = [lng + dLng, lat + dLat];
        for (let index = 0; index < territoryHitPolys.length; index += 1) {
          const box = territoryBoxes[index];
          if (point[0] < box.w || point[0] > box.e || point[1] < box.s || point[1] > box.n) {
            continue;
          }
          if (pointInPolygon(point, territoryHitPolys[index])) return true;
        }
      }
      return false;
    };
    const seenDefenseNames = new Set<string>();
    const defensePointAnchors: Array<[number, number]> = [];
    for (const defense of buildDefenseSpecs(period, month)) {
      if (defense.line) {
        drawDefenseLine(map, defenseGroup, defense, { weight: 2.2, opacity: 0.8 });
      } else if (defense.point) {
        // 城塞 / 都城类点位与都城、城市重合时不再重复标注（保留真实关隘、边镇）；
        // 名为「XX城」的城塞点只是城市注记的重复，统一交给城市 / 都城层。
        if (/城$/.test(defense.name) || /城塞|都城/.test(defense.kind)) continue;
        if (nearAny(defense.point, placeAnchors)) continue;
        if (!nearTerritory(defense.point)) continue;
        // 同名军镇 / 边镇在补遗里重复登记（如宁夏镇既是九边又列军镇）只留一枚。
        if (seenDefenseNames.has(defense.name)) continue;
        seenDefenseNames.add(defense.name);
        defensePointAnchors.push(defense.point);
        const marker = addLabel(
          defenseGroup,
          defense.point,
          defense.name,
          11,
          5,
          "rgba(255,179,71,.4)",
          (dx, dy) => defensePointIcon(defense.name, defense.kind, dx, dy),
          DEFENSE_ZOOM,
        );
        marker.bindTooltip(
          tooltipHtml(`${defense.name} · ${defense.kind}`, clampText(defense.note, 42)),
          { className: "tch-tip", direction: "bottom", offset: [0, 8], opacity: 1 },
        );
        defenseGroup.addLayer(marker);
      }
    }

    // 起义策源地：只标本月仍在进行中的起义，随时间轴出现与消失。
    for (const uprising of buildUprisingSpecs(period, month)) {
      const marker = addLabel(
        defenseGroup,
        uprising.ll,
        uprising.name,
        11,
        6,
        "rgba(224,83,63,.45)",
        (dx, dy) => uprisingIcon(uprising.name, dx, dy),
        DEFENSE_ZOOM,
      );
      marker.bindTooltip(
        tooltipHtml(`${uprising.name} · 起义 / 叛乱`, clampText(uprising.brief, 48)),
        { className: "tch-tip", direction: "bottom", offset: [0, 8], opacity: 1 },
      );
    }

    // 城市注记随缩放渐显：渲染时全部登记，放大到 CITY_ZOOM 后才参与排版与显示
    // （layoutLabels 按 minZoom 过滤），概览尺度下不占州府 / 军镇 / 都城的位置。
    for (const city of citySpecs) {
      if (nearAny(city.latlng, capitalAnchors)) continue;
      const marker = addLabel(
        cityGroup,
        city.latlng,
        city.name,
        11,
        3,
        "rgba(122,184,255,.4)",
        (dx, dy) => cityIcon(city.name, city.color, city.changed, dx, dy),
        CITY_ZOOM,
      );
      marker.bindTooltip(
        tooltipHtml(
          `${city.name} · ${city.polityName}`,
          clampText(city.note ?? "", 42),
          city.changed ? `原属${city.originName}` : undefined,
        ),
        { className: "tch-tip", direction: "bottom", offset: [0, 8], opacity: 1 },
      );
      cityGroup.addLayer(marker);
    }

    // 州府大致辖区（示意环），先画在点位下方，随区划图层统一显隐。
    for (const region of buildDivisionRegions(period, month)) {
      L.polygon(region.ring, {
        pane: "tchDivisionPane",
        renderer: divisionRenderer,
        color: "#ffd27a",
        weight: 1.4,
        opacity: 0.6,
        fillColor: "#ffd27a",
        fillOpacity: 0.12,
        dashArray: "4 4",
        interactive: false,
        className: "tch-division-region",
      }).addTo(divisionRegionGroup);
    }

    // 州府点位统一交给屏幕空间去重叠；放大后阈值不变，但候选位按像素计算，
    // 缩放结束会重新布局（见 zoomend），不会出现「放大的字仍叠在一起」。
    for (const division of divisionSpecs) {
      // 省 / 路治所与都城、城市或军镇同城时不重复挂两块牌子。
      if (nearAny(division.latlng, placeAnchors)) continue;
      if (nearAny(division.latlng, defensePointAnchors)) continue;
      if (seenDefenseNames.has(division.name)) continue;
      const marker = addLabel(
        divisionGroup,
        division.latlng,
        division.name,
        11,
        4,
        "rgba(255,210,122,.45)",
        (dx, dy) => divisionIcon(division.name, division.kind, dx, dy),
        DIVISION_ZOOM,
      );
      marker.bindTooltip(
        tooltipHtml(
          `${division.name} · ${division.kind}`,
          clampText(division.note, 42),
          division.modern ? `今地参考：${division.modern}` : undefined,
        ),
        { className: "tch-tip", direction: "bottom", offset: [0, 8], opacity: 1 },
      );
      divisionGroup.addLayer(marker);
    }

    // 所有类别标签按当前缩放与视口统一分配屏幕位置与引线（缩放 / 平移后会重排）。
    layoutLabels();
    applyGroupVisibility();
    if (leaving.length > 0 && (animate || switching)) startGhostFade(leaving);
    if (entering.length > 0 && (animate || switching)) startEnterTransition(entering);
  }

  /**
   * 切期取景（按月推进不会调用）：新朝疆域包围盒大半落在当前视口内时保持
   * 镜头不动——疆域本体的渐隐渐显已完成「一国替换一国」，重取景只会造成
   * 北宋→南宋这类 bbox 突变的镜头猛跳；只有跨区域跳转（目标大半在视口外）
   * 才做更长更缓的平滑飞行，丝滑过渡到新朝。
   */
  function framePeriod(
    period: ChroniclePeriod,
    month: number,
    options: { animate: boolean; force: boolean },
  ): void {
    const fitOptions = periodFitOptions(map);
    const bounds = getPeriodBounds(period, month);
    const covered = viewportCoverage(map, bounds) >= PERIOD_REFIT_COVER;
    if (options.animate && !prefersReducedMotion()) {
      if (covered) return;
      safeFlyToBounds(map, bounds, {
        ...fitOptions,
        animate: true,
        duration: 1.8,
        easeLinearity: 0.12,
      });
      return;
    }
    // 首帧无条件取景；拖动中只在跨区域时瞬时对准（同一片视口里疆域本体已换好）。
    if (!options.force && covered) return;
    safeFitBounds(map, bounds, { ...fitOptions, animate: false });
  }

  map.on("zoomend", () => {
    applyGroupVisibility();
    // renderWarState 会重算箭头屏幕宽度并触发标签重排（含缩放后的像素框）。
    renderWarState(currentActiveWar, currentPastWars, currentMonth);
    restyleTerritoryStrokes();
  });
  // 缩放 / 平移结束后按当前视口重排全部标签：城市 / 州府 / 边防随缩放逐级出现或让位，
  // 引线指向挪位后的标签，不再停留在上一次缩放级别的位置。
  map.on("moveend", scheduleLayout);

  // 视口变化（右栏随窗口收窄、进入移动端布局）后重新取景：画布尺寸变化超过
  // 12% 才重取景，既能保持「疆域尽量填满画布」，又不会打断用户手动平移。
  let lastSize = map.getSize();
  const refitObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          const next = map.getSize();
          if (!next.x || !next.y) return;
          const changed =
            Math.abs(next.x - lastSize.x) / Math.max(1, lastSize.x) > 0.12 ||
            Math.abs(next.y - lastSize.y) / Math.max(1, lastSize.y) > 0.12;
          lastSize = next;
          map.invalidateSize({ animate: false, pan: false });
          if (changed && currentPeriod) {
            safeFitBounds(map, getPeriodBounds(currentPeriod, currentMonth), {
              ...periodFitOptions(map),
              animate: false,
            });
          }
        })
      : null;
  refitObserver?.observe(container);

  callbacks.onReady?.();

  return {
    setPeriod(period, month, animate) {
      const periodSwitch = currentPeriod !== null && currentPeriod.id !== period.id;
      currentPeriod = period;
      currentMonth = month;
      renderPeriod(period, month, animate, { periodSwitch });
    },
    framePeriod,
    setWarState(activeWar, pastWars, month) {
      renderWarState(activeWar, pastWars, month);
    },
    setLayerVisible(key, visible) {
      layerVisible[key] = visible;
      applyGroupVisibility();
    },
    setModernLabels(visible) {
      if (visible) {
        modernLabels.addTo(map);
      } else {
        map.removeLayer(modernLabels);
      }
    },
    flyToWar(war) {
      const spec = buildWarSpec(war, { pxPerDegree: pxPerDegree(map) });
      const fitOptions = periodFitOptions(map);
      safeFlyToBounds(map, spec.bounds, {
        ...fitOptions,
        paddingBottomRight: [
          (fitOptions.paddingBottomRight as [number, number])[0],
          (fitOptions.paddingBottomRight as [number, number])[1] + 96,
        ],
        maxZoom: 8,
        animate: true,
        duration: 0.8,
      });
    },
    fitWarArea(war) {
      const spec = buildWarSpec(war, { pxPerDegree: pxPerDegree(map) });
      safeFlyToBounds(map, spec.bounds, {
        ...periodFitOptions(map),
        maxZoom: 6.8,
        animate: true,
        duration: 0.8,
      });
    },
    resetView() {
      if (currentPeriod) {
        safeFlyToBounds(map, getPeriodBounds(currentPeriod, currentMonth), {
          ...periodFitOptions(map),
          maxZoom: 7.2,
          animate: true,
          duration: 0.7,
        });
      }
    },
    destroy() {
      frontAnim?.stop();
      if (layoutFrame) window.cancelAnimationFrame(layoutFrame);
      finishGhostFade();
      finishEnterTransition();
      refitObserver?.disconnect();
      map.off("zoomend");
      map.remove();
    },
  };
}

export interface BattleInsetScene {
  /** 切换当前战役：按战役要素包围盒放大重绘。 */
  setWar(war: WarEvent | null): void;
  /**
   * 同步当前月份上下文：小地图也画疆域范围、攻陷战场、防御与起义军地盘。
   * signature 为主图同一份控制签名：月份推进但归属没变时不重建图层（播放 / 拖动时
   * 小地图不再逐月清空重画全部疆域面）。
   */
  setContext(period: ChroniclePeriod, month: number, signature?: string): void;
  /** 无战役时改为展示当前朝代国都区域，不留黑块。 */
  setFallback(capital: { name: string; latlng: [number, number] } | null): void;
  destroy(): void;
}

/**
 * 战役局部放大图：独立的第二张 Leaflet 小地图，与主图共享瓦片源但取景收紧，
 * 让行军方向、战场与包围圈在小窗内清晰可辨，不打断主图浏览视角。
 */
export function createBattleInset(container: HTMLElement): BattleInsetScene {
  const map = L.map(container, {
    center: MAP_VIEW.center,
    zoom: 6,
    minZoom: 3,
    maxZoom: 12,
    zoomControl: false,
    attributionControl: false,
    preferCanvas: true,
    zoomSnap: 0.25,
  });
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 18, attribution: ESRI_ATTRIBUTION },
  ).addTo(map);
  // 疆域 / 攻陷 / 防御 / 起义军地盘单独一层，军事箭头层在其上。
  const contextGroup = L.layerGroup().addTo(map);
  // 上一场战役的残影层：切新战役时旧内容降透明度保留在背景，战场之间
  // 有连续的「前情」，也不再闪出现清空后的空白帧。
  const previousWarGroup = L.layerGroup().addTo(map);
  const group = L.layerGroup().addTo(map);
  const leaderGroup = L.layerGroup().addTo(map);
  // 战场 / 箭头尖等「战争 icon」放在默认 markerPane 之上，保证小地图里也压在
  // 疆域、防御等上下文层之上，不被盖住。
  map.createPane("tchInsetWarTopPane");
  const insetWarTopPane = map.getPane("tchInsetWarTopPane");
  if (insetWarTopPane) insetWarTopPane.style.zIndex = "650";
  // hover tooltip 层级最高：提到 tooltipPane(700)。
  const insetTooltipPane = map.getPane("tooltipPane");
  if (insetTooltipPane) insetTooltipPane.style.zIndex = "700";
  let currentWar: WarEvent | null = null;
  let currentPeriod: ChroniclePeriod | null = null;
  let currentMonth = 0;
  let currentSignature: string | null = null;
  let fallbackCapital: { name: string; latlng: [number, number] } | null = null;
  let insetFront: { stop: () => void } | null = null;
  // 小窗曾随战役出现/消失，Leaflet 在未测量尺寸的容器里会渲染空白；
  // 定时 + 切换后重测确保内嵌 iframe 不触发 ResizeObserver 时也能正常出图。
  const resizeTimer = window.setInterval(() => map.invalidateSize({ pan: false }), 600);

  interface PendingInsetLabel {
    id: string;
    marker: L.Marker;
    owner: L.LayerGroup;
    latlng: [number, number];
    text: string;
    fontSize: number;
    priority: number;
    leaderColor: string;
    makeIcon: (dx: number, dy: number) => L.DivIcon;
    /** 文字框相对锚点的固定偏移（战场名默认在双刀图标右侧 8px）。 */
    anchorDx: number;
    anchorDy: number;
  }
  const contextLabels: PendingInsetLabel[] = [];
  const groupLabels: PendingInsetLabel[] = [];
  let labelSeq = 0;

  function addInsetLabel(
    owner: L.LayerGroup,
    registry: PendingInsetLabel[],
    latlng: [number, number],
    text: string,
    fontSize: number,
    priority: number,
    leaderColor: string,
    makeIcon: (dx: number, dy: number) => L.DivIcon,
    anchorDx = 0,
    anchorDy = 0,
  ): L.Marker {
    labelSeq += 1;
    const marker = L.marker(latlng, { icon: makeIcon(0, 0), interactive: false }).addTo(owner);
    registry.push({
      id: `inset-label-${labelSeq}`,
      marker,
      owner,
      latlng,
      text,
      fontSize,
      priority,
      leaderColor,
      makeIcon,
      anchorDx,
      anchorDy,
    });
    return marker;
  }

  /** 上下文层与战役/国都层统一在屏幕空间避让；引线回到各自锚点。 */
  function finishInsetLabels(): void {
    leaderGroup.clearLayers();
    const pending = [...contextLabels, ...groupLabels];
    if (pending.length === 0) return;
    const size = map.getSize();
    const obstacles: LabelObstacle[] = [];
    if (currentWar) {
      const spec = buildWarSpec(currentWar, {});
      for (const point of [
        ...spec.battles.map((battle) => battle.latlng),
        ...spec.arrows.map((arrow) => arrow.tipAt),
      ]) {
        const p = map.latLngToContainerPoint(point);
        obstacles.push({ x: p.x, y: p.y, width: 18, height: 18 });
      }
    }
    const items: LabelItem[] = pending.map((entry) => {
      const p = map.latLngToContainerPoint(entry.latlng);
      return {
        id: entry.id,
        x: p.x + entry.anchorDx,
        y: p.y + entry.anchorDy,
        width: estimateLabelWidth(entry.text, entry.fontSize),
        height: entry.fontSize + 8,
        priority: entry.priority,
      };
    });
    const placements = new Map(
      placeMapLabels(items, size.x, size.y, obstacles).map((placement) => [
        placement.id,
        placement,
      ]),
    );
    for (const entry of pending) {
      const placement = placements.get(entry.id);
      if (!placement?.visible) {
        entry.marker.remove();
        continue;
      }
      // 曾被避让算法隐藏的标注在下一帧重新归位时仍需挂回图层。
      entry.marker.addTo(entry.owner);
      entry.marker.setIcon(entry.makeIcon(placement.dx, placement.dy));
      if (placement.dx === 0 && placement.dy === 0) continue;
      const anchor = map.latLngToContainerPoint(entry.latlng);
      const target = map.containerPointToLatLng([
        anchor.x + entry.anchorDx + placement.dx,
        anchor.y + entry.anchorDy + placement.dy,
      ]);
      // 0 尺寸 / 无 view 瞬态下 containerPointToLatLng 会算出 NaN，跳过引线防抛错。
      if (!Number.isFinite(target.lat) || !Number.isFinite(target.lng)) continue;
      L.polyline([entry.latlng, [target.lat, target.lng]], {
        color: entry.leaderColor,
        weight: 1.3,
        opacity: 0.85,
        dashArray: "3 2",
        interactive: false,
      }).addTo(leaderGroup);
    }
  }
  map.on("moveend", finishInsetLabels);
  map.on("resize", finishInsetLabels);

  /** 小地图的「战场周边态势」：当前疆域、城池攻陷、防御设施与起义军地盘。 */
  function renderContext(): void {
    contextGroup.clearLayers();
    contextLabels.length = 0;
    if (!currentPeriod) {
      finishInsetLabels();
      return;
    }
    // 与主图同一口径：一政权一整块、互不重叠、不越过海岸线；小地图只淡化填充。
    for (const polity of buildPolitySpecs(currentPeriod, currentMonth)) {
      for (const shape of polity.polygons) {
        L.polygon([shape.outer, ...shape.holes], {
          color: polity.color,
          weight: 1.2,
          opacity: 0.85,
          fillColor: polity.color,
          fillOpacity: 0.16,
          interactive: false,
        }).addTo(contextGroup);
      }
      for (const ring of polity.rings) {
        const color = ring.kind === "loss" ? "#8b949e" : "#4aa3ff";
        L.polygon(ring.ring, {
          color,
          weight: 1,
          opacity: 0.5,
          fillColor: color,
          fillOpacity: 0,
          dashArray: "3 4",
          interactive: false,
        }).addTo(contextGroup);
      }
      // 战争所的高亮：小地图同样叠一层，与主图口径一致。
      for (const shape of polity.gains) {
        L.polygon([shape.outer, ...shape.holes], {
          color: "#f3c46b",
          weight: 1,
          opacity: 0.45,
          fill: false,
          interactive: false,
          className: "tch-territory is-gain",
        }).addTo(contextGroup);
      }
    }
    for (const zone of buildZoneSpecs(currentPeriod, currentMonth)) {
      const color = zone.color;
      for (const shape of zone.polygons) {
        L.polygon([shape.outer, ...shape.holes], {
          color,
          weight: 1.2,
          opacity: 0.9,
          fillColor: color,
          fillOpacity: 0.45,
          dashArray: "4 4",
          interactive: false,
        }).addTo(contextGroup);
      }
    }
    for (const capital of buildCapitalSpecs(currentPeriod, currentMonth)) {
      // 国都回退视图已经用金色圆圈 +「国都 · X」标出同一地点，
      // 再叠一枚都城标记会让两串字互相覆盖；战役视图不受此限制。
      if (!currentWar && fallbackCapital && sameLatLng(capital.latlng, fallbackCapital.latlng)) {
        continue;
      }
      addInsetLabel(
        contextGroup,
        contextLabels,
        capital.latlng,
        capital.name,
        12,
        1,
        "rgba(255,243,220,.45)",
        (dx, dy) => capitalIcon(capital.color, capital.kind, capital.name, capital.changed, dx, dy),
      );
    }
    for (const defense of buildDefenseSpecs(currentPeriod, currentMonth)) {
      if (defense.line) {
        drawDefenseLine(map, contextGroup, defense, {
          weight: 1.4,
          opacity: 0.65,
          dashed: true,
          interactive: false,
        });
      } else if (defense.point) {
        addInsetLabel(
          contextGroup,
          contextLabels,
          defense.point,
          `${defense.name} ${defense.kind}`,
          11,
          5,
          "rgba(255,179,71,.4)",
          (dx, dy) => defensePointIcon(defense.name, defense.kind, dx, dy),
        );
      }
    }
    finishInsetLabels();
  }

  function renderFallback(): void {
    group.clearLayers();
    groupLabels.length = 0;
    if (!fallbackCapital) {
      finishInsetLabels();
      return;
    }
    const { latlng, name } = fallbackCapital;
    if (!isFiniteLatLng(latlng)) {
      finishInsetLabels();
      return;
    }
    L.circle(latlng, {
      radius: 70000,
      color: "#f3c46b",
      weight: 1.5,
      opacity: 0.8,
      fillColor: "#f3c46b",
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(group);
    const fallbackText = `国都 · ${name}`;
    addInsetLabel(
      group,
      groupLabels,
      latlng,
      fallbackText,
      12,
      0,
      "rgba(245,198,107,.45)",
      (dx, dy) => capitalIcon("#f3c46b", "main", fallbackText, false, dx, dy),
    );
    finishInsetLabels();
    map.invalidateSize({ animate: false, pan: false });
    safeFlyToBounds(
      map,
      [
        [latlng[0] - 1.2, latlng[1] - 1.5],
        [latlng[0] + 1.2, latlng[1] + 1.5],
      ],
      {
        padding: [12, 12],
        maxZoom: INSET_FIT_MAX_ZOOM,
        duration: prefersReducedMotion() ? 0 : 0.9,
      },
    );
  }

  /** 当前战役图层整体降为残影：上一次战役的内容保留在小地图背景里。 */
  function archiveWarToGhost(): void {
    insetFront?.stop();
    insetFront = null;
    previousWarGroup.clearLayers();
    for (const layer of group.getLayers()) {
      group.removeLayer(layer);
      previousWarGroup.addLayer(layer);
      const options = (layer as L.Polygon).options as L.PolylineOptions | undefined;
      if (typeof (layer as L.Polygon).setStyle === "function" && options) {
        (layer as L.Polygon).setStyle({
          opacity: (options.opacity ?? 0.8) * 0.28,
          fillOpacity: (options.fillOpacity ?? 0) * 0.28,
        });
      } else if (typeof (layer as L.Marker).setOpacity === "function") {
        (layer as L.Marker).setOpacity(0.28);
      }
    }
    // 残影不带标签：引线与战役名留給新战役，避免两套标注互相打架。
    leaderGroup.clearLayers();
    groupLabels.length = 0;
  }

  function setWar(war: WarEvent | null): void {
    if (war?.id === currentWar?.id) return;
    // 国都去重只在「有无战役」切换时变化；战役→战役不重排态势层。
    const warPresenceChanged = (currentWar == null) !== (war == null);
    currentWar = war;
    archiveWarToGhost();
    group.clearLayers();
    if (warPresenceChanged) {
      // 战役上线/结束都会改变国都点是否重复显示，上下文标注需要重排。
      renderContext();
    }
    if (!war) {
      renderFallback();
      return;
    }
    const spec = buildWarSpec(war, {});
    for (const arrow of spec.arrows) {
      const color = SIDE_COLORS[arrow.side];
      if (arrow.ring?.every((p) => isFiniteLatLng(p))) {
        L.polygon(arrow.ring, {
          color,
          weight: 1.5,
          opacity: 0.95,
          fillColor: color,
          fillOpacity: 0.85,
          className: `tch-arrow is-side${arrow.side}`,
        }).addTo(group);
      }
      if (arrow.path.every((p) => isFiniteLatLng(p))) {
        L.polyline(arrow.path, {
          color,
          weight: 1.4,
          opacity: 0.7,
          dashArray: "5 6",
          className: `tch-arrow-guide is-side${arrow.side}`,
          interactive: false,
        }).addTo(group);
      }
      if (isFiniteLatLng(arrow.tipAt)) {
        L.marker(arrow.tipAt, {
          icon: arrowTipIcon(arrow.side, arrow.tipAngleDeg, arrow.priority),
          interactive: false,
          pane: "tchInsetWarTopPane",
        }).addTo(group);
      }
      // 出发地小点：让小地图上能看到双方各自的进攻起点。
      if (arrow.path.length && isFiniteLatLng(arrow.path[0])) {
        L.circleMarker(arrow.path[0], {
          radius: 3,
          color,
          weight: 1,
          fillColor: color,
          fillOpacity: 0.9,
          interactive: false,
        }).addTo(group);
      }
    }
    for (const encircle of spec.encircles) {
      if (!encircle.latlngs.every((p) => isFiniteLatLng(p))) continue;
      L.polygon(encircle.latlngs, {
        color: SIDE_COLORS[1],
        weight: 1.4,
        fill: false,
        dashArray: "5 5",
        opacity: 0.9,
      }).addTo(group);
    }
    for (const battle of spec.battles) {
      if (!isFiniteLatLng(battle.latlng)) continue;
      // 攻陷战场：脉冲标记 + 文字，便于在小地图里看清「打下来的是哪座城」。
      // 战场 icon 放最顶层 pane 并挂 tooltip，支持 hover 查看战况。
      const battleMarker = L.marker(battle.latlng, {
        icon: battleIcon(battle.side, true),
        pane: "tchInsetWarTopPane",
      }).addTo(group);
      battleMarker.bindTooltip(tooltipHtml(battle.name, battle.note, "战场"), {
        className: "tch-tip",
        direction: "bottom",
        offset: [0, 8],
        opacity: 1,
      });
      addInsetLabel(
        group,
        groupLabels,
        battle.latlng,
        `⚔ ${battle.name}`,
        10,
        2,
        "rgba(255,230,160,.5)",
        (dx, dy) => insetBattleNameIcon(battle.name, dx, dy),
        8,
      );
    }
    finishInsetLabels();
    const primary = spec.arrows.find((arrow) => arrow.kind === "advance" && arrow.priority === 1);
    if (primary)
      insetFront = startFrontAnimation(group, primary.path, "#f3c46b", "tchInsetWarTopPane");
    const bounds: L.LatLngBoundsExpression =
      spec.bounds[0][0] === spec.bounds[1][0] && spec.bounds[0][1] === spec.bounds[1][1]
        ? [
            [war.center[1] - 0.8, war.center[0] - 0.8],
            [war.center[1] + 0.8, war.center[0] + 0.8],
          ]
        : spec.bounds;
    map.invalidateSize({ animate: false, pan: false });
    safeFlyToBounds(map, bounds, {
      padding: [12, 12],
      maxZoom: INSET_FIT_MAX_ZOOM,
      duration: prefersReducedMotion() ? 0 : 1.1,
    });
    // 容器从隐藏变可见时尺寸会变，重测后再飞一次保证取景准确。
    window.setTimeout(() => {
      if (currentWar?.id !== war.id) return;
      map.invalidateSize({ animate: false, pan: false });
      safeFlyToBounds(map, bounds, {
        padding: [12, 12],
        maxZoom: INSET_FIT_MAX_ZOOM,
        duration: prefersReducedMotion() ? 0 : 0.9,
      });
    }, 160);
  }

  return {
    setWar,
    setContext(period, month, signature) {
      if (currentPeriod?.id === period.id && currentMonth === month) return;
      // 同一控制状态下月份推进不重画：归属、起义地块、城池归属都没变。
      if (signature != null && currentPeriod?.id === period.id && currentSignature === signature) {
        currentMonth = month;
        return;
      }
      currentPeriod = period;
      currentMonth = month;
      currentSignature = signature ?? null;
      renderContext();
    },
    setFallback(capital) {
      if (
        fallbackCapital?.name === capital?.name &&
        fallbackCapital?.latlng[0] === capital?.latlng[0] &&
        fallbackCapital?.latlng[1] === capital?.latlng[1]
      ) {
        return;
      }
      fallbackCapital = capital;
      if (!currentWar) {
        // 国都换了，原先被抑制的都城标注要恢复，新位置上的重复标注要撤掉。
        renderContext();
        renderFallback();
      }
    },
    destroy() {
      insetFront?.stop();
      window.clearInterval(resizeTimer);
      map.off("moveend", finishInsetLabels);
      map.off("resize", finishInsetLabels);
      map.remove();
    },
  };
}

/** 环的包围盒中心（Leaflet [lat, lng]）。 */
function bboxCenterLatLng(ring: Array<[number, number]>): [number, number] {
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  for (const [lat, lng] of ring) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  }
  return [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
}
