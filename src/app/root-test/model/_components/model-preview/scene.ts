import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import type { ModelScene, ModelSceneOptions, ModelView, OriginalMaterials } from "./type";

export const createModelScene = ({ container, modelUrl, onReady, onError }: ModelSceneOptions): ModelScene => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Bản thử nghiệm chân dung 3D của Hậu, có thể xoay để xem các góc.");
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 0.3;
  controls.maxDistance = 5;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(2, 4, 4);
  scene.add(key);
  const originals: OriginalMaterials = new Map();
  const wire = new THREE.MeshBasicMaterial({ color: 0x729ead, wireframe: true });
  let disposed = false;
  let model: THREE.Group | null = null;
  let currentView: ModelView = "front";
  const center = new THREE.Vector3(0, 0.6, 0);
  const faceCenter = new THREE.Vector3(0, 1.02, 0);
  let radius = 0.75;
  let faceRadius = 0.22;
  const render = () => { if (!disposed) renderer.render(scene, camera); };
  const frame = (view: ModelView) => {
    currentView = view;
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const horizontal = 2 * Math.atan(Math.tan(fov / 2) * camera.aspect);
    const focus = view === "face" ? faceCenter : center;
    const distance = (view === "face" ? faceRadius : radius) / Math.sin(Math.min(fov, horizontal) / 2) * 1.06;
    const direction = view === "side" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, view === "back" ? -1 : 1);
    camera.position.copy(focus).addScaledVector(direction, distance);
    controls.target.copy(focus);
    controls.update();
    render();
  };
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    frame(currentView);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  controls.addEventListener("change", render);
  resize();

  const release = (object: THREE.Object3D) => {
    object.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const original = originals.get(child) ?? child.material;
      for (const material of Array.isArray(original) ? original : [original]) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
        material.dispose();
      }
    });
  };

  new GLTFLoader().loadAsync(modelUrl).then((gltf) => {
    if (disposed) { release(gltf.scene); return; }
    model = gltf.scene;
    model.traverse((child) => { if (child instanceof THREE.Mesh) originals.set(child, child.material); });
    scene.add(model);
    const bounds = new THREE.Box3().setFromObject(model);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const height = bounds.max.y - bounds.min.y;
    center.copy(sphere.center);
    radius = sphere.radius;
    faceCenter.set(center.x, bounds.max.y - height * 0.16, center.z);
    faceRadius = height * 0.2;
    frame("front");
    onReady();
  }).catch(() => { if (!disposed) onError(); });

  return {
    setView: frame,
    setWireframe: (enabled) => {
      for (const [mesh, material] of originals) mesh.material = enabled ? wire : material;
      render();
    },
    dispose: () => {
      disposed = true;
      observer.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      if (model) release(model);
      originals.clear();
      wire.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
};
