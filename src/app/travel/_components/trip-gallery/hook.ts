import { useRef } from "react";
import { useUrlParam } from "~/hooks";
import type { PhotoKindType } from "~/types";
import { looseCutouts, photoKindData } from "~/utils/travel-view";
import type { GalleryGroup, UseTripGalleryProps } from "./type";

export const useTripGallery = ({ trip }: UseTripGalleryProps) => {
  const [photoId, setPhotoId] = useUrlParam("photo");
  const [kindParam, setKindParam] = useUrlParam("kind");
  const galleryRef = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);

  const filters = photoKindData.flatMap(({ kind, label }) => {
    const count = trip.photos.filter((photo) => photo.kind === kind).length;
    return count > 0 ? [{ kind, label, count }] : [];
  });
  const kind = filters.find((filter) => filter.kind === kindParam)?.kind;
  const photos = kind ? trip.photos.filter((photo) => photo.kind === kind) : trip.photos;

  // The whole trip is split by day. One kind of photo is a single run: one meal under each date would be mostly dates.
  const days = new Map<string, GalleryGroup[]>();
  for (const moment of trip.moments) {
    const shown = photos.filter((photo) => photo.momentId === moment.id);
    if (shown.length === 0) continue;
    const day = kind ? "" : (moment.dayLabel ?? "");
    const cutouts = kind ? [] : looseCutouts(trip.cutouts, moment.id);
    days.set(day, [...(days.get(day) ?? []), { moment, photos: shown, cutouts }]);
  }

  const gridIdOf = (id: string) => `${trip.slug}/${kind ?? "all"}/${id}`;

  return {
    galleryRef,
    kind,
    filters,
    days: [...days],
    gridIdOf,
    photoId,
    // A link to a photo still works when the filter in the same address leaves it out.
    viewerPhotos: photos.some((photo) => photo.id === photoId) ? photos : trip.photos,

    choose: (next: PhotoKindType | undefined) => {
      setKindParam(next);
      // The page just changed height under the visitor, so start the new selection from its top.
      const top = galleryRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) window.scrollTo({ top: window.scrollY + top, behavior: "instant" });
    },
    open: (id: string) => {
      pushed.current = true;
      setPhotoId(id, "push");
    },
    step: (id: string) => setPhotoId(id),
    close: () => {
      // Someone who arrived on a photo link has no gallery entry to go back to.
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      } else setPhotoId(undefined);
    },
  };
};
