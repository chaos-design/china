import type { SandPalette } from "./ink-figures";
import {
  BOARD_DEPTH,
  BOARD_WIDTH,
  boardToWorld,
  hashSeed,
  mistBands,
  pineClusters,
  pointInPolygon,
  ridgeLines,
  smoothInkPath,
} from "./ink-landscape";
import type { BattleStep, MapScene } from "./types";

/**
 * 宋代水墨山水舆图的烘焙层：整张纸面一次画成一张高分辨率画布，
 * 远山淡墨、近山皴笔、云锁山腰、水纹双线、松林与城郭驿道都印在纸上。
 * 3D 那层只剩一张平铺的纸和浮在纸上的朱/黛箭头，不再有高度场与等高线。
 * 纯确定性输出：同一底稿、同一组令牌色，每次烘出同一张图。
 */

export const SKIN_WIDTH = 1024;
export const SKIN_HEIGHT = 684;

/** 画布像素 → 世界平面坐标（画布上边是北）。 */
export function skinPixelToWorld(px: number, py: number): { x: number; z: number } {
  return {
    x: -BOARD_WIDTH / 2 + (px / SKIN_WIDTH) * BOARD_WIDTH,
    z: -BOARD_DEPTH / 2 + (py / SKIN_HEIGHT) * BOARD_DEPTH,
  };
}

/** 世界平面坐标 → 画布像素。 */
export function worldToSkinPixel(x: number, z: number): { px: number; py: number } {
  return {
    px: ((x + BOARD_WIDTH / 2) / BOARD_WIDTH) * SKIN_WIDTH,
    py: ((z + BOARD_DEPTH / 2) / BOARD_DEPTH) * SKIN_HEIGHT,
  };
}

/** 棋盘像素坐标 → 画布像素。 */
export function boardToSkinPixel(bx: number, by: number): { px: number; py: number } {
  const world = boardToWorld([bx, by]);
  return worldToSkinPixel(world.x, world.z);
}

/** 溪流控制点 → 平滑后的画布像素折线，供画布与测试共用同一口径。 */
export function riverPixels(
  battle: MapScene,
): Array<{ id: string; pixels: Array<[number, number]> }> {
  return battle.rivers.map((river) => ({
    id: river.id,
    pixels: smoothInkPath(river.points).map((point) => {
      const { px, py } = boardToSkinPixel(point[0], point[1]);
      return [px, py] as [number, number];
    }),
  }));
}

/** 缓存键：底稿、幕次、控区与令牌色任一变化都要重烘。 */
export function mapSkinKey(battle: MapScene, step: BattleStep, colors: SandPalette): string {
  const colorKeys = [colors.ink, colors.paper, colors.a, colors.b, colors.ochre]
    .map((color) => color.getHexString())
    .join("-");
  return `${battle.id}:${step.id}:${[...step.held].join(",")}:${colorKeys}`;
}

const hex = (color: { getHexString(): string }) => `#${color.getHexString()}`;

function paintPaper(context: CanvasRenderingContext2D, colors: SandPalette, random: () => number) {
  const wash = context.createLinearGradient(0, 0, 0, SKIN_HEIGHT);
  wash.addColorStop(0, hex(colors.paper));
  wash.addColorStop(0.52, hex(colors.paper.clone().lerp(colors.ochre, 0.12)));
  wash.addColorStop(1, hex(colors.paper.clone().lerp(colors.ink, 0.035)));
  context.fillStyle = wash;
  context.fillRect(0, 0, SKIN_WIDTH, SKIN_HEIGHT);

  // 纸纤维：短而淡的横纹，比噪点更像宣纸。
  context.save();
  context.lineWidth = 0.6;
  for (let index = 0; index < 420; index += 1) {
    const x = random() * SKIN_WIDTH;
    const y = random() * SKIN_HEIGHT;
    const length = 12 + random() * 54;
    context.strokeStyle = index % 3 === 0 ? "rgba(48,42,32,0.05)" : "rgba(255,255,255,0.24)";
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + length / 2, y + (random() - 0.5) * 3, x + length, y);
    context.stroke();
  }
  context.restore();
}

function paintMountains(context: CanvasRenderingContext2D, colors: SandPalette, seed: number) {
  const ridges = ridgeLines(seed);
  const random = seededRidgeRandom(seed ^ 0xa35e);
  ridges.forEach((ridge, ridgeIndex) => {
    const points = ridge.points.map(([x, y]) => [x * SKIN_WIDTH, y * SKIN_HEIGHT] as const);
    const direction = ridgeIndex === 2 ? -1 : 1;
    const bandHeight = ridgeIndex === 1 ? 170 : 130;
    const firstY = points[0][1];
    const wash = context.createLinearGradient(0, firstY, 0, firstY + direction * bandHeight);
    wash.addColorStop(0, withAlpha(colors.ink, 0.38 + ridge.depth * 0.3));
    wash.addColorStop(0.45, withAlpha(colors.ink, 0.16 + ridge.depth * 0.16));
    wash.addColorStop(1, withAlpha(colors.ink, 0));
    context.save();
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length - 1; index += 1) {
      const [x, y] = points[index];
      const [nextX, nextY] = points[index + 1];
      context.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    }
    const last = points[points.length - 1];
    context.lineTo(last[0], last[1]);
    context.lineTo(last[0], last[1] + direction * bandHeight);
    context.lineTo(points[0][0], firstY + direction * bandHeight);
    context.closePath();
    context.fillStyle = wash;
    context.fill();

    // 脊线：中锋一笔，近山更重。
    context.strokeStyle = hex(colors.ink);
    context.globalAlpha = 0.5 + ridge.depth * 0.45;
    context.lineWidth = 2 + ridge.depth * 3;
    context.lineJoin = "round";
    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();

    // 皴笔：沿山脊向下的短斜线，是宋画笔墨辨识度所在，不是等高线。
    context.globalAlpha = 0.24 + ridge.depth * 0.34;
    context.lineWidth = 1.2 + ridge.depth * 1.5;
    for (let index = 1; index < points.length; index += 1) {
      const [x, y] = points[index];
      const length = 18 + random() * (26 + ridge.depth * 30);
      context.beginPath();
      context.moveTo(x + (random() - 0.5) * 10, y + direction * 2);
      context.lineTo(x - 7 + (random() - 0.5) * 9, y + direction * length);
      context.stroke();
    }
    context.restore();
  });

  // 留白：云雾压在皴笔之上，才有山腰被云断开的层次。
  for (const band of mistBands(seed)) {
    const y = band.y * SKIN_HEIGHT;
    const mist = context.createLinearGradient(
      0,
      y - band.height * SKIN_HEIGHT,
      0,
      y + band.height * SKIN_HEIGHT,
    );
    mist.addColorStop(0, "rgba(255,255,255,0)");
    mist.addColorStop(0.5, withAlpha(colors.paper, band.alpha));
    mist.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = mist;
    context.fillRect(0, y - band.height * SKIN_HEIGHT, SKIN_WIDTH, band.height * SKIN_HEIGHT * 2);
  }
}

function seededRidgeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function withAlpha(color: { getHexString(): string }, alpha: number): string {
  const value = color.getHexString();
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function paintPines(context: CanvasRenderingContext2D, colors: SandPalette, seed: number) {
  context.save();
  context.strokeStyle = hex(colors.ink);
  context.lineCap = "round";
  for (const pine of pineClusters(seed)) {
    const x = pine.x * SKIN_WIDTH;
    const y = pine.y * SKIN_HEIGHT;
    const scale = pine.scale * 7;
    context.globalAlpha = 0.52;
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y - scale * 1.8);
    context.stroke();
    for (let tier = 0; tier < 3; tier += 1) {
      const branchY = y - scale * (0.7 + tier * 0.5);
      const spread = scale * (1.15 - tier * 0.25);
      context.beginPath();
      context.moveTo(x - spread, branchY + scale * 0.25);
      context.quadraticCurveTo(x, branchY, x + spread, branchY + scale * 0.25);
      context.stroke();
    }
  }
  context.restore();
}

function paintRivers(context: CanvasRenderingContext2D, battle: MapScene, colors: SandPalette) {
  for (const river of riverPixels(battle)) {
    const { pixels } = river;
    if (pixels.length < 2) continue;
    context.save();
    context.lineJoin = "round";
    context.lineCap = "round";
    // 水面淡墨铺底。
    context.beginPath();
    pixels.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = hex(colors.b.clone().lerp(colors.paper, 0.76));
    context.lineWidth = 13;
    context.globalAlpha = 0.72;
    context.stroke();
    // 两岸细线 + 中段水纹。
    for (const side of [-1, 1]) {
      context.beginPath();
      pixels.forEach(([x, y], index) => {
        const prev = pixels[Math.max(0, index - 1)];
        const next = pixels[Math.min(pixels.length - 1, index + 1)];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const length = Math.hypot(dx, dy) || 1;
        const offset = side * 5;
        const px = x + (-dy / length) * offset;
        const py = y + (dx / length) * offset;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.strokeStyle = hex(colors.ink);
      context.globalAlpha = 0.62;
      context.lineWidth = 2.1;
      context.stroke();
    }
    context.globalAlpha = 0.34;
    context.strokeStyle = hex(colors.b);
    context.lineWidth = 1.2;
    for (let index = 3; index < pixels.length - 3; index += 6) {
      const [x, y] = pixels[index];
      context.beginPath();
      context.moveTo(x - 4, y + 2);
      context.quadraticCurveTo(x, y - 2, x + 4, y + 2);
      context.stroke();
    }
    context.restore();
  }
}

function paintRegions(
  context: CanvasRenderingContext2D,
  battle: MapScene,
  step: BattleStep,
  colors: SandPalette,
) {
  for (const region of battle.regions) {
    const held = step.held.includes(region.id);
    const tone = held ? colors.a : colors.b;
    context.save();
    context.beginPath();
    region.points.forEach((point, index) => {
      const { px, py } = boardToSkinPixel(point[0], point[1]);
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.closePath();
    context.globalAlpha = held ? 0.22 : 0.16;
    context.fillStyle = hex(tone);
    context.fill();
    context.globalAlpha = 0.62;
    context.strokeStyle = hex(tone);
    context.lineWidth = 2;
    context.setLineDash([9, 7]);
    context.stroke();
    context.restore();
  }
}

function paintRoads(context: CanvasRenderingContext2D, battle: MapScene, colors: SandPalette) {
  const places = [...battle.places].sort((a, b) => a.x - b.x);
  context.save();
  context.strokeStyle = hex(colors.ochre);
  context.globalAlpha = 0.32;
  context.lineWidth = 1.8;
  context.setLineDash([4, 6]);
  for (let index = 0; index < places.length - 1; index += 1) {
    const from = boardToSkinPixel(places[index].x, places[index].y);
    const to = boardToSkinPixel(places[index + 1].x, places[index + 1].y);
    context.beginPath();
    context.moveTo(from.px, from.py);
    context.quadraticCurveTo((from.px + to.px) / 2, (from.py + to.py) / 2 - 22, to.px, to.py);
    context.stroke();
  }
  context.restore();
}

function paintCartouche(context: CanvasRenderingContext2D, colors: SandPalette) {
  const x = SKIN_WIDTH - 84;
  const y = 68;
  context.save();
  context.fillStyle = hex(colors.paper.clone().lerp(colors.ochre, 0.12));
  context.globalAlpha = 0.86;
  context.fillRect(x, y, 46, 214);
  context.globalAlpha = 0.6;
  context.strokeStyle = hex(colors.ink);
  context.lineWidth = 1.4;
  context.strokeRect(x, y, 46, 214);
  context.globalAlpha = 0.82;
  context.fillStyle = hex(colors.ink);
  context.font = '28px "Songti SC", "Noto Serif CJK SC", serif';
  context.textAlign = "center";
  "山水形胜".split("").forEach((character, index) => {
    context.fillText(character, x + 23, y + 42 + index * 36);
  });
  // 朱印：读图用的「兵」字印，既是落款也是阵营色提示。
  context.globalAlpha = 0.85;
  context.fillStyle = hex(colors.a);
  context.fillRect(x + 9, y + 176, 28, 28);
  context.fillStyle = hex(colors.paper);
  context.font = '18px "Songti SC", "Noto Serif CJK SC", serif';
  context.fillText("兵", x + 23, y + 196);
  context.restore();
}

function paintSkin(
  canvas: HTMLCanvasElement,
  battle: MapScene,
  step: BattleStep,
  colors: SandPalette,
): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const seed = hashSeed(battle.id);
  const random = seededRidgeRandom(seed ^ 0x7a9c);
  paintPaper(context, colors, random);
  paintMountains(context, colors, seed);
  paintPines(context, colors, seed);
  paintRivers(context, battle, colors);
  paintRoads(context, battle, colors);
  paintRegions(context, battle, step, colors);
  paintCartouche(context, colors);

  // 旧纸压边：四角渐暗，避免纸面像一块纯色面板。
  const vignette = context.createRadialGradient(
    SKIN_WIDTH / 2,
    SKIN_HEIGHT / 2,
    SKIN_HEIGHT * 0.4,
    SKIN_WIDTH / 2,
    SKIN_HEIGHT / 2,
    SKIN_WIDTH * 0.66,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, withAlpha(colors.ink, 0.28));
  context.fillStyle = vignette;
  context.fillRect(0, 0, SKIN_WIDTH, SKIN_HEIGHT);
}

/** 烘焙结果（画布不可在 jsdom 中执行，形状由这里断言）。 */
export interface MapSkinResult {
  canvas: HTMLCanvasElement;
  key: string;
  seed: number;
}

let cachedSkin: MapSkinResult | null = null;

/** 取烘焙好的水墨舆图；同 key 复用画布，幕次或令牌色变化自动重烘。 */
export function getMapSkin(battle: MapScene, step: BattleStep, colors: SandPalette): MapSkinResult {
  const key = mapSkinKey(battle, step, colors);
  if (cachedSkin && cachedSkin.key === key) return cachedSkin;
  const seed = hashSeed(battle.id);
  const canvas = document.createElement("canvas");
  canvas.width = SKIN_WIDTH;
  canvas.height = SKIN_HEIGHT;
  paintSkin(canvas, battle, step, colors);
  cachedSkin = { canvas, key, seed };
  return cachedSkin;
}

/** 场景判断某点归属时使用同一套控区口径。 */
export function regionHeld(
  battle: MapScene,
  step: BattleStep,
  x: number,
  z: number,
): boolean | null {
  for (const region of battle.regions) {
    if (pointInPolygon(x, z, region.points)) {
      return step.held.includes(region.id);
    }
  }
  return null;
}
