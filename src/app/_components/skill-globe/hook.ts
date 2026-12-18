import { useEffect, useRef, useState } from "react";
import type { GlobeFrame, GlobePoint, UseSkillGlobeProps } from "./type";

const AUTO_SPEED = 0.32; // rad/s around the vertical axis
const START_TILT = -0.32;
const DRAG_GAIN = 0.006; // rad per dragged pixel

// Fibonacci lattice: spreads n points evenly over a unit sphere.
const spherePoints = (count: number): GlobePoint[] =>
  Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const theta = Math.PI * (3 - Math.sqrt(5)) * i;
    return { x: Math.cos(theta) * ring, y, z: Math.sin(theta) * ring };
  });

const project = (point: GlobePoint, rotX: number, rotY: number): GlobeFrame => {
  const x = point.x * Math.cos(rotY) + point.z * Math.sin(rotY);
  const z1 = -point.x * Math.sin(rotY) + point.z * Math.cos(rotY);
  const y = point.y * Math.cos(rotX) - z1 * Math.sin(rotX);
  const z = point.y * Math.sin(rotX) + z1 * Math.cos(rotX);
  return { x, y, depth: (z + 1) / 2 };
};

export const frameStyle = ({ x, y, depth }: GlobeFrame) => ({
  "--x": x.toFixed(4),
  "--y": y.toFixed(4),
  "--depth": depth.toFixed(3),
  zIndex: Math.round(depth * 100),
});

/** Rotation that brings the centre of these points to the front of the globe. */
const facingRotation = (points: GlobePoint[]) => {
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z }), { x: 0, y: 0, z: 0 });
  const rotY = Math.atan2(-sum.x, sum.z);
  const flat = Math.hypot(sum.x, sum.z);
  return { rotX: Math.atan2(sum.y, flat), rotY };
};

// Shortest signed distance between two angles, so the globe never spins the long way round.
const angleDelta = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export const useSkillGlobe = ({ items }: UseSkillGlobeProps) => {
  const count = items.length;
  const points = spherePoints(count);
  const stageRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const targetRef = useRef<{ rotX: number; rotY: number } | null>(null);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  const toggleGroup = (group: string | null) => setActiveGroup((current) => (current === group ? null : group));

  useEffect(() => {
    const members = spherePoints(count).filter((_, i) => items[i]?.group === activeGroup);
    targetRef.current = members.length ? facingRotation(members) : null;
  }, [activeGroup, count, items]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const sphere = spherePoints(count);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = {
      rotX: START_TILT,
      rotY: 0,
      velX: 0,
      velY: 0,
      hovered: false,
      dragging: false,
      lastX: 0,
      lastY: 0,
      visible: true,
    };
    let frame = 0;
    let last = 0;

    const paint = () => {
      sphere.forEach((point, i) => {
        const el = itemRefs.current[i];
        if (!el) return;
        const style = frameStyle(project(point, state.rotX, state.rotY));
        el.style.setProperty("--x", style["--x"]);
        el.style.setProperty("--y", style["--y"]);
        el.style.setProperty("--depth", style["--depth"]);
        el.style.zIndex = String(style.zIndex);
      });
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const target = targetRef.current;
      if (!state.dragging && target) {
        // A legend group is selected: turn its chips to face the viewer and hold.
        const ease = Math.min(dt * 3.2, 1);
        state.rotY += angleDelta(state.rotY, target.rotY) * ease;
        state.rotX += (target.rotX - state.rotX) * ease;
        state.velX = 0;
        state.velY = 0;
      } else if (!state.dragging) {
        // Drag momentum decays back to the idle spin; hovering slows it to a crawl.
        const idle = reduced ? 0 : AUTO_SPEED * (state.hovered ? 0.25 : 1);
        state.velY += (idle - state.velY) * Math.min(dt * 2.2, 1);
        state.velX *= 1 - Math.min(dt * 2.2, 1);
        state.rotY += state.velY * dt;
        state.rotX += state.velX * dt;
        state.rotX += (START_TILT - state.rotX) * Math.min(dt * 0.6, 1);
      }
      paint();
      frame = state.visible ? requestAnimationFrame(tick) : 0;
    };

    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onEnter = () => (state.hovered = true);
    const onLeave = () => (state.hovered = false);
    const onDown = (event: PointerEvent) => {
      state.dragging = true;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      stage.setPointerCapture(event.pointerId);
      stage.dataset.dragging = "true";
    };
    const onMove = (event: PointerEvent) => {
      if (!state.dragging) return;
      const dx = event.clientX - state.lastX;
      const dy = event.clientY - state.lastY;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      state.rotY += dx * DRAG_GAIN;
      state.rotX = Math.max(-1.2, Math.min(1.2, state.rotX - dy * DRAG_GAIN));
      state.velY = dx * DRAG_GAIN * 60;
      state.velX = -dy * DRAG_GAIN * 60;
    };
    const onUp = () => {
      state.dragging = false;
      delete stage.dataset.dragging;
    };

    const observer = new IntersectionObserver(([entry]) => {
      state.visible = entry?.isIntersecting ?? true;
      if (state.visible) start();
    });

    observer.observe(stage);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    start();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
    };
  }, [count]);

  // The first paint (server HTML) already shows the sphere at its starting angle.
  const initialFrames = points.map((point) => project(point, START_TILT, 0));

  return { stageRef, itemRefs, initialFrames, activeGroup, toggleGroup };
};
