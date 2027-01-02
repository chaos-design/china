/**
 * 地图文字标签的屏幕空间去重叠。
 *
 * 现有渲染按类别把标签丢进不同 LayerGroup，只用「经纬度度数阈值」过滤，
 * 既测不到真实文字框，缩放后也不重算——这是「地点文案仍然重叠」的根因。
 * 本模块把**所有类别**的标签统一成屏幕坐标下的矩形，按优先级依次选候选
 * 位置：原位优先，其次上下左右若干距离，最后取重叠最小者；实在放不下的
 * 低优先级标签隐藏。引线由调用方按 dx/dy 画回锚点，信息不会静默丢失。
 *
 * 纯函数、无 DOM，便于单测；Leaflet 场景层只负责喂入数据与消费结果。
 */

export interface LabelItem {
  id: string;
  /** 屏幕坐标（map.latLngToContainerPoint）。 */
  x: number;
  y: number;
  /** 估算文字框尺寸（px）。 */
  width: number;
  height: number;
  /** 数字越小越优先留在原位：政权名 0、都城 1、核心区 2、城市 3、州府 4、边防 5、起义 6。 */
  priority: number;
}

export interface LabelPlacement {
  id: string;
  dx: number;
  dy: number;
  visible: boolean;
}

/** 固定障碍物（战场图标、箭头尖等）：占据屏幕空间但不参与重排。 */
export interface LabelObstacle {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** 候选偏移：先原位，再近距四向，再远距四向。 */
const OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, -24],
  [0, 24],
  [-52, -16],
  [52, -16],
  [-52, 20],
  [52, 20],
  [0, -44],
  [0, 44],
  [-90, -30],
  [90, -30],
  [-90, 34],
  [90, 34],
];

function boxAt(item: LabelItem, dx: number, dy: number): Box {
  return {
    left: item.x + dx - item.width / 2,
    top: item.y + dy - item.height / 2,
    right: item.x + dx + item.width / 2,
    bottom: item.y + dy + item.height / 2,
  };
}

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * 对所有标签做贪心放置。返回顺序与输入一致（调用方按 id 查询）。
 * 最佳候选位仍被压住时的取舍按优先级分档：政权名（0）永远显示；都城 / 核心区 / 地盘名
 * （≤2）被压过七成才隐；城市 / 州府 / 边防 / 起义（≥3）压过 35% 即隐——缩小时小地名
 * 让位给大国名与都城，放大后再按当前缩放重排回来，任何一级都不会叠成一团。
 */
export function placeMapLabels(
  items: readonly LabelItem[],
  viewportWidth: number,
  viewportHeight: number,
  obstacles: readonly LabelObstacle[] = [],
): LabelPlacement[] {
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.priority - b.item.priority || a.index - b.index);

  const placed: Box[] = obstacles.map((obstacle) => ({
    left: obstacle.x - obstacle.width / 2,
    top: obstacle.y - obstacle.height / 2,
    right: obstacle.x + obstacle.width / 2,
    bottom: obstacle.y + obstacle.height / 2,
  }));
  const results: LabelPlacement[] = new Array(items.length);

  for (const { item, index } of order) {
    // 动态候选：按「重叠面积 + 出界惩罚 + 远离锚点代价」排序，
    // 标签会自动选上下左右中最空的一面，而不是固定顺序硬套。
    let best: { dx: number; dy: number; box: Box; area: number; cost: number } | null = null;
    for (const [dx, dy] of OFFSETS) {
      const box = boxAt(item, dx, dy);
      const area = placed.reduce((sum, other) => sum + overlap(box, other), 0);
      let outside = 0;
      if (box.left < 0) outside += -box.left;
      if (box.top < 0) outside += -box.top;
      if (box.right > viewportWidth) outside += box.right - viewportWidth;
      if (box.bottom > viewportHeight) outside += box.bottom - viewportHeight;
      const cost = area * 8 + outside * 30 + Math.hypot(dx, dy) * 0.4;
      if (!best || cost < best.cost) best = { dx, dy, box, area, cost };
    }
    const chosen = best ?? { dx: 0, dy: 0, box: boxAt(item, 0, 0), area: 0, cost: 0 };
    const covered = chosen.area / Math.max(1, item.width * item.height);
    const limit = item.priority === 0 ? Number.POSITIVE_INFINITY : item.priority <= 2 ? 0.7 : 0.35;
    const visible = covered < limit;
    if (visible) placed.push(chosen.box);
    results[index] = { id: item.id, dx: chosen.dx, dy: chosen.dy, visible };
  }
  return results;
}

/** 估算文字框宽度：CJK 按 1em、ASCII 按 0.56em，附图标符号按一个字计。 */
export function estimateLabelWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const char of text) {
    units += char.charCodeAt(0) < 128 ? 0.56 : 1;
  }
  return Math.max(14, Math.ceil(units * fontSize + 10));
}
