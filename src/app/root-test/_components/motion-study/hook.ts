import { useEffect, useRef, useState } from "react";

import { chapters } from "./chapters";
import type { ScenePose } from "./type";

export const useMotionStudy = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const sections = [...root.querySelectorAll<HTMLElement>("[data-chapter]")];
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let currentChapter = -1;
    let pointerX = 0;
    let pointerY = 0;

    const render = () => {
      frame = 0;
      const offsets = sections.map((section) => section.getBoundingClientRect().top);
      const lead = window.innerHeight * 0.18;
      let index = 0;
      while (index < offsets.length - 1 && offsets[index + 1] <= lead) index++;
      const next = Math.min(index + 1, chapters.length - 1);
      const distance = (offsets[next] ?? 0) - (offsets[index] ?? 0);
      const amount = distance > 0 ? Math.max(0, Math.min(1, (lead - offsets[index]) / distance)) : 0;
      // Hold each pose for reading, then move through the last half of the chapter.
      const blend = Math.max(0, Math.min(1, (amount - 0.4) / 0.6));
      const eased = preference.matches ? (blend > 0.5 ? 1 : 0) : blend * blend * (3 - 2 * blend);
      const from = chapters[index].pose;
      const to = chapters[next].pose;
      for (const key of Object.keys(from) as (keyof ScenePose)[]) {
        root.style.setProperty(`--${key}`, String(from[key] + (to[key] - from[key]) * eased));
      }
      root.style.setProperty("--pointer-x", String(preference.matches ? 0 : pointerX));
      root.style.setProperty("--pointer-y", String(preference.matches ? 0 : pointerY));
      const start = root.getBoundingClientRect().top + window.scrollY;
      const travel = Math.max(1, root.offsetHeight - window.innerHeight);
      root.style.setProperty("--journey", String(Math.max(0, Math.min(1, (window.scrollY - start) / travel))));
      if (currentChapter !== index) {
        currentChapter = index;
        setActive(index);
      }
    };

    const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
    const point = (event: PointerEvent) => {
      pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
      schedule();
    };
    const resetPointer = () => { pointerX = 0; pointerY = 0; schedule(); };
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pointermove", point, { passive: true });
    document.documentElement.addEventListener("pointerleave", resetPointer);
    preference.addEventListener("change", schedule);
    render();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", point);
      document.documentElement.removeEventListener("pointerleave", resetPointer);
      preference.removeEventListener("change", schedule);
    };
  }, []);

  return { rootRef, active };
};
