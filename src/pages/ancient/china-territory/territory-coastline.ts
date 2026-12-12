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
 * 落在包围盒内的陆地连通块。
 *
 * - 返回 null：包围盒整片都是陆地，疆域无需裁剪（内陆政权走这条快路径）；
 * - 返回空数组：包围盒整片都是海；
 * - 其余：大陆块与各岛屿各自成一个多边形，互不相连——调用方须按连通块逐块求交
 *   （见 `intersectComponents`），不能把它们一起传给 intersection。
 *
 * 范围内各瓦片的陆地片先求并集再返回，接缝处的瓦片边因此不会出现在结果里。
 * 并集按瓦片范围缓存：同一朝代各政权的包围盒高度重合，通常只算几次。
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
  const parts: Polygon[] = [];
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      const tile = tileByCoord.get(`${col},${row}`);
      if (!tile) continue;
      anyLand = true;
      if (tile[2] === TILE_FULL) {
        parts.push(tileRect(col, row));
        continue;
      }
      partial = true;
      parts.push(...partialTile(col, row));
    }
  }
  if (!partial) return anyLand ? null : [];
  const key = `${c0}-${c1}-${r0}-${r1}`;
  const cached = rangeCache.get(key);
  if (cached) return cached;
  const merged = unionPolygons(parts);
  if (rangeCache.size >= RANGE_CACHE_LIMIT) {
    rangeCache.delete(rangeCache.keys().next().value as string);
  }
  rangeCache.set(key, merged);
  return merged;
}

let landMaskCache: Polygon[] | null = null;

/** 全部陆地连通块（测试与整体判断用；疆域裁剪请走 `landPiecesFor`）。 */
export function getLandMask(): Polygon[] {
  if (!landMaskCache) {
    const w = LAND_MASK_ORIGIN[0];
    const s = LAND_MASK_ORIGIN[1];
    landMaskCache =
      landPiecesFor({
        w,
        s,
        e: w + LAND_MASK_COLS * LAND_MASK_TILE,
        n: s + LAND_MASK_ROWS * LAND_MASK_TILE,
      }) ?? [];
  }
  return landMaskCache;
}

/** 某点是否落在陆地掩模内。 */
export function isLand(point: readonly [number, number]): boolean {
  const pieces = landPiecesFor({ w: point[0], s: point[1], e: point[0], n: point[1] });
  if (pieces === null) return true;
  return pieces.some((polygon) => pointInPolygon(point, polygon));
}
