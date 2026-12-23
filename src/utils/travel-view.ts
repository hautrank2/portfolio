import type { CSSProperties } from "react";
import type { PhotoKindType, TravelCutoutModel, TravelPhotoModel, TravelToneModel } from "~/types";

/** Shared by server and client components, so nothing here may touch the disk. */

/** The subjects a photo can have, in the order they are listed everywhere. */
export const photoKindData: { kind: PhotoKindType; label: string }[] = [
  { kind: "me", label: "Me" },
  { kind: "food", label: "Food" },
  { kind: "place", label: "Places" },
];

/** Grey photos still get a hint of colour; loud ones do not shout. */
const TONE_RANGE = [0.03, 0.075] as const;

/** Sets the two variables the viewer's colours in `travel.css` are mixed from. */
export const toneStyle = ({ a, b }: TravelToneModel): CSSProperties => {
  const chroma = Math.hypot(a, b) || 1;
  const scale = Math.min(Math.max(chroma, TONE_RANGE[0]), TONE_RANGE[1]) / chroma;
  return {
    "--tone-a": (a * scale).toFixed(4),
    "--tone-b": (b * scale).toFixed(4),
  } as CSSProperties;
};

/** Sets the colour of a trip. Without one the stylesheet's own orange stays. */
export const inkStyle = (ink?: string): CSSProperties => (ink ? { "--ink": ink } : {}) as CSSProperties;

export const photoCount = (count: number) => `${count} ${count === 1 ? "photo" : "photos"}`;

/** `28 mm`, `f/2.8`, `1/500`, `ISO 100`: only what the camera recorded. */
export const exposureOf = (photo: TravelPhotoModel): string[] =>
  [
    photo.focalLength && `${photo.focalLength} mm`,
    photo.aperture && `f/${photo.aperture}`,
    photo.shutter,
    photo.iso && `ISO ${photo.iso}`,
  ].filter((part): part is string => Boolean(part));

/** Cut-outs with a job of their own: on the letters of the name, or walking down the page. */
const NAMED_PIECES = ["stand", "sit", "dot", "front", "back"];

/** The other cut-outs lie at the stop they were cut from. */
export const looseCutouts = (cutouts: TravelCutoutModel[], momentId: string) =>
  cutouts.filter((cutout) => cutout.momentId === momentId && !NAMED_PIECES.includes(cutout.name));
