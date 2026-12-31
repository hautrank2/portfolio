import type { ReactNode } from "react";

export type StageSide = "front" | "back";

export type StageLayerProps = {
  side: StageSide;
};

export type BackstageHeroProps = {
  /** What the audience sees. */
  front: ReactNode;
  /** The same layout drawn as its own blueprint, seen through the lens. */
  back: ReactNode;
};

export type LensPoint = { x: number; y: number };
