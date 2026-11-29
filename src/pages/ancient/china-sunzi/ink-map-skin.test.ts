import { describe, expect, it } from "vitest";
import { BATTLES } from "./battles";
import type { SandPalette } from "./ink-figures";
import { boardToWorld } from "./ink-landscape";
import {
  boardToSkinPixel,
  getMapSkin,
  mapSkinKey,
  regionHeld,
  riverPixels,
  SKIN_HEIGHT,
  SKIN_WIDTH,
  skinPixelToWorld,
  worldToSkinPixel,
} from "./ink-map-skin";

const palette: SandPalette = {
  a: { getHexString: () => "c0392b", clone: () => palette.a } as unknown as SandPalette["a"],
  b: { getHexString: () => "34495e", clone: () => palette.b } as unknown as SandPalette["b"],
  ink: { getHexString: () => "1f1e1a", clone: () => palette.ink } as unknown as SandPalette["ink"],
  ochre: {
    getHexString: () => "8a6d3b",
    clone: () => palette.ochre,
  } as unknown as SandPalette["ochre"],
  paper: {
    getHexString: () => "f2efe6",
    clone: () => palette.paper,
  } as unknown as SandPalette["paper"],
};

describe("水墨舆图皮肤", () => {
  it("画布像素与世界坐标互逆，画布上边是北（-z）", () => {
    const world = skinPixelToWorld(SKIN_WIDTH / 2, SKIN_HEIGHT / 2);
    expect(world.x).toBeCloseTo(0);
    expect(world.z).toBeCloseTo(0);
    expect(skinPixelToWorld(SKIN_WIDTH / 2, 0).z).toBeCloseTo(-14);
    const roundTrip = worldToSkinPixel(world.x, world.z);
    expect(roundTrip.px).toBeCloseTo(SKIN_WIDTH / 2);
    expect(roundTrip.py).toBeCloseTo(SKIN_HEIGHT / 2);
    const fromBoard = boardToSkinPixel(500, 320);
    expect(fromBoard.px).toBeCloseTo(SKIN_WIDTH / 2);
    expect(fromBoard.py).toBeCloseTo(SKIN_HEIGHT / 2);
  });

  it("河流的控制点烘成同一条平滑画布折线", () => {
    const battle = BATTLES[0];
    const rivers = riverPixels(battle);
    expect(rivers).toHaveLength(battle.rivers.length);
    rivers.forEach((river, index) => {
      expect(river.pixels.length).toBeGreaterThan(battle.rivers[index].points.length);
      expect(
        river.pixels.every(
          ([px, py]) => px >= 0 && px <= SKIN_WIDTH && py >= 0 && py <= SKIN_HEIGHT,
        ),
      ).toBe(true);
    });
    expect(riverPixels(battle)).toEqual(rivers);
  });

  it("缓存键随幕次、控区与令牌色变化", () => {
    const battle = BATTLES[0];
    const step = battle.steps[0];
    const first = mapSkinKey(battle, step, palette);
    expect(mapSkinKey(battle, step, palette)).toBe(first);
    expect(mapSkinKey(battle, battle.steps[1], palette)).not.toBe(first);
    expect(mapSkinKey(battle, { ...step, held: [] }, palette)).not.toBe(first);
  });

  it("烘焙结果可缓存：同数据同令牌色复用同一画布，换幕重新烘焙", () => {
    const battle = BATTLES[0];
    const step = battle.steps[0];
    const first = getMapSkin(battle, step, palette);
    const second = getMapSkin(battle, step, palette);
    expect(second.canvas).toBe(first.canvas);
    expect(second.seed).toBe(first.seed);
    const nextStep = getMapSkin(battle, battle.steps[1], palette);
    expect(nextStep.canvas).not.toBe(first.canvas);
  });

  it("控区归属口径与纸上套染一致", () => {
    const battle = BATTLES[0];
    const step = battle.steps[0];
    const region = battle.regions[0];
    const center = region.points.reduce(
      (sum, point) => [
        sum[0] + point[0] / region.points.length,
        sum[1] + point[1] / region.points.length,
      ],
      [0, 0],
    );
    const world = boardToWorld([center[0], center[1]]);
    const expected = step.held.includes(region.id);
    expect(regionHeld(battle, step, world.x, world.z)).toBe(expected);
  });
});
