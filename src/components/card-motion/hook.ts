import { useEffect } from "react";
import type { UseCardMotionProps } from "./type";

const TILT_PROPS = ["--mx", "--my", "--rx", "--ry"] as const;

/**
 * One delegated listener for every card on the page, instead of a client
 * wrapper per card — the cards themselves stay server-rendered.
 */
export const useCardMotion = ({ selector }: UseCardMotionProps) => {
  useEffect(() => {
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!canHover || reduced) return;

    let active: HTMLElement | null = null;
    let frame = 0;

    const release = (card: HTMLElement) => {
      TILT_PROPS.forEach((prop) => card.style.removeProperty(prop));
      delete card.dataset.pointer;
    };

    const onMove = (event: PointerEvent) => {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
      if (active && active !== card) release(active);
      active = card;
      if (!card) return;

      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        card.dataset.pointer = "true";
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        card.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
        card.style.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(frame);
      if (active) release(active);
      active = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      onLeave();
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [selector]);
};
