import type { TravelPhotoModel } from "~/types";

export type PhotoViewerProps = {
  photos: TravelPhotoModel[];
  /** Closed when undefined. */
  photoId?: string;
  place: string;
  /** Shared-element id, the same one the grid gives this photo. */
  layoutIdOf: (photoId: string) => string;
  onStep: (photoId: string) => void;
  onClose: () => void;
};

export type ViewerBodyProps = Omit<PhotoViewerProps, "photoId"> & {
  photo: TravelPhotoModel;
};

export type UseViewerBodyProps = Pick<ViewerBodyProps, "photos" | "photo" | "onStep">;

export type PhotoDetailsProps = {
  photo: TravelPhotoModel;
};
