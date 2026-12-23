import type { TravelCutoutModel, TravelMomentModel, TravelPhotoModel } from "~/types";
import type { WalkLayout, WalkShape } from "~/utils/travel-walk";

export type TripWalkStop = {
  moment: TravelMomentModel;
  /** Its first stop of the day carries the date. */
  startsDay: boolean;
  photos: TravelPhotoModel[];
  cutouts: TravelCutoutModel[];
};

export type TripWalkProps = {
  stops: TripWalkStop[];
  /** Page of the trip the photos open in. */
  href: string;
  /** The figure that walks along the line, seen from the front and from behind. */
  walker?: { front: TravelCutoutModel; back: TravelCutoutModel };
};

export type UseTripWalkProps = Pick<TripWalkProps, "stops">;

export type TripWalkLayouts = Record<WalkShape, WalkLayout>;
