import * as THREE from "three";

import {
  buildArmyArrow,
  buildMove,
  buildStronghold,
  labelSprite,
  moveLabel,
  placeSide,
  type SandPalette,
  sideColor,
  unitFacing,
  unitJitter,
} from "./ink-figures";
import { BOARD_DEPTH, BOARD_WIDTH, boardToWorld, PAPER_Y } from "./ink-landscape";
import { getMapSkin, type MapSkinResult } from "./ink-map-skin";
import { type LabelCandidate, resolveLabelOffsets } from "./sand-table-labels";
import type { BattleStep, MapScene } from "./types";

/** 3D 名牌宽度（世界单位）与优先级：城郭 > 行动 > 部队。 */
const LABEL_WIDTH = { move: 1.8, place: 1.9, unit: 1.8 } as const;
const LABEL_RANK = { move: 1, place: 0, unit: 2 } as const;
/** 令箭在纸面上的视觉尺寸。 */
const ARROW_SCALE = 2;

export interface SceneData {
  battle: MapScene;
  playing: boolean;
  step: BattleStep;
  view: "sand" | "top";
  zoom: number;
  /** 播放倍速，决定换幕补间的时长；静止时不跑动画循环。 */
  speed: number;
}

export interface SceneHandle {
  update(data: SceneData): void;
  setCamera(view: SceneData["view"], zoom: number): void;
  dispose(): void;
}

function readColors(): SandPalette {
  const styles = getComputedStyle(document.documentElement);
  // three r128 only parses comma-separated hsl(); the design tokens are channel triples.
  const read = (name: string) => {
    const [hue, saturation, lightness] = styles.getPropertyValue(name).trim().split(/\s+/);
    return new THREE.Color(`hsl(${hue}, ${saturation}, ${lightness})`);
  };
  return {
    ink: read("--ink"),
    paper: read("--paper"),
    a: read("--vermillion"),
    b: read("--blueprint"),
    ochre: read("--ochre"),
  };
}

/**
 * 按需渲染的水墨舆图沙盘：一张平铺的画纸，山川河流全在烘焙皮肤里；
 * 3D 层只放浮在纸面上的令箭、城郭与行动箭。静止时零渲染，换幕才跑一段补间。
 */
export function createSandTableScene(
  container: HTMLElement,
  initial: SceneData,
): SceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(readColors().paper, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  renderer.domElement.style.touchAction = "none";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
  const target = new THREE.Vector3(0, PAPER_Y, 0);
  let yaw = 0;
  let pitch = 0.78;
  let distance = 42;
  let data = initial;

  /** 换幕补间状态：只在动画期间非空，静止时没有任何循环在跑。 */
  interface Transition {
    start: number;
    duration: number;
    from: Map<string, { x: number; z: number; scale: number }>;
    targets: Map<string, THREE.Vector3>;
    paths: Map<string, THREE.QuadraticBezierCurve3>;
    headings: Map<string, { end: number; start: number }>;
  }
  let transition: Transition | null = null;
  let rafId = 0;
  let fallbackId = 0;
  let lastFrameStamp = -1;
  let currentStepId: string | null = null;
  let currentBattleId: string | null = null;
  const arrowGroups = new Map<string, THREE.Group>();
  const labelPlacements: Array<{ candidate: LabelCandidate; sprite: THREE.Sprite }> = [];
  const placeLabel = (sprite: THREE.Sprite, x: number, z: number, width: number, rank: number) => {
    labelPlacements.push({ candidate: { halfWidth: width / 2, rank, x, z }, sprite });
  };
  const flowMarkers: Array<{
    mesh: THREE.Mesh;
    curve: THREE.QuadraticBezierCurve3;
    offset: number;
  }> = [];
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

  // 暖白主光是物理光；画面色由 CSS 令牌决定，明暗主题自动跟进。
  const hemi = new THREE.HemisphereLight(
    new THREE.Color(0xfff6e8),
    new THREE.Color(0xeee9df),
    0.72,
  );
  const key = new THREE.DirectionalLight(new THREE.Color(0xfff4df), 0.72);
  key.position.set(12, 26, 8);
  scene.add(hemi, key);

  const content = new THREE.Group();
  scene.add(content);

  function positionCamera() {
    camera.position.set(
      target.x + distance * Math.sin(yaw) * Math.cos(pitch),
      target.y + distance * Math.sin(pitch),
      target.z + distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  function resize() {
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 400;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    positionCamera();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const canvas = renderer.domElement;
  const onDown = (event: PointerEvent) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    if (!dragging) return;
    yaw += (event.clientX - lastX) * 0.006;
    pitch = THREE.MathUtils.clamp(pitch + (event.clientY - lastY) * 0.004, 0.22, 1.32);
    lastX = event.clientX;
    lastY = event.clientY;
    positionCamera();
  };
  const onUp = () => {
    dragging = false;
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  function disposeContent() {
    content.traverse((object) => {
      if (object instanceof THREE.Sprite) {
        object.material.map?.dispose();
        object.material.dispose();
        return;
      }
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        if (object.geometry && !object.geometry.userData.shared) object.geometry.dispose();
        const material = object.material as THREE.Material | THREE.Material[] | undefined;
        const disposeMaterial = (item: THREE.Material) => {
          const texture = (item as THREE.MeshStandardMaterial).map;
          if (texture && texture !== skinTexture?.texture) texture.dispose();
          if (!item.userData.shared) item.dispose();
        };
        if (Array.isArray(material)) material.forEach(disposeMaterial);
        else if (material) disposeMaterial(material);
      }
    });
    content.clear();
  }

  function stopAnimation() {
    if (rafId) cancelAnimationFrame(rafId);
    if (fallbackId) window.clearInterval(fallbackId);
    rafId = 0;
    fallbackId = 0;
    transition = null;
  }

  /** 单帧推进：performance.now 计时，rAF 与定时器按 16ms 去重。 */
  function tick() {
    const active = transition;
    if (!active || document.hidden) return;
    const now = performance.now();
    if (now - lastFrameStamp < 16) return;
    lastFrameStamp = now;
    const t = Math.min(1, (now - active.start) / active.duration);
    const eased = easeInOut(t);

    for (const unit of data.step.units) {
      const group = arrowGroups.get(unit.id);
      const from = active.from.get(unit.id);
      const target = active.targets.get(unit.id);
      if (!group || !from || !target) continue;
      const path = active.paths.get(unit.id);
      if (path) {
        const point = path.getPoint(eased);
        group.position.set(point.x, PAPER_Y + 0.02, point.z);
        const heading = active.headings.get(unit.id);
        if (heading) {
          const delta = ((heading.end - heading.start + Math.PI) % (Math.PI * 2)) - Math.PI;
          group.rotation.y = heading.start + delta * eased;
        }
      } else {
        group.position.x = from.x + (target.x - from.x) * eased;
        group.position.z = from.z + (target.z - from.z) * eased;
      }
      group.scale.setScalar(ARROW_SCALE * (from.scale + (1 - from.scale) * eased));
      group.rotation.z = Math.sin(eased * Math.PI * 8) * 0.04 * (1 - t);
    }

    for (const flow of flowMarkers) {
      flow.mesh.position.copy(flow.curve.getPoint((t * 1.15 + flow.offset) % 1));
      flow.mesh.scale.setScalar(0.65 + Math.sin(t * Math.PI) * 0.45);
    }

    positionCamera();

    if (t >= 1) {
      for (const [id, group] of arrowGroups) {
        const target = active.targets.get(id);
        if (target) group.position.copy(target);
        const heading = active.headings.get(id);
        if (heading) group.rotation.y = heading.end;
        group.scale.setScalar(ARROW_SCALE);
        group.rotation.z = 0;
      }
      stopAnimation();
      positionCamera();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function startTransition(previous: Map<string, { x: number; z: number; scale: number }>) {
    stopAnimation();
    if (reduceMotion) return;
    const from = new Map<string, { x: number; z: number; scale: number }>();
    const targets = new Map<string, THREE.Vector3>();
    const paths = new Map<string, THREE.QuadraticBezierCurve3>();
    const headings = new Map<string, { end: number; start: number }>();
    for (const unit of data.step.units) {
      const group = arrowGroups.get(unit.id);
      if (!group) continue;
      targets.set(unit.id, group.position.clone());
      const old = previous.get(unit.id);
      if (old) {
        group.position.x = old.x;
        group.position.z = old.z;
        group.scale.setScalar(ARROW_SCALE * old.scale);
        from.set(unit.id, old);
        const startVec = new THREE.Vector3(old.x, PAPER_Y, old.z);
        const endVec = group.position.clone().setY(PAPER_Y);
        const seg = endVec.clone().sub(startVec);
        const length = Math.hypot(seg.x, seg.z);
        const mid = startVec.clone().lerp(endVec, 0.5);
        if (length > 0.5) {
          const jitter = unitJitter(unit.id);
          const bend = (jitter - 0.5) * 0.6;
          mid.x += (-seg.z / length) * length * bend;
          mid.z += (seg.x / length) * length * bend;
          paths.set(unit.id, new THREE.QuadraticBezierCurve3(startVec, mid, endVec));
          const tangent = new THREE.Vector3(seg.x, 0, seg.z).normalize();
          headings.set(unit.id, { end: group.rotation.y, start: Math.atan2(tangent.x, tangent.z) });
          group.rotation.y = headings.get(unit.id)?.start ?? group.rotation.y;
        }
      } else {
        group.scale.setScalar(0.01);
        from.set(unit.id, { x: group.position.x, z: group.position.z, scale: 0.01 });
      }
    }
    if (from.size === 0) return;
    transition = {
      start: performance.now(),
      duration: 1900 / Math.max(0.5, data.speed),
      from,
      headings,
      paths,
      targets,
    };
    lastFrameStamp = -1;
    rafId = requestAnimationFrame(tick);
    fallbackId = window.setInterval(tick, 100);
  }

  /** 木案与宣纸托底：水墨舆图是一件摊开的画，不是金属沙盘。 */
  function buildTray(colors: SandPalette) {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_WIDTH + 0.9, 0.72, BOARD_DEPTH + 0.9),
      new THREE.MeshStandardMaterial({
        color: colors.ink.clone().lerp(colors.ochre, 0.16),
        roughness: 0.9,
      }),
    );
    tray.position.y = PAPER_Y - 0.44;
    content.add(tray);

    const liner = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_WIDTH + 0.12, 0.08, BOARD_DEPTH + 0.12),
      new THREE.MeshStandardMaterial({
        color: colors.paper.clone().lerp(colors.ochre, 0.18),
        roughness: 0.98,
      }),
    );
    liner.position.y = PAPER_Y - 0.06;
    content.add(liner);
  }

  let skinTexture: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } | undefined;
  function getSkinTexture(skin: MapSkinResult): THREE.CanvasTexture {
    if (skinTexture && skinTexture.canvas === skin.canvas) return skinTexture.texture;
    skinTexture?.texture.dispose();
    const texture = new THREE.CanvasTexture(skin.canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    skinTexture = { canvas: skin.canvas, texture };
    return texture;
  }

  /** 纸面：完全没有高度场，山川河流都是印在纸上的水墨。 */
  function buildPaper(current: SceneData, colors: SandPalette) {
    const geometry = new THREE.PlaneGeometry(BOARD_WIDTH, BOARD_DEPTH);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, PAPER_Y, 0);
    const skin = getMapSkin(current.battle, current.step, colors);
    // 水墨不靠打光：unlit 材质才能把烘焙好的墨色原样留在纸面上。
    const paper = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ map: getSkinTexture(skin) }),
    );
    content.add(paper);
  }

  function buildStrongholds(current: SceneData, colors: SandPalette) {
    for (const place of current.battle.places) {
      const world = boardToWorld([place.x, place.y]);
      const stronghold = buildStronghold(place, colors);
      stronghold.position.set(world.x, PAPER_Y + 0.01, world.z);
      content.add(stronghold);

      const label = labelSprite(
        place.name,
        sideColor(placeSide(place), colors),
        LABEL_WIDTH.place,
        "place",
      );
      label.position.set(world.x, PAPER_Y + 1.45, world.z);
      content.add(label);
      placeLabel(label, world.x, world.z, LABEL_WIDTH.place, LABEL_RANK.place);
    }
  }

  function buildUnits(current: SceneData, colors: SandPalette) {
    for (const unit of current.step.units) {
      const world = boardToWorld([unit.x, unit.y]);
      const arrow = buildArmyArrow(unit, colors, unitFacing(unit, current.step.moves));
      arrow.position.set(world.x, PAPER_Y + 0.02, world.z);
      arrow.scale.setScalar(ARROW_SCALE);
      content.add(arrow);
      arrowGroups.set(unit.id, arrow);

      const label = labelSprite(
        unit.label,
        sideColor(unit.side, colors),
        LABEL_WIDTH.unit,
        "unit",
        unit.branch,
      );
      label.position.set(world.x, PAPER_Y + 1.05, world.z);
      content.add(label);
      placeLabel(label, world.x, world.z, LABEL_WIDTH.unit, LABEL_RANK.unit);
    }
  }

  function buildMoves(current: SceneData, colors: SandPalette) {
    for (const move of current.step.moves) {
      content.add(buildMove(move, colors));
      const from = boardToWorld(move.from);
      const to = boardToWorld(move.to);
      const deltaX = to.x - from.x;
      const deltaZ = to.z - from.z;
      const midpointX = (from.x + to.x) / 2 - deltaZ * 0.075;
      const midpointZ = (from.z + to.z) / 2 + deltaX * 0.075;
      const label = labelSprite(
        moveLabel(move),
        sideColor(move.side, colors),
        LABEL_WIDTH.move,
        "move",
      );
      label.position.set(midpointX, PAPER_Y + 1.4, midpointZ);
      content.add(label);
      placeLabel(label, midpointX, midpointZ, LABEL_WIDTH.move, LABEL_RANK.move);

      const start = new THREE.Vector3(from.x, PAPER_Y + 0.16, from.z);
      const end = new THREE.Vector3(to.x, PAPER_Y + 0.16, to.z);
      const middle = start.clone().lerp(end, 0.5);
      const delta = end.clone().sub(start);
      middle.x += -delta.z * 0.15;
      middle.z += delta.x * 0.15;
      const flow = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 6),
        new THREE.MeshBasicMaterial({
          color: sideColor(move.side, colors),
          transparent: true,
          opacity: 0.8,
        }),
      );
      content.add(flow);
      flowMarkers.push({
        mesh: flow,
        curve: new THREE.QuadraticBezierCurve3(start, middle, end),
        offset: flowMarkers.length * 0.24,
      });
    }
  }

  function renderNext() {
    stopAnimation();
    arrowGroups.clear();
    labelPlacements.length = 0;
    flowMarkers.length = 0;
    disposeContent();
    const colors = readColors();
    buildTray(colors);
    buildPaper(data, colors);
    buildStrongholds(data, colors);
    buildUnits(data, colors);
    buildMoves(data, colors);
    applyLabelOffsets();
    setCamera(data.view, data.zoom);
  }

  function applyLabelOffsets() {
    const offsets = resolveLabelOffsets(labelPlacements.map((item) => item.candidate));
    for (const { candidate, sprite } of labelPlacements) {
      const offset = offsets.get(candidate);
      if (!offset) continue;
      sprite.position.x += offset.dx;
      sprite.position.z += offset.dz;
    }
  }

  let appliedView: SceneData["view"] | null = null;
  function setCamera(view: SceneData["view"], zoom: number) {
    if (view !== appliedView) {
      pitch = view === "top" ? 1.32 : 0.78;
      appliedView = view;
    }
    distance = 42 / THREE.MathUtils.clamp(zoom, 0.7, 2.2);
    positionCamera();
  }

  const themeObserver = new MutationObserver(() => renderNext());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });

  renderNext();
  resize();

  return {
    update(next) {
      const previous = new Map<string, { x: number; z: number; scale: number }>();
      for (const [id, group] of arrowGroups) {
        previous.set(id, {
          x: group.position.x,
          z: group.position.z,
          scale: group.scale.x / ARROW_SCALE,
        });
      }
      const changedStep = currentStepId !== null && currentStepId !== next.step.id;
      const changedBattle = currentBattleId !== null && currentBattleId !== next.battle.id;
      data = next;
      renderNext();
      currentStepId = data.step.id;
      currentBattleId = data.battle.id;
      if (changedStep && !changedBattle) startTransition(previous);
    },
    setCamera,
    dispose() {
      stopAnimation();
      observer.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      disposeContent();
      skinTexture?.texture.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
