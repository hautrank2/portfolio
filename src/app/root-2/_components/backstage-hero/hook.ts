import { type PointerEvent, useEffect, useRef, useState } from "react";

import type { LensPoint } from "./type";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Moves the lens. It follows the pointer, rests half over the portrait's face
 * when there is none, and opens to the whole stage as the page scrolls.
 */
export const useBackstageHero = () => {
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<LensPoint | null>(null);
  const openRef = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const back = backRef.current;
    if (!track || !stage || !back) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let rest = 0;
    let home: LensPoint = { x: 0, y: 0 };
    let lens: (LensPoint & { r: number }) | null = null;
    let frame = 0;
    let last = 0;

    const measure = () => {
      const box = stage.getBoundingClientRect();
      width = box.width;
      height = box.height;
      rest = Math.min(width, height) * (width < 768 ? 0.24 : 0.21);
      const portrait = stage.querySelector("[data-portrait]")?.getBoundingClientRect();
      // The lens edge runs down the middle of the face: half photo, half drawing.
      home = portrait
        ? {
            x: portrait.left - box.left + portrait.width * 0.5 + rest * 0.96,
            y: portrait.top - box.top + portrait.height * 0.2,
          }
        : { x: width * 0.7, y: height * 0.4 };
    };

    const tick = (time: number) => {
      const room = track.offsetHeight - height;
      const scrolled = room > 0 ? clamp(-track.getBoundingClientRect().top / room) : 0;
      // Fully open a little before the end, so the blueprint can be looked at.
      const progress = openRef.current ? 1 : clamp((scrolled - 0.04) / 0.66);
      const drift = still.matches ? 0 : rest * 0.09;
      const target = pointerRef.current ?? {
        x: home.x + Math.sin(time / 1300) * drift,
        y: home.y + Math.cos(time / 1700) * drift,
      };
      const r = rest + (Math.hypot(width, height) - rest) * progress ** 2;

      // By elapsed time, so the lens feels the same at 60 and 144 Hz.
      const ease = 1 - 0.84 ** (Math.min(time - last, 100) / 16.7);
      last = time;

      if (!lens || still.matches) lens = { ...target, r };
      else {
        lens.x += (target.x - lens.x) * ease;
        lens.y += (target.y - lens.y) * ease;
        lens.r += (r - lens.r) * ease;
      }
      back.style.clipPath = `circle(${lens.r.toFixed(1)}px at ${lens.x.toFixed(1)}px ${lens.y.toFixed(1)}px)`;
      frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(measure);
    resize.observe(stage);
    // Nothing runs once the hero has left the screen.
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
    });
    visible.observe(track);
    measure();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      visible.disconnect();
    };
  }, []);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    pointerRef.current = { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const release = () => {
    pointerRef.current = null;
  };

  const toggle = () => {
    openRef.current = !openRef.current;
    setOpen(openRef.current);
  };

  return { trackRef, stageRef, backRef, open, follow, release, toggle };
};
