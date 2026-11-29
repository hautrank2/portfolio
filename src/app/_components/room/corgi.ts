import * as THREE from "three";

import { box, canvasTexture, palette, sphere } from "./objects";
import type { Corgi } from "./type";

const coat = "#be854c";
const cream = "#f3e9d6";

// Open floor the corgi may walk on: the aisle in front of the cabinet, and the strip
// along the front of the room. Everything else is furniture.
const zones = [
  { minX: -1.35, maxX: .85, minZ: -1.7, maxZ: 2.75 },
  { minX: -1.35, maxX: 3, minZ: 1.8, maxZ: 2.75 },
];
const rug = { x: 1.42, z: 2.19, rx: .82, rz: .63 };
const floorTop = .043;
const rugTop = .108;
const sleepAfter = 14;
const lieDownAfter = 5;

const clampToFloor = (point: THREE.Vector3, obstacle: THREE.Vector3 | null, radius: number) => {
  let bestX = point.x; let bestZ = point.z; let best = Infinity;
  for (const zone of zones) {
    const x = THREE.MathUtils.clamp(point.x, zone.minX, zone.maxX);
    const z = THREE.MathUtils.clamp(point.z, zone.minZ, zone.maxZ);
    const distance = (x - point.x) ** 2 + (z - point.z) ** 2;
    if (distance < best) { best = distance; bestX = x; bestZ = z; }
  }
  point.set(bestX, 0, bestZ);
  if (obstacle) {
    const dx = point.x - obstacle.x; const dz = point.z - obstacle.z;
    const distance = Math.hypot(dx, dz);
    if (distance < radius) {
      // Step around the pedestal on the side nearest to the pointer.
      const angle = distance > .001 ? Math.atan2(dz, dx) : Math.PI / 2;
      point.set(obstacle.x + Math.cos(angle) * radius, 0, obstacle.z + Math.sin(angle) * radius);
    }
  }
  return point;
};

const onRug = (x: number, z: number) => ((x - rug.x) / rug.rx) ** 2 + ((z - rug.z) / rug.rz) ** 2 < 1;

/** Shortest signed difference between two angles. */
const angleDelta = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export const createCorgi = (root: THREE.Group): Corgi => {
  const group = new THREE.Group();
  group.scale.setScalar(.62);
  group.userData.spot = "corgi";
  root.add(group);

  // The body is lifted when the corgi stands; the legs stay anchored to the group.
  const body = new THREE.Group(); group.add(body);
  sphere(body, [.5, .22, .27], [0, .19, 0], coat);
  sphere(body, [.3, .17, .25], [-.2, .16, 0], "#f0e3c9");
  sphere(body, [.16, .15, .21], [.36, .18, 0], cream);
  // `sphere` shapes a mesh through its scale, so animations multiply that size instead of replacing it.
  const lyingPaws = [-1, 1].map(side => {
    const mesh = sphere(body, [.14, .06, .08], [-.27, .04, side * .15], cream);
    return { mesh, size: mesh.scale.clone() };
  });

  const head = new THREE.Group(); head.position.set(-.3, .29, 0); body.add(head);
  sphere(head, [.22, .21, .21], [-.08, 0, 0], "#ca955c");
  sphere(head, [.035, .15, .06], [-.27, .05, 0], cream);
  sphere(head, [.14, .08, .11], [-.24, -.08, 0], cream);
  sphere(head, [.036, .03, .036], [-.37, -.05, 0], palette.ink);
  const eyes = [-1, 1].map(side => sphere(head, [.024, .032, .022], [-.25, .05, side * .085], palette.ink));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.105, .24, 3), new THREE.MeshStandardMaterial({ color: "#bc8248" }));
    ear.position.set(-.04, .21, side * .11); ear.rotation.x = side * .25; ear.castShadow = true; head.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(.059, .145, 3), new THREE.MeshStandardMaterial({ color: "#dba49a" }));
    inner.position.set(-.07, .19, side * .11); inner.rotation.x = side * .25; head.add(inner);
  }

  const tail = new THREE.Group(); tail.position.set(.47, .24, 0); body.add(tail);
  sphere(tail, [.1, .08, .08], [.05, 0, 0], cream);

  // Trot gait: diagonal legs move together.
  const legs = [[-.24, -1, 0], [-.24, 1, Math.PI], [.27, -1, Math.PI], [.27, 1, 0]].map(([x, side, phase]) => {
    const pivot = new THREE.Group(); pivot.position.set(x, .16, side * .12); group.add(pivot);
    box(pivot, [.1, .16, .09], [0, -.08, 0], x < 0 ? "#f0e3c9" : coat, .04);
    sphere(pivot, [.06, .035, .065], [-.02, -.16, 0], cream);
    return { pivot, phase };
  });

  const z = canvasTexture(64, 64, ctx => {
    ctx.fillStyle = palette.cream; ctx.font = "bold 52px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("z", 32, 34);
  });
  const sleepMarks = [0, 1, 2].map(() => {
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: z.texture, transparent: true, depthWrite: false }));
    mark.raycast = () => undefined;
    mark.visible = false;
    group.add(mark);
    return mark;
  });

  const position = new THREE.Vector3(1.42, 0, 2.19);
  const target = new THREE.Vector3();
  let hasTarget = false;
  let obstacle: THREE.Vector3 | null = null;
  let obstacleRadius = 0;
  let heading = -.55;
  let idle = sleepAfter;
  let stand = 0;
  let walk = 0;
  let phase = 0;
  let hop = -1;
  let height = rugTop;
  let eyeOpen = 1;
  const eyeHeight = eyes[0].scale.y;

  const update = (delta: number, time: number, reduced: boolean) => {
    idle += delta;
    let moving = false;
    if (hasTarget) {
      const dx = target.x - position.x; const dz = target.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > .2) {
        // The model faces -x, so a heading of θ walks along (−cos θ, sin θ).
        const desired = Math.atan2(dz, -dx);
        heading += angleDelta(heading, desired) * Math.min(1, delta * 8);
        const facing = Math.max(0, Math.cos(angleDelta(heading, desired)));
        const speed = Math.min(1.4, distance * 2.2) * facing * stand;
        position.x -= Math.cos(heading) * speed * delta;
        position.z += Math.sin(heading) * speed * delta;
        moving = true;
        idle = 0;
      } else hasTarget = false;
    }
    const asleep = idle > sleepAfter;
    stand = THREE.MathUtils.damp(stand, moving || idle < lieDownAfter ? 1 : 0, 6, delta);
    walk = THREE.MathUtils.damp(walk, moving ? 1 : 0, 10, delta);
    phase += delta * 15 * walk;

    hop = hop >= 0 ? hop + delta : -1;
    if (hop > .55) hop = -1;
    const lift = hop >= 0 ? Math.sin(Math.PI * hop / .55) * .22 : 0;
    height = THREE.MathUtils.damp(height, onRug(position.x, position.z) ? rugTop : floorTop, 12, delta);
    group.position.set(position.x, height + .02 + lift, position.z);
    group.rotation.y = heading;

    const bob = reduced ? 0 : Math.abs(Math.sin(phase)) * .025 * walk;
    body.position.y = stand * .12 + bob;
    body.scale.y = 1 + (reduced ? 0 : Math.sin(time * (asleep ? .0012 : .0018)) * .035);
    for (const paw of lyingPaws) paw.mesh.scale.copy(paw.size).multiplyScalar(Math.max(.001, 1 - stand));
    for (const leg of legs) {
      leg.pivot.scale.y = Math.max(.001, stand);
      leg.pivot.rotation.z = reduced ? 0 : Math.sin(phase + leg.phase) * .6 * walk;
    }

    const wag = asleep || reduced ? 0 : moving || hop >= 0 ? .9 : .45;
    tail.rotation.y = Math.sin(time * (moving ? .03 : .018)) * wag;
    const blink = !asleep && time % 4200 < 130;
    eyeOpen = THREE.MathUtils.damp(eyeOpen, asleep || blink ? .2 : 1, 20, delta);
    for (const eye of eyes) eye.scale.y = eyeHeight * eyeOpen;

    // Look toward the pointer while standing still; tuck the head down while asleep.
    const away = Math.hypot(target.x - position.x, target.z - position.z) > .35;
    const look = !away || hasTarget || moving || asleep ? 0 : THREE.MathUtils.clamp(angleDelta(heading, Math.atan2(target.z - position.z, -(target.x - position.x))), -.7, .7);
    head.rotation.y = THREE.MathUtils.damp(head.rotation.y, look, 6, delta);
    head.rotation.z = THREE.MathUtils.damp(head.rotation.z, asleep ? .35 : 0, 4, delta);

    sleepMarks.forEach((mark, index) => {
      mark.visible = asleep && !reduced;
      if (!mark.visible) return;
      const t = (time * .00045 + index / 3) % 1;
      mark.position.set(-.45 - t * .1, .55 + t * .55, Math.sin(t * 6 + index) * .06);
      mark.scale.setScalar(.12 + t * .14);
      mark.material.opacity = Math.sin(t * Math.PI);
    });
    return moving || hop >= 0 || Math.abs(stand - (moving || idle < lieDownAfter ? 1 : 0)) > .01;
  };

  update(0, 0, true);
  return {
    group,
    setTarget: point => {
      if (!point) { hasTarget = false; return; }
      clampToFloor(target.copy(point), obstacle, obstacleRadius);
      hasTarget = true;
      idle = 0;
    },
    setObstacle: (center, radius) => {
      obstacle = center ? center.clone() : null;
      obstacleRadius = radius;
      if (obstacle && Math.hypot(position.x - obstacle.x, position.z - obstacle.z) < radius) {
        clampToFloor(target.copy(position), obstacle, radius);
        hasTarget = true;
      }
    },
    hop: () => { hop = 0; idle = 0; },
    update,
  };
};
