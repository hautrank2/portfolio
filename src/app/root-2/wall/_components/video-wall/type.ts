import type { ReactNode } from "react";

import type { ProjectImageModel } from "~/types";

export type WallTone = "image" | "panel" | "paper" | "signal" | "portrait";

export type WallTile = {
  id: string;
  /** Its cell in the desktop grid, a name in `grid-template-areas`. */
  area: string;
  tone: WallTone;
  /** Two columns wide on a phone. */
  wide?: boolean;
  label: string;
  /** The tile's own text. An image tile shows only its label. */
  summary?: string;
  images: ProjectImageModel[];
  title: string;
  detail: ReactNode;
};

export type VideoWallProps = {
  tiles: WallTile[];
};

export type UseVideoWallProps = Pick<VideoWallProps, "tiles">;
