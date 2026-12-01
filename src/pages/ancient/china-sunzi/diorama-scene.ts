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
  for (let i = 0; i < 9; i += 1) {
    const up = i % 3 !== 1;
    hills.push({
      h: up ? 0.7 + random() * 1.1 : 0.35 + random() * 0.5,
      r: 2.6 + random() * 3.2,
      up,
      x: (random() - 0.5) * WORLD_W * 0.9,
      z: (random() - 0.5) * WORLD_D * 0.9,
    });
  }
  return (x: number, z: number) => {
    let y = 0;
    for (const hill of hills) {
      const dist = Math.hypot(x - hill.x, z - hill.z);
      const fall = Math.max(0, 1 - dist / hill.r);
      y += hill.up ? fall * fall * hill.h : -fall * hill.h * 0.5;
    }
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

  scene.add(new THREE.AmbientLight(0xffffff, 0.86));
  const keyLight = new THREE.DirectionalLight(0xfff4e0, 0.95);
  keyLight.position.set(16, 30, 14);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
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
    greenLow: new THREE.Color(0x6f9a4e),
    greenHigh: new THREE.Color(0x9fca6f),
    greenMeadow: new THREE.Color(0x86b25c),
    treeTrunk: new THREE.Color(0x7a5a3a),
    treeLeaf: new THREE.Color(0x4f7a34),
    stone: new THREE.Color(0xc8c2b4),
    wall: new THREE.Color(0xb7ae9c),
    roof: new THREE.Color(0x5a6470),
    wood: new THREE.Color(0x9a6a3a).lerp(new THREE.Color(palette.ochre), 0.25),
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
      const hNorm = THREE.MathUtils.clamp((y + 0.6) / 1.8, 0, 1);
      tmp.copy(colors.greenLow).lerp(colors.greenHigh, hNorm * 0.7);
      tmp.lerp(colors.greenMeadow, slope * 0.5);
      const center = 1 - THREE.MathUtils.clamp(Math.hypot(x, z) / 14, 0, 1);
      tmp.lerp(colors.greenMeadow, center * 0.4);
      color[i * 3] = tmp.r;
      color[i * 3 + 1] = tmp.g;
      color[i * 3 + 2] = tmp.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
    terrain = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    );
    terrain.receiveShadow = true;
    terrainGroup.add(terrain);
    terrainHeight = height;
  }
  let terrain: THREE.Mesh | null = null;

  function buildFrame() {
    const woodMat = new THREE.MeshStandardMaterial({ color: colors.wood, roughness: 0.85 });
    const addBar = (w: number, d: number, x: number, z: number) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), woodMat);
      bar.position.set(x, 0.55, z);
      bar.castShadow = bar.receiveShadow = true;
      terrainGroup.add(bar);
    };
    const hw = WORLD_W / 2 + 0.6;
    const hd = WORLD_D / 2 + 0.6;
    addBar(WORLD_W + 1.2, 0.5, 0, -hd);
    addBar(WORLD_W + 1.2, 0.5, 0, hd);
    addBar(0.5, WORLD_D + 1.2, -hw, 0);
    addBar(0.5, WORLD_D + 1.2, hw, 0);
    // 玻璃罩。
    const glassGeo = new THREE.BoxGeometry(WORLD_W + 0.4, 5.5, WORLD_D + 0.4);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.1,
      metalness: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0, 3.2, 0);
    glass.renderOrder = 5;
    terrainGroup.add(glass);
  }

  function makeTitleSprite(text: string) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "rgba(246,243,236,0.92)";
      ctx.fillRect(8, 8, 1008, 144);
      ctx.strokeStyle = "rgba(60,52,44,0.5)";
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, 1008, 144);
      ctx.fillStyle = "rgba(40,36,30,0.9)";
      ctx.font = '600 68px "Kaiti SC","KaiTi","STKaiti","Songti SC",serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 512, 84);
    }
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
    );
    sprite.scale.set(16, 2.5, 1);
    sprite.position.set(0, WORLD_D / 2 + 0.4, 4.6);
    sprite.renderOrder = 20;
    terrainGroup.add(sprite);
  }

  function buildStatic(battle: MapScene, height: (x: number, z: number) => number) {
    if (content) {
      disposeGroup(content);
      terrainGroup.remove(content);
      content = null;
    }
    content = new THREE.Group();
    terrainGroup.add(content);

    // 树木：散布绿坡，中央留白给战事。
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.5, 6);
    const leafGeo = new THREE.ConeGeometry(0.42, 0.9, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: colors.treeTrunk, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: colors.treeLeaf, roughness: 0.9 });
    const random = mulberry32(hashId(battle.id));
    for (let i = 0; i < 52; i += 1) {
      const x = (random() - 0.5) * (WORLD_W - 2);
      const z = (random() - 0.5) * (WORLD_D - 2);
      if (Math.hypot(x, z) < 8 && i % 2 === 0) continue;
      const y = height(x, z);
      const s = 0.7 + random() * 0.8;
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, y + 0.25 * s, z);
      trunk.scale.setScalar(s);
      trunk.castShadow = true;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(x, y + 0.9 * s, z);
      leaf.scale.setScalar(s);
      leaf.castShadow = true;
      content.add(trunk, leaf);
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
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 40, 0.34, 6, false),
        new THREE.MeshStandardMaterial({
          color: colors.b.clone().offsetHSL(0, -0.1, -0.05),
          roughness: 0.6,
          transparent: true,
          opacity: 0.85,
        }),
      );
      content.add(tube);
    }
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

  function buildMoves(step: BattleStep) {
    for (const move of step.moves) {
      const from = new THREE.Vector3(toX(move.from[0]), 0, toZ(move.from[1]));
      const to = new THREE.Vector3(toX(move.to[0]), 0, toZ(move.to[1]));
      from.y = terrainHeight(from.x, from.z) + 0.15;
      to.y = terrainHeight(to.x, to.z) + 0.15;
      const dir = to.clone().sub(from);
      const len = Math.max(1e-3, dir.length());
      const mid = from.clone().add(to).multiplyScalar(0.5);
      const bendFactor = move.kind === "flank" ? 1.4 : move.kind === "feint" ? 0.7 : 0.4;
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      mid.add(perp.multiplyScalar(len * 0.22 * bendFactor));
      mid.y = Math.max(from.y, to.y) + 0.5;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      const color = move.side === "a" ? colors.a : colors.b;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        roughness: 0.5,
        transparent: true,
        opacity: 0.95,
      });
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, move.kind === "advance" ? 0.32 : 0.22, 8, false),
        mat,
      );
      dynamic?.add(tube);
      const tangent = curve.getTangent(1).normalize();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 10), mat);
      cone.position.copy(curve.getPoint(1));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      dynamic?.add(cone);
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
    canvas.width = 256;
    canvas.height = 80;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "rgba(246,243,236,0.92)";
      ctx.fillRect(6, 12, 244, 56);
      ctx.strokeStyle = "rgba(50,44,38,0.5)";
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 12, 244, 56);
      ctx.fillStyle = `#${tone.getHexString()}`;
      ctx.fillRect(6, 12, 10, 56);
      ctx.fillStyle = "rgba(30,30,30,0.9)";
      ctx.font = '600 34px "Kaiti SC","KaiTi","STKaiti","Songti SC",serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 136, 40, 220);
    }
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
    );
    sprite.scale.set(3.2, 1, 1);
    return sprite;
  }

  function upsertUnits(step: BattleStep) {
    const seen = new Set<string>();
    for (const unit of step.units) {
      seen.add(unit.id);
      let group = unitNodes.get(unit.id);
      if (!group) {
        group = buildUnitToken(unit);
        unitNodes.set(unit.id, group);
        scene.add(group);
        group.scale.setScalar(0.01); // 首次出现淡入。
      }
      const targetX = toX(unit.x);
      const targetZ = toZ(unit.y);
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
    for (const [id, group] of unitNodes) {
      if (!seen.has(id)) {
        scene.remove(group);
        disposeGroup(group);
        unitNodes.delete(id);
      }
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
    makeTitleSprite(`孙子兵法 · ${next.battle.name}`);
    dynamic = new THREE.Group();
    scene.add(dynamic);
    buildRegions(next.step, next.battle);
    buildMoves(next.step);
    upsertUnits(next.step);
    startMarch(next.speed);
  }

  // 行军补间：同 battle 换幕时，部队朝新落点滑动。
  let transition: { start: number; duration: number } | null = null;
  function startMarch(speed: number) {
    if (reduceMotion) return;
    transition = { start: performance.now(), duration: 1900 / Math.max(0.5, speed) };
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function ease(t: number) {
    return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  }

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
        group.scale.setScalar(0.01 + 0.99 * e);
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
    rafId = requestAnimationFrame(tick);
  }
  let currentData = initial;

  function applyView(view: "sand" | "top", zoom: number) {
    const dist = (view === "top" ? 34 : 40) / THREE.MathUtils.clamp(zoom, 0.6, 2.4);
    const polar = view === "top" ? 0.15 : 0.62;
    const az = view === "top" ? 0.14 : 0.5;
    camera.position.set(
      controls.target.x + dist * Math.sin(az) * Math.sin(polar),
      controls.target.y + dist * Math.cos(polar),
      controls.target.z + dist * Math.cos(az) * Math.sin(polar),
    );
    controls.minDistance = dist * 0.5;
    controls.maxDistance = dist * 2.2;
    controls.update();
    appliedView = view;
  }
  let appliedView: "sand" | "top" | null = null;

  function resize() {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  rebuild(initial);
  applyView(initial.view, initial.zoom);
  resize();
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
        buildMoves(next.step);
        upsertUnits(next.step);
        startMarch(next.speed);
      }
      if (appliedView !== next.view || next.zoom !== lastZoom) {
        applyView(next.view, next.zoom);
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
