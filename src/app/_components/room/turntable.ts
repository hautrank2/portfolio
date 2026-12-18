import * as THREE from "three";

import { cylinder, palette } from "./objects";
import type { Turntable } from "./type";

const scaleUp = 3.4;
const flightSeconds = 1.1;
const autoSpin = .55;

const easeInOut = (t: number) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const easeOutBack = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Releases a figure copy. Its geometry and material are shared with the cabinet, so they stay. */
const release = (figure: THREE.Group) => {
  figure.removeFromParent();
  figure.traverse(child => { if (child instanceof THREE.InstancedMesh) child.dispose(); });
};

export const createTurntable = (scene: THREE.Scene, at: THREE.Vector3): Turntable => {
  // The pedestal waits under the floor and rises when a figure is taken off the shelf.
  const stand = new THREE.Group();
  stand.position.set(at.x, -1, at.z);
  stand.visible = false;
  scene.add(stand);
  cylinder(stand, .34, .9, [0, .45, 0], palette.ink);
  const plate = new THREE.Group();
  plate.position.y = .9;
  stand.add(plate);
  cylinder(plate, .44, .05, [0, .025, 0], palette.side);
  const ringMaterial = new THREE.MeshStandardMaterial({ color: palette.teal, emissive: palette.teal, emissiveIntensity: .8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.43, .012, 8, 72), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = .052;
  plate.add(ring);

  const spot = new THREE.SpotLight(palette.cream, 0, 7, .38, .6, 1.2);
  spot.position.set(at.x + .5, 3.7, at.z + .7);
  spot.target.position.set(at.x, 1.3, at.z);
  scene.add(spot, spot.target);

  const top = new THREE.Vector3(at.x, .95, at.z);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  let figure: THREE.Group | null = null;
  let phase: "idle" | "opening" | "open" | "closing" = "idle";
  let progress = 0;
  let rise = 0;
  let pop = 1;
  let angle = 0;
  let velocity = autoSpin;
  let dragging = 0;
  let onClosed: (() => void) | null = null;
  let closingAngle = 0;

  const place = (eased: number, start: THREE.Vector3, end: THREE.Vector3, current: THREE.Group) => {
    current.position.lerpVectors(start, end, eased);
    current.position.y += Math.sin(Math.PI * eased) * .55;
    current.scale.setScalar(1 + (scaleUp - 1) * (start === top ? 1 - eased : eased));
  };

  return {
    top,
    open: (next, origin) => {
      // A figure still flying back to its shelf lands there at once.
      const landed = onClosed;
      onClosed = null;
      landed?.();
      if (figure) release(figure);
      figure = next;
      from.copy(origin);
      scene.add(figure);
      figure.position.copy(origin);
      phase = "opening";
      progress = 0;
      pop = 1;
      angle = 0;
      velocity = autoSpin;
    },
    swap: next => {
      if (figure) release(figure);
      figure = next;
      scene.add(figure);
      figure.position.copy(top);
      figure.rotation.y = angle;
      figure.scale.setScalar(.001);
      phase = "open";
      pop = 0;
    },
    close: (destination, done) => {
      if (!figure) { done(); return; }
      to.copy(destination);
      closingAngle = Math.atan2(Math.sin(angle), Math.cos(angle));
      phase = "closing";
      progress = 0;
      onClosed = done;
    },
    spin: delta => {
      angle += delta;
      velocity = THREE.MathUtils.clamp(delta * 30, -9, 9);
      dragging = .15;
    },
    active: () => phase !== "idle",
    update: (delta, reduced) => {
      const step = reduced ? 1 : delta / flightSeconds;
      rise = THREE.MathUtils.damp(rise, phase === "idle" || phase === "closing" ? 0 : 1, reduced ? 100 : 5, delta);
      stand.visible = rise > .002;
      stand.position.y = rise - 1;
      spot.intensity = rise * 14;

      dragging = Math.max(0, dragging - delta);
      if (!dragging) velocity = THREE.MathUtils.damp(velocity, reduced ? 0 : autoSpin, 2.5, delta);
      angle += dragging ? 0 : velocity * delta;
      plate.rotation.y = angle;

      if (!figure) return rise > .002 && rise < .998;
      if (phase === "opening") {
        progress = Math.min(1, progress + step);
        const eased = easeInOut(progress);
        place(eased, from, top, figure);
        figure.rotation.y = angle + (1 - eased) * Math.PI * 2;
        if (progress >= 1) phase = "open";
      } else if (phase === "open") {
        pop = Math.min(1, pop + (reduced ? 1 : delta * 2.8));
        figure.position.copy(top);
        figure.scale.setScalar(scaleUp * Math.max(.001, easeOutBack(pop)));
        figure.rotation.y = angle;
      } else if (phase === "closing") {
        progress = Math.min(1, progress + step);
        const eased = easeInOut(progress);
        place(eased, top, to, figure);
        figure.rotation.y = closingAngle * (1 - eased);
        if (progress >= 1) {
          release(figure);
          figure = null;
          phase = "idle";
          onClosed?.();
          onClosed = null;
        }
      }
      return true;
    },
    dispose: () => {
      if (figure) release(figure);
      stand.removeFromParent();
      spot.removeFromParent();
      spot.target.removeFromParent();
      spot.dispose();
    },
  };
};
