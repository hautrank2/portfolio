"use client";

import { useCardMotion } from "./hook";
import type { CardMotionProps } from "./type";

/** Renders nothing: feeds pointer position to matching cards as CSS variables. */
export const CardMotion = (props: CardMotionProps) => {
  useCardMotion(props);
  return null;
};
