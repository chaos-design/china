import L from "leaflet";
import type { BanChaoStop } from "./ban-chao-journey-data";
import type { TerritoryScene } from "./leaflet-scene";
import { RARE_PINYIN } from "./rare-pinyin";

/**
 * 班超西域之旅的地图图层：挂在疆域编年同一套场景（`createTerritoryScene`）
 * 之上，用独立 pane（zIndex 620：压过都城/地名标签 600，让位于战争层 640）。
 *
 * 呈现口径（同孙子兵法沙盘「累计呈现」）：
 * - 停靠点：前序小暗点、当前朱色大点带脉冲（唯一带常显标签的停靠点）、后序空心小点；
 *   全部停靠点可 hover，tch-tip 气泡展示「站名 + 现今对应位置 + 一句话摘要」；
 * - 路线段：前序灰细虚线留痕、当前段朱红加粗、「出图」尾段（大秦）橙虚线出西缘；
 * - 取景策略：不做逐站缩放（路线放大丢语境）——首帧与「复位取景」都是
 *   fitAll（全部停靠点 + 出图尾端框进取景），保证整条路线尽量在可视区内；
 * - 前进一站时一个行军点沿当前路段滑过去（tchj-traveler，reduced-motion 跳过）；
 * - 停靠点 hover 气泡为 sticky（锚光标）：贴容器边缘时也不会被裁出可视区。
 *
 * 本文件为命令式 Leaflet 代码（jsdom 无瓦片环境），列入 coverage 排除，
 * 页面侧测试按 territory-chronicle-page 的 vi.mock 模式 mock 本模块。
 */

export const JOURNEY_PANE = "tchJourneyPane";
export const JOURNEY_PANE_Z = "620";

export interface JourneyLayers {
  /** 渲染「前序停靠点 + 累计路线至 index」：前序暗细、当前亮粗、后序空心。 */
  renderUpTo(index: number): void;
  /** 行军点沿 fromIndex → toIndex 的路段滑过去（rAF 线性插值，easeOutCubic 收尾）。
   *  prefers-reduced-motion 时直接跳过。重复调用先撤旧点再起。 */
  travel(fromIndex: number, toIndex: number, durationMs?: number): void;
  /** 全旅程（全部停靠点 + 出图尾端）框进取景——首帧与「复位取景」共用。 */
  fitAll(): void;
  /** 撤下全部旅程图层（页面卸载 / 复位时调用；pane 保留）。 */
  clear(): void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 生僻字字后补拼音（divIcon 是字符串 html，这里做字符串版 RareName）。
 *  与 rare-pinyin.tsx 的 RareName 同口径：同字去重、不重复原字。 */
function withPinyinHtml(text: string): string {
  const seen = new Set<string>();
  let html = "";
  for (const char of text) {
    const py = RARE_PINYIN[char];
    if (py && !seen.has(char)) {
      seen.add(char);
      html += `${escapeHtml(char)}<i class="tchj-py">${py}</i>`;
    } else {
      html += escapeHtml(char);
    }
  }
  return html;
}

type StopRole = "past" | "current" | "future";

/** 停靠点 divIcon：沿用场景 tch-label-anchor 锚点（12×12 居中盒），
 *  内层 .tchj-stop 以 CSS 定位到点（left/top 50% + translate 居中）。
 *  只有当前停靠点带常显标签——其余停靠点的名字交给 hover 气泡与右侧列表。 */
function stopIcon(index: number, stop: BanChaoStop, role: StopRole): L.DivIcon {
  const label =
    role === "current"
      ? `<span class="tchj-stop-label">${withPinyinHtml(stop.place)} · ${stop.year}</span>`
      : "";
  return L.divIcon({
    className: "tch-label-anchor",
    html: `<div class="tchj-stop is-${role}"><span class="tchj-stop-disc">${index + 1}</span>${label}</div>`,
  });
}

/** 停靠点 hover 回调：index 为停靠点下标，移出传 null（页面渲染固定 hover 卡）。 */
export type JourneyHoverCallback = (index: number | null) => void;

export function createJourneyLayers(
  scene: TerritoryScene,
  stops: readonly BanChaoStop[],
  onHover?: JourneyHoverCallback,
): JourneyLayers {
  const map = scene.map;
  const pane = map.createPane(JOURNEY_PANE);
  pane.style.zIndex = JOURNEY_PANE_Z;

  /** 旅程图层组：不进场景 per-period 重建（baseGroup.clearLayers 只清它自己的层）。 */
  const group = L.layerGroup().addTo(map);

  const latLng = (ll: [number, number]): L.LatLngExpression => [ll[1], ll[0]];

  function clear(): void {
    stopTravel();
    group.clearLayers();
  }

  /** 行军点：当前停靠点前进时，一个小圆点沿路段滑过去（「跟着动画走」的移动效果）。 */
  let traveler: L.Marker | null = null;
  let travelRaf = 0;

  function stopTravel(): void {
    if (travelRaf) cancelAnimationFrame(travelRaf);
    travelRaf = 0;
    if (traveler) {
      group.removeLayer(traveler);
      traveler = null;
    }
  }

  function travel(fromIndex: number, toIndex: number, durationMs = 1200): void {
    const from = stops[fromIndex];
    const to = stops[toIndex];
    stopTravel();
    if (!from || !to || fromIndex === toIndex) return;
    if (
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    traveler = L.marker(latLng(from.ll), {
      pane: JOURNEY_PANE,
      interactive: false,
      icon: L.divIcon({
        className: "tch-label-anchor",
        html: '<div class="tchj-traveler"></div>',
      }),
    });
    group.addLayer(traveler);
    const t0 = performance.now();
    const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
    function step(now: number): void {
      const t = Math.min(1, (now - t0) / durationMs);
      const k = easeOutCubic(t);
      const marker = traveler;
      if (!marker) return;
      marker.setLatLng([
        from.ll[1] + (to.ll[1] - from.ll[1]) * k,
        from.ll[0] + (to.ll[0] - from.ll[0]) * k,
      ]);
      if (t < 1) {
        travelRaf = requestAnimationFrame(step);
      } else {
        stopTravel();
      }
    }
    travelRaf = requestAnimationFrame(step);
  }

  /** 三色路段：已完成=赭实线 / 当前段=朱红加粗 / 未完成=蓝细虚线。 */
  type SegRole = "past" | "current" | "future";
  const SEG_STYLE: Record<
    SegRole,
    { color: string; weight: number; opacity: number; dash?: string }
  > = {
    past: { color: "#f39c12", weight: 3, opacity: 0.85 },
    current: { color: "#ff5c47", weight: 4.5, opacity: 0.95 },
    future: { color: "#58a6ff", weight: 2, opacity: 0.5, dash: "5 8" },
  };

  function drawSegment(from: [number, number], to: [number, number], role: SegRole): void {
    const st = SEG_STYLE[role];
    const line = L.polyline([latLng(from), latLng(to)], {
      pane: JOURNEY_PANE,
      color: st.color,
      weight: st.weight,
      opacity: st.opacity,
      dashArray: st.dash,
      interactive: false,
    });
    group.addLayer(line);
  }

  /** 出图尾端（如「大秦」在地图西缘之外）：自停靠点向图外画线 + 尾标，随所在路段同色。 */
  function drawOffMapTail(stop: BanChaoStop, role: SegRole): void {
    if (!stop.offMap) return;
    const st = SEG_STYLE[role];
    const tail = L.polyline([latLng(stop.ll), latLng(stop.offMap.to)], {
      pane: JOURNEY_PANE,
      color: st.color,
      weight: role === "current" ? 3 : 2,
      opacity: role === "future" ? st.opacity : 0.9,
      dashArray: role === "current" ? undefined : "4 6",
      interactive: false,
    });
    group.addLayer(tail);
    const marker = L.marker(latLng(stop.offMap.to), {
      pane: JOURNEY_PANE,
      interactive: false,
      icon: L.divIcon({
        className: "tch-label-anchor",
        html: `<span class="tchj-offmap${role === "current" ? "" : " is-dim"}">${withPinyinHtml(
          stop.offMap.label,
        )}</span>`,
      }),
    });
    group.addLayer(marker);
  }

  function drawStops(activeIndex: number): void {
    stops.forEach((stop, i) => {
      const role: StopRole = i === activeIndex ? "current" : i < activeIndex ? "past" : "future";
      const marker = L.marker(latLng(stop.ll), {
        pane: JOURNEY_PANE,
        icon: stopIcon(i, stop, role),
        interactive: true,
      });
      // hover 交固定卡（onHover）：浮层气泡层级/遮挡不可控，不再用 bindTooltip。
      marker.on("mouseover", () => onHover?.(i));
      marker.on("mouseout", () => onHover?.(null));
      group.addLayer(marker);
    });
  }

  /** 全路线常显（三色按 index 分段），停靠点按角色着色；仅随 index 重着色，不增删几何。 */
  function renderUpTo(index: number): void {
    clear();
    for (let i = 0; i < stops.length - 1; i += 1) {
      const role: SegRole = i === index - 1 ? "current" : i < index ? "past" : "future";
      drawSegment(stops[i].ll, stops[i + 1].ll, role);
      if (stops[i + 1].offMap) drawOffMapTail(stops[i + 1], role);
    }
    drawStops(index);
  }

  function fitAll(): void {
    const points: L.LatLngExpression[] = stops.map((s) => latLng(s.ll));
    for (const s of stops) {
      if (s.offMap) points.push(latLng(s.offMap.to));
    }
    map.flyToBounds(L.latLngBounds(points), { maxZoom: 8, duration: 0.8 });
  }

  return { renderUpTo, travel, fitAll, clear };
}
