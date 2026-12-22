"use client";

import { usePointerGlow } from "./hook";
import type { PointerGlowProps } from "./type";

export const PointerGlow = ({ className }: PointerGlowProps) => {
  const glowRef = usePointerGlow();
  return <span ref={glowRef} className={className} />;
};
