import * as THREE from "three";

import { canvasTexture } from "./objects";

export type PlantKind = "monstera" | "snake" | "pothos";

const plantLabels: Record<PlantKind, string> = {
  monstera: "Monstera",
  snake: "Snake plant",
  pothos: "Golden pothos",
};

const potColors: Record<PlantKind, { color: string; roughness: number }> = {
  monstera: { color: "#e9e2d3", roughness: .35 },
  snake: { color: "#b8643f", roughness: .85 },
  pothos: { color: "#2f4f5b", roughness: .4 },
};

const rimHeight = .285;
const soilHeight = .262;

/** Deterministic jitter, so the plants look the same on every visit. */
const jitter = (seed: number) => {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

const leafMaterial = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .62 });

const shadowed = <T extends THREE.Mesh>(mesh: T) => {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/** A turned ceramic pot with a lipped rim, filled with soil. */
const addPot = (group: THREE.Group, kind: PlantKind) => {
  const profile = [[0, 0], [.112, 0], [.12, .014], [.145, .25], [.166, .256], [.17, rimHeight], [.152, rimHeight + .004], [.143, soilHeight]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const { color, roughness } = potColors[kind];
  group.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide }))));
  const soil = new THREE.Mesh(new THREE.CircleGeometry(.143, 32), new THREE.MeshStandardMaterial({ color: "#3a2a1f", roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = soilHeight;
  soil.receiveShadow = true;
  group.add(soil);
  const pebbles = new THREE.MeshStandardMaterial({ color: "#7f796f", roughness: .9 });
  for (let i = 0; i < 7; i++) {
    const pebble = new THREE.Mesh(new THREE.SphereGeometry(.009, 8, 6), pebbles);
    const angle = i * 2.3; const radius = .05 + jitter(i) * .07;
    pebble.position.set(Math.cos(angle) * radius, soilHeight + .004, Math.sin(angle) * radius);
    pebble.scale.y = .6;
    group.add(pebble);
  }
  if (kind === "snake") {
    // A terracotta pot sits on its saucer.
    const saucer = new THREE.LatheGeometry([[0, 0], [.17, 0], [.19, .03], [.18, .03], [.16, .01], [0, .01]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    group.add(shadowed(new THREE.Mesh(saucer, new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide }))));
  }
};

/**
 * A leaf mesh drawn from a 2D outline. `ShapeGeometry` uses the outline's own
 * coordinates as UVs, so the vein texture is stretched over the shape's bounds.
 */
const leafMesh = (shape: THREE.Shape, material: THREE.Material, bounds: { minX: number; maxX: number; minY: number; maxY: number }) => {
  const geometry = new THREE.ShapeGeometry(shape, 12);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) - bounds.minX) / (bounds.maxX - bounds.minX), (uv.getY(i) - bounds.minY) / (bounds.maxY - bounds.minY));
  }
  return shadowed(new THREE.Mesh(geometry, material));
};

/** Points a leaf outward along `angle`, tipped up by `pitch`, with its face toward the sky. */
const orientLeaf = (leaf: THREE.Object3D, holder: THREE.Object3D, angle: number, pitch: number, roll = 0) => {
  holder.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
  leaf.rotation.set(-Math.PI / 2 + pitch, 0, roll);
};

const stem = (group: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, radius: number, color: string) => {
  const control = new THREE.Vector3(from.x + (to.x - from.x) * .2, to.y * .85 + from.y * .15, from.z + (to.z - from.z) * .2);
  const curve = new THREE.QuadraticBezierCurve3(from, control, to);
  group.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 6), new THREE.MeshStandardMaterial({ color, roughness: .7 }))));
};

// Monstera: a heart-shaped leaf with the split holes the plant is known for.
const monsteraShape = () => {
  const shape = new THREE.Shape();
  shape.moveTo(0, .03);
  shape.bezierCurveTo(.06, -.03, .19, .02, .2, .15);
  shape.bezierCurveTo(.21, .27, .1, .36, 0, .4);
  shape.bezierCurveTo(-.1, .36, -.21, .27, -.2, .15);
  shape.bezierCurveTo(-.19, .02, -.06, -.03, 0, .03);
  for (const side of [-1, 1]) {
    for (const [y, x, r] of [[.1, .115, .03], [.18, .13, .034], [.26, .1, .03]]) {
      const hole = new THREE.Path();
      hole.absellipse(side * x, y, r, r * .32, 0, Math.PI * 2, false, side * .45);
      shape.holes.push(hole);
    }
  }
  return shape;
};

const monsteraTexture = () => canvasTexture(256, 256, ctx => {
  const fill = ctx.createLinearGradient(0, 256, 0, 0);
  fill.addColorStop(0, "#2f6a3f"); fill.addColorStop(1, "#4b8d55");
  ctx.fillStyle = fill; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#8fc07f"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(128, 256); ctx.lineTo(128, 10); ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = 220 - i * 30;
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(128, y); ctx.quadraticCurveTo(128 + side * 60, y - 20, 128 + side * 120, y - 50); ctx.stroke(); }
  }
});

const addMonstera = (group: THREE.Group) => {
  const material = leafMaterial(monsteraTexture().texture);
  const shape = monsteraShape();
  const base = new THREE.Vector3(0, soilHeight, 0);
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4 + jitter(i) * .5;
    const radius = .12 + jitter(i + 10) * .22;
    const height = .62 + jitter(i + 20) * .42;
    const tip = new THREE.Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    stem(group, base, tip, .008, "#4c7a3a");
    const holder = new THREE.Group(); holder.position.copy(tip); group.add(holder);
    const leaf = leafMesh(shape, material, { minX: -.21, maxX: .21, minY: -.03, maxY: .4 });
    leaf.scale.setScalar(.85 + jitter(i + 30) * .45);
    orientLeaf(leaf, holder, angle, .15 + jitter(i + 40) * .45, (jitter(i + 50) - .5) * .4);
    holder.add(leaf);
  }
};

// Snake plant: tall sword leaves with pale bands and a yellow margin.
const snakeTexture = () => canvasTexture(64, 256, ctx => {
  ctx.fillStyle = "#2c5634"; ctx.fillRect(0, 0, 64, 256);
  ctx.strokeStyle = "#6f9a63"; ctx.lineWidth = 3;
  for (let y = 8; y < 256; y += 14) {
    ctx.beginPath(); ctx.moveTo(8, y); ctx.bezierCurveTo(20, y - 6, 40, y + 6, 56, y - 2); ctx.stroke();
  }
  ctx.fillStyle = "#d8c860"; ctx.fillRect(0, 0, 6, 256); ctx.fillRect(58, 0, 6, 256);
});

const addSnake = (group: THREE.Group) => {
  const material = leafMaterial(snakeTexture().texture);
  for (let i = 0; i < 9; i++) {
    const height = .55 + jitter(i) * .35;
    const width = .04 + jitter(i + 5) * .02;
    const shape = new THREE.Shape();
    shape.moveTo(-width, 0);
    shape.quadraticCurveTo(-width * 1.5, height * .5, 0, height);
    shape.quadraticCurveTo(width * 1.5, height * .5, width, 0);
    shape.closePath();
    const leaf = leafMesh(shape, material, { minX: -width * 1.5, maxX: width * 1.5, minY: 0, maxY: height });
    const angle = i * 2.4;
    const offset = .02 + jitter(i + 9) * .07;
    leaf.position.set(Math.cos(angle) * offset, soilHeight - .01, Math.sin(angle) * offset);
    leaf.rotation.set(Math.sin(angle) * .22, jitter(i + 3) * Math.PI, -Math.cos(angle) * .22);
    group.add(leaf);
  }
};

// Golden pothos: small heart leaves splashed with yellow, trailing over the rim.
const heartShape = () => {
  const shape = new THREE.Shape();
  shape.moveTo(0, .01);
  shape.bezierCurveTo(.035, -.015, .075, .02, .065, .06);
  shape.bezierCurveTo(.055, .095, .02, .11, 0, .13);
  shape.bezierCurveTo(-.02, .11, -.055, .095, -.065, .06);
  shape.bezierCurveTo(-.075, .02, -.035, -.015, 0, .01);
  return shape;
};

const pothosTexture = () => canvasTexture(128, 128, ctx => {
  ctx.fillStyle = "#3f8a47"; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#e2d27a"; ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    ctx.lineWidth = 3 + jitter(i) * 5;
    const x = 20 + jitter(i + 1) * 88;
    ctx.beginPath(); ctx.moveTo(64, 128); ctx.quadraticCurveTo(x, 70, x + (jitter(i + 2) - .5) * 40, 10); ctx.stroke();
  }
  ctx.strokeStyle = "#9ccc7e"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(64, 128); ctx.lineTo(64, 4); ctx.stroke();
});

const addPothos = (group: THREE.Group) => {
  const material = leafMaterial(pothosTexture().texture);
  const shape = heartShape();
  const bounds = { minX: -.075, maxX: .075, minY: -.015, maxY: .13 };
  const vine = new THREE.MeshStandardMaterial({ color: "#6d9a4a", roughness: .7 });
  // Upright leaves in the middle of the pot.
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4;
    const tip = new THREE.Vector3(Math.cos(angle) * .07, .38 + jitter(i) * .1, Math.sin(angle) * .07);
    stem(group, new THREE.Vector3(0, soilHeight, 0), tip, .005, "#6d9a4a");
    const holder = new THREE.Group(); holder.position.copy(tip); group.add(holder);
    const leaf = leafMesh(shape, material, bounds);
    orientLeaf(leaf, holder, angle, .5 + jitter(i + 7) * .4);
    holder.add(leaf);
  }
  // Vines that spill over the rim and hang down the side of the pot.
  for (let v = 0; v < 3; v++) {
    const angle = v * 2.1 + .4;
    const out = (radius: number, y: number) => new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const curve = new THREE.CatmullRomCurve3([out(.04, soilHeight), out(.15, rimHeight + .03), out(.2, rimHeight - .04), out(.215, .06 - v * .03)]);
    group.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, .004, 5), vine)));
    for (let i = 1; i < 6; i++) {
      const point = curve.getPoint(i / 6);
      const holder = new THREE.Group(); holder.position.copy(point); group.add(holder);
      const leaf = leafMesh(shape, material, bounds);
      leaf.scale.setScalar(.75 + jitter(v * 10 + i) * .35);
      // Hanging leaves face outward and point down the vine.
      orientLeaf(leaf, holder, angle + (i % 2 ? .5 : -.5), -1.1 - jitter(i) * .3, i % 2 ? .4 : -.4);
      holder.add(leaf);
    }
  }
};

export const pottedPlant = (parent: THREE.Object3D, at: number[], scale: number, kind: PlantKind) => {
  const group = new THREE.Group();
  group.position.set(at[0], at[1], at[2]);
  group.scale.setScalar(scale);
  group.userData.label = plantLabels[kind];
  addPot(group, kind);
  if (kind === "monstera") addMonstera(group);
  else if (kind === "snake") addSnake(group);
  else addPothos(group);
  parent.add(group);
  return group;
};
