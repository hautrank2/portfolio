import { useEffect, useRef, useState } from "react";

/** How far away the pointer must be before the eyes reach the edge of their sockets. */
const REACH_PX = 260;

export const useCorgiFace = () => {
  const faceRef = useRef<HTMLSpanElement>(null);
  const [pets, setPets] = useState(0);

  useEffect(() => {
    const face = faceRef.current;
    if (!face) return;
    // Writes CSS variables straight onto the element: following the pointer
    // must not re-render React sixty times a second.
    const look = (event: PointerEvent) => {
      const box = face.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / REACH_PX);
      face.style.setProperty("--look-x", ((dx / distance) * reach).toFixed(3));
      face.style.setProperty("--look-y", ((dy / distance) * reach).toFixed(3));
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);

  return { faceRef, pets, pet: () => setPets((count) => count + 1) };
};
