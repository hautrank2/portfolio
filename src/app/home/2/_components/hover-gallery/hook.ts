import { useRef, useState } from "react";
import type { PointerEvent } from "react";

export const useHoverGallery = () => {
  const [active, setActive] = useState<number | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // Position goes straight to CSS variables; only the hovered row is React state.
  const follow = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    previewRef.current?.style.setProperty("--x", `${event.clientX - box.left}px`);
    previewRef.current?.style.setProperty("--y", `${event.clientY - box.top}px`);
  };

  return { active, previewRef, follow, show: setActive, hide: () => setActive(null) };
};
