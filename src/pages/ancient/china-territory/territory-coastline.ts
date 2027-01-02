import {
  LAND_MASK_COLS,
  LAND_MASK_ORIGIN,
  LAND_MASK_ROWS,
  LAND_MASK_TILE,
  LAND_MASK_TILES,
} from "./land-mask-data";
import {
  type BBox,
  type Polygon,
  pointInPolygon,
  type Ring,
  ringBBox,
  unionPolygons,
} from "./territory-geometry";

/**
 * 东亚陆地掩模：Natural Earth 1:10m 岸线，按 6° 瓦片切开（`land-mask-data.ts`，
 * 由 `scripts/extract-land-mask.mjs` 离线生成）。
 *
 * 用途：把一切越过海岸线的疆域几何裁回陆地——数据里的沿海环只要伸到海里，
 * 求交后边界就是真实岸线，任何缩放级别都贴合卫星底图（概化折线做不到这一点：
 * 放大后要么切进海里，要么离岸一大截）。
 *
 * 约定：环为 [lng, lat] 闭合折线（首尾重合）；多边形 = [外环, ...洞]。
 */

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const ALPHABET_INDEX = new Map<string, number>([...ALPHABET].map((char, index) => [char, index]));
const SCALE = 1e4;

/** kind：0 = 整格陆地（疆域无需裁剪），1 = 部分陆地（含岸线或裁剪边界）。 */
const TILE_FULL = 0;

/** 解码一个瓦片的 payload：环数，随后每环「点数、首点经纬度、后续差分」。 */
export function decodeLandRings(payload: string): Ring[] {
  const numbers: number[] = [];
  let value = 0;
  let shift = 0;
  for (const char of payload) {
    const bits = ALPHABET_INDEX.get(char);
    if (bits === undefined) throw new Error(`陆地掩模数据含非法字符: ${char}`);
    value += (bits & 31) * 2 ** shift;
    if (bits & 32) {
      shift += 5;
      continue;
    }
    numbers.push(value % 2 === 1 ? -(value + 1) / 2 : value / 2);
    value = 0;
    shift = 0;
  }
  const rings: Ring[] = [];
  let cursor = 0;
  const ringCount = numbers[cursor++];
  for (let ringIndex = 0; ringIndex < ringCount; ringIndex += 1) {
    const count = numbers[cursor++];
    let x = 0;
    let y = 0;
    const ring: Ring = [];
    for (let pointIndex = 0; pointIndex < count; pointIndex += 1) {
      x += numbers[cursor++];
      y += numbers[cursor++];
      ring.push([x / SCALE, y / SCALE]);
    }
    ring.push([ring[0][0], ring[0][1]]);
    rings.push(ring);
  }
  return rings;
}

const tileByCoord = new Map<string, readonly [number, number, number, string]>();
for (const tile of LAND_MASK_TILES) tileByCoord.set(`${tile[0]},${tile[1]}`, tile);

const tileCache = new Map<string, Polygon[]>();
/** 部分陆地瓦片的陆地片（解码一次，常驻缓存）。 */
function partialTile(col: number, row: number): Polygon[] {
  const key = `${col},${row}`;
  const cached = tileCache.get(key);
  if (cached) return cached;
  const tile = tileByCoord.get(key);
  const polygons = tile ? decodeLandRings(tile[3]).map((ring) => [ring]) : [];
  tileCache.set(key, polygons);
  return polygons;
}

function tileRect(col: number, row: number): Polygon {
  const w = LAND_MASK_ORIGIN[0] + col * LAND_MASK_TILE;
  const s = LAND_MASK_ORIGIN[1] + row * LAND_MASK_TILE;
  const e = w + LAND_MASK_TILE;
  const n = s + LAND_MASK_TILE;
  return [
    [
      [w, s],
      [e, s],
      [e, n],
      [w, n],
      [w, s],
    ],
  ];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const rangeCache = new Map<string, Polygon[]>();
const RANGE_CACHE_LIMIT = 64;

/**
 * 全幅陆地连通块（常驻缓存）：裁剪框内全部瓦片的陆地片求一次并集，把瓦片接缝 dissolve 掉。
 * 之后任意包围盒的陆地片 = 与包围盒相交的连通块，不再按范围逐次求并集——同一朝代各政权、
 * 起义地块、回填面的包围盒各异，按范围缓存会反复为相近的瓦片集合付并集的钱。
 */
let landComponents: Polygon[] | null = null;

function allLandComponents(): Polygon[] {
  if (!landComponents) {
    landComponents = unionPolygons(tilePieces(0, LAND_MASK_COLS - 1, 0, LAND_MASK_ROWS - 1));
  }
  return landComponents;
}

/** 某瓦片范围内解码后的陆地片（整格陆地用矩形片表示），尚未求并集。 */
function tilePieces(c0: number, c1: number, r0: number, r1: number): Polygon[] {
  const parts: Polygon[] = [];
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      const tile = tileByCoord.get(`${col},${row}`);
      if (!tile) continue;
      if (tile[2] === TILE_FULL) {
        parts.push(tileRect(col, row));
        continue;
      }
      parts.push(...partialTile(col, row));
    }
  }
  return parts;
}

/**
 * 落在包围盒内的陆地连通块。
 *
 * - 返回 null：包围盒整片都是陆地，疆域无需裁剪（内陆政权走这条快路径）；
 * - 返回空数组：包围盒整片都是海；
 * - 其余：大陆块与各岛屿各自成一个多边形，互不相连——调用方须按连通块逐块求交
 *   （见 `intersectComponents`），不能把它们一起传给 intersection。
 */
export function landPiecesFor(box: BBox): Polygon[] | null {
  const c0 = clamp(
    Math.floor((box.w - LAND_MASK_ORIGIN[0]) / LAND_MASK_TILE),
    0,
    LAND_MASK_COLS - 1,
  );
  const c1 = clamp(
    Math.floor((box.e - LAND_MASK_ORIGIN[0]) / LAND_MASK_TILE),
    0,
    LAND_MASK_COLS - 1,
  );
  const r0 = clamp(
    Math.floor((box.s - LAND_MASK_ORIGIN[1]) / LAND_MASK_TILE),
    0,
    LAND_MASK_ROWS - 1,
  );
  const r1 = clamp(
    Math.floor((box.n - LAND_MASK_ORIGIN[1]) / LAND_MASK_TILE),
    0,
    LAND_MASK_ROWS - 1,
  );
  let partial = false;
  let anyLand = false;
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      const tile = tileByCoord.get(`${col},${row}`);
      if (!tile) continue;
      anyLand = true;
      if (tile[2] !== TILE_FULL) partial = true;
    }
  }
  if (!partial) return anyLand ? null : [];
  const key = `${c0}-${c1}-${r0}-${r1}`;
  const cached = rangeCache.get(key);
  if (cached) return cached;
  // 与包围盒（外扩半格，避免刚好压在瓦片线上的岸线被漏掉）相交的全幅连通块。
  const margin = LAND_MASK_TILE / 2;
  const pieces = allLandComponents().filter((polygon) => {
    const b = ringBBox(polygon[0]);
    return (
      b.w - margin <= box.e &&
      b.e + margin >= box.w &&
      b.s - margin <= box.n &&
      b.n + margin >= box.s
    );
  });
  if (rangeCache.size >= RANGE_CACHE_LIMIT) {
    rangeCache.delete(rangeCache.keys().next().value as string);
  }
  rangeCache.set(key, pieces);
  return pieces;
}

/** 一个 6° 瓦片的陆地：pieces 为 null 表示整格陆地，空数组表示整格是海。 */
export interface LandTile {
  rect: BBox;
  pieces: Polygon[] | null;
}

/**
 * 与包围盒相交的陆地瓦片（裁剪框内）：疆域按瓦片分块裁剪时逐块取用。
 * 整格陆地的瓦片不必做布尔运算；含岸线的瓦片只带本瓦片的陆地片（几百个顶点），
 * 不必把整条大陆岸线喂给扫线。
 */
export function landTilesFor(box: BBox): LandTile[] {
  const c0 = clamp(
    Math.floor((box.w - LAND_MASK_ORIGIN[0]) / LAND_MASK_TILE),
    0,
    LAND_MASK_COLS - 1,
  );
  const c1 = clamp(
    Math.floor((box.e - LAND_MASK_ORIGIN[0]) / LAND_MASK_TILE),
    0,
    LAND_MASK_COLS - 1,
  );
  const r0 = clamp(
    Math.floor((box.s - LAND_MASK_ORIGIN[1]) / LAND_MASK_TILE),
    0,
    LAND_MASK_ROWS - 1,
  );
  const r1 = clamp(
    Math.floor((box.n - LAND_MASK_ORIGIN[1]) / LAND_MASK_TILE),
    0,
    LAND_MASK_ROWS - 1,
  );
  const tiles: LandTile[] = [];
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      const tile = tileByCoord.get(`${col},${row}`);
      if (!tile) continue;
      const w = LAND_MASK_ORIGIN[0] + col * LAND_MASK_TILE;
      const s = LAND_MASK_ORIGIN[1] + row * LAND_MASK_TILE;
      tiles.push({
        rect: { w, s, e: w + LAND_MASK_TILE, n: s + LAND_MASK_TILE },
        pieces: tile[2] === TILE_FULL ? null : partialTile(col, row),
      });
    }
  }
  return tiles;
}

/** 全部陆地连通块（测试与整体判断用）。 */
export function getLandMask(): Polygon[] {
  return allLandComponents();
}

/** 某点是否落在陆地掩模内。 */
export function isLand(point: readonly [number, number]): boolean {
  const pieces = landPiecesFor({ w: point[0], s: point[1], e: point[0], n: point[1] });
  if (pieces === null) return true;
  return pieces.some((polygon) => pointInPolygon(point, polygon));
}

// ---------- 陆地栅格（相邻政权接壤回填用） ----------

/** 固定原点的陆地栅格：data[row * cols + col] = 1 表示该格中心在陆地上。 */
export interface LandGrid {
  cell: number;
  cols: number;
  rows: number;
  west: number;
  north: number;
  data: Uint8Array;
}

/**
 * 把多边形（外环 + 洞，奇偶规则）按格心落在面内栅格化；命中写 value。
 * 纯扫描线：每行求边与扫描线的交点，排序后成对填充，洞与外环一视同仁。
 */
export function rasterizePolygon(
  data: Int16Array | Uint8Array | number[],
  cols: number,
  rows: number,
  west: number,
  north: number,
  cell: number,
  value: number,
  polygon: Polygon,
): void {
  const edges: number[] = [];
  let minY = Infinity;
  let maxY = -Infinity;
  for (const ring of polygon) {
    for (let i = 1; i < ring.length; i += 1) {
      const a = ring[i - 1];
      const b = ring[i];
      if (a[1] === b[1]) continue;
      edges.push(a[0], a[1], b[0], b[1]);
      if (a[1] < minY) minY = a[1];
      if (a[1] > maxY) maxY = a[1];
      if (b[1] < minY) minY = b[1];
      if (b[1] > maxY) maxY = b[1];
    }
  }
  if (edges.length === 0) return;
  const row0 = Math.max(0, Math.floor((north - maxY) / cell));
  const row1 = Math.min(rows - 1, Math.floor((north - minY) / cell));
  const xs: number[] = [];
  for (let row = row0; row <= row1; row += 1) {
    const y = north - (row + 0.5) * cell;
    xs.length = 0;
    for (let e = 0; e < edges.length; e += 4) {
      const y1 = edges[e + 1];
      const y2 = edges[e + 3];
      if (y1 > y !== y2 > y) {
        xs.push(edges[e] + ((y - y1) / (y2 - y1)) * (edges[e + 2] - edges[e]));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - west) / cell - 0.5));
      const c1 = Math.min(cols - 1, Math.floor((xs[k + 1] - west) / cell - 0.5));
      const base = row * cols;
      for (let c = c0; c <= c1; c += 1) data[base + c] = value;
    }
  }
}

const landGridCache = new Map<number, LandGrid>();

/**
 * 陆地掩模栅格（按分辨率缓存）。整格陆地瓦片直接填矩形，含岸线的瓦片逐环扫描线填充；
 * 瓦片之间无需先求并集——相邻瓦片各自填满自己的格，接缝处自然连续。
 */
export function makeLandGrid(cell: number): LandGrid {
  const cached = landGridCache.get(cell);
  if (cached) return cached;
  const width = LAND_MASK_COLS * LAND_MASK_TILE;
  const height = LAND_MASK_ROWS * LAND_MASK_TILE;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const west = LAND_MASK_ORIGIN[0];
  const north = LAND_MASK_ORIGIN[1] + height;
  const data = new Uint8Array(cols * rows);
  for (const [col, row, kind] of LAND_MASK_TILES) {
    if (kind === TILE_FULL) {
      const x0 = west + col * LAND_MASK_TILE;
      const y1 = LAND_MASK_ORIGIN[1] + row * LAND_MASK_TILE;
      const c0 = Math.max(0, Math.ceil((x0 - west) / cell - 0.5));
      const c1 = Math.min(cols - 1, Math.floor((x0 + LAND_MASK_TILE - west) / cell - 0.5));
      const r0 = Math.max(0, Math.ceil((north - (y1 + LAND_MASK_TILE)) / cell - 0.5));
      const r1 = Math.min(rows - 1, Math.floor((north - y1) / cell - 0.5));
      for (let r = r0; r <= r1; r += 1) data.fill(1, r * cols + c0, r * cols + c1 + 1);
    } else {
      for (const polygon of partialTile(col, row)) {
        rasterizePolygon(data, cols, rows, west, north, cell, 1, polygon);
      }
    }
  }
  const grid: LandGrid = { cell, cols, rows, west, north, data };
  landGridCache.set(cell, grid);
  return grid;
}
