import type { BoardPoint } from "./board-geometry";

/**
 * 《宋人山水舆图》的几何底稿：一张平铺的宣纸，山川、留白与水纹都画在纸面上，
 * 不再用高度场堆地形。这里只放与渲染无关的纯函数，画布与 SVG 两路共用同一套底稿，
 * 同一张图每次得到的山脊、云雾与松林完全一致。
 */

/** 图面尺寸（世界单位）与棋盘像素 → 世界平面的换算。 */
export const BOARD_WIDTH = 42;
export const BOARD_DEPTH = 28;
export const BOARD_SCALE = 0.04;
export const BOARD_CENTER: BoardPoint = [500, 320];
/** 纸面高度：舆图是平铺的，箭头只比纸面抬起一点点。 */
export const PAPER_Y = 0.18;

export function boardToWorld(point: BoardPoint): { x: number; z: number } {
  return {
    x: (point[0] - BOARD_CENTER[0]) * BOARD_SCALE,
    z: (point[1] - BOARD_CENTER[1]) * BOARD_SCALE,
  };
}

/** 稳定散列：字符串 id → 32 位种子，保证换幕/重建时底稿不跳变。 */
export function hashSeed(text: string): number {
  let seed = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    seed = (seed ^ text.charCodeAt(index)) >>> 0;
    seed = (seed * 16777619) >>> 0;
  }
  return seed >>> 0;
}

/** 线性同余发生器：同一底稿的笔触随机量可复现。 */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** 归一化图面坐标（0..1，左上为原点），画布与 SVG 各自换算到自己的坐标系。 */
export type InkPoint = readonly [number, number];

export interface Ridge {
  /** 归一化折线：山脚到山脊的轮廓。 */
  points: readonly InkPoint[];
  /** 0 = 远山淡墨，1 = 近山浓墨。 */
  depth: number;
}

/**
 * 三道山脊：北面两重远山、南面一重近山。起伏由种子决定，走势始终横贯图面，
 * 这是宋画「三远」里平远与深远的基本骨架，不是等高线的变种。
 */
export function ridgeLines(seed: number): Ridge[] {
  const random = seededRandom(seed ^ 0x5eed);
  const makeRidge = (baseY: number, amplitude: number, depth: number, peaks: number): Ridge => {
    const points: InkPoint[] = [];
    const phase = random() * Math.PI * 2;
    for (let index = 0; index <= peaks; index += 1) {
      const x = index / peaks;
      const ridge =
        Math.sin(phase + x * Math.PI * 2.2) * 0.55 +
        Math.sin(phase * 0.6 + x * Math.PI * 5.1) * 0.3 +
        (random() - 0.5) * 0.35;
      const y = baseY + ridge * amplitude;
      points.push([x, Math.max(0.03, Math.min(0.97, y))]);
    }
    return { points, depth };
  };

  return [
    makeRidge(0.2, 0.085, 0.18, 14),
    makeRidge(0.32, 0.115, 0.46, 12),
    makeRidge(0.84, 0.1, 0.78, 13),
  ];
}

/** 云雾：压在山脚上的留白带，顺序上必须后画山、再画云，才有「云锁山腰」。 */
export function mistBands(seed: number): Array<{ y: number; height: number; alpha: number }> {
  const random = seededRandom(seed ^ 0xc10d);
  return [
    { y: 0.28 + random() * 0.035, height: 0.05, alpha: 0.34 },
    { y: 0.66 + random() * 0.035, height: 0.046, alpha: 0.26 },
    { y: 0.9 - random() * 0.02, height: 0.04, alpha: 0.2 },
  ];
}

export interface PineCluster {
  x: number;
  y: number;
  scale: number;
}

/** 松林：只落在山脚附近的小笔触，不给地图添噪音。 */
export function pineClusters(seed: number): PineCluster[] {
  const random = seededRandom(seed ^ 0x91e7);
  const clusters: PineCluster[] = [];
  for (let index = 0; index < 22; index += 1) {
    const onNorth = index % 3 !== 0;
    clusters.push({
      x: 0.05 + random() * 0.9,
      y: onNorth ? 0.3 + random() * 0.1 : 0.74 + random() * 0.1,
      scale: 0.55 + ((index * 37) % 9) / 12,
    });
  }
  return clusters;
}

/**
 * 河流的二次中点细分：把稀疏的控制点变成平滑笔锋。
 * 返回的是棋盘坐标，画布与 SVG 再各自换算。
 */
export function smoothInkPath(points: readonly BoardPoint[], steps = 8): BoardPoint[] {
  if (points.length < 2) return [...points];
  const result: BoardPoint[] = [points[0]];
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const eased = t * t * (3 - 2 * t);
      result.push([from[0] + (to[0] - from[0]) * eased, from[1] + (to[1] - from[1]) * eased]);
    }
  }
  return result;
}

/** 射线法：世界坐标是否落在控区内（多边形顶点为棋盘坐标，边界按区外处理）。 */
export function pointInPolygon(x: number, z: number, points: readonly BoardPoint[]): boolean {
  let inside = false;
  for (
    let index = 0, previous = points.length - 1;
    index < points.length;
    previous = index, index += 1
  ) {
    const current = boardToWorld(points[index]);
    const prior = boardToWorld(points[previous]);
    const crosses =
      current.z > z !== prior.z > z &&
      x < ((prior.x - current.x) * (z - current.z)) / (prior.z - current.z) + current.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

/**
 * 箭头默认朝 +z；由起点指向目标求朝向。没有行动线时按阵营朝对手（我军 +x，敌军 -x）。
 */
export function facingAngle(from: BoardPoint, to: BoardPoint): number {
  return Math.atan2(to[0] - from[0], to[1] - from[1]);
}

export function sideFacingAngle(side: "a" | "b"): number {
  return side === "a" ? Math.PI / 2 : -Math.PI / 2;
}
