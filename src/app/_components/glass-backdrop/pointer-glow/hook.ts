import { useEffect, useRef } from "react";

export const usePointerGlow = () => {
  const glowRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    // The glow is positioned inside the sticky backdrop layer, so pointer coordinates are taken from it.
    const frame = glow?.parentElement;
    if (!glow || !frame) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let raf = 0;
    let previous = 0;
    let placed = false;
    let clientX = 0;
    let clientY = 0;
    let x = 0;
    let y = 0;

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.max(0, Math.min((now - previous) / 1000, 0.1));
      previous = now;
      const bounds = frame.getBoundingClientRect();
      const targetX = clientX - bounds.left;
      const targetY = clientY - bounds.top;
      if (!placed) {
        x = targetX;
        y = targetY;
        placed = true;
      }
      // A slow, frame-rate independent ease: the light trails the pointer like something in liquid.
      const ease = 1 - Math.exp(-dt * 5);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      glow.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (Math.hypot(targetX - x, targetY - y) > 0.5) raf = requestAnimationFrame(tick);
    };
    const move = (event: PointerEvent) => {
      if (reducedMotion.matches || !finePointer.matches) return;
      clientX = event.clientX;
      clientY = event.clientY;
      glow.dataset.active = "true";
      if (!raf) {
        previous = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const leave = () => {
      glow.dataset.active = "false";
    };

    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return glowRef;
};
