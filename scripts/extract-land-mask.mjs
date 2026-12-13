/**
 * 生成历代疆域编年页的陆地掩模数据 `land-mask-data.ts`。
 *
 * 数据来源：Natural Earth 1:10m land（公有领域），经 npm 包
 * `@geo-maps/earth-lands-10m` 取得 `map.geo.json`。本脚本只做一次性离线加工：
 * 裁出东亚—东南亚北部、抽稀、按 6° 瓦片切开、delta + zigzag varint 编码。
 * 仓库里只保存加工结果，不依赖原始数据包。
 *
 * 用法：
 *   npm pack @geo-maps/earth-lands-10m && tar -xzf earth-lands-10m-*.tgz
 *   node --max-old-space-size=8192 scripts/extract-land-mask.mjs package/map.geo.json \
 *     src/pages/ancient/china-territory/land-mask-data.ts
 *
 * 重新生成后须跑 `pnpm test`：`territory-coastline.test.ts` 锁定掩模的闭合、
 * 不自交与若干陆 / 海样点的归属。
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const [, , input, output, ...flags] = process.argv;
if (!input || !output) {
  console.error(
    "用法: node scripts/extract-land-mask.mjs <map.geo.json> <out.ts> [--tol 0.012] [--min-area 0.02]",
  );
  process.exit(1);
}
const flagValue = (name, fallback) => {
  const index = flags.indexOf(name);
  return index >= 0 ? Number(flags[index + 1]) : fallback;
};
/** Douglas-Peucker 容差（度）。0.008° 在 zoom 9 约 3px，足以贴合卫星底图岸线。 */
const TOL = flagValue("--tol", 0.008);
/** 保留岛屿的最小面积（平方度，≈ 200 km²）；更小的岛礁不进掩模。 */
const MIN_AREA = flagValue("--min-area", 0.02);

const require = createRequire(import.meta.url);
const clipping = require("polygon-clipping");

/**
 * 只保留东亚—东南亚北部：排除日本、济州、对马与中南半岛南部，减少无关岸线。
 * 西侧 71°E、北缘 59°N 远在任何示意疆域之外，裁剪边不会被疆域触及。
 * 库页岛（萨哈林岛）整岛保留：东缘取 145°E（岛的最东角约 144.8°E），南缘沿宗谷海峡
 * 与北海道之间走（海峡最窄处仅 0.4°，分界线取 45.72°N），北海道与日本海诸岛仍被排除。
 */
const KEEP = [
  [71, 59],
  [145, 59],
  [145, 47.3],
  [144.2, 46.0],
  [142.7, 45.72],
  [141.3, 45.72],
  [140.6, 46.6],
  [139.2, 44.6],
  [136.9, 43.1],
  [134.9, 42.0],
  [131.8, 40.2],
  [130.5, 37.0],
  [129.75, 34.0],
  [128.9, 33.9],
  [126.0, 33.7],
  [124.6, 31.6],
  [123.6, 27.4],
  [122.4, 24.2],
  [120.6, 21.6],
  [119.8, 20.6],
  [118.0, 19.2],
  [115.0, 17.5],
  [112.0, 16.4],
  [109.6, 15.4],
  [97.5, 15.4],
  [97.5, 22.5],
  [71, 22.5],
];

// 与 land-mask-data.ts / territory-coastline.ts 的运行时约定保持一致。
const ORIGIN = [72, 12];
const TILE = 6;
const COLS = 13;
const ROWS = 8;
const SCALE = 1e4;
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";

const bboxOf = (ring) => {
  let w = 180;
  let s = 90;
  let e = -180;
  let n = -90;
  for (const [x, y] of ring) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  return { w, s, e, n };
};
const planarArea = (ring) => {
  let sum = 0;
  for (let i = 1; i < ring.length; i += 1)
    sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  return sum / 2;
};
const cosLat = (ring) =>
  Math.cos(((ring.reduce((t, p) => t + p[1], 0) / ring.length) * Math.PI) / 180);
const segDist = (p, a, b) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
};
const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segmentsCross = (a, b, c, d) => {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
};

/** 带强制保留点的 DP：forced 为 1 的原始点必须保留（在强制点切出的各段内分别做 DP）。 */
function douglasPeuckerForced(pts, forced, tol) {
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  for (let i = 0; i < forced.length; i += 1) if (forced[i]) keep[i] = 1;
  let start = 0;
  for (let i = 1; i <= pts.length; i += 1) {
    if (i !== pts.length && !keep[i]) continue;
    if (i - start >= 2) {
      const stack = [[start, i]];
      while (stack.length) {
        const [a, b] = stack.pop();
        let bestI = -1;
        let bestD = tol;
        for (let k = a + 1; k < b; k += 1) {
          const d = segDist(pts[k], pts[a], pts[b]);
          if (d > bestD) {
            bestD = d;
            bestI = k;
          }
        }
        if (bestI > 0) {
          keep[bestI] = 1;
          stack.push([a, bestI], [bestI, b]);
        }
      }
    }
    start = i;
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * 闭合环的全部自交（均匀网格桶 + 包围盒预筛，避免 O(n²) 全对比较）。
 * 返回 [{ i, j, x, y }]：边 i 与边 j 相交于 (x, y)。
 */
function findCrossings(pts, limit = 400) {
  const n = pts.length;
  const cell = 0.25;
  const buckets = new Map();
  for (let i = 0; i < n; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const x0 = Math.floor(Math.min(a[0], b[0]) / cell);
    const x1 = Math.floor(Math.max(a[0], b[0]) / cell);
    const y0 = Math.floor(Math.min(a[1], b[1]) / cell);
    const y1 = Math.floor(Math.max(a[1], b[1]) / cell);
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        const key = `${x},${y}`;
        const list = buckets.get(key);
        if (list) list.push(i);
        else buckets.set(key, [i]);
      }
    }
  }
  const seen = new Set();
  const out = [];
  for (const list of buckets.values()) {
    for (let u = 0; u < list.length && out.length < limit; u += 1) {
      for (let v = u + 1; v < list.length; v += 1) {
        const i = Math.min(list[u], list[v]);
        const j = Math.max(list[u], list[v]);
        if (j - i < 2) continue;
        if (i === 0 && j === n - 1) continue;
        const key = `${i},${j}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const a = pts[i];
        const b = pts[(i + 1) % n];
        const c = pts[j];
        const d = pts[(j + 1) % n];
        if (segmentsCross(a, b, c, d)) {
          const o1 = orient(a, b, c);
          const o2 = orient(a, b, d);
          const t = o1 === o2 ? 0.5 : o1 / (o1 - o2);
          out.push({ i, j, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t });
          if (out.length >= limit) break;
        }
      }
    }
  }
  return out;
}

/**
 * 保拓扑的闭合环抽稀：DP 后若自交，就在每个交点两侧的原始点里各强制保留最近的一点，
 * 整批修完再抽一次（细长沙嘴、窄颈处的过度抽稀由此恢复）。上限后回落到原始密集点。
 */
function simplifyClosedSafe(ring, tol) {
  let pts = ring.slice(0, -1);
  pts = pts.filter((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length];
    return p[0] !== q[0] || p[1] !== q[1];
  });
  if (pts.length < 4) return [];
  const dense = pts;
  const denseIndex = new Map();
  for (let i = 0; i < dense.length; i += 1) denseIndex.set(`${dense[i][0]},${dense[i][1]}`, i);
  const forced = new Uint8Array(dense.length);
  let simp = [];
  for (let iter = 0; iter < 60; iter += 1) {
    simp = douglasPeuckerForced([...dense, dense[0]], forced, tol).slice(0, -1);
    const crossings = findCrossings(simp);
    if (crossings.length === 0) return simp;
    let marked = 0;
    for (const cross of crossings) {
      for (const [s, e] of [
        [cross.i, (cross.i + 1) % simp.length],
        [cross.j, (cross.j + 1) % simp.length],
      ]) {
        const ia = denseIndex.get(`${simp[s][0]},${simp[s][1]}`);
        const ib = denseIndex.get(`${simp[e][0]},${simp[e][1]}`);
        if (ia == null || ib == null) continue;
        let cur = ia;
        let bestD = Number.POSITIVE_INFINITY;
        let bestK = -1;
        for (let guard = 0; cur !== ib && guard < dense.length; guard += 1) {
          cur = (cur + 1) % dense.length;
          if (forced[cur]) continue;
          const d = Math.hypot(dense[cur][0] - cross.x, dense[cur][1] - cross.y);
          if (d < bestD) {
            bestD = d;
            bestK = cur;
          }
        }
        if (bestK >= 0) {
          forced[bestK] = 1;
          marked += 1;
        }
      }
    }
    if (marked === 0) break;
  }
  return findCrossings(dense, 1).length === 0 ? dense : [];
}

/** 取整 + 去连续重复点 + 闭合；取整后自交的环降一级精度重试，仍不行则放弃。 */
function finalizeRing(simp) {
  for (const scale of [SCALE, SCALE * 10]) {
    const rounded = simp.map(([x, y]) => [
      Math.round(x * scale) / scale,
      Math.round(y * scale) / scale,
    ]);
    const dedup = [];
    for (const p of rounded) {
      const q = dedup[dedup.length - 1];
      if (q && q[0] === p[0] && q[1] === p[1]) continue;
      dedup.push(p);
    }
    if (
      dedup.length >= 2 &&
      dedup[0][0] === dedup[dedup.length - 1][0] &&
      dedup[0][1] === dedup[dedup.length - 1][1]
    ) {
      dedup.pop();
    }
    if (dedup.length < 4) return null;
    const closed = [...dedup, [...dedup[0]]];
    if (findCrossings(closed, 1).length === 0) return closed;
  }
  return null;
}

function encodeVarint(value, out) {
  let u = value >= 0 ? value * 2 : -value * 2 - 1;
  do {
    let bits = u % 32;
    u = Math.floor(u / 32);
    if (u > 0) bits += 32;
    out.push(ALPHABET[bits]);
  } while (u > 0);
}

/** 环序列 → delta + zigzag varint 文本：先环数，再每环（点数、首点、后续差分）。 */
function encodeRings(rings) {
  const out = [];
  encodeVarint(rings.length, out);
  for (const ring of rings) {
    const pts = ring.slice(0, -1);
    encodeVarint(pts.length, out);
    let prev = [0, 0];
    for (const [x, y] of pts) {
      encodeVarint(Math.round(x * SCALE) - prev[0], out);
      encodeVarint(Math.round(y * SCALE) - prev[1], out);
      prev = [Math.round(x * SCALE), Math.round(y * SCALE)];
    }
  }
  return out.join("");
}

console.error("读取", input);
const raw = JSON.parse(fs.readFileSync(input, "utf8"));
const keepPoly = [[...KEEP, KEEP[0]]];
const candidates = [];
for (const geom of raw.geometries) {
  const polys =
    geom.type === "MultiPolygon"
      ? geom.coordinates
      : geom.type === "Polygon"
        ? [geom.coordinates]
        : [];
  for (const poly of polys) {
    const b = bboxOf(poly[0]);
    if (
      b.e < ORIGIN[0] ||
      b.w > ORIGIN[0] + COLS * TILE ||
      b.n < ORIGIN[1] ||
      b.s > ORIGIN[1] + ROWS * TILE
    )
      continue;
    candidates.push(poly[0]);
  }
}
console.error("候选陆地环:", candidates.length);

const rings = [];
for (const outer of candidates) {
  let pieces;
  try {
    pieces = clipping.intersection([outer], keepPoly);
  } catch (error) {
    console.error("裁剪失败", JSON.stringify(bboxOf(outer)), error.message);
    continue;
  }
  for (const piece of pieces) {
    const simp = simplifyClosedSafe(piece[0], TOL);
    if (simp.length < 4) continue;
    if (Math.abs(planarArea(simp)) * cosLat(simp) < MIN_AREA) continue;
    const closed = finalizeRing(simp);
    if (!closed) {
      console.error("取整后自交，放弃", JSON.stringify(bboxOf(simp)));
      continue;
    }
    rings.push(closed);
  }
}
let total = 0;
for (const ring of rings) total += ring.length - 1;
console.error("陆地环:", rings.length, "顶点:", total);

// 按 6° 瓦片切开：每个环与经过的瓦片矩形求交，运行时只取与疆域包围盒相交的瓦片。
const tiles = new Map();
let tilePts = 0;
for (const ring of rings) {
  const b = bboxOf(ring);
  const c0 = Math.max(0, Math.floor((b.w - ORIGIN[0]) / TILE));
  const c1 = Math.min(COLS - 1, Math.floor((b.e - ORIGIN[0]) / TILE));
  const r0 = Math.max(0, Math.floor((b.s - ORIGIN[1]) / TILE));
  const r1 = Math.min(ROWS - 1, Math.floor((b.n - ORIGIN[1]) / TILE));
  for (let c = c0; c <= c1; c += 1) {
    for (let r = r0; r <= r1; r += 1) {
      const w = ORIGIN[0] + c * TILE;
      const s = ORIGIN[1] + r * TILE;
      if (b.e <= w || b.w >= w + TILE || b.n <= s || b.s >= s + TILE) continue;
      const rect = [
        [w, s],
        [w + TILE, s],
        [w + TILE, s + TILE],
        [w, s + TILE],
        [w, s],
      ];
      let pieces;
      try {
        pieces = clipping.intersection([ring], [rect]);
      } catch (error) {
        console.error("瓦片裁剪失败", c, r, error.message);
        continue;
      }
      for (const piece of pieces) {
        // 裁剪在瓦片角上留下的细碎残片（< 0.0004 平方度）不进数据。
        if (piece[0].length < 4 || Math.abs(planarArea(piece[0])) < 0.0004) continue;
        const key = `${c},${r}`;
        const list = tiles.get(key);
        if (list) list.push(piece[0]);
        else tiles.set(key, [piece[0]]);
        tilePts += piece[0].length - 1;
      }
    }
  }
}
console.error("非空瓦片:", tiles.size, "瓦片内顶点:", tilePts);

const lines = [];
const kinds = { full: 0, partial: 0 };
for (let r = 0; r < ROWS; r += 1) {
  for (let c = 0; c < COLS; c += 1) {
    const pieces = tiles.get(`${c},${r}`);
    if (!pieces) continue;
    const area = pieces.reduce((sum, ring) => sum + Math.abs(planarArea(ring)), 0);
    const full = area >= TILE * TILE - 1e-3;
    kinds[full ? "full" : "partial"] += 1;
    if (full) {
      lines.push(`  [${c}, ${r}, 0, ""],`);
      continue;
    }
    // encodeRings 内部已去掉闭合点（运行时按约定重新闭合）；此处不可再 slice，
    // 否则会多丢一个真实顶点，闭合边变成斜线，切掉北京 / 锦州 / 哈尔滨等内陆点。
    const payload = encodeRings(pieces);
    // 长字符串按 96 列折成相邻字面量相加，便于 diff 与审阅。
    const chunks = [];
    for (let i = 0; i < payload.length; i += 96) chunks.push(payload.slice(i, i + 96));
    lines.push(`  [${c}, ${r}, 1,`);
    for (const [index, chunk] of chunks.entries()) {
      lines.push(index < chunks.length - 1 ? `    "${chunk}" +` : `    "${chunk}",`);
    }
    lines.push(`  ],`);
  }
}

const header = `// biome-ignore-all format: 由脚本生成，逐瓦片保持紧凑排版。
/**
 * 历代疆域编年页的陆地掩模（Natural Earth 1:10m land，公有领域；抽稀容差 ${TOL}°）。
 *
 * 由 \`scripts/extract-land-mask.mjs\` 离线生成：只保留东亚—东南亚北部（排除日本、
 * 济州、对马与中南半岛南部），按 ${TILE}° 瓦片切开。疆域与掩模求交后，沿海边界
 * 在任何缩放级别都贴合卫星底图的真实岸线，不再越过海岸线。
 *
 * 瓦片坐标：col = floor((经度 − ${ORIGIN[0]}) / ${TILE})，row = floor((纬度 − ${ORIGIN[1]}) / ${TILE})，
 * 共 ${COLS} × ${ROWS} 格（经度 ${ORIGIN[0]}–${ORIGIN[0] + COLS * TILE}，纬度 ${ORIGIN[1]}–${ORIGIN[1] + ROWS * TILE}）。
 * kind：0 = 整格陆地（疆域无需裁剪），1 = 部分陆地（含岸线或裁剪边界），缺项 = 无陆地面。
 * payload：环数，随后每环依次为「点数、首点经纬度、后续各点的经纬度差分」，
 * 数值 × ${SCALE} 取整后做 zigzag varint，每字符 5 位数据 + 1 位续接位。
 * 解码见 \`territory-coastline.ts\` 的 \`decodeLandRings\`。
 */
`;
const body = `export const LAND_MASK_ORIGIN: readonly [number, number] = [${ORIGIN[0]}, ${ORIGIN[1]}];
export const LAND_MASK_TILE = ${TILE};
export const LAND_MASK_COLS = ${COLS};
export const LAND_MASK_ROWS = ${ROWS};

/** [col, row, kind, payload]，按 row、col 升序。 */
export const LAND_MASK_TILES: ReadonlyArray<readonly [number, number, number, string]> = [
${lines.join("\n")}
];
`;
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, header + body);
console.error(
  "写出",
  output,
  (fs.statSync(output).size / 1024).toFixed(1),
  "KB",
  JSON.stringify(kinds),
);
