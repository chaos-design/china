import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";

import type { BattleStep, MapScene, Unit } from "./types";

/**
 * 博物馆式立体沙盘（3D 地形浮雕）。
 *
 * 复刻参考图：绿坡起伏的立体地台 + 树木 + 方块城堡 + 大红色进攻箭，
 * 装在木框玻璃罩里，以俯视三分之一的角度观赏。四幕推进时部队**行军**、
 * 行动箭**画出**、控区**换色**——像看一件动态展品。
 *
 * 这一层只负责 WebGL 渲染 + 镜头 + 行军补间；计谋/战史数据来自 MapScene。
 * jsdom 无 WebGL，故不参与单测（无头时 sand-table.tsx 回落 SVG 平面图）。
 */

export interface DioramaData {
  battle: MapScene;
  playing: boolean;
  step: BattleStep;
  view: "sand" | "top";
  zoom: number;
  speed: number;
  /** 首帧真正画到画布后回调一次，供上层撤掉「沙盘生成中」占位。 */
  onFirstFrame?: () => void;
}

export interface DioramaHandle {
  update(data: DioramaData): void;
  dispose(): void;
}

/** 棋盘坐标（0..1000 × 0..640）→ 世界坐标（x/z，y 为高度）。 */
const WORLD_W = 46;
const WORLD_D = 29;
const BOARD_CX = 500;
const BOARD_CY = 320;
const ZX = WORLD_W / 1000;
const ZZ = WORLD_D / 640;

const toX = (bx: number) => (bx - BOARD_CX) * ZX;
const toZ = (by: number) => (by - BOARD_CY) * ZZ;

function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashId(text: string) {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    seed = (seed ^ text.charCodeAt(i)) >>> 0;
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  return seed >>> 0;
}

/** 稳定的确定性高度场：几道丘陵叠起来，同一 battle 每次渲染一致。 */
function makeHeight(seed: number) {
  const random = mulberry32(seed);
  const hills: Array<{ h: number; r: number; up: boolean; x: number; z: number }> = [];
  for (let i = 0; i < 11; i += 1) {
    const up = i % 3 !== 1;
    hills.push({
      h: up ? 1.1 + random() * 1.6 : 0.5 + random() * 0.7,
      r: 3.0 + random() * 4.0,
      up,
      x: (random() - 0.5) * WORLD_W * 0.95,
      z: (random() - 0.5) * WORLD_D * 0.95,
    });
  }
  return (x: number, z: number) => {
    let y = 0;
    for (const hill of hills) {
      const dist = Math.hypot(x - hill.x, z - hill.z);
      const fall = Math.max(0, 1 - dist / hill.r);
      y += hill.up ? fall * fall * hill.h : -fall * hill.h * 0.5;
    }
    // 中央战事区压平，起伏集中在四周——看得清地形又不挡兵。
    const center = Math.hypot(x, z);
    if (center < 10) y *= 0.3 + (center / 10) * 0.7;
    const edge = Math.max(Math.abs(x) / (WORLD_W / 2), Math.abs(z) / (WORLD_D / 2));
    if (edge > 0.82) y -= (edge - 0.82) * 6; // 四周边缘微微下沉，像展台坡口。
    return y;
  };
}

/** 读页面主题 token；three r128 解析逗号分隔的 hsl。 */
function readPalette(root: HTMLElement) {
  const styles = getComputedStyle(root);
  const read = (name: string, fallback: string) => {
    const raw = styles.getPropertyValue(name).trim();
    return raw ? `hsl(${raw.replace(/\s+/g, ", ")})` : fallback;
  };
  return {
    vermillion: read("--vermillion", "hsl(0,68%,47%)"),
    blueprint: read("--blueprint", "hsl(205,45%,52%)"),
    ochre: read("--ochre", "hsl(38,30%,55%)"),
    ink: read("--ink", "hsl(220,14%,13%)"),
  };
}

const TERRAIN_SEGMENTS_X = 64;
const TERRAIN_SEGMENTS_Z = 44;

export function createSunziDiorama(
  container: HTMLElement,
  initial: DioramaData,
): DioramaHandle | null {
  if (typeof window === "undefined" || typeof window.WebGLRenderingContext === "undefined") {
    return null;
  }
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearAlpha(0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 20;
  controls.maxDistance = 70;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = 1.05;
  controls.target.set(0, 0.4, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.62));
  const keyLight = new THREE.DirectionalLight(0xfff0d6, 1.15);
  keyLight.position.set(18, 32, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0005;
  const shadowCam = keyLight.shadow.camera;
  shadowCam.near = 1;
  shadowCam.far = 90;
  shadowCam.left = -30;
  shadowCam.right = 30;
  shadowCam.top = 30;
  shadowCam.bottom = -30;
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xdfe9ff, 0.28);
  rimLight.position.set(-14, 10, -12);
  scene.add(rimLight);

  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const palette = readPalette(document.documentElement);
  const colors = {
    // 草地（低处）绿、山川（高处）灰、河流蓝——三色分区；整体压暗提质感，避免发白。
    grassLow: new THREE.Color(0x5f8a45),
    grassMid: new THREE.Color(0x71995a),
    grassDry: new THREE.Color(0x8a9a5b),
    rockLow: new THREE.Color(0x8a847a),
    rockHigh: new THREE.Color(0xa8a296),
    rockScree: new THREE.Color(0x9aa08f),
    treeTrunk: new THREE.Color(0x6a4d31),
    treeLeafA: new THREE.Color(0x4a6f30),
    treeLeafB: new THREE.Color(0x6a8f48),
    stone: new THREE.Color(0xb8b2a4),
    wall: new THREE.Color(0xa89f8e),
    roof: new THREE.Color(0x505a66),
    river: new THREE.Color(0x2f6fb0),
    riverShore: new THREE.Color(0x7aa8cc),
    a: new THREE.Color(palette.vermillion),
    b: new THREE.Color(palette.blueprint),
    ink: new THREE.Color(palette.ink),
  };

  const terrainGroup = new THREE.Group();
  scene.add(terrainGroup);

  let terrainHeight: (x: number, z: number) => number = makeHeight(0);
  let content: THREE.Group | null = null;
  let dynamic: THREE.Group | null = null;
  const unitNodes = new Map<string, THREE.Group>();
  let rafId = 0;
  let lastZoom = initial.zoom;

  function disposeGroup(group: THREE.Group) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else if (mat) {
        mat.dispose();
      }
    });
  }

  const TERRAIN_NOISE = makeHeight(0x5eed); // 独立噪声场，给地表加颗粒质感。
  function buildTerrain(height: (x: number, z: number) => number) {
    if (terrainHeight === height) return; // 同 battle 换幕不换地形。
    if (terrain) {
      terrain.geometry.dispose();
      (terrain.material as THREE.Material).dispose();
      terrainGroup.remove(terrain);
      terrain = null;
    }
    const geometry = new THREE.PlaneGeometry(
      WORLD_W,
      WORLD_D,
      TERRAIN_SEGMENTS_X,
      TERRAIN_SEGMENTS_Z,
    );
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    }
    geometry.computeVertexNormals();
    const normal = geometry.attributes.normal as THREE.BufferAttribute;
    const color = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const slope = 1 - normal.getY(i);
      // 低处草地绿 → 高处山川灰：以高度为界做颜色过渡，让起伏一眼看出立体。
      const hNorm = THREE.MathUtils.clamp((y + 0.6) / 1.4, 0, 1);
      const grassness = THREE.MathUtils.clamp(1 - hNorm, 0, 1);
      // 基色：低处草绿、坡地干草、高处灰岩，按高度混合。
      tmp.copy(colors.grassLow).lerp(colors.rockLow, hNorm);
      tmp.lerp(colors.grassDry, slope * 0.5);
      tmp.lerp(colors.rockScree, Math.max(0, hNorm - 0.5) * 0.6);
      // 加一点确定性噪声颗粒，草地/岩面不再一片纯色的发白死板。
      const n = THREE.MathUtils.clamp(0.5 + TERRAIN_NOISE(x * 1.4, z * 1.4) * 0.55, 0, 1);
      tmp.lerp(colors.grassMid, grassness * (n - 0.5) * 0.7);
      color[i * 3] = tmp.r;
      color[i * 3 + 1] = tmp.g;
      color[i * 3 + 2] = tmp.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    terrain = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }),
    );
    terrain.receiveShadow = true;
    terrainGroup.add(terrain);
    terrainHeight = height;
  }
  let terrain: THREE.Mesh | null = null;

  // 最外圈木框 + 玻璃罩已去掉：地形直接铺在台面上，画面更干净。
  // 保留占位以维持调用点语义。
  function buildFrame() {
    return;
  }

  function buildStatic(battle: MapScene, height: (x: number, z: number) => number) {
    if (content) {
      disposeGroup(content);
      terrainGroup.remove(content);
      content = null;
    }
    content = new THREE.Group();
    terrainGroup.add(content);

    // 树木：散布绿坡，中央留白给战事。每棵树两层锥体（深+浅绿）+ 干，颜色略有差异。
    const trunkGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.42, 6);
    const leafGeo = new THREE.ConeGeometry(0.44, 0.95, 8);
    const leafGeo2 = new THREE.ConeGeometry(0.32, 0.7, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: colors.treeTrunk, roughness: 0.95 });
    const random = mulberry32(hashId(battle.id));
    const leafRandom = mulberry32(hashId(battle.id) ^ 0x9e37);
    for (let i = 0; i < 54; i += 1) {
      const x = (random() - 0.5) * (WORLD_W - 2);
      const z = (random() - 0.5) * (WORLD_D - 2);
      if (Math.hypot(x, z) < 8 && i % 2 === 0) continue;
      const y = height(x, z);
      const s = 0.7 + random() * 0.85;
      // 每棵树叶色在深绿↔浅绿间随机取，形成疏密不一的质感。
      const tone = leafRandom();
      const leafMat = new THREE.MeshStandardMaterial({
        color: colors.treeLeafA.clone().lerp(colors.treeLeafB, tone),
        roughness: 0.88,
      });
      const leaf2Mat = new THREE.MeshStandardMaterial({
        color: colors.treeLeafA.clone().lerp(colors.treeLeafB, tone * 0.6),
        roughness: 0.85,
      });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, y + 0.21 * s, z);
      trunk.scale.setScalar(s);
      trunk.castShadow = true;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(x, y + 0.82 * s, z);
      leaf.scale.setScalar(s);
      leaf.castShadow = true;
      const leaf2 = new THREE.Mesh(leafGeo2, leaf2Mat);
      leaf2.position.set(x, y + 1.18 * s, z);
      leaf2.scale.setScalar(s);
      leaf2.castShadow = true;
      content.add(trunk, leaf, leaf2);
    }

    for (const place of battle.places) {
      const x = toX(place.x);
      const z = toZ(place.y);
      const group = new THREE.Group();
      group.position.set(x, height(x, z), z);
      if (place.kind === "capital") buildFortress(group, 1.4);
      else if (place.kind === "city") buildFortress(group, 1.0);
      else buildPass(group);
      content.add(group);
    }

    for (const river of battle.rivers) {
      const points = river.points.map((p) => {
        const x = toX(p[0]);
        const z = toZ(p[1]);
        return new THREE.Vector3(x, height(x, z) + 0.05, z);
      });
      const curve = new THREE.CatmullRomCurve3(points);
      // 河岸 + 深水河道都做贴地的 2D 平面丝带（不再用立体管体）：
      // 岸边浅水带更宽、河道更窄，两条平铺在地表上，读作「画在地上的水系」。
      content.add(
        buildFlatRibbon(curve, 1.5, colors.riverShore, 0.06, 0.8, height),
        buildFlatRibbon(curve, 0.8, colors.river, 0.1, 0.95, height),
      );
    }
  }

  /**
   * 贴地 2D 丝带：沿曲线采样，按曲线的切线方向在 XZ 平面展开一条宽度 `width`
   * 的扁平色带，顶点抬到地形高度上方 `lift`，形成「画在地面上」的平面效果
   * （用于把河流 / 行动箭做成 2D，而非立体管体）。
   * `height` 为该场景对应的高度场，保证丝带严格贴地。
   */
  function buildFlatRibbon(
    curve: THREE.Curve<THREE.Vector3>,
    width: number,
    color: THREE.Color,
    lift: number,
    opacity: number,
    height: (x: number, z: number) => number,
  ) {
    const samples = 40;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      // 垂直于切线、且在 XZ 平面上的法线方向（±width/2）。
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(width / 2);
      const left = point.clone().add(normal);
      const right = point.clone().sub(normal);
      left.y = height(left.x, left.z) + lift;
      right.y = height(right.x, right.z) + lift;
      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      if (i < samples) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.5,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    mesh.renderOrder = 1;
    return mesh;
  }

  function buildFortress(group: THREE.Group, size: number) {
    const wallMat = new THREE.MeshStandardMaterial({ color: colors.wall, roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: colors.stone, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: colors.roof, roughness: 0.8 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(size, 0.5, size), wallMat);
    wall.position.y = 0.25;
    wall.castShadow = wall.receiveShadow = true;
    group.add(wall);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8), stoneMat);
        tower.position.set(sx * size * 0.5, 0.6, sz * size * 0.5);
        tower.castShadow = true;
        group.add(tower);
      }
    }
    const hall = new THREE.Mesh(new THREE.BoxGeometry(size * 0.6, 0.5, size * 0.6), stoneMat);
    hall.position.y = 0.5;
    hall.castShadow = true;
    group.add(hall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(size * 0.55, 0.5, 4), roofMat);
    roof.position.y = 0.95;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
  }

  function buildPass(group: THREE.Group) {
    const mat = new THREE.MeshStandardMaterial({ color: colors.wall, roughness: 0.9 });
    for (const sx of [-1, 1]) {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), mat);
      gate.position.set(sx * 0.5, 0.45, 0);
      gate.castShadow = true;
      group.add(gate);
    }
  }

  function buildRegions(step: BattleStep, battle: MapScene) {
    const matA = new THREE.MeshStandardMaterial({
      color: colors.a,
      transparent: true,
      opacity: 0.18,
      roughness: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const matB = new THREE.MeshStandardMaterial({
      color: colors.b,
      transparent: true,
      opacity: 0.16,
      roughness: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const region of battle.regions) {
      const held = step.held.includes(region.id) ? "a" : "b";
      const shape = new THREE.Shape();
      region.points.forEach((p, i) => {
        const x = toX(p[0]);
        const z = toZ(p[1]);
        if (i === 0) shape.moveTo(x, z);
        else shape.lineTo(x, z);
      });
      shape.closePath();
      const geometry = new THREE.ShapeGeometry(shape);
      // 把 XY 平面顶点落到 XZ，y 抬到地形高度略上方，让控区贴地浮起。
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const z = pos.getY(i);
        pos.setZ(i, z);
        pos.setY(i, terrainHeight(x, z) + 0.08);
      }
      pos.needsUpdate = true;
      const mesh = new THREE.Mesh(geometry, held === "a" ? matA : matB);
      mesh.renderOrder = 1;
      dynamic?.add(mesh);
    }
  }

  function buildMovesUpTo(step: BattleStep, battle: MapScene) {
    // 从起点到当前幕的**全部**行动箭：历史箭做暗、当前箭做亮——一条完整推演链，
    // 而不是每换一幕就把上一幕的箭清掉（布防/前序机动始终留在图上）。
    const index = battle.steps.findIndex((current) => current.id === step.id);
    for (let i = 0; i <= index; i += 1) {
      const isCurrent = i === index;
      for (const move of battle.steps[i].moves) {
        const from = new THREE.Vector3(toX(move.from[0]), 0, toZ(move.from[1]));
        const to = new THREE.Vector3(toX(move.to[0]), 0, toZ(move.to[1]));
        from.y = terrainHeight(from.x, from.z) + 0.12;
        to.y = terrainHeight(to.x, to.z) + 0.12;
        const dir = to.clone().sub(from);
        const len = Math.max(1e-3, dir.length());
        const mid = from.clone().add(to).multiplyScalar(0.5);
        // 轻微拱起让箭头顺着山势，但整体仍贴地读作 2D 标注。
        const bendFactor = move.kind === "flank" ? 1.4 : move.kind === "feint" ? 0.7 : 0.4;
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        mid.add(perp.multiplyScalar(len * 0.14 * bendFactor));
        mid.y = Math.max(from.y, to.y) + 0.12;
        const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
        const color = move.side === "a" ? colors.a : colors.b;
        // 箭身改成贴地 2D 平面丝带（宽条），不再是立体管。
        const width = move.kind === "advance" ? (isCurrent ? 0.62 : 0.42) : isCurrent ? 0.42 : 0.3;
        const ribbon = buildFlatRibbon(
          curve,
          width,
          color,
          isCurrent ? 0.16 : 0.12,
          isCurrent ? 0.92 : 0.3,
          terrainHeight,
        );
        ribbon.renderOrder = isCurrent ? 3 : 2;
        (ribbon.material as THREE.Material).opacity = isCurrent ? 0.92 : 0.3;
        dynamic?.add(ribbon);
        // 箭头：贴地 2D 三角头，朝向切线。
        const tangent = curve.getTangent(1).normalize();
        const head = new THREE.Mesh(
          new THREE.ConeGeometry(isCurrent ? 0.55 : 0.4, 0.9, 4),
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: isCurrent ? 0.3 : 0,
            roughness: 0.6,
            transparent: true,
            opacity: isCurrent ? 0.95 : 0.34,
            depthWrite: false,
          }),
        );
        head.position.copy(curve.getPoint(1));
        head.position.y = terrainHeight(head.position.x, head.position.z) + 0.16;
        // 让锥体横向躺下指向切线方向（2D 箭头），而非立体竖立。
        const up = new THREE.Vector3(0, 1, 0);
        const dir3 = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
        head.quaternion.setFromUnitVectors(up, dir3);
        head.scale.set(1, 1, 0.4); // 压扁成扁平箭头。
        head.renderOrder = isCurrent ? 3 : 2;
        dynamic?.add(head);
      }
    }
  }

  function buildUnitToken(unit: Unit) {
    const group = new THREE.Group();
    const tone = unit.side === "a" ? colors.a : colors.b;
    const baseX = toX(unit.x);
    const baseZ = toZ(unit.y);
    group.position.set(baseX, terrainHeight(baseX, baseZ), baseZ);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: colors.ink, roughness: 0.7 }),
    );
    pole.position.y = 1.1;
    pole.castShadow = true;
    group.add(pole);
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 1.2, 3),
      new THREE.MeshStandardMaterial({
        color: tone,
        emissive: tone,
        emissiveIntensity: 0.3,
        roughness: 0.6,
      }),
    );
    flag.position.set(0.45, 1.6, 0);
    flag.rotation.z = -Math.PI / 2;
    flag.castShadow = true;
    group.add(flag);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.5, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: tone, roughness: 0.7 }),
    );
    disc.position.y = 0.06;
    group.add(disc);
    const label = makeLabelSprite(unit.label, tone);
    label.position.set(0, 2.7, 0);
    label.renderOrder = 30;
    group.add(label);
    return group;
  }

  function makeLabelSprite(text: string, tone: THREE.Color) {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 100;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "rgba(246,243,236,0.94)";
      ctx.fillRect(8, 14, 304, 72);
      ctx.strokeStyle = "rgba(50,44,38,0.55)";
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 14, 304, 72);
      ctx.fillStyle = `#${tone.getHexString()}`;
      ctx.fillRect(8, 14, 14, 72);
      ctx.fillStyle = "rgba(26,24,22,0.94)";
      ctx.font = '700 46px "Kaiti SC","KaiTi","STKaiti","Songti SC",serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 168, 50, 288);
    }
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
    );
    sprite.scale.set(4.4, 1.375, 1);
    return sprite;
  }

  // 兵力部署常驻：部队一旦布防到场上就不再被清掉，下一幕若仍在场则滑到新落点，
  // 若本幕没提到就停在原地保持原样式。新部队直接落在目标点、不再从 0.01 缩放入场——
  // 任何一步都不做「先隐藏再显示」，兵力部署始终可见。
  function upsertUnits(step: BattleStep) {
    const present = new Set(step.units.map((unit) => unit.id));
    for (const unit of step.units) {
      let group = unitNodes.get(unit.id);
      const targetX = toX(unit.x);
      const targetZ = toZ(unit.y);
      if (!group) {
        group = buildUnitToken(unit);
        group.position.set(targetX, terrainHeight(targetX, targetZ), targetZ);
        unitNodes.set(unit.id, group);
        scene.add(group);
      }
      const marker = group as unknown as {
        __tx?: number;
        __tz?: number;
        __sx?: number;
        __sz?: number;
      };
      marker.__tx = targetX;
      marker.__tz = targetZ;
      if (marker.__sx === undefined) {
        marker.__sx = group.position.x;
        marker.__sz = group.position.z;
      }
    }
    // 本幕未提及但此前已布防的部队：停在最后已知位置，原地保持样式、不再补间。
    for (const [id, group] of unitNodes) {
      if (present.has(id)) continue;
      const marker = group as unknown as {
        __tx?: number;
        __tz?: number;
        __sx?: number;
        __sz?: number;
      };
      marker.__tx = marker.__tx ?? marker.__sx ?? group.position.x;
      marker.__tz = marker.__tz ?? marker.__sz ?? group.position.z;
    }
  }

  function clearDynamic() {
    if (dynamic) {
      disposeGroup(dynamic);
      scene.remove(dynamic);
      dynamic = null;
    }
    for (const group of unitNodes.values()) {
      scene.remove(group);
      disposeGroup(group);
    }
    unitNodes.clear();
  }

  function rebuild(next: DioramaData) {
    clearDynamic();
    const height = makeHeight(hashId(next.battle.id));
    buildTerrain(height);
    buildFrame();
    buildStatic(next.battle, height);
    dynamic = new THREE.Group();
    scene.add(dynamic);
    buildRegions(next.step, next.battle);
    buildMovesUpTo(next.step, next.battle);
    upsertUnits(next.step);
    startMarch(next.speed);
  }

  // 行军补间：同 battle 换幕时，部队朝新落点滑动。
  let transition: { start: number; duration: number } | null = null;
  function startMarch(speed: number) {
    // 每段行军都从「部队当前位置」出发，不回到初始点——一步走完接着下一步走。
    for (const group of unitNodes.values()) {
      const m = group as unknown as { __sx?: number; __sz?: number };
      m.__sx = group.position.x;
      m.__sz = group.position.z;
    }
    if (reduceMotion) return;
    transition = { start: performance.now(), duration: 1900 / Math.max(0.5, speed) };
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function ease(t: number) {
    return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  }

  let firstFrameDone = false;
  function tick() {
    if (transition) {
      const t = Math.min(1, (performance.now() - transition.start) / transition.duration);
      const e = ease(t);
      for (const group of unitNodes.values()) {
        const m = group as unknown as {
          __sx?: number;
          __sz?: number;
          __tx?: number;
          __tz?: number;
        };
        const sx = m.__sx ?? group.position.x;
        const sz = m.__sz ?? group.position.z;
        const tx = m.__tx ?? sx;
        const tz = m.__tz ?? sz;
        group.position.x = sx + (tx - sx) * e;
        group.position.z = sz + (tz - sz) * e;
        group.position.y = terrainHeight(group.position.x, group.position.z);
      }
      if (t >= 1) transition = null;
    }
    if (currentData.playing) {
      const wobble = Math.sin(performance.now() * 0.004) * 0.06;
      for (const group of unitNodes.values()) {
        const flag = group.children[1];
        if (flag) flag.rotation.z = -Math.PI / 2 + wobble;
      }
    }
    controls.update();
    renderer.render(scene, camera);
    // 首帧真正画完后通知上层撤掉加载占位（只触发一次）。
    if (!firstFrameDone) {
      firstFrameDone = true;
      initial.onFirstFrame?.();
    }
    rafId = requestAnimationFrame(tick);
  }
  let currentData = initial;

  // 沙盘适配可视区：按容器宽高比算出「恰好容纳整个沙盘」的距离，zoom=1 即全览。
  const FOV = camera.fov * (Math.PI / 180);
  const BOUND_R = 29; // 含木框/玻璃罩的包围球半径（世界单位）。
  function fitDistance(view: "sand" | "top") {
    const aspect = camera.aspect || 1.4;
    const vFov = FOV;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const minFov = view === "top" ? hFov : Math.min(vFov, hFov);
    // 留出 8% 余量，避免贴边。
    return (BOUND_R / Math.sin(minFov / 2)) * 1.08;
  }

  /** 切视角（沙盘 / 俯视）时回到该视角的标准角度。 */
  function applyView(view: "sand" | "top", zoom: number) {
    const base = fitDistance(view);
    const dist = base / THREE.MathUtils.clamp(zoom, 0.6, 2.4);
    // 沙盘默认更偏俯视（polar 0.30 ≈ 17°），河道近水平、沙盘铺满；俯视 0.12。
    const polar = view === "top" ? 0.12 : 0.3;
    const az = view === "top" ? 0.14 : -0.08;
    camera.position.set(
      controls.target.x + dist * Math.sin(az) * Math.sin(polar),
      controls.target.y + dist * Math.cos(polar),
      controls.target.z + dist * Math.cos(az) * Math.sin(polar),
    );
    controls.minDistance = base * 0.25;
    controls.maxDistance = base * 2.6;
    controls.update();
    appliedView = view;
  }
  let appliedView: "sand" | "top" | null = null;

  /**
   * 缩放基于**相机当前位置**做径向推拉（到目标的距离按比例变化），
   * 不重置角度——用户拖到哪个角度，放大缩小都保持那个角度。
   */
  function adjustZoom(zoom: number) {
    const base = fitDistance(appliedView ?? initial.view);
    const target = controls.target;
    const offset = camera.position.clone().sub(target);
    const currentDist = Math.max(1e-3, offset.length());
    const desiredDist = base / THREE.MathUtils.clamp(zoom, 0.6, 2.4);
    offset.multiplyScalar(desiredDist / currentDist);
    camera.position.copy(target).add(offset);
    controls.update();
  }

  function resize() {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // 视口尺寸变了就重算全览距离（除非用户手动缩放过）。
    if (lastZoom === initial.zoom && appliedView) applyView(appliedView, lastZoom);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  // 先按可视区定相机宽高比，再套用全览视图，保证初始就能看全整个沙盘。
  resize();
  rebuild(initial);
  applyView(initial.view, initial.zoom);
  rafId = requestAnimationFrame(tick);

  return {
    update(next) {
      const changedBattle = next.battle.id !== currentData.battle.id;
      currentData = next;
      if (changedBattle) {
        rebuild(next);
      } else {
        if (dynamic) {
          disposeGroup(dynamic);
          scene.remove(dynamic);
        }
        dynamic = new THREE.Group();
        scene.add(dynamic);
        buildRegions(next.step, next.battle);
        buildMovesUpTo(next.step, next.battle);
        upsertUnits(next.step);
        startMarch(next.speed);
      }
      if (appliedView !== next.view) {
        applyView(next.view, next.zoom);
        lastZoom = next.zoom;
      } else if (next.zoom !== lastZoom) {
        // 视角不变、只缩放：在当前位置径向推拉，保持用户拖出的角度。
        adjustZoom(next.zoom);
        lastZoom = next.zoom;
      }
      if (!rafId) rafId = requestAnimationFrame(tick);
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      controls.dispose();
      clearDynamic();
      if (content) disposeGroup(content);
      disposeGroup(terrainGroup);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
