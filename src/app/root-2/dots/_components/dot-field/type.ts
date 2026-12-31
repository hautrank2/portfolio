import type { ReactNode } from "react";

export type SceneId =
  | "portrait" | "plan" | "days" | "streams" | "floor" | "city" | "meters" | "lake"
  | "agents" | "windows" | "spiral" | "tickets" | "ball" | "skills" | "papers" | "name";

/** `x`, `y` in a 1000 by 1000 square, `r` in the same units. */
export type Dot = { x: number; y: number; r: number; accent?: boolean };

export type Scene = {
  dots: Dot[];
  /** Shifts a dot's target while its scene is on, for the ones that never sit still. */
  move?: (index: number, seconds: number, dot: Dot) => { x: number; y: number; r?: number };
  /** Lines between two points, drawn behind the dots. */
  links?: [number, number, number, number][];
};

export type DotChapter = {
  id: string;
  scene: SceneId;
  /** What the dots are showing. */
  caption: string;
  content: ReactNode;
};

export type DotFieldProps = {
  chapters: DotChapter[];
  /** Items in each skill group: the skills scene stacks one block per item. */
  skillCounts: number[];
};

export type UseDotFieldProps = DotFieldProps;
