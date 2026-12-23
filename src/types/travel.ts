/** Mean colour of a photo on the a/b axes of OKLab. The viewer tints its ground with it. */
export type TravelToneModel = {
  a: number;
  b: number;
};

/** `[latitude, longitude]`, the order people read them out in. */
export type TravelCoordsModel = [number, number];

/** One entry of `content/travel/<trip>/photos.json`, written by `pnpm travel:import`. */
export type TravelPhotoFileModel = {
  /** Also the file name: `public/images/travel/<trip>/<id>.webp`. */
  id: string;
  width: number;
  height: number;
  /** Tiny data URL shown until the photo loads. */
  blur: string;
  tone: TravelToneModel;
  /** Wall-clock time from the camera, no zone: `2026-03-12T05:48:00`. */
  takenAt?: string;
  camera?: string;
  lens?: string;
  /** Millimetres. */
  focalLength?: number;
  /** The f-number. */
  aperture?: number;
  /** `1/250` or `2s`. */
  shutter?: string;
  iso?: number;
  coords?: TravelCoordsModel;
};

/** What a photo is of: the traveller, a meal, or the place itself. */
export type PhotoKindType = "me" | "food" | "place";

export type TravelPhotoModel = TravelPhotoFileModel & {
  src: string;
  alt: string;
  kind: PhotoKindType;
  momentId: string;
  caption?: string;
  /** `3 October 2026, 05:52`, formatted at build so server and browser agree. */
  takenLabel?: string;
};

/** Frontmatter of `content/travel/<trip>/index.md`. */
export type TripFrontmatterModel = {
  place?: string;
  region?: string;
  country?: string;
  coords?: TravelCoordsModel;
  summary?: string;
  /** Up to three photo ids that stand for the trip. */
  cover?: string | string[] | null;
  /** Ids of the photos of the traveller and of food. The rest are places. */
  me?: string[] | null;
  food?: string[] | null;
  /** Id of the photo a moment starts at, to its name. Left out, pauses in the shooting decide. */
  moments?: Record<string, string | null> | null;
  /** The trip's own colour. */
  ink?: string;
  /** Pieces `pnpm travel:cut` cuts out of the photos, by name. */
  cutouts?: Record<string, { photo: string; points?: string; round?: number[] }> | null;
  /** Overrides for the dates read from the photos. */
  start?: string;
  end?: string;
  /** Photo id to caption. */
  captions?: Record<string, string | null> | null;
  draft?: boolean;
};

/** One stop of a trip: a cafe, a meal, a walk. The photos taken there share its id. */
export type TravelMomentModel = {
  /** Id of its first photo. */
  id: string;
  name?: string;
  /** `Friday 23 October` */
  dayLabel?: string;
  /** `Fri 23` */
  dayShort?: string;
  /** `09:42` */
  time?: string;
  kinds: PhotoKindType[];
};

/** One entry of `content/travel/<trip>/cutouts.json`, written by `pnpm travel:cut`. */
export type TravelCutoutFileModel = {
  /** Says what it is for; see `cutouts:` in the trip's `index.md`. */
  name: string;
  /** Id of the photo it was cut from. */
  photo: string;
  width: number;
  height: number;
};

export type TravelCutoutModel = TravelCutoutFileModel & {
  src: string;
  alt: string;
  momentId: string;
};

/** What the overview pages need. Kept free of the full photo list, which can be long. */
export type TripSummaryModel = {
  slug: string;
  /** `/travel/trips/da-lat`. */
  href: string;
  place: string;
  region?: string;
  country: string;
  coords: TravelCoordsModel;
  summary?: string;
  /** First day, `2026-10-03`. */
  start?: string;
  datesLabel?: string;
  /** The trip's own colour. */
  ink?: string;
  cutouts: TravelCutoutModel[];
  /** One to three photos that stand for the trip. */
  opening: TravelPhotoModel[];
  /** The opening photos, then one of each other stop. */
  preview: TravelPhotoModel[];
  photoCount: number;
};

export type TripModel = TripSummaryModel & {
  photos: TravelPhotoModel[];
  moments: TravelMomentModel[];
  /** Paragraphs under the frontmatter. */
  story: string[];
};

export type TravelPinModel = {
  slug: string;
  x: number;
  y: number;
};

export type TravelIslandGroupModel = {
  name: string;
  points: { x: number; y: number }[];
  label: { x: number; y: number };
};

/** Base map around the trips, already projected to SVG units. */
export type TravelMapModel = {
  width: number;
  height: number;
  /** Countries with a trip. */
  visited: string;
  neighbours: string;
  islands: TravelIslandGroupModel[];
  pins: TravelPinModel[];
};
