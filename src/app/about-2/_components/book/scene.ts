import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { buildCover, buildEndpapers, buildSpine } from "./cover";
import { BOARD_H, BOARD_W, BOOK } from "./dimensions";
import { createLeafGeometry, createPageBlock, createRibbon, createSpineStrip, heightAt, poseLeaf, restAngles, SEG_X } from "./leaf";
import { buildPages } from "./pages";
import { createDeskProps } from "./props";
import { leatherGrain, makeCanvas, pageEdges, paintLeather, paperNoise, resolvePalette, walnut } from "./textures";
import type { BookFonts, BookHotspot, BookPage, BookPalette, BookScene, BookSceneOptions, BookSide } from "./type";

const W = BOOK.width;
const H = BOOK.height;
const C = BOOK.board;
const T = BOOK.sheet;
/** Camera angle from straight down; low enough that the text stays readable. */
const POLAR = 0.6;
/** Below this width the camera shows one page at a time. */
const SINGLE_BELOW = 760;

const readFonts = (element: HTMLElement): BookFonts => {
  const styles = getComputedStyle(element);
  return {
    serif: styles.getPropertyValue("--font-book-serif").trim() || "Georgia, serif",
    hand: styles.getPropertyValue("--font-book-hand").trim() || "cursive",
    sans: styles.fontFamily || "sans-serif",
  };
};

/** Canvas text only uses a web font that has already loaded, so wait for every face the pages print. */
const loadFonts = async (fonts: BookFonts) => {
  const faces = [
    `400 31px ${fonts.serif}`, `italic 400 31px ${fonts.serif}`, `500 92px ${fonts.serif}`, `600 50px ${fonts.serif}`,
    `600 22px ${fonts.sans}`, `700 22px ${fonts.sans}`, `800 22px ${fonts.sans}`, `400 46px ${fonts.hand}`,
  ];
  await Promise.race([
    Promise.all(faces.map((face) => document.fonts.load(face).catch(() => []))),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
};

/** The icon sprite is real React-rendered SVG; turn each one into an image the canvas can draw. */
const rasterIcons = async (root: HTMLElement | null, palette: BookPalette) => {
  const icons = new Map<string, HTMLImageElement>();
  if (!root) return icons;
  const serializer = new XMLSerializer();
  await Promise.all(Array.from(root.querySelectorAll<HTMLElement>("[data-icon]")).map(async (holder) => {
    const key = holder.dataset.icon;
    const svg = holder.querySelector("svg")?.cloneNode(true);
    if (!key || !(svg instanceof SVGSVGElement)) return;
    svg.setAttribute("width", "128");
    svg.setAttribute("height", "128");
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    if (holder.dataset.tone === "accent") svg.style.color = palette.accent;
    else if (!svg.style.color) svg.style.color = palette.ink;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serializer.serializeToString(svg))}`;
    try { await image.decode(); icons.set(key, image); } catch { /* an icon that fails to draw is left out */ }
  }));
  return icons;
};

const loadImage = async (src: string) => {
  if (!src.trim()) return null;
  const image = new Image();
  image.src = src;
  try { await image.decode(); return image; } catch { return null; }
};

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

type Leaf = {
  turn: number;
  from: number;
  to: number;
  start: number;
  duration: number;
  direction: number;
  peek: number;
  peekTarget: number;
  right: Float32Array;
  left: Float32Array;
  pivot: number;
  geometry: THREE.BufferGeometry | null;
};

type Pick = { leaf: number; face: "front" | "back"; page: BookPage; texture: THREE.Texture };

export const createBookScene = async (options: BookSceneOptions): Promise<BookScene> => {
  const { container, tooltip, icons: iconRoot, cv, stats, year, onReady, onError, onView, onLink } = options;
  const palette = resolvePalette(container);
  const fonts = readFonts(container);
  const [, icons, avatar] = await Promise.all([loadFonts(fonts), rasterIcons(iconRoot, palette), loadImage(cv.avatar)]);
  const grain = leatherGrain();
  const noise = paperNoise();
  let single = container.clientWidth < SINGLE_BELOW;
  const { pages, chapters } = buildPages(cv, stats, year, { fonts, palette, noise, icons, avatar }, single ? 0.75 : 1);
  const { cover, coverSurface } = buildCover(cv, year, fonts, palette, grain);
  const { spine, spineSurface } = buildSpine(cv, fonts, palette, grain);
  const { frontEndpaper, backEndpaper } = buildEndpapers(cv, year, fonts, palette, grain, noise);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", `A 3D book of ${cv.name}'s résumé. Click or drag a page to turn it; the same text is available below as plain content.`);
  container.appendChild(renderer.domElement);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(palette.background, 7, 17);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnvironment = new RoomEnvironment();
  const environment = pmrem.fromScene(roomEnvironment, 0.04).texture;
  roomEnvironment.dispose();
  pmrem.dispose();
  scene.environment = environment;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);
  // A desk lamp over the left shoulder: one soft pool of light and the only shadows.
  const lamp = new THREE.SpotLight(palette.lamp, 80, 0, 0.62, 0.85, 2);
  lamp.position.set(-2.3, 4.7, 2.3);
  lamp.target.position.set(0.15, 0, -0.1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.012;
  lamp.shadow.camera.near = 2.5;
  lamp.shadow.camera.far = 10;
  scene.add(lamp, lamp.target);
  const fill = new THREE.DirectionalLight(palette.daylight, 0.6);
  fill.position.set(3, 3.5, 3.5);
  scene.add(fill);

  // ---- Materials ---------------------------------------------------------
  const texture = (canvas: HTMLCanvasElement, srgb = true, mirrored = false) => {
    const map = new THREE.CanvasTexture(canvas);
    if (srgb) map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    if (mirrored) { map.repeat.x = -1; map.offset.x = 1; }
    map.updateMatrix();
    return map;
  };
  const paperMaterials: THREE.MeshStandardMaterial[] = [];
  const paper = (page: BookPage, side: THREE.Side, mirrored: boolean) => {
    const map = texture(page.canvas, true, mirrored);
    // A little of the page lights itself so text stays legible in the lamp's falloff.
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.92, side, emissive: "white", emissiveMap: map, emissiveIntensity: 0.04 });
    material.shadowSide = THREE.DoubleSide;
    paperMaterials.push(material);
    return { material, map };
  };
  const leatherTile = makeCanvas(256, 256);
  paintLeather(leatherTile.ctx, 256, 256, palette.leather, palette.leatherDark, grain);
  const leatherMap = texture(leatherTile.canvas);
  leatherMap.wrapS = THREE.RepeatWrapping;
  leatherMap.wrapT = THREE.RepeatWrapping;
  leatherMap.repeat.set(4, 6);
  const leather = new THREE.MeshStandardMaterial({ map: leatherMap, roughness: 0.75 });
  const stamped = (map: HTMLCanvasElement, surface: HTMLCanvasElement) => {
    const surfaceMap = texture(surface, false);
    return new THREE.MeshStandardMaterial({ map: texture(map), bumpMap: surfaceMap, bumpScale: 2.2, roughnessMap: surfaceMap, metalnessMap: surfaceMap, roughness: 1, metalness: 1 });
  };
  const edgeMap = texture(pageEdges(palette));
  edgeMap.wrapS = THREE.RepeatWrapping;
  edgeMap.wrapT = THREE.RepeatWrapping;
  const paperTile = makeCanvas(256, 256);
  paperTile.ctx.fillStyle = palette.paper;
  paperTile.ctx.fillRect(0, 0, 256, 256);
  paperTile.ctx.drawImage(noise, 0, 0);
  const blockTop = texture(paperTile.canvas);
  blockTop.wrapS = THREE.RepeatWrapping;
  blockTop.wrapT = THREE.RepeatWrapping;
  blockTop.repeat.set(4, 5);
  const blockPaper = new THREE.MeshStandardMaterial({ map: blockTop, roughness: 0.95, side: THREE.DoubleSide, emissive: "white", emissiveMap: blockTop, emissiveIntensity: 0.04 });
  paperMaterials.push(blockPaper);
  const blockMaterials = [
    blockPaper,
    new THREE.MeshStandardMaterial({ map: edgeMap, roughness: 0.9, side: THREE.DoubleSide }),
  ];

  // ---- Desk and props ----------------------------------------------------
  const deskMap = texture(walnut(palette));
  deskMap.wrapS = THREE.RepeatWrapping;
  deskMap.wrapT = THREE.RepeatWrapping;
  deskMap.repeat.set(5, 5);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshStandardMaterial({ map: deskMap, roughness: 0.6 }));
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);
  const props = createDeskProps(palette, fonts);
  scene.add(props.group);

  // ---- The book ------------------------------------------------------------
  const book = new THREE.Group();
  scene.add(book);
  const pickables: THREE.Mesh[] = [];
  const picks = new WeakMap<THREE.Object3D, Pick>();
  const pickable = (mesh: THREE.Mesh, info: Pick) => { picks.set(mesh, info); pickables.push(mesh); };
  const board = () => {
    const geometry = new THREE.BoxGeometry(BOARD_W, C, BOARD_H);
    geometry.translate(BOARD_W / 2, 0, 0);
    const mesh = new THREE.Mesh(geometry, leather);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const facePlane = (up: boolean) => {
    const geometry = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
    if (up) geometry.rotateX(-Math.PI / 2);
    else { geometry.rotateX(Math.PI / 2); geometry.rotateY(Math.PI); }
    geometry.translate(BOARD_W / 2, up ? C / 2 + 0.0006 : -C / 2 - 0.0006, 0);
    return geometry;
  };

  // Back board: fixed, inside of the back cover facing up.
  const backBoard = new THREE.Group();
  backBoard.position.y = C / 2;
  backBoard.add(board());
  const backPaper = paper(backEndpaper, THREE.FrontSide, false);
  const backInside = new THREE.Mesh(facePlane(true), backPaper.material);
  backInside.receiveShadow = true;
  backBoard.add(backInside);
  book.add(backBoard);

  // Front board: leaf 0, rigid, swings on the spine.
  const frontBoard = new THREE.Group();
  frontBoard.add(board());
  const artMaterial = stamped(cover, coverSurface);
  const art = new THREE.Mesh(facePlane(true), artMaterial);
  art.castShadow = true;
  frontBoard.add(art);
  const frontPaper = paper(frontEndpaper, THREE.FrontSide, false);
  const frontInside = new THREE.Mesh(facePlane(false), frontPaper.material);
  frontInside.receiveShadow = true;
  frontBoard.add(frontInside);
  book.add(frontBoard);

  const leafCount = pages.length / 2;
  const lastSpread = leafCount + 1;
  const makeLeaf = (geometry: THREE.BufferGeometry | null): Leaf => ({
    turn: 0, from: 0, to: 0, start: 0, duration: 0, direction: 1, peek: 0, peekTarget: 0,
    right: new Float32Array(SEG_X), left: new Float32Array(SEG_X), pivot: 0, geometry,
  });
  const leaves: Leaf[] = [makeLeaf(null)];
  pickable(art, { leaf: 0, face: "front", page: { canvas: cover, hotspots: [], width: cover.width, height: cover.height }, texture: artMaterial.map ?? leatherMap });
  pickable(frontInside, { leaf: 0, face: "back", page: frontEndpaper, texture: frontPaper.map });
  pickable(backInside, { leaf: lastSpread, face: "front", page: backEndpaper, texture: backPaper.map });
  for (let index = 1; index <= leafCount; index++) {
    const geometry = createLeafGeometry();
    const frontPage = pages[(index - 1) * 2];
    const backPage = pages[(index - 1) * 2 + 1];
    if (!frontPage || !backPage) continue;
    const front = paper(frontPage, THREE.FrontSide, false);
    const back = paper(backPage, THREE.BackSide, true);
    const frontMesh = new THREE.Mesh(geometry, front.material);
    const backMesh = new THREE.Mesh(geometry, back.material);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;
    backMesh.receiveShadow = true;
    book.add(frontMesh, backMesh);
    pickable(frontMesh, { leaf: index, face: "front", page: frontPage, texture: front.map });
    pickable(backMesh, { leaf: index, face: "back", page: backPage, texture: back.map });
    leaves.push(makeLeaf(geometry));
  }
  const rightBlock = createPageBlock();
  const leftBlock = createPageBlock();
  const rightBlockMesh = new THREE.Mesh(rightBlock.geometry, blockMaterials);
  const leftBlockMesh = new THREE.Mesh(leftBlock.geometry, blockMaterials);
  for (const mesh of [rightBlockMesh, leftBlockMesh]) { mesh.castShadow = true; mesh.receiveShadow = true; book.add(mesh); }
  const spineStrip = createSpineStrip();
  const spineMaterial = stamped(spine, spineSurface);
  spineMaterial.side = THREE.DoubleSide;
  const spineMesh = new THREE.Mesh(spineStrip.geometry, spineMaterial);
  spineMesh.castShadow = true;
  book.add(spineMesh);
  const ribbon = createRibbon();
  const ribbonMesh = new THREE.Mesh(ribbon.geometry, new THREE.MeshStandardMaterial({ color: palette.ribbon, roughness: 0.38, side: THREE.DoubleSide }));
  ribbonMesh.castShadow = true;
  book.add(ribbonMesh);

  // ---- Posing ------------------------------------------------------------
  const blockAngles = new Float32Array(SEG_X);
  let ribbonY = C + 0.1;

  /**
   * Stacks every leaf. Unturned leaves pile on the right (lowest index on top),
   * turned ones on the left (highest on top); the unmodelled pages move from
   * one side to the other as you read. Once the cover is open every page bends
   * out of the gutter at the spine instead of lying flat.
   */
  const pose = (delta: number) => {
    const open = ease(Math.min(1, leaves[0]?.turn ?? 0));
    // A turning leaf takes its share of the hidden pages off the right as it lifts
    // and adds it on the left only as it lands, so the change is always under it.
    let lifted = 0;
    let landed = 0;
    for (let i = 1; i <= leafCount; i++) {
      const turn = leaves[i]?.turn ?? 0;
      lifted += THREE.MathUtils.smoothstep(turn, 0, 0.45);
      landed += THREE.MathUtils.smoothstep(turn, 0.55, 1);
    }
    const share = leafCount > 0 ? BOOK.block / leafCount : 0;
    const blockRight = BOOK.block - lifted * share;
    const blockLeft = landed * share;
    // Prefix sums of how much of each leaf has crossed over.
    let rightBelow = 0;
    for (let i = leafCount; i >= 1; i--) {
      const leaf = leaves[i];
      if (!leaf?.geometry) continue;
      let leftBelow = 0;
      for (let j = 1; j < i; j++) leftBelow += leaves[j]?.turn ?? 0;
      const yRight = C + blockRight + T * (1 + rightBelow);
      const yLeft = C + blockLeft + T * (1 + leftBelow);
      const pivot = THREE.MathUtils.lerp(THREE.MathUtils.lerp(yRight, yLeft, leaf.turn), C, open);
      restAngles(Math.max(0, yRight - pivot), leaf.right);
      restAngles(Math.max(0, yLeft - pivot), leaf.left);
      leaf.pivot = pivot;
      poseLeaf(leaf.geometry, { pivotY: pivot, right: leaf.right, left: leaf.left, turn: leaf.turn, direction: leaf.direction, peek: leaf.peek });
      rightBelow += 1 - leaf.turn;
    }
    const cover = leaves[0];
    if (cover) {
      const closedY = C + blockRight + T * (1 + rightBelow) + C / 2 + 0.002;
      frontBoard.position.y = THREE.MathUtils.lerp(closedY, C / 2, cover.turn);
      frontBoard.rotation.z = cover.turn * Math.PI + cover.peek * 0.06 * (1 - cover.turn);
      spineStrip.update(C / 2, frontBoard.position.y);
    }
    const rightTop = THREE.MathUtils.lerp(C + blockRight, C, open);
    rightBlock.update(C, rightTop, restAngles(Math.max(0, C + blockRight - rightTop), blockAngles), 1);
    rightBlockMesh.visible = blockRight > 0.0005;
    const leftTop = THREE.MathUtils.lerp(C + blockLeft, C, open);
    leftBlock.update(C, leftTop, restAngles(Math.max(0, C + blockLeft - leftTop), blockAngles), -1);
    leftBlockMesh.visible = blockLeft > 0.0005 && open > 0.02;

    // The ribbon lies on whichever page is on top of the right-hand stack.
    let target = C + 0.0014;
    for (let i = 1; i <= leafCount; i++) {
      const leaf = leaves[i];
      if (leaf && leaf.turn < 0.5) { target = leaf.pivot + heightAt(leaf.right, 0.075) + 0.0018; break; }
    }
    ribbonY = reduced.matches ? target : THREE.MathUtils.damp(ribbonY, target, 8, delta);
    ribbon.update(0.075, ribbonY, Math.sin(performance.now() * 0.0004) * 0.004);
  };

  // ---- State ---------------------------------------------------------------
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let spread = 0;
  let side: BookSide = "right";
  let zoomed = false;
  let zoomLevel = 0.5;
  const focus = new THREE.Vector2();
  const desiredFocus = new THREE.Vector2();
  let viewWidth = 1;
  let viewHeight = 1;
  let disposed = false;
  let frame = 0;

  const emit = () => onView({ spread, side, single, zoomed, lastSpread });

  /** Turns leaves so that `next` leaves lie on the left, staggering a long jump. */
  const turnTo = (next: number) => {
    const now = performance.now();
    const forward = next > spread;
    const changing: number[] = [];
    for (let i = 0; i < leaves.length; i++) {
      const target = i < next ? 1 : 0;
      const leaf = leaves[i];
      if (leaf && leaf.to !== target) changing.push(i);
    }
    if (!forward) changing.reverse();
    const stagger = Math.min(0.14, 0.9 / Math.max(1, changing.length));
    changing.forEach((index, order) => {
      const leaf = leaves[index];
      if (!leaf) return;
      leaf.from = leaf.turn;
      leaf.to = index < next ? 1 : 0;
      leaf.direction = leaf.to > leaf.from ? 1 : -1;
      leaf.start = now + order * stagger * 1000;
      leaf.duration = reduced.matches ? 1 : (index === 0 ? 1150 : 900) * Math.max(0.35, Math.abs(leaf.to - leaf.from));
    });
    spread = next;
  };

  const goTo = (next: number, nextSide?: BookSide) => {
    const clamped = Math.max(0, Math.min(lastSpread, Math.round(next)));
    const forward = clamped > spread;
    zoomed = false;
    if (clamped !== spread) turnTo(clamped);
    side = nextSide ?? (forward ? "left" : "right");
    if (single && clamped === 1 && !nextSide) side = "right";
    emit();
  };

  const step = (direction: 1 | -1) => {
    if (!single) { goTo(spread + direction); return; }
    // On a phone the camera reads one page at a time, left then right.
    if (direction > 0) {
      if (spread === 0) goTo(1, "right");
      else if (side === "left") { side = "right"; zoomed = false; emit(); }
      else if (spread < lastSpread) goTo(spread + 1, "left");
    } else if (side === "right") {
      if (spread <= 1) goTo(0, "right");
      else { side = "left"; zoomed = false; emit(); }
    } else goTo(spread - 1, "right");
  };

  // ---- Camera --------------------------------------------------------------
  // While the book is shut the "Open the book" button sits under it, so keep clear of it.
  const reserve = () => {
    const shut = spread === 0 ? 64 : 0;
    return single ? { top: 118, bottom: 96 + shut, side: 12 } : { top: 92, bottom: 110 + shut, side: 48 };
  };
  const fitDistance = (width: number, depth: number) => {
    const { top, bottom, side: margin } = reserve();
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const availH = Math.max(160, viewHeight - top - bottom) / viewHeight;
    const availW = Math.max(160, viewWidth - margin * 2) / viewWidth;
    const vertical = (depth * Math.cos(POLAR) + 0.25 * Math.sin(POLAR)) / 2 / (tan * availH);
    const horizontal = width / 2 / (tan * camera.aspect * availW);
    return Math.max(vertical, horizontal) * 1.07;
  };
  const target = new THREE.Vector3(BOARD_W / 2, 0.05, 0);
  const desired = new THREE.Vector3();
  let distance = 9;
  let polar = 1.05;
  let azimuth = -0.75;
  const parallax = new THREE.Vector2();
  const parallaxTarget = new THREE.Vector2();

  const frameCamera = (delta: number) => {
    const open = ease(Math.min(1, leaves[0]?.turn ?? 0));
    const closedX = BOARD_W / 2 - 0.04;
    let x: number;
    let width: number;
    if (single) {
      const pageX = side === "left" ? -BOARD_W / 2 : BOARD_W / 2;
      x = THREE.MathUtils.lerp(closedX, spread === 0 ? closedX : pageX, open);
      width = BOARD_W + 0.06;
    } else {
      x = THREE.MathUtils.lerp(closedX, 0, open);
      width = THREE.MathUtils.lerp(BOARD_W + 0.2, BOARD_W * 2 + 0.06, open);
    }
    let fit = fitDistance(width, BOARD_H);
    desired.set(x, 0.06, 0);
    if (zoomed) {
      focus.x = THREE.MathUtils.damp(focus.x, desiredFocus.x, 6, delta);
      focus.y = THREE.MathUtils.damp(focus.y, desiredFocus.y, 6, delta);
      desired.set(focus.x, 0.08, focus.y);
      fit *= zoomLevel;
    }
    const still = reduced.matches;
    const speed = 3.2;
    target.x = still ? desired.x : THREE.MathUtils.damp(target.x, desired.x, speed, delta);
    target.y = still ? desired.y : THREE.MathUtils.damp(target.y, desired.y, speed, delta);
    target.z = still ? desired.z : THREE.MathUtils.damp(target.z, desired.z, speed, delta);
    distance = still ? fit : THREE.MathUtils.damp(distance, fit, speed * 0.8, delta);
    parallax.x = THREE.MathUtils.damp(parallax.x, still || zoomed ? 0 : parallaxTarget.x, 3, delta);
    parallax.y = THREE.MathUtils.damp(parallax.y, still || zoomed ? 0 : parallaxTarget.y, 3, delta);
    polar = still ? POLAR : THREE.MathUtils.damp(polar, POLAR + parallax.y * 0.05, 2.2, delta);
    azimuth = still ? 0 : THREE.MathUtils.damp(azimuth, parallax.x * 0.07, 2.2, delta);
    camera.position.set(
      target.x + Math.sin(polar) * Math.sin(azimuth) * distance,
      target.y + Math.cos(polar) * distance,
      target.z + Math.sin(polar) * Math.cos(azimuth) * distance,
    );
    camera.lookAt(target);
    const { top, bottom } = reserve();
    camera.setViewOffset(viewWidth, viewHeight, 0, (bottom - top) / 2, viewWidth, viewHeight);
    return Math.abs(target.x - desired.x) + Math.abs(target.z - desired.z) + Math.abs(distance - fit) + Math.abs(polar - POLAR - parallax.y * 0.05) > 0.0015;
  };

  // ---- Theme -----------------------------------------------------------------
  const root = document.documentElement;
  const applyTheme = () => {
    const dark = root.classList.contains("dark");
    const background = resolvePalette(container).background;
    scene.background = new THREE.Color(background);
    scene.fog?.color.set(background);
    hemi.color.set(dark ? palette.accent : palette.daylight);
    hemi.groundColor.set(palette.deskDark);
    hemi.intensity = dark ? 0.32 : 0.5;
    lamp.color.set(dark ? palette.lamp : palette.daylight);
    lamp.intensity = dark ? 95 : 52;
    fill.intensity = dark ? 0.18 : 0.4;
    scene.environmentIntensity = dark ? 0.25 : 0.3;
    renderer.toneMappingExposure = dark ? 1.02 : 0.95;
    for (const material of paperMaterials) material.emissiveIntensity = dark ? 0.07 : 0;
    props.setSteam(dark ? 0.12 : 0.22);
    needsRender = true;
  };

  // ---- Picking -----------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointerPixel = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const planePoint = new THREE.Vector3();
  const uv = new THREE.Vector2();

  const setPointer = (event: PointerEvent | MouseEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerPixel.set(event.clientX - rect.left, event.clientY - rect.top);
    pointer.set((pointerPixel.x / rect.width) * 2 - 1, -(pointerPixel.y / rect.height) * 2 + 1);
  };

  const pick = () => {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    const picked = hit ? picks.get(hit.object) : undefined;
    if (!hit || !picked) return null;
    let hotspot: BookHotspot | null = null;
    if (hit.uv) {
      uv.copy(hit.uv);
      picked.texture.transformUv(uv);
      const px = uv.x * picked.page.width;
      const py = uv.y * picked.page.height;
      hotspot = picked.page.hotspots.find((spot) => px >= spot.x && px <= spot.x + spot.w && py >= spot.y && py <= spot.y + spot.h) ?? null;
    }
    // The leaf you can take hold of: the top of either stack.
    const grabbable = (picked.face === "front" && picked.leaf === spread && spread <= leafCount) || (picked.face === "back" && picked.leaf === spread - 1);
    return { ...picked, point: hit.point, hotspot, grabbable, u: uv.x };
  };

  type Drag = { leaf: number; direction: 1 | -1; startX: number; startPixelX: number; startPixelY: number; moved: boolean; height: number };
  let drag: Drag | null = null;
  let panning: { x: number; y: number } | null = null;
  let pointerInside = false;
  let pointerDirty = false;
  let pointerType = "mouse";
  let needsRender = true;
  let clickTimer = 0;

  const showTooltip = (text: string | null) => {
    if (!tooltip) return;
    if (!text) { tooltip.dataset.visible = "false"; return; }
    tooltip.textContent = text;
    tooltip.style.translate = `${pointerPixel.x + 16}px ${pointerPixel.y + 14}px`;
    tooltip.dataset.visible = "true";
  };

  const activate = (hotspot: BookHotspot) => {
    if (hotspot.spread !== undefined) goTo(hotspot.spread, hotspot.side);
    else if (hotspot.href) onLink(hotspot.href);
  };

  const updateHover = () => {
    pointerDirty = false;
    for (const leaf of leaves) leaf.peekTarget = 0;
    if (!pointerInside || drag || pointerType !== "mouse") { if (!drag) showTooltip(null); return; }
    const picked = pick();
    if (!picked) { renderer.domElement.style.cursor = zoomed ? "zoom-out" : ""; showTooltip(null); return; }
    if (picked.hotspot) {
      renderer.domElement.style.cursor = "pointer";
      showTooltip(picked.hotspot.label);
      return;
    }
    showTooltip(null);
    renderer.domElement.style.cursor = zoomed ? "zoom-out" : picked.grabbable ? "grab" : "";
    // Hovering near the outer edge lifts the corner a little, inviting a turn.
    const leaf = leaves[picked.leaf];
    const outer = picked.face === "front" ? picked.u > 0.62 : picked.u < 0.38;
    if (leaf && picked.grabbable && outer && !zoomed) leaf.peekTarget = picked.face === "front" ? 1 : -1;
  };

  const down = (event: PointerEvent) => {
    setPointer(event);
    pointerType = event.pointerType;
    if (zoomed && pointerType !== "mouse") { panning = { x: event.clientX, y: event.clientY }; renderer.domElement.setPointerCapture(event.pointerId); return; }
    const picked = pick();
    if (!picked || zoomed) {
      drag = null;
      if (picked?.hotspot) activate(picked.hotspot);
      return;
    }
    renderer.domElement.setPointerCapture(event.pointerId);
    drag = {
      leaf: picked.grabbable ? picked.leaf : -1,
      direction: picked.face === "front" ? 1 : -1,
      startX: picked.point.x,
      startPixelX: event.clientX,
      startPixelY: event.clientY,
      moved: false,
      height: picked.point.y,
    };
    if (picked.hotspot) drag.leaf = -2;
  };

  const move = (event: PointerEvent) => {
    setPointer(event);
    pointerType = event.pointerType;
    pointerInside = true;
    pointerDirty = true;
    parallaxTarget.set(pointer.x, pointer.y);
    if (zoomed && !single && pointerType === "mouse") {
      desiredFocus.set(THREE.MathUtils.clamp(pointer.x * W * 0.9, -W * 0.82, W * 0.82), THREE.MathUtils.clamp(-pointer.y * H * 0.42, -H * 0.38, H * 0.38));
    }
    if (panning) {
      const worldPerPixel = (distance * zoomLevel * 0.9) / viewHeight;
      const limitX = single ? BOARD_W : W * 0.85;
      desiredFocus.x = THREE.MathUtils.clamp(desiredFocus.x - (event.clientX - panning.x) * worldPerPixel, (single && side === "right" ? 0.15 : -limitX), (single && side === "left" ? -0.15 : limitX));
      desiredFocus.y = THREE.MathUtils.clamp(desiredFocus.y - (event.clientY - panning.y) * worldPerPixel, -H * 0.42, H * 0.42);
      panning = { x: event.clientX, y: event.clientY };
      return;
    }
    if (!drag) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startPixelX, event.clientY - drag.startPixelY) > 6) drag.moved = true;
    if (!drag.moved || drag.leaf < 0) return;
    const leaf = leaves[drag.leaf];
    if (!leaf) return;
    raycaster.setFromCamera(pointer, camera);
    plane.constant = -drag.height;
    if (!raycaster.ray.intersectPlane(plane, planePoint)) return;
    // Grab at x0, let go at -x0: that is a whole turn.
    const reach = Math.max(0.3, Math.abs(drag.startX));
    const travel = drag.direction > 0 ? (drag.startX - planePoint.x) / (reach * 2) : (planePoint.x - drag.startX) / (reach * 2);
    const amount = THREE.MathUtils.clamp(travel, 0, 1);
    leaf.turn = drag.direction > 0 ? amount : 1 - amount;
    leaf.from = leaf.turn;
    leaf.to = leaf.turn;
    leaf.start = 0;
    leaf.duration = 0;
    leaf.direction = drag.direction;
    leaf.peekTarget = 0;
    renderer.domElement.style.cursor = "grabbing";
  };

  const release = (leafIndex: number, direction: 1 | -1) => {
    const leaf = leaves[leafIndex];
    if (!leaf) return;
    const commit = direction > 0 ? leaf.turn > 0.28 : leaf.turn < 0.72;
    const next = direction > 0 ? (commit ? spread + 1 : spread) : commit ? spread - 1 : spread;
    leaf.to = -1; // forces turnTo to animate this leaf from where the hand left it
    if (next !== spread) { turnTo(next); side = direction > 0 ? (single ? "left" : "right") : single ? "right" : "left"; emit(); }
    else {
      leaf.from = leaf.turn;
      leaf.to = direction > 0 ? 0 : 1;
      leaf.direction = -direction;
      leaf.start = performance.now();
      leaf.duration = reduced.matches ? 1 : 600 * Math.max(0.3, Math.abs(leaf.to - leaf.from));
    }
  };

  const up = (event: PointerEvent) => {
    if (panning) { panning = null; return; }
    const current = drag;
    drag = null;
    if (!current) return;
    if (current.moved && current.leaf >= 0) { release(current.leaf, current.direction); return; }
    if (current.moved || current.leaf === -2) {
      if (current.leaf === -2 && !current.moved) { setPointer(event); const picked = pick(); if (picked?.hotspot) activate(picked.hotspot); }
      return;
    }
    // A plain click turns forward on the right page, back on the left. Mice wait a
    // moment in case it is the first half of a double-click (which zooms instead).
    const direction = current.direction;
    if (event.pointerType === "mouse") {
      window.clearTimeout(clickTimer);
      clickTimer = window.setTimeout(() => step(single ? (pointerPixel.x < viewWidth * 0.3 ? -1 : 1) : direction), 230);
    } else step(single ? (pointerPixel.x < viewWidth * 0.3 ? -1 : 1) : direction);
  };

  const leave = () => { pointerInside = false; pointerDirty = true; parallaxTarget.set(0, 0); };

  const zoomAt = (x: number, z: number) => {
    zoomed = true;
    zoomLevel = single ? 0.55 : 0.48;
    desiredFocus.set(x, z);
    focus.set(target.x, target.z);
    showTooltip(null);
    emit();
  };
  const toggleZoom = () => {
    if (zoomed) { zoomed = false; emit(); return; }
    if (spread === 0) return;
    const pageX = single ? (side === "left" ? -W / 2 : W / 2) : spread >= lastSpread ? -W / 2 : W / 2;
    zoomAt(pageX, -H * 0.25);
  };
  const dblclick = (event: MouseEvent) => {
    window.clearTimeout(clickTimer);
    if (zoomed) { zoomed = false; emit(); return; }
    setPointer(event);
    const picked = pick();
    if (!picked || spread === 0) return;
    zoomAt(THREE.MathUtils.clamp(picked.point.x, -W * 0.82, W * 0.82), THREE.MathUtils.clamp(picked.point.z, -H * 0.38, H * 0.38));
  };

  // The wheel turns pages; while zoomed it zooms instead, and zooming all the way out leaves zoom.
  let wheelTotal = 0;
  let wheelLocked = 0;
  let lastWheel = 0;
  const wheel = (event: WheelEvent) => {
    if (event.target instanceof Element && event.target.closest("header")) return;
    if (event.ctrlKey) return;
    event.preventDefault();
    const amount = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
    if (zoomed) {
      zoomLevel = THREE.MathUtils.clamp(zoomLevel * (1 + amount * 0.0012), 0.3, 1);
      if (zoomLevel >= 0.98) { zoomed = false; emit(); }
      return;
    }
    const now = performance.now();
    if (now < wheelLocked) return;
    if (now - lastWheel > 200 || Math.sign(wheelTotal) !== Math.sign(amount)) wheelTotal = 0;
    lastWheel = now;
    wheelTotal += Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? amount : event.deltaX;
    if (Math.abs(wheelTotal) < 60) return;
    step(wheelTotal > 0 ? 1 : -1);
    wheelTotal = 0;
    wheelLocked = now + 650;
  };

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    viewWidth = width;
    viewHeight = height;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const nextSingle = width < SINGLE_BELOW;
    if (nextSingle !== single) { single = nextSingle; if (single && spread === 1) side = "right"; emit(); }
    needsRender = true;
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(root, { attributes: true, attributeFilter: ["class"] });
  applyTheme();
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("dblclick", dblclick);
  window.addEventListener("wheel", wheel, { passive: false });
  const lost = (event: Event) => { event.preventDefault(); onError(); };
  canvas.addEventListener("webglcontextlost", lost);

  // ---- Loop ------------------------------------------------------------------
  let previous = performance.now();
  let lastRender = 0;
  const loop = (now: number) => {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    if (document.hidden) return;
    const delta = Math.min(0.1, (now - previous) / 1000);
    previous = now;
    let animating = false;
    for (const leaf of leaves) {
      if (leaf.duration > 0) {
        const k = THREE.MathUtils.clamp((now - leaf.start) / leaf.duration, 0, 1);
        leaf.turn = leaf.from + (leaf.to - leaf.from) * ease(k);
        if (k >= 1) { leaf.turn = leaf.to; leaf.duration = 0; }
        animating = true;
      }
      const peek = reduced.matches ? leaf.peekTarget : THREE.MathUtils.damp(leaf.peek, leaf.peekTarget, 9, delta);
      if (Math.abs(peek - leaf.peek) > 0.0005) animating = true;
      leaf.peek = peek;
    }
    if (pointerDirty) updateHover();
    const moving = frameCamera(delta);
    const steaming = !reduced.matches;
    if (!animating && !moving && !drag && !needsRender && !(steaming && now - lastRender > 1000 / 30)) return;
    pose(delta);
    props.update(now, reduced.matches);
    renderer.render(scene, camera);
    lastRender = now;
    needsRender = false;
  };

  pose(0);
  frame = requestAnimationFrame(loop);
  onReady(chapters);
  emit();

  return {
    goTo,
    step,
    toggleZoom,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(clickTimer);
      observer.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("dblclick", dblclick);
      canvas.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("wheel", wheel);
      const textures = new Set<THREE.Texture>();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
          geometries.add(object.geometry);
          const list: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of list) {
            materials.add(material);
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
          }
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      textures.forEach((map) => map.dispose());
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
};
