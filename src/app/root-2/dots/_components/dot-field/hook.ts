import { type PointerEvent, useEffect, useRef, useState } from "react";

import { buildScenes, DOT_COUNT } from "./scenes";
import type { UseDotFieldProps } from "./type";

const TAU = Math.PI * 2;

/** Springs every dot towards its place in the scene of the chapter being read. */
export const useDotField = ({ chapters, skillCounts }: UseDotFieldProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const activeRef = useRef(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!root || !canvas || !context) return;

    const style = getComputedStyle(root);
    const ink = style.getPropertyValue("--ink");
    const accent = style.getPropertyValue("--accent");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scenes = buildScenes(skillCounts, style.fontFamily);
    // The name is drawn from the web font, which may land after the first pass.
    let mounted = true;
    void document.fonts.ready.then(() => {
      if (mounted) scenes = buildScenes(skillCounts, style.fontFamily);
    });

    const x = new Float32Array(DOT_COUNT).map(() => Math.random() * 1000);
    const y = new Float32Array(DOT_COUNT).map(() => Math.random() * 1000);
    const r = new Float32Array(DOT_COUNT).fill(2);
    const vx = new Float32Array(DOT_COUNT);
    const vy = new Float32Array(DOT_COUNT);
    // Loose and tight dots, so a change of scene pours instead of sliding.
    const pull = new Float32Array(DOT_COUNT).map((_, index) => 0.035 + ((index * 37) % 100) / 1800);

    let scale = 1;
    let left = 0;
    let top = 0;
    const measure = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      scale = Math.min(canvas.width, canvas.height) / 1000;
      left = (canvas.width - 1000 * scale) / 2;
      top = (canvas.height - 1000 * scale) / 2;
    };

    let frame = 0;
    let last = 0;
    let shown = -1;
    let linkAge = 0;

    const step = (seconds: number, snap: boolean) => {
      const scene = scenes[chapters[activeRef.current]?.scene ?? "portrait"];
      const pointer = pointerRef.current;
      for (let index = 0; index < DOT_COUNT; index++) {
        const dot = scene.dots[index];
        if (!dot) continue;
        const target = scene.move && !still.matches ? scene.move(index, seconds, dot) : dot;
        const size = target.r ?? dot.r;
        if (snap) {
          x[index] = target.x;
          y[index] = target.y;
          r[index] = size;
          continue;
        }
        const strength = pull[index] ?? 0.05;
        let fx = (target.x - (x[index] ?? 0)) * strength;
        let fy = (target.y - (y[index] ?? 0)) * strength;
        if (pointer) {
          const dx = (x[index] ?? 0) - pointer.x;
          const dy = (y[index] ?? 0) - pointer.y;
          const distance = dx * dx + dy * dy;
          if (distance < 8100) {
            const push = ((1 - distance / 8100) * 5) / (Math.sqrt(distance) + 0.1);
            fx += dx * push;
            fy += dy * push;
          }
        }
        vx[index] = ((vx[index] ?? 0) + fx) * 0.74;
        vy[index] = ((vy[index] ?? 0) + fy) * 0.74;
        x[index] = (x[index] ?? 0) + (vx[index] ?? 0);
        y[index] = (y[index] ?? 0) + (vy[index] ?? 0);
        r[index] = (r[index] ?? 0) + (size - (r[index] ?? 0)) * 0.12;
      }
    };

    const draw = () => {
      const scene = scenes[chapters[activeRef.current]?.scene ?? "portrait"];
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(scale, 0, 0, scale, left, top);
      if (scene.links) {
        context.strokeStyle = accent;
        context.lineWidth = 3;
        context.beginPath();
        for (const [x1, y1, x2, y2] of scene.links) {
          context.moveTo(x1, y1);
          context.lineTo(x1 + (x2 - x1) * linkAge, y1 + (y2 - y1) * linkAge);
        }
        context.stroke();
      }
      for (const marked of [false, true]) {
        context.fillStyle = marked ? accent : ink;
        context.beginPath();
        for (let index = 0; index < DOT_COUNT; index++) {
          const size = r[index] ?? 0;
          if (size < 0.3 || Boolean(scene.dots[index]?.accent) !== marked) continue;
          context.moveTo((x[index] ?? 0) + size, y[index] ?? 0);
          context.arc(x[index] ?? 0, y[index] ?? 0, size, 0, TAU);
        }
        context.fill();
      }
    };

    const tick = (time: number) => {
      const changed = shown !== activeRef.current;
      if (changed) {
        shown = activeRef.current;
        linkAge = 0;
      }
      // Fixed steps of 1/60 s: the springs behave the same on any screen.
      const steps = Math.min(4, Math.max(1, Math.round((time - last) / 16.7)));
      last = time;
      if (still.matches) {
        step(0, true);
        linkAge = 1;
      } else {
        for (let count = 0; count < steps; count++) step(time / 1000, false);
        linkAge = Math.min(1, linkAge + 0.02 * steps);
      }
      draw();
      frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(measure);
    resize.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visible.observe(canvas);

    // The chapter crossing a line a little under the middle is the one being read.
    const reading = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
          activeRef.current = Number(entry.target.dataset.chapter);
          setActive(activeRef.current);
        }
      },
      { rootMargin: "-60% 0px -39% 0px" },
    );
    root.querySelectorAll("[data-chapter]").forEach((chapter) => reading.observe(chapter));

    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visible.disconnect();
      reading.disconnect();
    };
  }, [chapters, skillCounts]);

  const push = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(box.width, box.height) / 1000;
    pointerRef.current = {
      x: (event.clientX - box.left - (box.width - 1000 * scale) / 2) / scale,
      y: (event.clientY - box.top - (box.height - 1000 * scale) / 2) / scale,
    };
  };

  const release = () => {
    pointerRef.current = null;
  };

  return { rootRef, canvasRef, active, push, release };
};
