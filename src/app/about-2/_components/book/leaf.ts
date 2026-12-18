import * as THREE from "three";

import { BOARD_H, BOOK } from "./dimensions";

/*
 * Paper geometry. A leaf is a grid bent along its width: its shape is the
 * running sum of short segments whose angle changes along the page, so the
 * sheet never stretches however hard it curls. The spine runs along Z at x = 0.
 */

export const SEG_X = 36;
export const SEG_Z = 8;
/** Angle at which the paper leaves the spine when the book lies open. */
const GUTTER_ANGLE = 0.55;
const DS = BOOK.width / SEG_X;

/**
 * Angles of a page resting on a stack `rise` above the spine. Pages climb out
 * of the gutter and flatten — a gentle curve on the thick side of the book, a
 * short steep one on the thin side. Writes one angle per segment.
 */
export const restAngles = (rise: number, out: Float32Array) => {
  if (rise <= 1e-5) { out.fill(0); return out; }
  const target = Math.min(rise, 0.4);
  let sigma = target / (GUTTER_ANGLE * 0.95);
  for (let pass = 0; pass < 5; pass++) {
    let y = 0;
    for (let i = 0; i < SEG_X; i++) y += Math.sin(GUTTER_ANGLE * Math.exp(-((i + 0.5) * DS) / sigma)) * DS;
    sigma *= target / Math.max(1e-6, y);
  }
  for (let i = 0; i < SEG_X; i++) out[i] = GUTTER_ANGLE * Math.exp(-((i + 0.5) * DS) / sigma);
  return out;
};

/** Height of a resting page at distance `s` from the spine. */
export const heightAt = (angles: Float32Array, s: number) => {
  let y = 0;
  const steps = Math.min(SEG_X, Math.max(0, s / DS));
  for (let i = 0; i < steps; i++) y += Math.sin(angles[i] ?? 0) * DS * Math.min(1, steps - i);
  return y;
};

export const createLeafGeometry = () => {
  const columns = SEG_X + 1;
  const rows = SEG_Z + 1;
  const geometry = new THREE.BufferGeometry();
  const uv = new Float32Array(columns * rows * 2);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const index = j * columns + i;
      uv[index * 2] = i / SEG_X;
      uv[index * 2 + 1] = 1 - j / SEG_Z;
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < SEG_Z; j++) {
    for (let i = 0; i < SEG_X; i++) {
      const a = j * columns + i;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      // Wound so the front faces +Y while the leaf lies on the right.
      indices.push(a, c, b, b, c, d);
    }
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(columns * rows * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  // The shape changes every frame; one generous sphere keeps culling and picking honest.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 1.8);
  return geometry;
};

export type LeafPose = {
  pivotY: number;
  /** Resting angles on the right-hand stack and on the left-hand one. */
  right: Float32Array;
  left: Float32Array;
  /** 0 = lying on the right, 1 = turned onto the left. */
  turn: number;
  /** +1 while turning forward, -1 while turning back. */
  direction: number;
  /** Corner lift on hover: positive lifts a right page, negative a left one. */
  peek: number;
};

/**
 * Bends the leaf. Mid-turn the free edge lags behind the spine (the bend) and
 * the corner nearest the reader leads (the twist) — the page is being turned
 * by its bottom corner, as a hand would.
 */
export const poseLeaf = (geometry: THREE.BufferGeometry, pose: LeafPose) => {
  const position = geometry.getAttribute("position");
  if (!(position instanceof THREE.BufferAttribute)) return;
  const array = position.array;
  const columns = SEG_X + 1;
  const lift = Math.sin(Math.PI * pose.turn);
  for (let j = 0; j <= SEG_Z; j++) {
    const along = j / SEG_Z - 0.5;
    const z = along * BOOK.height;
    let x = 0;
    let y = pose.pivotY;
    let index = j * columns * 3;
    array[index] = x; array[index + 1] = y; array[index + 2] = z;
    for (let i = 0; i < SEG_X; i++) {
      const s = (i + 0.5) / SEG_X;
      const rest = (1 - pose.turn) * (pose.right[i] ?? 0) + pose.turn * (Math.PI - (pose.left[i] ?? 0));
      const bend = -pose.direction * 1.05 * lift * s ** 1.4;
      const twist = pose.direction * 0.55 * lift * along * s;
      const corner = pose.peek * 0.5 * s ** 3 * (0.3 + (along + 0.5) * 0.7);
      const angle = rest + bend + twist + corner;
      x += Math.cos(angle) * DS;
      y += Math.sin(angle) * DS;
      index += 3;
      array[index] = x; array[index + 1] = y; array[index + 2] = z;
    }
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
};

/** Writes the (x, y) points of a resting profile. `side` mirrors it onto the left. */
const profile = (pivotY: number, angles: Float32Array, side: 1 | -1, out: Float32Array) => {
  let x = 0;
  let y = pivotY;
  out[0] = 0; out[1] = y;
  for (let i = 0; i < SEG_X; i++) {
    const angle = angles[i] ?? 0;
    x += Math.cos(angle) * DS;
    y += Math.sin(angle) * DS;
    out[(i + 1) * 2] = x * side;
    out[(i + 1) * 2 + 1] = y;
  }
  return out;
};

/** Fore-edge lines: one texture repeat covers this much paper thickness. */
const EDGE_REPEAT = 0.06;

/**
 * The unmodelled pages as one solid: a wedge from the board up to a resting
 * profile, with a paper top and page lines on its three cut edges.
 */
export const createPageBlock = () => {
  const n = SEG_X + 1;
  const geometry = new THREE.BufferGeometry();
  const count = n * 6 + 8;
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  const indices: number[] = [];
  const strip = (start: number) => {
    for (let i = 0; i < SEG_X; i++) {
      const a = start + i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  strip(0);
  const topCount = SEG_X * 6;
  strip(n * 2);
  strip(n * 4);
  for (const start of [n * 6, n * 6 + 4]) indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  geometry.setIndex(indices);
  geometry.addGroup(0, topCount, 0);
  geometry.addGroup(topCount, indices.length - topCount, 1);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.1, 0), 1.6);

  const bottom = new Float32Array(n * 2);
  const top = new Float32Array(n * 2);
  const flat = new Float32Array(SEG_X);

  /** Rebuilds the wedge between the flat board at `baseY` and a profile `topPivot` + `angles`. */
  const update = (baseY: number, topPivot: number, angles: Float32Array, side: 1 | -1) => {
    profile(baseY, flat, side, bottom);
    profile(topPivot, angles, side, top);
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    if (!(position instanceof THREE.BufferAttribute) || !(uv instanceof THREE.BufferAttribute)) return;
    const p = position.array;
    const t = uv.array;
    const half = BOOK.height / 2;
    let v = 0;
    const put = (x: number, y: number, z: number, u: number, w: number) => {
      p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = z;
      t[v * 2] = u; t[v * 2 + 1] = w;
      v += 1;
    };
    for (let i = 0; i < n; i++) {
      const tx = top[i * 2] ?? 0;
      const ty = top[i * 2 + 1] ?? 0;
      put(tx, ty, -half, i / SEG_X, 1);
      put(tx, ty, half, i / SEG_X, 0);
    }
    for (const z of [half, -half]) {
      for (let i = 0; i < n; i++) {
        const by = bottom[i * 2 + 1] ?? 0;
        const ty = top[i * 2 + 1] ?? 0;
        put(bottom[i * 2] ?? 0, by, z, (i / SEG_X) * 6, 0);
        put(top[i * 2] ?? 0, ty, z, (i / SEG_X) * 6, (ty - by) / EDGE_REPEAT);
      }
    }
    for (const i of [SEG_X, 0]) {
      const bx = bottom[i * 2] ?? 0;
      const by = bottom[i * 2 + 1] ?? 0;
      const tx = top[i * 2] ?? 0;
      const ty = top[i * 2 + 1] ?? 0;
      const thick = (ty - by) / EDGE_REPEAT;
      put(bx, by, -half, 0, 0);
      put(bx, by, half, 8, 0);
      put(tx, ty, -half, 0, thick);
      put(tx, ty, half, 8, thick);
    }
    position.needsUpdate = true;
    uv.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  return { geometry, update };
};

/** The cloth over the spine, bowed between the two boards' hinges. */
export const createSpineStrip = () => {
  const segments = 18;
  const geometry = new THREE.BufferGeometry();
  const count = (segments + 1) * 2;
  const uv = new Float32Array(count * 2);
  for (let i = 0; i <= segments; i++) {
    uv[i * 4] = 0; uv[i * 4 + 1] = i / segments;
    uv[i * 4 + 2] = 1; uv[i * 4 + 3] = i / segments;
  }
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.1, 0), 1.2);

  /** `from` is the back board's hinge, `to` the front board's; both on the x = 0 line. */
  const update = (fromY: number, toY: number) => {
    const position = geometry.getAttribute("position");
    if (!(position instanceof THREE.BufferAttribute)) return;
    const p = position.array;
    const span = Math.abs(toY - fromY);
    const bulge = span * 0.42 + 0.004;
    const midY = (fromY + toY) / 2;
    const half = BOARD_H / 2;
    for (let i = 0; i <= segments; i++) {
      const k = i / segments;
      const y = (1 - k) * (1 - k) * fromY + 2 * (1 - k) * k * midY + k * k * toY;
      const x = -4 * bulge * (1 - k) * k - BOOK.board * 0.5 * Math.sin(Math.PI * k);
      p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = -half;
      p[i * 6 + 3] = x; p[i * 6 + 4] = y; p[i * 6 + 5] = half;
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  return { geometry, update };
};

/** A satin ribbon marking the spread: along the gutter, over the foot of the page, onto the desk. */
export const createRibbon = () => {
  const segments = 48;
  const width = 0.028;
  const geometry = new THREE.BufferGeometry();
  const count = (segments + 1) * 2;
  const uv = new Float32Array(count * 2);
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    uv[i * 4] = 0; uv[i * 4 + 1] = i / segments;
    uv[i * 4 + 2] = 1; uv[i * 4 + 3] = i / segments;
    if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.6), 1.2);
  const point = new THREE.Vector3();
  const start = -BOOK.height / 2 + 0.3;
  const edge = BOOK.height / 2;

  /** `x` is where it lies across the page, `y` the height of the page it lies on. */
  const update = (x: number, y: number, sway: number) => {
    const position = geometry.getAttribute("position");
    if (!(position instanceof THREE.BufferAttribute)) return;
    const p = position.array;
    for (let i = 0; i <= segments; i++) {
      const k = i / segments;
      if (k < 0.55) {
        point.set(x, y, start + (edge - start) * (k / 0.55));
      } else if (k < 0.75) {
        // Over the edge: a quarter turn down to the desk.
        const a = (k - 0.55) / 0.2;
        point.set(x + a * a * 0.02, y * (1 - a) * (1 - a * 0.4) + 0.002 * a, edge + Math.sin(a * Math.PI * 0.5) * Math.min(0.09, y + 0.03));
      } else {
        const a = (k - 0.75) / 0.25;
        point.set(x + 0.02 + a * (0.05 + sway), 0.0025, edge + Math.min(0.09, y + 0.03) + a * 0.26);
      }
      p[i * 6] = point.x - width / 2; p[i * 6 + 1] = point.y; p[i * 6 + 2] = point.z;
      p[i * 6 + 3] = point.x + width / 2; p[i * 6 + 4] = point.y; p[i * 6 + 5] = point.z;
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  return { geometry, update };
};
