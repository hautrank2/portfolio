import { type PointerEvent, useEffect, useRef } from "react";

import { codeRow } from "./stylesheet";

const TOTAL_LINES = 10_000;
const ROW = 16;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Paints the wall of code, rubs it out under the pointer, and backspaces it as the page scrolls. */
export const useCodeWall = () => {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const strokeRef = useRef<{ x: number; y: number }[]>([]);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const clearedRef = useRef(false);

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const wall = document.createElement("canvas");
    const paint = wall.getContext("2d");
    if (!track || !canvas || !context || !paint) return;

    const style = getComputedStyle(canvas);
    const ink = style.getPropertyValue("--ink");
    const accent = style.getPropertyValue("--accent");
    const faded = style.getPropertyValue("--code");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let ratio = 1;
    // Which parts have been rubbed out, coarsely: enough for an honest counter.
    let rubbed = new Uint8Array(0);
    let rubbedCount = 0;
    const cell = 24;

    const build = () => {
      const box = canvas.getBoundingClientRect();
      if (box.width === width && box.height === height) return;
      width = box.width;
      height = box.height;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      for (const target of [canvas, wall]) {
        target.width = Math.round(width * ratio);
        target.height = Math.round(height * ratio);
      }
      rubbed = new Uint8Array(Math.ceil(width / cell) * Math.ceil(height / cell));
      rubbedCount = 0;
      paint.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint.fillStyle = ink;
      paint.fillRect(0, 0, width, height);
      paint.font = `12.5px ${style.fontFamily}`;
      paint.textBaseline = "middle";
      const columns = Math.ceil(width / 7);
      for (let row = 0; row * ROW < height; row++) {
        paint.fillStyle = row % 9 === 4 ? accent : faded;
        paint.fillText(codeRow(row, columns), 0, row * ROW + ROW / 2);
      }
    };

    const rub = (x: number, y: number, reach: number) => {
      paint.globalCompositeOperation = "destination-out";
      paint.beginPath();
      paint.arc(x, y, reach, 0, Math.PI * 2);
      paint.fill();
      paint.globalCompositeOperation = "source-over";
      const across = Math.ceil(width / cell);
      for (let cy = Math.max(0, Math.floor((y - reach) / cell)); cy * cell < Math.min(height, y + reach); cy++) {
        for (let cx = Math.max(0, Math.floor((x - reach) / cell)); cx < across && cx * cell < x + reach; cx++) {
          const inside = Math.hypot(cx * cell + cell / 2 - x, cy * cell + cell / 2 - y) < reach;
          if (inside && !rubbed[cy * across + cx]) {
            rubbed[cy * across + cx] = 1;
            rubbedCount++;
          }
        }
      }
    };

    let frame = 0;
    let born = 0;
    let deleted = 0;

    const tick = (time: number) => {
      born ||= time;
      // One swipe on arrival, to show that the wall comes off.
      const intro = (time - born - 500) / 1300;
      if (!still && intro > 0 && intro < 1.02) {
        rub(width * (0.04 + intro * 0.7), height * (0.4 + Math.sin(intro * 9) * 0.05), Math.min(70, width * 0.07));
      }
      for (const point of strokeRef.current) rub(point.x, point.y, Math.min(64, width * 0.09));
      strokeRef.current = [];

      const room = track.offsetHeight - height;
      const scrolled = room > 0 ? clamp(-track.getBoundingClientRect().top / room) : 0;
      const target = clearedRef.current ? 1 : clamp((scrolled - 0.02) / 0.78);
      deleted = still ? target : deleted + (target - deleted) * 0.14;
      if (Math.abs(target - deleted) < 0.0005) deleted = target;

      const rows = Math.ceil(height / ROW);
      const left = (1 - deleted) * rows;
      const full = Math.floor(left);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (left > 0) {
        const cut = Math.round(full * ROW * ratio);
        if (cut > 0) context.drawImage(wall, 0, 0, wall.width, cut, 0, 0, wall.width, cut);
        // The row being deleted loses its end first, like holding backspace.
        const part = Math.round((left - full) * wall.width);
        const tall = Math.round(ROW * ratio);
        if (part > 0) context.drawImage(wall, 0, cut, part, tall, 0, cut, part, tall);
        if (deleted > 0) {
          context.fillStyle = accent;
          context.fillRect(part, cut, 10 * ratio, tall);
        }
      }
      barRef.current?.toggleAttribute("data-done", deleted === 1);
      if (countRef.current) {
        const kept = (1 - deleted) * (1 - rubbedCount / Math.max(1, rubbed.length));
        countRef.current.textContent = Math.round(TOTAL_LINES * kept).toLocaleString("en-US");
      }
      frame = requestAnimationFrame(tick);
    };

    build();
    // The first pass may use the fallback font; repaint once the real one is in.
    let mounted = true;
    void document.fonts.ready.then(() => {
      if (!mounted) return;
      width = 0;
      build();
    });
    const resize = new ResizeObserver(build);
    resize.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visible.observe(track);

    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visible.disconnect();
    };
  }, []);

  const rubOut = (event: PointerEvent<HTMLElement>) => {
    const box = canvasRef.current?.getBoundingClientRect();
    if (!box) return;
    const point = { x: event.clientX - box.left, y: event.clientY - box.top };
    const last = lastRef.current ?? point;
    // A fast hand skips pixels between events; fill the gap.
    const steps = Math.max(1, Math.ceil(Math.hypot(point.x - last.x, point.y - last.y) / 18));
    for (let step = 1; step <= steps; step++) {
      strokeRef.current.push({ x: last.x + ((point.x - last.x) * step) / steps, y: last.y + ((point.y - last.y) * step) / steps });
    }
    lastRef.current = point;
  };

  const lift = () => {
    lastRef.current = null;
  };

  const clear = () => {
    clearedRef.current = true;
  };

  return { trackRef, canvasRef, barRef, countRef, rubOut, lift, clear };
};
