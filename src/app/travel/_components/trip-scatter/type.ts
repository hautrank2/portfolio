import type { TravelCutoutModel, TravelPhotoModel, TripModel } from "~/types";
import type { Scatter } from "~/utils/travel-scatter";

export type TripScatterProps = {
  trip: TripModel;
  /** How everything lies when the page opens. Worked out at build time. */
  initial: Scatter;
  /** The name of the place and what goes under it, in the clearing between the photos. */
  children: React.ReactNode;
};

export type UseTripScatterProps = Pick<TripScatterProps, "trip" | "initial">;

export type LoosePieceProps = {
  /** Number of the throw it lies in. A new one takes the piece back from wherever it was dragged. */
  toss: number;
  /** 1 lies at the bottom. */
  depth: number;
  /** Degrees. */
  turn: number;
  /** Its place at every page width, as custom properties. */
  style: React.CSSProperties;
  /** Hands out a depth above everything else on the page. */
  onLift: () => number;
} & (
  | { photo: TravelPhotoModel; layoutId: string; onOpen: (photoId: string) => void; cutout?: undefined }
  | { cutout: TravelCutoutModel; photo?: undefined }
);

export type UseLoosePieceProps = Pick<LoosePieceProps, "toss" | "depth" | "onLift">;
