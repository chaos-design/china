import { describe, expect, it } from "vitest";

import {
  boardToWorld,
  facingAngle,
  hashSeed,
  mistBands,
  PAPER_Y,
  pineClusters,
  pointInPolygon,
  ridgeLines,
  seededRandom,
  sideFacingAngle,
  smoothInkPath,
} from "./ink-landscape";

describe("水墨舆图底稿", () => {
  it("棋盘中心映射到纸面原点，四周对称，纸面保持平铺", () => {
    expect(boardToWorld([500, 320])).toEqual({ x: 0, z: 0 });
    expect(boardToWorld([1000, 320]).x).toBeCloseTo(20);
    expect(boardToWorld([0, 320]).x).toBeCloseTo(-20);
    expect(PAPER_Y).toBeGreaterThan(0);
  });

  it("同一底稿给出同一套山脊、云气与松林", () => {
    const first = ridgeLines(hashSeed("ma-ling"));
    const second = ridgeLines(hashSeed("ma-ling"));
    expect(first).toEqual(second);
    expect(first).toHaveLength(3);
    expect(first.every((ridge) => ridge.points.length > 8)).toBe(true);
    expect(
      first.every((ridge) => ridge.points.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)),
    ).toBe(true);
    expect(mistBands(hashSeed("ma-ling"))).toEqual(mistBands(hashSeed("ma-ling")));
    expect(pineClusters(hashSeed("ma-ling"))).toEqual(pineClusters(hashSeed("ma-ling")));
  });

  it("不同底稿不共用同一张山水", () => {
    expect(ridgeLines(hashSeed("gui-ling"))).not.toEqual(ridgeLines(hashSeed("ma-ling")));
  });

  it("随机数发生器可复现且落在 [0,1)", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    for (let index = 0; index < 8; index += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("河流细分保留首尾控制点且逐段加密", () => {
    const points = [
      [100, 100],
      [300, 180],
      [500, 140],
    ] as const;
    const smooth = smoothInkPath(points, 4);
    expect(smooth[0]).toEqual(points[0]);
    expect(smooth[smooth.length - 1]).toEqual(points[points.length - 1]);
    expect(smooth).toHaveLength(9);
    expect(smoothInkPath([points[0]])).toEqual([points[0]]);
  });

  it("射线法判定控区内外，边界按区外处理", () => {
    const square = [
      [400, 280],
      [600, 280],
      [600, 360],
      [400, 360],
    ] as const;
    expect(pointInPolygon(0, 0, square)).toBe(true);
    expect(pointInPolygon(5, 0, square)).toBe(false);
    expect(pointInPolygon(0, 2, square)).toBe(false);
  });

  it("箭头朝向取目标方向，缺省按阵营面向对手", () => {
    expect(facingAngle([0, 0], [0, 10])).toBeCloseTo(0);
    expect(facingAngle([0, 0], [10, 0])).toBeCloseTo(Math.PI / 2);
    expect(sideFacingAngle("a")).toBeCloseTo(Math.PI / 2);
    expect(sideFacingAngle("b")).toBeCloseTo(-Math.PI / 2);
  });
});
