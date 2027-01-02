import { describe, expect, it } from "vitest";
import { type LandGrid, rasterizePolygon } from "./territory-coastline";
import { fillTerritoryGaps, traceRegionRings } from "./territory-gap-fill";
import {
  clipPolygonToBox,
  type Polygon,
  pointInPolygon,
  type Ring,
  ringArea,
  unionPolygons,
} from "./territory-geometry";

/** 合成陆地栅格：原点 (0, 0)，north 向上，默认整片是陆地；sea 内的海格为 0。 */
function landGrid(
  cols = 140,
  rows = 120,
  sea: [number, number, number, number] | null = null,
): LandGrid {
  const data = new Uint8Array(cols * rows).fill(1);
  if (sea) {
    const [w, s, e, n] = sea;
    const north = rows * 0.1;
    for (let r = Math.floor((north - n) / 0.1); r < Math.floor((north - s) / 0.1); r += 1) {
      for (let c = Math.floor(w / 0.1); c < Math.floor(e / 0.1); c += 1) data[r * cols + c] = 0;
    }
  }
  return { cell: 0.1, cols, rows, west: 0, north: rows * 0.1, data };
}

function square(w: number, s: number, e: number, n: number): Polygon {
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

function owners(fills: readonly Polygon[][], point: [number, number]): number[] {
  const result: number[] = [];
  fills.forEach((polygons, index) => {
    for (const polygon of polygons) {
      if (pointInPolygon(point, polygon)) result.push(index);
    }
  });
  return result;
}

function signedArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

describe("fillTerritoryGaps · 栅格 Voronoi 接壤回填", () => {
  it("两国之间的缝隙按最近边界一分为二，两侧都在回填距离内才填", () => {
    const grid = landGrid();
    // A=[1,4]×[4,8]，B=[6,9]×[4,8]：中间 2° 宽的缝隙，reach=2.4 刚好覆盖。
    const fills = fillTerritoryGaps([[square(1, 4, 4, 8)], [square(6, 4, 9, 8)]], [], {
      land: grid,
      reach: 2.4,
    });
    expect(owners(fills, [4.6, 6])).toEqual([0]);
    expect(owners(fills, [5.4, 6])).toEqual([1]);
    expect(owners(fills, [4.9, 6])).toEqual([0]);
    expect(owners(fills, [5.1, 6])).toEqual([1]);
    // 两侧各自只长到缝隙中线附近，不会整块塞给一国。
    const areaA = fills[0].reduce((sum, polygon) => sum + ringArea(polygon[0]), 0);
    const areaB = fills[1].reduce((sum, polygon) => sum + ringArea(polygon[0]), 0);
    expect(areaA).toBeGreaterThan(1.5);
    expect(areaB).toBeGreaterThan(1.5);
    expect(Math.abs(areaA - areaB)).toBeLessThan(1.2);
    // 回填面是合法闭合环：外环逆时针，首尾重合。
    for (const polygon of [...fills[0], ...fills[1]]) {
      const outer = polygon[0];
      expect(outer[0]).toEqual(outer[outer.length - 1]);
      expect(signedArea(outer)).toBeGreaterThan(0);
      for (const hole of polygon.slice(1)) expect(signedArea(hole)).toBeLessThan(0);
    }
  });

  it("缝宽超过回填距离就不算接壤：两国谁也不向外单侧铺色，整条缝隙保持无主", () => {
    const grid = landGrid();
    // 缝宽恰好等于 reach（2.4°）：缝里每格到两国的距离都在 reach 内，整条填平。
    const edge = fillTerritoryGaps([[square(0, 4, 3, 8)], [square(5.4, 4, 8.4, 8)]], [], {
      land: grid,
      reach: 2.4,
    });
    expect(owners(edge, [3.2, 6])).toEqual([0]);
    expect(owners(edge, [5.2, 6])).toEqual([1]);
    // 再宽 0.6°：贴着每国边界的格子离对面已超过 reach，谁也不填——不是接壤。
    const far = fillTerritoryGaps([[square(0, 4, 3, 8)], [square(6, 4, 9, 8)]], [], {
      land: grid,
      reach: 2.4,
    });
    expect(far.every((polygons) => polygons.length === 0)).toBe(true);
    expect(owners(far, [3.5, 6])).toEqual([]);
    expect(owners(far, [6, 6])).toEqual([]);
  });

  it("回填面向本国压进一格：与本国面求并必相连，不会差一条亚格缝变成孤块", () => {
    const grid = landGrid();
    const a = square(1, 4, 4, 8);
    const b = square(6, 4, 9, 8);
    const fills = fillTerritoryGaps([[a], [b]], [], { land: grid, reach: 2.4 });
    // 紧贴 A 东边界内侧的点在 A 的回填面里（矢量层求并后由 A 吸收）。
    expect(owners(fills, [3.95, 6])).toEqual([0]);
    expect(owners(fills, [6.05, 6])).toEqual([1]);
    for (const [polygons, own] of [
      [fills[0], a],
      [fills[1], b],
    ] as const) {
      const merged = unionPolygons([...polygons, own]);
      expect(merged).toHaveLength(1);
      expect(ringArea(merged[0][0])).toBeGreaterThan(ringArea(own[0]) + 1);
    }
  });

  it("只有一两格宽的细缝也整条填平：两侧回填互相咬合，缝里不剩无主格", () => {
    const grid = landGrid();
    const a = square(1, 4, 4, 8);
    const b = square(4.2, 4, 7.2, 8);
    const fills = fillTerritoryGaps([[a], [b]], [], { land: grid, reach: 2.4 });
    const mergedA = unionPolygons([...fills[0], a]);
    const mergedB = unionPolygons([...fills[1], b]);
    expect(mergedA).toHaveLength(1);
    expect(mergedB).toHaveLength(1);
    for (const y of [4.5, 5, 6, 7, 7.5]) {
      expect(pointInPolygon([4.08, y], mergedA[0])).toBe(true);
      expect(pointInPolygon([4.12, y], mergedB[0])).toBe(true);
    }
  });

  it("cover：缝已被最终面全部盖住时不回填；只盖住一部分时照常分缝，回填环只环绕露出的部分", () => {
    const grid = landGrid();
    const a = square(1, 4, 4, 8);
    const b = square(6, 4, 9, 8);
    // 最终面盖住了整片陆地（缝早被外扩封死）：栅格上不必为它产生任何回填。
    const covered = fillTerritoryGaps([[a], [b]], [], {
      land: grid,
      reach: 2.4,
      cover: [[square(0, 0, 14, 12)]],
    });
    expect(covered.every((polygons) => polygons.length === 0)).toBe(true);
    // 最终面只长了 0.5°：缝的中段 4.5–5.5 仍露在外面，按最近分给两侧。
    const partial = fillTerritoryGaps([[a], [b]], [], {
      land: grid,
      reach: 2.4,
      cover: [[square(1, 3, 4.5, 9)], [square(5.5, 3, 9, 9)]],
    });
    expect(owners(partial, [4.7, 6])).toEqual([0]);
    expect(owners(partial, [5.3, 6])).toEqual([1]);
    // 回填环只在露出的缝附近（两格之内），不会把已被最终面盖住的大片地带也画进去。
    expect(owners(partial, [4.15, 6])).toEqual([]);
    expect(owners(partial, [5.85, 6])).toEqual([]);
  });

  it("只贴着一国的无主陆地不铺色：单侧外扩不是接壤", () => {
    const grid = landGrid();
    const fills = fillTerritoryGaps([[square(2, 2, 6, 6)], [square(9.6, 2, 13, 6)]], [], {
      land: grid,
      reach: 1.5,
    });
    // 两国之间（x 6..9.6，宽 3.6° > 2×1.5）不填；远离对方的另一侧更不填。
    expect(owners(fills, [6.5, 4])).toEqual([]);
    expect(owners(fills, [1.2, 4])).toEqual([]);
    expect(owners(fills, [3.5, 7.5])).toEqual([]);
    expect(fills.every((polygons) => polygons.length === 0)).toBe(true);
  });

  it("海上不填：隔海相望的两国不会把海峡铺成陆地", () => {
    // 海域 x∈[5,7)：A 止于 5，B 始于 7，两岸相望。
    const grid = landGrid(140, 120, [5, 0, 7, 12]);
    const fills = fillTerritoryGaps([[square(1, 3, 5, 9)], [square(7, 3, 11, 9)]], [], {
      land: grid,
      reach: 3,
    });
    expect(owners(fills, [6, 6])).toEqual([]);
    expect(owners(fills, [5.5, 4])).toEqual([]);
    expect(owners(fills, [6.5, 8])).toEqual([]);
    // 回填面向外膨胀一格时允许压住岸线格（矢量层随后按真实岸线裁回），但不会越过
    // 一格（0.1°）以上伸进海峡。
    const deep = [...fills[0], ...fills[1]].some((polygon) =>
      polygon[0].some(([lng]) => lng > 5.15 && lng < 6.85),
    );
    expect(deep).toBe(false);
  });

  it("被政权四面围合的封闭缝隙整块填平，不受回填距离限制", () => {
    const grid = landGrid();
    // A 是 [1,13]×[1,11] 的大方块，中间挖 [4,9]×[3,8] 的洞；B 是洞里的小方块。
    const a: Polygon = [
      square(1, 1, 13, 11)[0],
      [
        [4, 3],
        [4, 8],
        [9, 8],
        [9, 3],
        [4, 3],
      ],
    ];
    const fills = fillTerritoryGaps([[a], [square(4.5, 3.5, 6.5, 5.5)]], [], {
      land: grid,
      reach: 1,
    });
    // 洞的远端 (8.5, 7.5) 离 B 超过 reach，但洞被 A 围合：应当被填上。
    expect(owners(fills, [8.5, 7.5]).length).toBe(1);
    expect(owners(fills, [5, 4])).toEqual([]);
    // 填完以后 A ∪ B ∪ 回填 的并集没有洞。
    const all = [...fills[0], ...fills[1], a, square(4.5, 3.5, 6.5, 5.5)];
    const holes = unionPolygons(all).flatMap((polygon) => polygon.slice(1));
    expect(holes.filter((ring) => ringArea(ring) >= 0.05)).toEqual([]);
  });

  it("起义 / 割据地块（blocked）挖出的洞保留给地块铺色，不回填", () => {
    const grid = landGrid();
    const zone = square(4.5, 4.5, 6.5, 6.5);
    // A=[2,7]×[3,8] 挖出地块的洞；B 在 9 以外，地块处于两国 reach 之内。
    const a: Polygon = [
      square(2, 3, 7, 8)[0],
      [
        [4.5, 4.5],
        [4.5, 6.5],
        [6.5, 6.5],
        [6.5, 4.5],
        [4.5, 4.5],
      ],
    ];
    const fills = fillTerritoryGaps([[a], [square(9, 3, 12, 8)]], [zone], {
      land: grid,
      reach: 2.5,
    });
    expect(owners(fills, [5.5, 5.5])).toEqual([]);
  });

  it("三国并立时缝隙各自归最近的政权", () => {
    const grid = landGrid();
    const fills = fillTerritoryGaps(
      [[square(1, 4, 4, 8)], [square(6, 4, 9, 8)], [square(11, 4, 14, 8)]],
      [],
      { land: grid, reach: 2.4 },
    );
    expect(owners(fills, [4.6, 6])).toEqual([0]);
    expect(owners(fills, [5.4, 6])).toEqual([1]);
    expect(owners(fills, [9.4, 6])).toEqual([1]);
    expect(owners(fills, [10.6, 6])).toEqual([2]);
  });

  it("只有一个政权或没有政权时不做任何事", () => {
    const grid = landGrid();
    expect(fillTerritoryGaps([[square(1, 1, 3, 3)]], [], { land: grid })).toEqual([[]]);
    expect(fillTerritoryGaps([], [], { land: grid })).toEqual([]);
    expect(fillTerritoryGaps([[], []], [], { land: grid })).toEqual([[], []]);
  });

  it("回填距离为零时什么都不填（只剩封闭缝隙）", () => {
    const grid = landGrid();
    const fills = fillTerritoryGaps([[square(1, 4, 4, 8)], [square(6, 4, 9, 8)]], [], {
      land: grid,
      reach: 0,
    });
    expect(fills.every((polygons) => polygons.length === 0)).toBe(true);
  });
});

describe("fillTerritoryGaps · 基础栅格件", () => {
  it("rasterizePolygon 按格心判定，洞不填", () => {
    const grid = landGrid(100, 100);
    grid.data.fill(0);
    const polygon: Polygon = [square(1, 1, 4, 4)[0], square(2, 2, 3, 3)[0]];
    rasterizePolygon(grid.data, grid.cols, grid.rows, grid.west, grid.north, grid.cell, 7, polygon);
    const at = (lng: number, lat: number) =>
      grid.data[
        Math.floor((grid.north - lat) / grid.cell) * grid.cols + Math.floor(lng / grid.cell)
      ];
    expect(at(1.5, 1.5)).toBe(7);
    expect(at(3.5, 3.5)).toBe(7);
    expect(at(2.5, 2.5)).toBe(0);
    expect(at(0.5, 2.5)).toBe(0);
    expect(at(4.5, 2.5)).toBe(0);
  });

  it("traceRegionRings：单格外环逆时针，带洞的区域外环与洞成对", () => {
    const single = traceRegionRings((c, r) => c === 2 && r === 2, 0, 5, 0, 5);
    expect(single).toHaveLength(1);
    expect(single[0]).toHaveLength(4);
    const withHole = traceRegionRings(
      (c, r) => c >= 1 && c <= 4 && r >= 1 && r <= 4 && !(c === 2 && r === 2),
      0,
      6,
      0,
      6,
    );
    expect(withHole).toHaveLength(2);
    const areas = withHole.map((corners) => {
      // 角点坐标 y 向下：翻转成经纬度后再算有向面积。
      return signedArea(corners.map(([x, y]) => [x, -y] as [number, number]));
    });
    expect(areas.filter((area) => area > 0)).toHaveLength(1);
    expect(areas.filter((area) => area < 0)).toHaveLength(1);
  });

  it("clipPolygonToBox：按包围盒切陆地连通块，洞同样被切", () => {
    const land: Polygon = [square(0, 0, 10, 10)[0], square(3, 3, 5, 5)[0]];
    const clipped = clipPolygonToBox(land, { w: 4, s: 4, e: 8, n: 8 });
    // 返回的是单个多边形 [外环, ...洞]：外环被切到盒边，洞被切成 [4,5]×[4,5]。
    expect(clipped).toHaveLength(2);
    expect(Math.min(...clipped[0].map((p) => p[0]))).toBe(4);
    expect(Math.max(...clipped[0].map((p) => p[0]))).toBe(8);
    expect(Math.min(...clipped[1].map((p) => p[0]))).toBe(4);
    expect(Math.max(...clipped[1].map((p) => p[0]))).toBe(5);
    expect(clipped[0][0]).toEqual(clipped[0][clipped[0].length - 1]);
    // 完全在盒外的多边形被切空。
    expect(clipPolygonToBox(square(0, 0, 2, 2), { w: 4, s: 4, e: 8, n: 8 })).toEqual([]);
  });
});
