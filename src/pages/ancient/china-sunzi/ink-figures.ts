import * as THREE from "three";

import { boardToWorld, facingAngle, PAPER_Y, sideFacingAngle } from "./ink-landscape";
import type { Move, Place, Side, Unit, UnitBranch } from "./types";

export interface SandPalette {
  ink: THREE.Color;
  paper: THREE.Color;
  a: THREE.Color;
  b: THREE.Color;
  ochre: THREE.Color;
}

export function sideColor(side: Side, palette: SandPalette): THREE.Color {
  return side === "a" ? palette.a : palette.b;
}

/** 营垒按棋盘左右归属阵营：西路为本营，东路为敌营，与主攻方向一致。 */
export function placeSide(place: Place): Side {
  return place.x < 500 ? "a" : "b";
}

const geometryCache = new Map<string, THREE.BufferGeometry>();

function sharedGeometry(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = make();
    geometry.userData.shared = true;
    geometryCache.set(key, geometry);
  }
  return geometry;
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>();

/** 缓存式标准材质：换幕重建时同参数的原件全场景共享一份。 */
export function standard(color: THREE.Color, roughness = 0.66, metalness = 0.04) {
  const key = `${color.getHexString()}-${roughness}-${metalness}`;
  let material = materialCache.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color: color.clone(),
      roughness,
      metalness,
      side: THREE.DoubleSide,
    });
    material.userData.shared = true;
    materialCache.set(key, material);
  }
  return material;
}

const box = (w: number, h: number, d: number) =>
  sharedGeometry(`box${w}-${h}-${d}`, () => new THREE.BoxGeometry(w, h, d));
function add(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Color,
  position: readonly [number, number, number],
  rotation?: readonly [number, number, number],
) {
  const mesh = new THREE.Mesh(
    geometry,
    material instanceof THREE.Color ? standard(material) : material,
  );
  mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  group.add(mesh);
  return mesh;
}

/** 由 id 派生的确定性微扰：同一次布阵每次重建完全一致。 */
export function unitJitter(id: string): number {
  let seed = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    seed = (seed ^ id.charCodeAt(index)) >>> 0;
    seed = (seed * 16777619) >>> 0;
  }
  return ((seed >>> 8) % 1000) / 1000;
}

/* ------------------------------------------------------------------ */
/*  Army arrows: the troops themselves are brush-drawn arrow markers.   */
/*  Only the arrowhead carries the side colour (朱 / 黛), the tail is    */
/*  ink; the point is always the direction of the attack.                */
/* ------------------------------------------------------------------ */

/** 令箭形：局部 +y 是箭头方向；几何翻转后落在纸面（+y 朝上）。 */
function arrowShape(length: number, spread: number, tail: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-spread * 0.55, tail);
  shape.lineTo(spread * 0.55, tail);
  shape.lineTo(spread * 0.4, -length * 0.28);
  shape.lineTo(spread, -length * 0.36);
  shape.lineTo(0, -length);
  shape.lineTo(-spread, -length * 0.36);
  shape.lineTo(-spread * 0.4, -length * 0.28);
  shape.closePath();
  return shape;
}

function flatArrowGeometry(length: number, spread: number, tail: number): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(arrowShape(length, spread, tail));
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** 兵种只换箭羽后的小符号，不画拟人军士。 */
function branchMarkPoints(branch: UnitBranch): Array<[number, number]> {
  const y = 0.38;
  switch (branch) {
    case "infantry":
      return [
        [-0.22, y - 0.18],
        [0.22, y + 0.18],
        [0.22, y - 0.18],
        [-0.22, y + 0.18],
      ];
    case "crossbow":
      return Array.from({ length: 9 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        return [Math.cos(angle) * 0.2, y + Math.sin(angle) * 0.2] as [number, number];
      });
    case "cavalry":
      return [
        [-0.25, y - 0.18],
        [0.25, y + 0.18],
      ];
    case "chariot":
      return [
        [-0.13, y - 0.2],
        [-0.13, y + 0.2],
        [0.13, y - 0.2],
        [0.13, y + 0.2],
      ];
    case "navy":
      return Array.from({ length: 7 }, (_, index) => {
        const t = index / 6;
        return [(t - 0.5) * 0.5, y - 0.1 + Math.sin(t * Math.PI) * 0.16] as [number, number];
      });
  }
}

/** 一支部队 = 墨色箭身 + 阵营色箭头 + 兵种箭羽符号，浮在纸面上。 */
export function buildArmyArrow(unit: Unit, palette: SandPalette, facing: number): THREE.Group {
  const group = new THREE.Group();
  const tone = sideColor(unit.side, palette);
  const jitter = unitJitter(unit.id);

  const outline = new THREE.Mesh(
    sharedGeometry("army-arrow-outline", () => flatArrowGeometry(1.28, 0.52, 0.62)),
    standard(palette.ink.clone().lerp(tone, 0.2), 0.82),
  );
  outline.scale.setScalar(1.09);
  outline.position.y = 0.008;
  group.add(outline);

  const body = new THREE.Mesh(
    sharedGeometry("army-arrow-body", () => flatArrowGeometry(1.28, 0.52, 0.62)),
    standard(palette.paper.clone().lerp(palette.ink, 0.16 + jitter * 0.08), 0.92),
  );
  body.position.y = 0.018;
  group.add(body);

  const head = new THREE.Mesh(
    sharedGeometry("army-arrow-head", () => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.5, -0.44);
      shape.lineTo(0, -1.17);
      shape.lineTo(0.5, -0.44);
      shape.lineTo(0, -0.2);
      shape.closePath();
      const geometry = new THREE.ShapeGeometry(shape);
      geometry.rotateX(-Math.PI / 2);
      return geometry;
    }),
    standard(tone, 0.52),
  );
  head.position.y = 0.03;
  group.add(head);

  const mark = branchMarkPoints(unit.branch);
  const points = mark.map(([x, z]) => new THREE.Vector3(x, 0.045, z));
  const markGeometry = new THREE.BufferGeometry().setFromPoints(points);
  const markLine = new THREE.LineSegments(
    markGeometry,
    new THREE.LineBasicMaterial({ color: palette.ink.clone().lerp(tone, 0.35) }),
  );
  group.add(markLine);

  // 箭尾一方小小的阵营印：即便在俯视下也能区分敌我。
  const seal = new THREE.Mesh(
    sharedGeometry("army-arrow-seal", () => new THREE.CircleGeometry(0.11, 14)),
    standard(tone, 0.6),
  );
  seal.rotation.x = -Math.PI / 2;
  seal.position.set(0, 0.04, 0.52);
  group.add(seal);

  group.rotation.y = facing;
  return group;
}

/** 城郭：墨笔勾勒的小城台，都邑加一重檐，隘口画成双阙。 */
export function buildStronghold(place: Place, palette: SandPalette): THREE.Group {
  const group = new THREE.Group();
  const tone = sideColor(placeSide(place), palette);
  const stone = palette.paper.clone().lerp(palette.ink, 0.26);

  if (place.kind === "pass") {
    for (const x of [-0.3, 0.3]) {
      add(group, box(0.2, 0.34, 0.2), standard(stone), [x, 0.17, 0]);
      add(group, box(0.28, 0.05, 0.28), standard(palette.ink, 0.8), [x, 0.36, 0]);
    }
    add(group, box(0.7, 0.06, 0.14), standard(stone), [0, 0.1, 0]);
  } else {
    const size = place.kind === "capital" ? 0.86 : 0.66;
    add(group, box(size, 0.12, size), standard(stone), [0, 0.06, 0]);
    add(group, box(size + 0.1, 0.03, size + 0.1), standard(palette.ink, 0.82), [0, 0.13, 0]);
    const corner = size / 2 - 0.08;
    for (const x of [-corner, corner]) {
      for (const z of [-corner, corner]) {
        add(group, box(0.09, 0.2, 0.09), standard(stone), [x, 0.2, z]);
      }
    }
    add(group, box(0.14, 0.09, 0.03), standard(palette.ink, 0.88), [0, 0.06, size / 2]);
    if (place.kind === "capital") {
      add(group, box(0.32, 0.22, 0.32), standard(stone.clone().lerp(tone, 0.16)), [0, 0.28, 0]);
      add(group, box(0.44, 0.04, 0.44), standard(palette.ink, 0.78), [0, 0.41, 0]);
    }
  }
  return group;
}

/* ------------------------------------------------------------------ */
/*  Brush-stroke movement arrows: ink at the tail, side colour at the   */
/*  point.  The gradient itself tells the reader which way each side    */
/*  is attacking; line style tells the kind of manoeuvre.               */
/* ------------------------------------------------------------------ */

const ARROW_LIFT = PAPER_Y + 0.1;

interface ArrowSpec {
  widthTail: number;
  widthBody: number;
  headLength: number;
  headSpread: number;
}

const ARROW_SPECS: Record<Move["kind"], ArrowSpec> = {
  advance: { headLength: 0.66, headSpread: 2.5, widthBody: 0.2, widthTail: 0.52 },
  flank: { headLength: 0.66, headSpread: 2.5, widthBody: 0.2, widthTail: 0.52 },
  feint: { headLength: 0.5, headSpread: 2.1, widthBody: 0.14, widthTail: 0.24 },
  pursuit: { headLength: 0.62, headSpread: 2.3, widthBody: 0.17, widthTail: 0.32 },
};

const CURVE_BEND: Record<Move["kind"], number> = {
  advance: 0.08,
  feint: 0.22,
  flank: 0.34,
  pursuit: 0.12,
};

function arrowPointAt(curve: THREE.QuadraticBezierCurve3, t: number): THREE.Vector3 {
  const point = curve.getPoint(t);
  point.y = ARROW_LIFT;
  return point;
}

/**
 * 一段平铺的渐宽笔锋：尾端墨色最重，越接近箭头越染上阵营色。
 * 顶点色在几何里烘焙，不依赖贴图也不影响主题切换后的重绘。
 */
function arrowSegmentGeometry(
  arrowCurve: THREE.QuadraticBezierCurve3,
  tStart: number,
  tEnd: number,
  spec: ArrowSpec,
  tone: THREE.Color,
  ink: THREE.Color,
): THREE.BufferGeometry {
  const steps = 22;
  const positions: number[] = [];
  const colors: number[] = [];
  const pushTriangle = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    ca: THREE.Color,
    cb: THREE.Color,
    cc: THREE.Color,
  ) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  const rows: Array<{ left: THREE.Vector3; right: THREE.Vector3; color: THREE.Color }> = [];
  const bodySteps = tEnd - tStart < 0.01 ? 0 : steps;
  for (let index = 0; index <= bodySteps; index += 1) {
    const t = tStart + ((tEnd - tStart) * index) / steps;
    const point = arrowPointAt(arrowCurve, t);
    const tangent = arrowCurve.getTangent(t).setY(0).normalize();
    const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const k = (index / steps) ** 1.4;
    const width = THREE.MathUtils.lerp(spec.widthTail, spec.widthBody, k);
    rows.push({
      left: point.clone().addScaledVector(perp, width / 2),
      right: point.clone().addScaledVector(perp, -width / 2),
      color: ink.clone().lerp(tone, 0.18 + t * 0.62),
    });
  }
  for (let index = 0; index < bodySteps; index += 1) {
    const row = rows[index];
    const next = rows[index + 1];
    pushTriangle(row.left, next.left, row.right, row.color, next.color, row.color);
    pushTriangle(row.right, next.left, next.right, row.color, next.color, next.color);
  }

  const end = arrowPointAt(arrowCurve, tEnd);
  const tangent = arrowCurve.getTangent(tEnd).setY(0).normalize();
  const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);
  const tip = end.clone().addScaledVector(tangent, spec.headLength);
  const headColor = tone.clone();
  const baseL = end.clone().addScaledVector(perp, (spec.widthBody * spec.headSpread) / 2);
  const baseR = end.clone().addScaledVector(perp, (-spec.widthBody * spec.headSpread) / 2);
  const wingL = end
    .clone()
    .addScaledVector(perp, spec.widthBody * spec.headSpread * 1.1)
    .addScaledVector(tangent, -spec.headLength * 0.38);
  const wingR = end
    .clone()
    .addScaledVector(perp, -spec.widthBody * spec.headSpread * 1.1)
    .addScaledVector(tangent, -spec.headLength * 0.38);
  pushTriangle(baseL, tip, baseR, headColor, headColor, headColor);
  pushTriangle(baseL, wingL, tip, headColor, headColor, headColor);
  pushTriangle(baseR, tip, wingR, headColor, headColor, headColor);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** 机动箭：朱/黛的箭头指向就是进攻方向，墨色尾锋逐渐过渡。 */
export function buildMove(move: Move, palette: SandPalette): THREE.Group {
  const group = new THREE.Group();
  const tone = sideColor(move.side, palette);
  const spec = ARROW_SPECS[move.kind];
  const from = boardToWorld(move.from);
  const to = boardToWorld(move.to);
  const start = new THREE.Vector3(from.x, 0, from.z);
  const end = new THREE.Vector3(to.x, 0, to.z);
  const middle = start.clone().lerp(end, 0.5);
  const delta = end.clone().sub(start);
  const bend = CURVE_BEND[move.kind];
  middle.x += -delta.z * bend;
  middle.z += delta.x * bend;
  const curve = new THREE.QuadraticBezierCurve3(start, middle, end);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: move.kind === "feint" ? 0.74 : 0.96,
    depthWrite: false,
  });

  const appendArrow = (path: THREE.QuadraticBezierCurve3, tStart: number, tEnd: number) => {
    const geometry = arrowSegmentGeometry(path, tStart, tEnd, spec, tone, palette.ink);
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
  };

  if (move.kind === "feint") {
    for (let index = 0; index < 6; index += 1) {
      const t0 = 0.02 + (index * 0.78) / 6;
      appendArrow(curve, t0, Math.min(t0 + 0.075, 0.86));
    }
    appendArrow(curve, 0.88, 0.88);
  } else if (move.kind === "pursuit") {
    const offsetCurve = (offset: number) => {
      const shift = new THREE.Vector3(-delta.z, 0, delta.x).normalize().multiplyScalar(offset);
      return new THREE.QuadraticBezierCurve3(
        start.clone().add(shift),
        middle.clone().add(shift),
        end.clone().add(shift),
      );
    };
    appendArrow(offsetCurve(0.12), 0.02, 0.9);
    appendArrow(offsetCurve(-0.12), 0.02, 0.9);
    appendArrow(offsetCurve(0), 0.9, 0.9);
  } else {
    appendArrow(curve, 0.02, 0.92);
  }
  return group;
}

const MOVE_LABEL: Record<Move["kind"], string> = {
  advance: "进攻",
  flank: "迂回",
  feint: "佯动",
  pursuit: "追击",
};

/** 名牌上的小军标：只用于标注，不冒充古代军制考据。 */
function drawBranchMark(
  context: CanvasRenderingContext2D,
  branch: UnitBranch,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  context.save();
  context.strokeStyle = "rgba(30, 30, 30, 0.72)";
  context.lineWidth = 3;
  context.strokeRect(x, y, w, h);
  context.beginPath();
  switch (branch) {
    case "infantry":
      context.moveTo(x, y);
      context.lineTo(x + w, y + h);
      context.moveTo(x + w, y);
      context.lineTo(x, y + h);
      break;
    case "crossbow":
      context.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.18, 0, Math.PI * 2);
      break;
    case "cavalry":
      context.moveTo(x, y + h);
      context.lineTo(x + w, y);
      break;
    case "chariot":
      context.moveTo(x + w * 0.35, y);
      context.lineTo(x + w * 0.35, y + h);
      context.moveTo(x + w * 0.65, y);
      context.lineTo(x + w * 0.65, y + h);
      break;
    case "navy":
      context.moveTo(x, y + h * 0.42);
      context.quadraticCurveTo(x + w / 2, y + h * 1.25, x + w, y + h * 0.42);
      break;
  }
  context.stroke();
  context.restore();
}

type PlaqueGlyph = "place" | "unit" | "move";

/** 宣纸小签：一侧阵营色条，前置城郭/军标/箭形图元。 */
export function labelSprite(
  text: string,
  tone: THREE.Color,
  width = 2.3,
  glyph: PlaqueGlyph = "place",
  branch?: UnitBranch,
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 448;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "rgba(246, 243, 236, 0.95)";
    context.fillRect(6, 10, 436, 90);
    context.strokeStyle = "rgba(34, 32, 28, 0.42)";
    context.lineWidth = 3;
    context.strokeRect(6, 10, 436, 90);
    context.fillStyle = `#${tone.getHexString()}`;
    context.fillRect(12, 18, 9, 74);
    context.fillStyle = "rgba(30, 30, 30, 0.76)";
    if (glyph === "place") {
      context.fillRect(36, 42, 28, 27);
      context.fillRect(42, 36, 16, 7);
      context.fillRect(48, 48, 5, 18);
    } else if (glyph === "unit" && branch) {
      drawBranchMark(context, branch, 34, 38, 32, 34);
    } else {
      context.beginPath();
      context.moveTo(30, 55);
      context.lineTo(64, 40);
      context.lineTo(58, 55);
      context.lineTo(64, 70);
      context.closePath();
      context.fill();
    }
    context.fillStyle = "#24231f";
    context.font = '600 50px "Songti SC", "Noto Serif CJK SC", serif';
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 258, 56, 326);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.scale.set(width, width / 4, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function unitFacing(unit: Unit, moves: readonly Move[]): number {
  const related = moves.find((move) => move.side === unit.side);
  if (related) return facingAngle([unit.x, unit.y], related.to);
  return sideFacingAngle(unit.side);
}

export function moveLabel(move: Move): string {
  return MOVE_LABEL[move.kind];
}
