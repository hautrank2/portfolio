import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import type {
  AvatarCameraPreset,
  AvatarMotionMode,
  AvatarOutfit,
  AvatarScene,
  AvatarSceneOptions,
  AvatarShadingMode,
  AvatarTheme,
  OriginalMaterialMap,
} from "./type";

type CameraView = {
  position: THREE.Vector3;
  target: THREE.Vector3;
};

const CAMERA_PRESETS: Record<AvatarCameraPreset, CameraView> = {
  full: {
    position: new THREE.Vector3(0.32, 0.96, 4.45),
    target: new THREE.Vector3(0.0, 0.80, 0.0),
  },
  bust: {
    position: new THREE.Vector3(0.28, 1.40, 1.85),
    target: new THREE.Vector3(0.0, 1.32, 0.0),
  },
  face: {
    position: new THREE.Vector3(0.0, 1.54, 1.24),
    target: new THREE.Vector3(0.0, 1.52, 0.01),
  },
  "three-quarter": {
    position: new THREE.Vector3(0.74, 1.55, 1.02),
    target: new THREE.Vector3(0.0, 1.52, 0.01),
  },
  profile: {
    position: new THREE.Vector3(-1.26, 1.54, 0.01),
    target: new THREE.Vector3(0.0, 1.52, 0.01),
  },
  "back-head": {
    position: new THREE.Vector3(0.0, 1.55, -1.26),
    target: new THREE.Vector3(0.0, 1.52, 0.0),
  },
};

const createSoftDotTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0.0, "rgba(255, 232, 165, 1.0)");
    grad.addColorStop(0.45, "rgba(245, 192, 72, 0.55)");
    grad.addColorStop(1.0, "rgba(245, 192, 72, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const createTriangulatedFloor = () => {
  // Subtle triangulated geometric tech-grid floor matching the reference studio!
  const vertices: number[] = [];
  const step = 0.42;
  const cols = 12;
  const rows = 12;
  const maxR = 4.6;

  const pt = (ix: number, iz: number) => {
    const x = (ix - cols / 2) * step + (iz % 2 === 0 ? 0 : step * 0.5);
    const z = (iz - rows / 2) * step * 0.866;
    return [x, z] as const;
  };

  const addSeg = (ax: number, az: number, bx: number, bz: number) => {
    if (Math.hypot(ax, az) > maxR && Math.hypot(bx, bz) > maxR) return;
    vertices.push(ax, -0.002, az, bx, -0.002, bz);
  };

  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const [x0, z0] = pt(ix, iz);
      if (ix + 1 < cols) {
        const [x1, z1] = pt(ix + 1, iz);
        addSeg(x0, z0, x1, z1);
      }
      if (iz + 1 < rows) {
        const [x2, z2] = pt(ix, iz + 1);
        addSeg(x0, z0, x2, z2);
        const diagIx = iz % 2 === 0 ? ix - 1 : ix + 1;
        if (diagIx >= 0 && diagIx < cols) {
          const [x3, z3] = pt(diagIx, iz + 1);
          addSeg(x0, z0, x3, z3);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xb9984c,
    transparent: true,
    opacity: 0.14,
  });
  return { lines: new THREE.LineSegments(geo, mat), geo, mat };
};

const createGoldenHaloStage = () => {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  // 1. Subtle warm glowing floor disc under sneakers
  const discGeo = new THREE.CircleGeometry(0.57, 72);
  const discMat = new THREE.MeshBasicMaterial({
    color: 0x3b2d12,
    transparent: true,
    opacity: 0.42,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.0005;
  group.add(disc);
  disposables.push(discGeo, discMat);

  // 2. Crisp luminous outer amber-gold pedestal ring
  const outerGeo = new THREE.RingGeometry(0.555, 0.592, 96);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xf2b528,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
  });
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.002;
  group.add(outerRing);
  disposables.push(outerGeo, outerMat);

  // 3. Delicate inner platinum-white ring
  const innerGeo = new THREE.RingGeometry(0.355, 0.367, 80);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xd0d4dc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  const innerRing = new THREE.Mesh(innerGeo, innerMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.002;
  group.add(innerRing);
  disposables.push(innerGeo, innerMat);

  // 4. 16 Radial alternating gold & silver clock-tick dashes around pedestal!
  const tickGeo = new THREE.PlaneGeometry(0.016, 0.095);
  const tickGoldMat = new THREE.MeshBasicMaterial({
    color: 0xf0b832,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const tickSilverMat = new THREE.MeshBasicMaterial({
    color: 0xbac0ca,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
  });
  disposables.push(tickGeo, tickGoldMat, tickSilverMat);

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const tick = new THREE.Mesh(tickGeo, isMajor ? tickGoldMat : tickSilverMat);
    const radius = 0.69;
    tick.position.set(Math.sin(angle) * radius, 0.002, Math.cos(angle) * radius);
    tick.rotation.x = -Math.PI / 2;
    tick.rotation.z = -angle;
    group.add(tick);
  }

  // 5. Large luminous golden halo circle floating gracefully behind character!
  const haloGeo = new THREE.RingGeometry(0.84, 0.854, 112);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xdca836,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.44,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.set(0, 1.12, -0.36);
  group.add(halo);
  disposables.push(haloGeo, haloMat);

  // 6. Subtle triangulated wireframe floor grid
  const floorGrid = createTriangulatedFloor();
  group.add(floorGrid.lines);
  disposables.push(floorGrid.geo, floorGrid.mat);

  // 7. Floating warm golden dust motes / particles drifting gently around the character
  const particleCount = 130;
  const pPos = new Float32Array(particleCount * 3);
  const pBaseY = new Float32Array(particleCount);
  const pSpeed = new Float32Array(particleCount);
  const pPhase = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    const r = 0.55 + Math.random() * 1.9;
    const a = Math.random() * Math.PI * 2;
    pPos[i * 3] = Math.cos(a) * r;
    const y = 0.08 + Math.random() * 1.95;
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = Math.sin(a) * r * 0.85 - 0.15;
    pBaseY[i] = y;
    pSpeed[i] = 0.06 + Math.random() * 0.10;
    pPhase[i] = Math.random() * Math.PI * 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const dotTex = createSoftDotTexture();
  const pMat = new THREE.PointsMaterial({
    map: dotTex,
    color: 0xffd570,
    size: 0.042,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);
  disposables.push(pGeo, pMat, dotTex);

  const updateParticles = (elapsed: number) => {
    const attr = pGeo.getAttribute("position");
    if (!(attr instanceof THREE.BufferAttribute)) return;
    for (let i = 0; i < particleCount; i++) {
      const y = ((pBaseY[i] + elapsed * pSpeed[i]) % 2.05) + 0.05;
      attr.setY(i, y + Math.sin(elapsed * 1.1 + pPhase[i]) * 0.015);
    }
    attr.needsUpdate = true;
  };

  const applyTheme = (theme: AvatarTheme) => {
    const isLight = theme === "light";
    discMat.color.setHex(isLight ? 0xe5d9bc : 0x3b2d12);
    discMat.opacity = isLight ? 0.35 : 0.42;
    outerMat.color.setHex(isLight ? 0xc78916 : 0xf2b528);
    innerMat.color.setHex(isLight ? 0x8e95a3 : 0xd0d4dc);
    tickGoldMat.color.setHex(isLight ? 0xc78916 : 0xf0b832);
    tickSilverMat.color.setHex(isLight ? 0x8a92a0 : 0xbac0ca);
    haloMat.color.setHex(isLight ? 0xc58d22 : 0xdca836);
    haloMat.opacity = isLight ? 0.28 : 0.42;
    floorGrid.mat.color.setHex(isLight ? 0x9b8352 : 0xb9984c);
    floorGrid.mat.opacity = isLight ? 0.12 : 0.14;
    pMat.opacity = isLight ? 0.32 : 0.72;
    pMat.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
  };

  const dispose = () => {
    for (const item of disposables) item.dispose();
  };

  return { group, halo, updateParticles, applyTheme, dispose };
};

export const createAvatarScene = ({
  container,
  modelUrl,
  initialTheme,
  onReady,
  onError,
}: AvatarSceneOptions): AvatarScene => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Mô hình 3D phong cách Pixar của Hậu Trần, có thể xoay và phóng to.");
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = initialTheme === "dark" ? 0.46 : 0.64;
  roomEnv.dispose();

  const camera = new THREE.PerspectiveCamera(27, 1, 0.02, 30);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.minDistance = 0.65;
  controls.maxDistance = 6.2;
  controls.maxPolarAngle = Math.PI * 0.54;

  // Warm Pixar 3-point + Golden Back-Rim studio lighting (sculpted cheeks, rich peach warmth, golden hair halo!)
  const hemiLight = new THREE.HemisphereLight(0xfff4e6, 0x3b2c24, 0.66);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe9cf, 1.46);
  keyLight.position.set(1.9, 2.7, 2.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 8.0;
  keyLight.shadow.camera.left = -1.2;
  keyLight.shadow.camera.right = 1.2;
  keyLight.shadow.camera.top = 2.0;
  keyLight.shadow.camera.bottom = -0.2;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xcfe0ff, 0.50);
  fillLight.position.set(-2.2, 1.6, 1.8);
  scene.add(fillLight);

  // Warm golden-amber back rim light matching the golden halo behind Hậu!
  const rimLight = new THREE.DirectionalLight(0xffcf72, 1.75);
  rimLight.position.set(-0.6, 2.3, -2.3);
  scene.add(rimLight);

  const stage = createGoldenHaloStage();
  scene.add(stage.group);

  const shadowPlaneGeo = new THREE.PlaneGeometry(3.2, 3.2);
  const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.36 });
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.0015;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xcbc3b8,
    roughness: 0.62,
    metalness: 0.02,
  });
  const wireMaterial = new THREE.MeshBasicMaterial({
    color: 0xe6b446,
    wireframe: true,
  });

  const originals: OriginalMaterialMap = new Map();
  let disposed = false;
  let avatarRoot: THREE.Object3D | null = null;
  let upperBodyPivot: THREE.Object3D | null = null;
  let headPivot: THREE.Object3D | null = null;
  let glassesGroup: THREE.Object3D | null = null;
  let glassesLensesMesh: THREE.Object3D | null = null;
  let baseUpperY = 0.96;

  let currentOutfit: AvatarOutfit = "smart";
  let showGlasses = true;
  let currentShading: AvatarShadingMode = "pbr";
  let currentMotion: AvatarMotionMode = "alive";

  // Start on Full Body framing matching Hậu's golden-pedestal Pixar reference!
  const initialView = CAMERA_PRESETS.full;
  camera.position.copy(initialView.position);
  controls.target.copy(initialView.target);
  controls.update();

  let transitioning = false;
  const goalPos = initialView.position.clone();
  const goalTarget = initialView.target.clone();

  const pointer = { x: 0, y: 0 };
  const smoothLook = { yaw: 0, pitch: 0 };

  const onPointerMove = (event: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  };
  const onPointerLeave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };
  const cancelTransition = () => {
    transitioning = false;
  };

  container.addEventListener("pointermove", onPointerMove, { passive: true });
  container.addEventListener("pointerleave", onPointerLeave, { passive: true });
  controls.addEventListener("start", cancelTransition);

  const applyTheme = (theme: AvatarTheme) => {
    const isLight = theme === "light";
    scene.environmentIntensity = isLight ? 0.66 : 0.46;
    hemiLight.intensity = isLight ? 0.84 : 0.66;
    hemiLight.groundColor.setHex(isLight ? 0xc2b8ae : 0x3b2c24);
    shadowPlaneMat.opacity = isLight ? 0.16 : 0.36;
    wireMaterial.color.setHex(isLight ? 0xb57d18 : 0xe6b446);
    stage.applyTheme(theme);
  };
  applyTheme(initialTheme);

  const applyOutfit = () => {
    if (!avatarRoot) return;
    avatarRoot.traverse((node) => {
      switch (node.name) {
        case "Hair_Studio":
          node.visible = currentOutfit !== "dalat";
          break;
        case "Headwear_Dalat":
          node.visible = currentOutfit === "dalat";
          break;
        case "Outfit_Smart_Top":
          node.visible = currentOutfit === "smart";
          break;
        case "Outfit_Studio_Top":
          node.visible = currentOutfit === "studio";
          break;
        case "Outfit_Dalat_Top":
          node.visible = currentOutfit === "dalat";
          break;
        case "Outfit_Slim_Pants":
          node.visible = currentOutfit !== "dalat";
          break;
        case "Outfit_Dalat_Pants":
          node.visible = currentOutfit === "dalat";
          break;
        default:
          break;
      }
    });
  };

  const applyGlasses = () => {
    if (glassesGroup) glassesGroup.visible = showGlasses;
  };

  const applyShading = () => {
    for (const [mesh, original] of originals) {
      if (currentShading === "clay") {
        mesh.material = clayMaterial;
      } else if (currentShading === "wireframe") {
        mesh.material = wireMaterial;
      } else {
        mesh.material = original;
      }
    }
    if (glassesLensesMesh) {
      glassesLensesMesh.visible = currentShading === "pbr";
    }
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  const releaseObject = (object: THREE.Object3D) => {
    object.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const orig = originals.get(child) ?? child.material;
      for (const material of Array.isArray(orig) ? orig : [orig]) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        material.dispose();
      }
    });
  };

  new GLTFLoader()
    .loadAsync(modelUrl)
    .then((gltf) => {
      if (disposed) {
        releaseObject(gltf.scene);
        return;
      }
      avatarRoot = gltf.scene;
      avatarRoot.traverse((child) => {
        if (child.name === "UpperBody_Pivot") {
          upperBodyPivot = child;
          baseUpperY = child.position.y;
        }
        if (child.name === "Head_Pivot") headPivot = child;
        if (child.name === "Glasses_Group") glassesGroup = child;
        if (child.name === "Glasses_Lenses") glassesLensesMesh = child;
        if (child instanceof THREE.Mesh) {
          originals.set(child, child.material);
          const isLens = child.name === "Glasses_Lenses";
          const isSkin = child.name === "Head_Neck" || child.name === "Hands_Skin";
          const isEye = child.name === "Eyes_3D";
          const isHair = child.name === "Hair_Studio" || child.name === "Hair_Dalat_Under";

          child.castShadow = !isLens;
          child.receiveShadow = !isLens;

          if (child.material instanceof THREE.MeshStandardMaterial) {
            if (isLens) {
              const physLens = new THREE.MeshPhysicalMaterial({
                color: 0xeef6ff,
                transparent: true,
                opacity: 0.11,
                roughness: 0.04,
                metalness: 0.06,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              child.material.dispose();
              child.material = physLens;
              originals.set(child, physLens);
            } else if (isSkin) {
              // Velvety Pixar subsurface peach-fuzz sheen!
              const physSkin = new THREE.MeshPhysicalMaterial({
                map: child.material.map,
                normalMap: child.material.normalMap,
                normalScale: child.material.normalScale.clone(),
                roughnessMap: child.material.roughnessMap,
                roughness: child.material.roughness,
                metalness: 0.0,
                sheen: 0.34,
                sheenRoughness: 0.62,
                sheenColor: new THREE.Color(0xffcdb8),
              });
              child.material.dispose();
              child.material = physSkin;
              originals.set(child, physSkin);
            } else if (isEye) {
              // Glossy wet Pixar clearcoat cornea!
              const physEye = new THREE.MeshPhysicalMaterial({
                map: child.material.map,
                roughness: 0.04,
                metalness: 0.0,
                clearcoat: 1.0,
                clearcoatRoughness: 0.02,
                envMapIntensity: 1.65,
              });
              child.material.dispose();
              child.material = physEye;
              originals.set(child, physEye);
            } else if (isHair) {
              // Smooth silky jet-black Pixar hair with soft natural sheen (no harsh comb-streak glare!)
              const physHair = new THREE.MeshPhysicalMaterial({
                map: child.material.map,
                normalMap: child.material.normalMap,
                normalScale: new THREE.Vector2(0.38, 0.38),
                roughness: 0.42,
                metalness: 0.03,
                sheen: 0.22,
                sheenRoughness: 0.40,
                sheenColor: new THREE.Color(0x8e6f52),
              });
              child.material.dispose();
              child.material = physHair;
              originals.set(child, physHair);
            }
          }
        }
      });

      scene.add(avatarRoot);
      applyOutfit();
      applyGlasses();
      applyShading();
      onReady();
    })
    .catch(() => {
      if (!disposed) onError();
    });

  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  const animate = (now: number) => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    stage.updateParticles(elapsed);
    stage.halo.rotation.z = elapsed * 0.04;

    if (transitioning) {
      const alpha = 1 - Math.exp(-dt * 6.5);
      camera.position.lerp(goalPos, alpha);
      controls.target.lerp(goalTarget, alpha);
      if (
        camera.position.distanceTo(goalPos) < 0.002 &&
        controls.target.distanceTo(goalTarget) < 0.002
      ) {
        camera.position.copy(goalPos);
        controls.target.copy(goalTarget);
        transitioning = false;
      }
    }

    if (avatarRoot) {
      if (currentMotion === "turntable") {
        avatarRoot.rotation.y += dt * 0.45;
      } else {
        const targetRot = Math.round(avatarRoot.rotation.y / (Math.PI * 2)) * Math.PI * 2;
        avatarRoot.rotation.y += (targetRot - avatarRoot.rotation.y) * (1 - Math.exp(-dt * 5.0));
      }

      if (upperBodyPivot) {
        if (currentMotion === "alive") {
          const breath = Math.sin(elapsed * 1.45);
          upperBodyPivot.position.y = baseUpperY + breath * 0.0032;
          upperBodyPivot.rotation.x = breath * 0.006;
        } else {
          upperBodyPivot.position.y += (baseUpperY - upperBodyPivot.position.y) * 0.15;
          upperBodyPivot.rotation.x *= 0.85;
        }
      }

      if (headPivot) {
        const targetYaw = currentMotion === "alive" ? pointer.x * 0.22 + Math.sin(elapsed * 0.6) * 0.028 : 0;
        const targetPitch = currentMotion === "alive" ? -pointer.y * 0.12 + Math.sin(elapsed * 0.85) * 0.015 : 0;
        const k = 1 - Math.exp(-dt * 5.2);
        smoothLook.yaw += (targetYaw - smoothLook.yaw) * k;
        smoothLook.pitch += (targetPitch - smoothLook.pitch) * k;
        headPivot.rotation.y = smoothLook.yaw;
        headPivot.rotation.x = smoothLook.pitch;
      }
    }

    controls.update();
    renderer.render(scene, camera);
  };
  rafId = window.requestAnimationFrame(animate);

  return {
    setOutfit: (outfit) => {
      currentOutfit = outfit;
      applyOutfit();
    },
    setGlasses: (visible) => {
      showGlasses = visible;
      applyGlasses();
    },
    setShading: (mode) => {
      currentShading = mode;
      applyShading();
    },
    setMotion: (mode) => {
      currentMotion = mode;
    },
    setCameraPreset: (preset) => {
      const view = CAMERA_PRESETS[preset];
      goalPos.copy(view.position);
      goalTarget.copy(view.target);
      transitioning = true;
    },
    setTheme: applyTheme,
    dispose: () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      controls.removeEventListener("start", cancelTransition);
      controls.dispose();
      if (avatarRoot) releaseObject(avatarRoot);
      originals.clear();
      stage.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      clayMaterial.dispose();
      wireMaterial.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
};
