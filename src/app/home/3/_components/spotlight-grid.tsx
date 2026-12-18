"use client";

import type { PointerEvent, ReactNode } from "react";

type SpotlightGridProps = {
  className?: string;
  children: ReactNode;
};

/**
 * Hands every `[data-spotlight]` card the pointer position in its own
 * coordinates, so one light can glow across several cards' borders at once.
 */
export const SpotlightGrid = ({ className, children }: SpotlightGridProps) => {
  const light = (event: PointerEvent<HTMLDivElement>) => {
    for (const card of event.currentTarget.querySelectorAll<HTMLElement>("[data-spotlight]")) {
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - box.left}px`);
      card.style.setProperty("--my", `${event.clientY - box.top}px`);
    }
  };
  return <div className={className} onPointerMove={light}>{children}</div>;
};
