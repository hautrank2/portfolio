import type { TravelCutoutModel, TravelMomentModel, TravelPhotoModel, TripModel } from "~/types";

export type TripGalleryProps = {
  trip: TripModel;
};

export type UseTripGalleryProps = TripGalleryProps;

/** One stop with the photos that are shown of it. */
export type GalleryGroup = {
  moment: TravelMomentModel;
  photos: TravelPhotoModel[];
  cutouts: TravelCutoutModel[];
};

export type MomentGroupProps = {
  group: GalleryGroup;
  /** A filtered gallery has no day headings, so its moments carry the day themselves. */
  withDay: boolean;
  layoutIdOf: (photoId: string) => string;
  onOpen: (photoId: string) => void;
};
