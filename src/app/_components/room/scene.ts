import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { buildRoom } from "./build-room";
import { chapters, spotLabels } from "./chapters";
import { figureList } from "./collection";
import { createEffects } from "./effects";
import { configurePalette, palette } from "./objects";
import { createTurntable } from "./turntable";
import type { RoomSceneOptions, RoomSpot, RoomToggle } from "./type";

const transitionMs = 1800;
const introSeconds = 3.2;
const pedestal = new THREE.Vector3(.15, 0, -.75);

/** 0 → 1 between `from` and `to` seconds of the intro. */
const cue = (time: number, from: number, to: number) => THREE.MathUtils.smoothstep(time, from, to);
/** A fluorescent tube that stutters for a moment before it stays on. */
const flicker = (time: number, from: number) => time < from ? 0 : time > from + .45 ? 1 : Math.sin(time * 70) > .1 ? 1 : .12;

export const createRoomScene = ({ container, tooltip, onReady, onError, onSelect, onInspect, onLights }: RoomSceneOptions) => {
  configurePalette(container);
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute("aria-label", "A 3D room built in code. Scroll to move between its corners, drag to look around, and click a figure in the cabinet to inspect it.");
  renderer.domElement.setAttribute("role", "img");
  container.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(39, 1, .1, 100);
  camera.position.fromArray(chapters[0].camera);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.fromArray(chapters[0].target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minDistance = 3;
  controls.maxDistance = 28;
  controls.minPolarAngle = .3;
  controls.maxPolarAngle = 1.4;
  controls.minAzimuthAngle = -Math.PI;
  controls.maxAzimuthAngle = Math.PI;
  controls.rotateSpeed = .4;
  controls.enabled = false;

  const ambient = new THREE.HemisphereLight(palette.cream, palette.side, 1.2);
  scene.add(ambient);
  const keyLight = new THREE.DirectionalLight();
  keyLight.position.set(-4, 7, 4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.normalBias = .035;
  Object.assign(keyLight.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: .5, far: 25 });
  scene.add(keyLight);
  const fill = new THREE.DirectionalLight(palette.cream, .7);
  fill.position.set(5, 6, 4);
  scene.add(fill);
  const lamp = new THREE.PointLight(palette.teal, 8, 6, 2);
  lamp.position.set(1.12, 1.4, -2.43);
  scene.add(lamp);
  const monitor = new THREE.PointLight(palette.teal, 5, 5, 2);
  monitor.position.set(-2.6, 1.8, -.3);
  scene.add(monitor);
  const tvGlow = new THREE.PointLight(palette.teal, 2, 4, 2);
  tvGlow.position.set(2.4, 1.3, .9);
  scene.add(tvGlow);
  const room = buildRoom();
  scene.add(room.root);
  const turntable = createTurntable(scene, pedestal);
  const effects = createEffects(renderer, scene, camera, palette.teal);

  // Thin skirting lights in the site's primary cyan. They stay dim and out of the bloom pass:
  // the bedside lamp is the only light in the room that glows.
  const glowMaterial = new THREE.MeshStandardMaterial({ color: palette.teal, emissive: palette.teal, emissiveIntensity: .45 });
  for (const [size, at] of [[[2.75, .018, .018], [-2.675, .2, -2.99]], [[.018, .018, 6], [-3.97, .2, 0]]]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), glowMaterial);
    strip.position.set(at[0], at[1], at[2]);
    scene.add(strip);
  }
  const dustPositions = new Float32Array(65 * 3);
  for (let i = 0; i < 65; i++) { dustPositions[i * 3] = Math.sin(i * 17.3) * 6; dustPositions[i * 3 + 1] = (i * .73) % 5; dustPositions[i * 3 + 2] = Math.cos(i * 7.9) * 4; }
  const dustGeometry = new THREE.BufferGeometry(); dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: palette.cream, size: .016, transparent: true, opacity: .14, depthWrite: false }));
  scene.add(dust);

  // Theme changes set the base intensities; the intro and the turntable scale them each frame.
  const root = document.documentElement;
  const base = { ambient: 1, key: 1, fill: 1, lamp: 1, monitor: 1, bloom: 1 };
  const shelfColor = room.shelfLight.color.clone();
  const shadeGlowColor = room.shadeGlow.color.clone();
  const updateLighting = () => {
    const dark = root.classList.contains("dark");
    room.setLighting(dark);
    keyLight.color.set(dark ? palette.teal : palette.daylight);
    Object.assign(base, dark
      ? { ambient: 1.05, key: 2.2, fill: .55, lamp: 8, monitor: 2.6, bloom: .95 }
      : { ambient: 1.7, key: 3.1, fill: 1.25, lamp: 2, monitor: .9, bloom: .3 });
    renderer.toneMappingExposure = dark ? 1.12 : 1.25;
  };
  updateLighting();
  const themeObserver = new MutationObserver(updateLighting);
  themeObserver.observe(root, { attributes: true, attributeFilter: ["class"] });

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointerPixel = new THREE.Vector2();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.05);
  const floorPoint = new THREE.Vector3();
  const scratch = new THREE.Vector3();
  const fromCamera = camera.position.clone();
  const fromTarget = controls.target.clone();
  const toCamera = camera.position.clone();
  const toTarget = controls.target.clone();
  const overviewTarget = controls.target.clone();
  const overview = new THREE.Spherical().setFromVector3(camera.position.clone().sub(overviewTarget));
  const introFrom = new THREE.Spherical(overview.radius * 1.4, .55, overview.theta - 1.25);
  const orbit = new THREE.Spherical();
  // Seen from the front-left the lit cabinet stays behind the figure and nothing stands in between.
  const inspectTarget = pedestal.clone().setY(1.45);
  const inspectCamera = inspectTarget.clone().add(new THREE.Vector3(-.55, .65, 3.4));

  let disposed = false; let frame = 0; let previous = 0; let introStart = -1;
  let introCamera = !reduced.matches; let settling = false; let animating = true;
  let visible = !document.hidden; let transitionStart = -transitionMs; let chapterIndex = 0;
  let viewWidth = 1; let viewHeight = 1; let shiftX = 0; let shiftY = 0; let focus = 0;
  let inspected: number | null = null;
  let hoverFigure: number | null = null; let ghost: THREE.Group | null = null;
  let pointerDirty = false; let pointerInside = false; let pointerType = "mouse";
  let downX = 0; let downY = 0; let lastX = 0; let dragging = false;
  // Switches the visitor controls; the levels ease toward them so lights fade rather than snap.
  let roomLightsOn = true; let lampOn = true; let roomSwitch = 1; let lampSwitch = 1;

  const setLights = (on: boolean) => {
    roomLightsOn = on;
    room.setSwitch(on);
    pointerDirty = true;
    onLights(on);
  };
  const toggle = (which: RoomToggle) => {
    if (which === "lights") setLights(!roomLightsOn);
    else { lampOn = !lampOn; pointerDirty = true; }
  };
  const toggleLabel = (which: RoomToggle) => which === "lights"
    ? `Light switch — click to turn the lights ${roomLightsOn ? "off" : "on"}`
    : `Bedside lamp — click to turn it ${lampOn ? "off" : "on"}`;

  const moveCamera = (position: THREE.Vector3, target: THREE.Vector3) => {
    fromCamera.copy(camera.position); fromTarget.copy(controls.target);
    toCamera.copy(position); toTarget.copy(target);
    transitionStart = performance.now(); settling = true; introCamera = false;
  };

  const clearGhost = () => {
    if (!ghost) return;
    ghost.removeFromParent();
    ghost.traverse(child => { if (child instanceof THREE.InstancedMesh) child.dispose(); });
    ghost = null; hoverFigure = null;
  };
  const clearHover = () => {
    effects.setOutline(null); clearGhost();
    renderer.domElement.style.cursor = "";
    if (tooltip) tooltip.dataset.visible = "false";
  };

  /**
   * What is under the pointer: a figure, a switch, a labelled prop and the chapter
   * spot it belongs to. The nearest labelled ancestor gets the outline, so hovering
   * the PS5 outlines the console rather than the whole TV corner.
   */
  const pick = () => {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(room.root.children, true)[0];
    if (!hit) return null;
    const figure = room.cabinet.figureAt(hit.object, hit.instanceId);
    let labelled: THREE.Object3D | null = null;
    let spotObject: THREE.Object3D | null = null;
    let switchObject: THREE.Object3D | null = null;
    for (let object: THREE.Object3D | null = hit.object; object; object = object.parent) {
      if (!labelled && object.userData.label) labelled = object;
      if (!switchObject && object.userData.toggle) switchObject = object;
      if (!spotObject && object.userData.spot) spotObject = object;
    }
    const spot: RoomSpot | null = spotObject ? spotObject.userData.spot : null;
    const toggleName: RoomToggle | null = switchObject ? switchObject.userData.toggle : null;
    const label: string | null = toggleName ? toggleLabel(toggleName) : labelled ? labelled.userData.label : spot ? spotLabels[spot] : null;
    return { figure, object: switchObject ?? labelled ?? spotObject, spot, toggle: toggleName, label };
  };

  const inspect = (index: number) => {
    if (index === inspected) return;
    clearHover();
    if (inspected !== null) {
      room.cabinet.setHidden(inspected, false);
      room.cabinet.setHidden(index, true);
      turntable.swap(room.cabinet.buildFigure(index));
    } else {
      room.cabinet.setHidden(index, true);
      turntable.open(room.cabinet.buildFigure(index), room.cabinet.worldOrigin(index, scratch));
      moveCamera(inspectCamera, inspectTarget);
    }
    inspected = index;
    // Putting the figure back returns to the collection, wherever it was picked from.
    chapterIndex = chapters.findIndex(chapter => chapter.id === "collection");
    room.corgi.setObstacle(pedestal, .85);
    onInspect(index);
  };
  const closeInspect = (returnCamera: boolean) => {
    if (inspected === null) return;
    const index = inspected;
    inspected = null;
    turntable.close(room.cabinet.worldOrigin(index, scratch), () => room.cabinet.setHidden(index, false));
    room.corgi.setObstacle(null, 0);
    const chapter = chapters[chapterIndex];
    if (returnCamera) moveCamera(scratch.fromArray(chapter.camera).clone(), new THREE.Vector3().fromArray(chapter.target));
    onInspect(null);
  };

  const setPointer = (event: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerPixel.set(event.clientX - rect.left, event.clientY - rect.top);
    pointer.set(pointerPixel.x / rect.width * 2 - 1, -pointerPixel.y / rect.height * 2 + 1);
  };
  const down = (event: PointerEvent) => {
    downX = event.clientX; downY = event.clientY; lastX = event.clientX;
    if (inspected !== null) { dragging = true; renderer.domElement.setPointerCapture(event.pointerId); }
  };
  const move = (event: PointerEvent) => {
    setPointer(event);
    pointerType = event.pointerType; pointerInside = true; pointerDirty = true;
    if (dragging) { turntable.spin((event.clientX - lastX) * .012); lastX = event.clientX; }
  };
  const leave = () => { pointerInside = false; pointerDirty = true; };
  const up = (event: PointerEvent) => {
    dragging = false;
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6 || inspected !== null) return;
    setPointer(event);
    const picked = pick();
    if (picked && picked.figure !== null) inspect(picked.figure);
    else if (picked?.toggle) toggle(picked.toggle);
    else if (picked?.spot) {
      if (picked.spot === "corgi") room.corgi.hop();
      onSelect(picked.spot);
    } else if (raycaster.ray.intersectPlane(floor, floorPoint)) room.corgi.setTarget(floorPoint);
  };

  const updateHover = () => {
    pointerDirty = false;
    const picked = pointerInside && inspected === null && !dragging ? pick() : null;
    // The corgi follows a mouse anywhere over the room; touch moves it with a tap instead.
    if (pointerInside && pointerType === "mouse" && inspected === null && raycaster.ray.intersectPlane(floor, floorPoint)) room.corgi.setTarget(floorPoint);
    if (!picked || (picked.figure === null && !picked.object)) { clearHover(); return; }
    if (picked.figure !== null) {
      if (picked.figure !== hoverFigure) {
        effects.setOutline(null); clearGhost();
        ghost = room.cabinet.ghost(picked.figure); hoverFigure = picked.figure;
        effects.setOutline(ghost);
      }
    } else {
      clearGhost();
      effects.setOutline(picked.object);
    }
    // Props that only have a name (a plant, the football) get an outline but no pointer cursor.
    renderer.domElement.style.cursor = picked.figure !== null || picked.toggle || picked.spot ? "pointer" : "";
    if (!tooltip) return;
    const entry = picked.figure !== null ? figureList[picked.figure] : null;
    tooltip.textContent = entry ? `${entry.name} · ${entry.series}` : picked.label ?? "";
    tooltip.style.translate = `${pointerPixel.x + 16}px ${pointerPixel.y + 14}px`;
    tooltip.dataset.visible = "true";
  };

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    viewWidth = width; viewHeight = height;
    renderer.setSize(width, height);
    effects.setSize();
    camera.aspect = width / height;
    camera.fov = width < 650 ? 58 : 39;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize); observer.observe(container); resize();
  const visibility = () => { visible = !document.hidden; };
  document.addEventListener("visibilitychange", visibility);
  renderer.domElement.addEventListener("pointerdown", down);
  renderer.domElement.addEventListener("pointermove", move);
  renderer.domElement.addEventListener("pointerleave", leave);
  renderer.domElement.addEventListener("pointerup", up);
  const lost = (event: Event) => { event.preventDefault(); onError(); };
  renderer.domElement.addEventListener("webglcontextlost", lost);

  const render = (time: number) => {
    if (disposed) return;
    frame = requestAnimationFrame(render);
    const moving = time - transitionStart < transitionMs || introCamera || animating;
    if (!visible || (!moving && time - previous < 1000 / 30)) return;
    const delta = Math.min(.1, (time - previous) / 1000);
    previous = time;
    if (introStart < 0) introStart = time;
    const still = reduced.matches;
    const intro = still ? introSeconds : (time - introStart) / 1000;

    // Camera: the intro swoops in from above, then chapters and the turntable glide between poses.
    if (introCamera) {
      const k = Math.min(1, intro / introSeconds);
      const eased = 1 - (1 - k) ** 3;
      orbit.set(
        THREE.MathUtils.lerp(introFrom.radius, overview.radius, eased),
        THREE.MathUtils.lerp(introFrom.phi, overview.phi, eased),
        THREE.MathUtils.lerp(introFrom.theta, overview.theta, eased),
      );
      camera.position.setFromSpherical(orbit).add(overviewTarget);
      controls.target.copy(overviewTarget);
      if (k >= 1) introCamera = false;
    } else {
      const progress = still ? 1 : Math.min(1, (time - transitionStart) / transitionMs);
      if (progress < 1) {
        const eased = progress ** 3 * (progress * (progress * 6 - 15) + 10);
        camera.position.lerpVectors(fromCamera, toCamera, eased);
        controls.target.lerpVectors(fromTarget, toTarget, eased);
      } else if (settling) {
        camera.position.copy(toCamera); controls.target.copy(toTarget); settling = false;
      }
    }
    controls.enabled = !introCamera && !settling && inspected === null;
    if (controls.enabled) controls.update(); else camera.lookAt(controls.target);

    const mobile = viewWidth < 700;
    const desiredX = mobile ? 0 : inspected !== null ? -viewWidth * .12 : chapterIndex === 0 ? -viewWidth * .16 : -viewWidth * .1;
    // On a phone the copy panel covers the top, so the subject sits lower in the frame.
    const desiredY = mobile ? (inspected !== null ? -110 : -55) : 0;
    shiftX = still ? desiredX : THREE.MathUtils.damp(shiftX, desiredX, 4, delta);
    shiftY = still ? desiredY : THREE.MathUtils.damp(shiftY, desiredY, 4, delta);
    camera.setViewOffset(viewWidth, viewHeight, shiftX, shiftY, viewWidth, viewHeight);

    // Lights: the intro switches the room on piece by piece; inspecting a figure dims it around the spotlight.
    focus = THREE.MathUtils.damp(focus, inspected !== null ? 1 : 0, 4, delta);
    roomSwitch = still ? Number(roomLightsOn) : THREE.MathUtils.damp(roomSwitch, Number(roomLightsOn), 7, delta);
    lampSwitch = still ? Number(lampOn) : THREE.MathUtils.damp(lampSwitch, Number(lampOn), 9, delta);
    // With the room lights off, only the moon (or the sun), the screens and the cabinet light the room.
    const house = .28 + .72 * roomSwitch;
    const dim = 1 - focus * .5;
    const roomLevel = .2 + .8 * cue(intro, .1, 2.4);
    const screenLevel = flicker(intro, .45);
    const lampLevel = flicker(intro, 1);
    const shelfLevel = cue(intro, 1.4, 1.9);
    const stripLevel = cue(intro, 1.8, 2.5);
    ambient.intensity = base.ambient * roomLevel * dim * house;
    keyLight.intensity = base.key * roomLevel * dim;
    fill.intensity = base.fill * roomLevel * dim * (.1 + .9 * roomSwitch);
    monitor.intensity = base.monitor * screenLevel * dim;
    lamp.intensity = base.lamp * lampLevel * dim * lampSwitch;
    tvGlow.intensity = 1.1 * cue(intro, 1.2, 1.6) * dim;
    for (const screen of room.screens) screen.color.setScalar(.04 + .96 * screenLevel);
    room.shade.emissiveIntensity = .7 * lampLevel * lampSwitch;
    room.shadeGlow.color.copy(shadeGlowColor).multiplyScalar(.35 * lampLevel * lampSwitch);
    room.shelfLight.color.copy(shelfColor).multiplyScalar(.08 + .92 * shelfLevel);
    glowMaterial.emissiveIntensity = .45 * stripLevel * roomSwitch;

    if (pointerDirty) updateHover();
    dust.rotation.y = still ? 0 : time * .000012;
    room.animate(time, true, still);
    const corgiMoving = room.corgi.update(delta, time, still);
    const turning = turntable.update(delta, still);
    const fading = effects.render(delta, base.bloom * stripLevel);
    const switching = Math.abs(roomSwitch - Number(roomLightsOn)) > .005 || Math.abs(lampSwitch - Number(lampOn)) > .005;
    animating = corgiMoving || turning || fading || switching || intro < introSeconds || Math.abs(shiftX - desiredX) > .5;
  };
  frame = requestAnimationFrame(render);
  onReady();
  return {
    goTo: (index: number) => {
      const chapter = chapters[index]; if (!chapter) return;
      chapterIndex = index;
      closeInspect(false);
      clearHover();
      moveCamera(new THREE.Vector3().fromArray(chapter.camera), new THREE.Vector3().fromArray(chapter.target));
    },
    inspect,
    closeInspect: () => closeInspect(true),
    setLights,
    dispose: () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      renderer.domElement.removeEventListener("pointerdown", down);
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.removeEventListener("pointerup", up);
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      clearGhost();
      const textures = new Set<THREE.Texture>();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Sprite) {
          if (object instanceof THREE.InstancedMesh) object.dispose();
          geometries.add(object.geometry);
          const list = Array.isArray(object.material) ? object.material : [object.material];
          list.forEach(mat => { materials.add(mat); for (const value of Object.values(mat)) if (value instanceof THREE.Texture) textures.add(value); });
        }
      });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
      turntable.dispose(); room.cabinet.dispose(); effects.dispose();
      renderer.dispose(); renderer.domElement.remove();
    },
  };
};
