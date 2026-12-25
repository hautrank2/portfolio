import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import type {
  PhotoKindType,
  TravelCutoutFileModel,
  TravelCutoutModel,
  TravelMomentModel,
  TravelPhotoFileModel,
  TravelPhotoModel,
  TripFrontmatterModel,
  TripModel,
  TripSummaryModel,
} from "~/types";
import { photoKindData } from "./travel-view";

/**
 * Trips live in `content/travel/<slug>/`: `index.md` is written by hand,
 * `photos.json` by `pnpm travel:import`. Server only, read at build time.
 */
const TRAVEL_ROOT = path.join(process.cwd(), "content", "travel");

/** Without `moments:`, a pause this long between two photos starts a new one. */
const MOMENT_GAP_MINUTES = 40;
/** Small prints next to each name on the destinations page. */
const PREVIEW_COUNT = 7;

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });

const dateFormat = formatter({ day: "numeric", month: "long", year: "numeric" });
const dayFormat = formatter({ weekday: "long", day: "numeric", month: "long" });
const dayShortFormat = formatter({ weekday: "short", day: "numeric" });

const toDay = (day: string) => new Date(`${day}T00:00:00Z`);

/** YAML turns an unquoted date into a `Date`. */
const toDateString = (value: unknown): string | undefined => {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
};

const minutesBetween = (from: string, to: string) => (Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000;

/** Does this photo open a new moment? A new day always does. */
const startsMoment = (
  photo: TravelPhotoFileModel,
  previous: TravelPhotoFileModel | undefined,
  names: TripFrontmatterModel["moments"],
): boolean => {
  if (!previous) return true;
  if (photo.takenAt?.slice(0, 10) !== previous.takenAt?.slice(0, 10)) return true;
  if (names) return photo.id in names;
  return Boolean(
    photo.takenAt && previous.takenAt && minutesBetween(previous.takenAt, photo.takenAt) >= MOMENT_GAP_MINUTES,
  );
};

const readPhotos = (slug: string, data: TripFrontmatterModel) => {
  const file = path.join(TRAVEL_ROOT, slug, "photos.json");
  const files = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as TravelPhotoFileModel[]) : [];
  const moments: TravelMomentModel[] = [];

  const photos = files.map((photo, index): TravelPhotoModel => {
    const day = photo.takenAt?.slice(0, 10);
    const time = photo.takenAt?.slice(11, 16);
    if (startsMoment(photo, files[index - 1], data.moments)) {
      moments.push({
        id: photo.id,
        name: data.moments?.[photo.id] ?? undefined,
        dayLabel: day && dayFormat.format(toDay(day)),
        dayShort: day && dayShortFormat.format(toDay(day)),
        time,
        kinds: [],
      });
    }
    const moment = moments[moments.length - 1];
    const kind: PhotoKindType = data.me?.includes(photo.id) ? "me" : data.food?.includes(photo.id) ? "food" : "place";
    if (!moment.kinds.includes(kind)) moment.kinds.push(kind);
    const caption = data.captions?.[photo.id] ?? undefined;

    return {
      ...photo,
      src: `/images/travel/${slug}/${photo.id}.webp`,
      alt: caption ?? `Photo ${index + 1} from ${data.place ?? slug}`,
      kind,
      momentId: moment.id,
      caption,
      takenLabel: day && `${dateFormat.format(toDay(day))}, ${time}`,
    };
  });

  return { photos, moments };
};

/** The photos named in `cover:`, or the first one of each kind. */
const pickOpening = (photos: TravelPhotoModel[], cover: TripFrontmatterModel["cover"]): TravelPhotoModel[] => {
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  const chosen = [cover ?? []].flat().flatMap((id) => byId.get(id) ?? []);
  const oneOfEach = photoKindData.flatMap(({ kind }) => photos.find((photo) => photo.kind === kind) ?? []);
  return (chosen.length > 0 ? chosen : oneOfEach).slice(0, 3);
};

const readCutouts = (slug: string, photos: TravelPhotoModel[]): TravelCutoutModel[] => {
  const file = path.join(TRAVEL_ROOT, slug, "cutouts.json");
  if (!fs.existsSync(file)) return [];
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  return (JSON.parse(fs.readFileSync(file, "utf8")) as TravelCutoutFileModel[]).flatMap((cutout) => {
    const photo = byId.get(cutout.photo);
    if (!photo) return [];
    return { ...cutout, src: `/images/travel/${slug}/cutouts/${cutout.name}.webp`, alt: photo.alt, momentId: photo.momentId };
  });
};

const buildTrip = (slug: string): TripModel | null => {
  const file = path.join(TRAVEL_ROOT, slug, "index.md");
  if (!fs.existsSync(file)) return null;
  const parsed = matter(fs.readFileSync(file, "utf8"));
  const data = parsed.data as TripFrontmatterModel;
  const { photos, moments } = readPhotos(slug, data);
  if (data.draft || photos.length === 0) return null;
  // Failing the build beats a pin in the Gulf of Guinea.
  if (!data.coords) throw new Error(`content/travel/${slug}/index.md needs \`coords: [lat, lng]\``);

  const days = photos.flatMap((photo) => photo.takenAt?.slice(0, 10) ?? []).sort();
  const start = toDateString(data.start) ?? days[0];
  const end = toDateString(data.end) ?? days.at(-1);
  const opening = pickOpening(photos, data.cover);

  return {
    slug,
    href: `/travel/trips/${slug}`,
    place: data.place ?? slug,
    region: data.region ?? undefined,
    country: data.country ?? "",
    coords: data.coords,
    summary: data.summary ?? undefined,
    story: parsed.content.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean),
    start,
    datesLabel: start ? dateFormat.formatRange(toDay(start), toDay(end ?? start)) : undefined,
    ink: data.ink,
    cutouts: readCutouts(slug, photos),
    opening,
    // The opening photos, then one from each stop that has none among them yet.
    preview: [
      ...opening,
      ...photos.filter(({ id, momentId }) => id === momentId && !opening.some((photo) => photo.momentId === momentId)),
    ].slice(0, PREVIEW_COUNT),
    photoCount: photos.length,
    photos,
    moments,
  };
};

/** Every trip, north to south, which is the order the gallery travels in. */
export const getAllTrips = cache((): TripModel[] => {
  if (!fs.existsSync(TRAVEL_ROOT)) return [];
  return fs
    .readdirSync(TRAVEL_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => buildTrip(entry.name))
    .filter((trip): trip is TripModel => trip !== null)
    .sort((a, b) => b.coords[0] - a.coords[0] || (b.start ?? "").localeCompare(a.start ?? ""));
});

export const getTrip = (slug: string): TripModel | undefined =>
  getAllTrips().find((trip) => trip.slug === slug);

/** Whatever goes to a client component ends up in the page, so the photo lists stay behind. */
export const getTripSummaries = (): TripSummaryModel[] =>
  getAllTrips().map((trip) => ({
    slug: trip.slug,
    href: trip.href,
    place: trip.place,
    region: trip.region,
    country: trip.country,
    coords: trip.coords,
    summary: trip.summary,
    start: trip.start,
    datesLabel: trip.datesLabel,
    ink: trip.ink,
    cutouts: trip.cutouts,
    opening: trip.opening,
    preview: trip.preview,
    photoCount: trip.photoCount,
  }));

/** The trip the home page is about: the latest one. */
export const getLatestTrip = (): TripModel | undefined =>
  [...getAllTrips()].sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""))[0];

/** The places in the header. The latest one is the home page of the gallery. */
export const getTravelNav = (): Pick<TripSummaryModel, "slug" | "place" | "href">[] => {
  const latest = getLatestTrip();
  return getAllTrips().map(({ slug, place, href }) => ({ slug, place, href: slug === latest?.slug ? "/travel" : href }));
};
