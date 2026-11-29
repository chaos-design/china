import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { BATTLES } from "./battles";
import {
  buildArmyArrow,
  moveLabel,
  placeSide,
  type SandPalette,
  sideColor,
  unitFacing,
  unitJitter,
} from "./ink-figures";

const palette: SandPalette = {
  a: new THREE.Color("#c0392b"),
  b: new THREE.Color("#34495e"),
  ink: new THREE.Color("#1f1e1a"),
  ochre: new THREE.Color("#8a6d3b"),
  paper: new THREE.Color("#f2efe6"),
};

describe("水墨令箭与行动箭语义", () => {
  it("朱黛两色分别对应我军与敌军", () => {
    expect(sideColor("a", palette).getHexString()).toBe(palette.a.getHexString());
    expect(sideColor("b", palette).getHexString()).toBe(palette.b.getHexString());
    expect(placeSide({ id: "x", kind: "city", name: "西", x: 400, y: 300 })).toBe("a");
    expect(placeSide({ id: "y", kind: "city", name: "东", x: 700, y: 300 })).toBe("b");
  });

  it("部队朝向随本方行动走，缺省按阵营朝对手", () => {
    const battle = BATTLES[0];
    const step = battle.steps.find((item) => item.moves.length > 0) ?? battle.steps[0];
    const unit = step.units[0];
    const related = step.moves.find((move) => move.side === unit.side);
    if (related) {
      expect(unitFacing(unit, step.moves)).toBeCloseTo(
        Math.atan2(related.to[0] - unit.x, related.to[1] - unit.y),
      );
    }
    expect(unitFacing(unit, [])).toBeCloseTo(unit.side === "a" ? Math.PI / 2 : -Math.PI / 2);
  });

  it("同一支部队的抖动量稳定，机动牌口径与数据一致", () => {
    expect(unitJitter("wei-left")).toBe(unitJitter("wei-left"));
    expect(unitJitter("wei-left")).not.toBe(unitJitter("wei-right"));
    const move = { id: "m", kind: "advance", side: "a", from: [0, 0], to: [1, 1] } as const;
    expect(moveLabel(move)).toBe("进攻");
    expect(moveLabel({ ...move, kind: "pursuit" })).toBe("追击");
  });

  it("令箭是有尖头的平面箭头，不依赖拟人几何", () => {
    const battle = BATTLES[0];
    const unit = battle.steps[0].units[0];
    const arrow = buildArmyArrow(unit, palette, 0);
    expect(arrow.rotation.y).toBe(0);
    expect(arrow.children.length).toBeGreaterThanOrEqual(4);
    expect(
      arrow.children.every((child) => child instanceof THREE.Mesh || child instanceof THREE.Line),
    ).toBe(true);
  });
});
