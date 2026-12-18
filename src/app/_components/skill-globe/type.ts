import type { ReactNode } from "react";

export type SkillGlobeItem = {
  id: string;
  /** The legend group this chip belongs to — one of `groups`. */
  group: string;
  node: ReactNode;
};

export type SkillGlobeProps = {
  items: SkillGlobeItem[];
  /** Legend entries, in display order. */
  groups: string[];
  label: string;
  className?: string;
};

export type UseSkillGlobeProps = Pick<SkillGlobeProps, "items">;

export type GlobePoint = { x: number; y: number; z: number };

/** A point after rotation, ready to be written to a chip's CSS variables. */
export type GlobeFrame = { x: number; y: number; depth: number };
