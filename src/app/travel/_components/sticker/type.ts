import type { TravelCutoutModel } from "~/types";

export type StickerProps = {
  cutout: TravelCutoutModel;
  /** How wide it is on screen, for the browser to pick a file. */
  sizes: string;
  preload?: boolean;
  /** Place and width. It is positioned by its parent. */
  className?: string;
  style?: React.CSSProperties;
};
