/**
 * Turns a folder of camera / phone photos into one trip of the `/travel` gallery.
 *
 *   pnpm travel:import <folder> [trip-slug] [--no-gps] [--force]
 *
 * For every photo it writes a web-sized WebP to `public/images/travel/<slug>/` and one
 * entry in `content/travel/<slug>/photos.json` (size, blur preview, colour tone,
 * capture data). Originals are only read; keep them in `travel-originals/`, which
 * git ignores. The WebP carries no metadata, and GPS is rounded to about 1 km,
 * because everything under `public/` is public.
 *
 * Safe to run again: photos already imported are skipped unless the original is
 * newer (`--force` redoes them all). To remove one, delete its original and its
 * WebP, then run the import again.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import exifReader from "exif-reader";
import sharp from "sharp";
import { readPhoto, toId, toLinear, toSlug } from "./travel-photo.mjs";

const LONG_EDGE = 2000;
const QUALITY = 78;
/** Each worker holds one full-size photo in memory, so a few are enough. */
const PARALLEL = Math.min(4, Math.max(1, os.availableParallelism() - 2));
/** A pause this long between two photos starts a new moment in a new trip. */
const MOMENT_GAP_MINUTES = 40;
const EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".tif", ".tiff", ".heic", ".heif"]);

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const round = (value, digits) => Number(value.toFixed(digits));

/** EXIF times are wall-clock with no zone, so keep them as written. */
const toLocalIso = (value) =>
  value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString().slice(0, 19) : undefined;

const toDegrees = (parts, ref) => {
  if (!Array.isArray(parts) || parts.length < 3 || !parts.every(Number.isFinite)) return undefined;
  const degrees = parts[0] + parts[1] / 60 + parts[2] / 3600;
  return round(ref === "S" || ref === "W" ? -degrees : degrees, 2);
};

const toShutter = (seconds) => {
  if (!seconds) return undefined;
  return seconds >= 0.4 ? `${round(seconds, 1)}s` : `1/${Math.round(1 / seconds)}`;
};

const readCapture = (buffer, keepGps) => {
  if (!buffer) return {};
  let exif;
  try {
    exif = exifReader(buffer);
  } catch {
    return {}; // Damaged EXIF is common in edited files; the photo itself is fine.
  }
  const { Image: image = {}, Photo: photo = {}, GPSInfo: gps = {} } = exif;
  const make = image.Make?.trim();
  const model = image.Model?.trim();
  const lens = photo.LensModel?.trim();
  const lat = keepGps ? toDegrees(gps.GPSLatitude, gps.GPSLatitudeRef) : undefined;
  const lng = keepGps ? toDegrees(gps.GPSLongitude, gps.GPSLongitudeRef) : undefined;
  // A phone's real focal length (5 mm) means little; the 35 mm equivalent does.
  const focalLength = photo.FocalLengthIn35mmFilm || photo.FocalLength;

  return {
    takenAt: toLocalIso(photo.DateTimeOriginal ?? photo.DateTimeDigitized ?? image.DateTime),
    camera: model && make && !model.startsWith(make) ? `${make} ${model}` : model,
    // Phones name the lens after themselves, which only repeats the camera.
    lens: lens && !(model && lens.startsWith(model)) ? lens : undefined,
    focalLength: focalLength ? round(focalLength, 1) : undefined,
    aperture: photo.FNumber ? round(photo.FNumber, 1) : undefined,
    shutter: toShutter(photo.ExposureTime),
    iso: [photo.ISOSpeedRatings ?? photo.PhotographicSensitivity].flat()[0],
    // 0,0 is what some phones write when they had no fix.
    coords: lat !== undefined && lng !== undefined && (lat || lng) ? [lat, lng] : undefined,
  };
};

/** Mean colour, as the a/b axes of OKLab. The page tints its background with it. */
const readTone = async (image) => {
  const data = await image.clone().resize(32, 32, { fit: "fill" }).raw().toBuffer();
  let sumA = 0;
  let sumB = 0;
  const pixels = data.length / 3;
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = [toLinear[data[i]], toLinear[data[i + 1]], toLinear[data[i + 2]]];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    sumA += 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    sumB += 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  }
  return { a: round(sumA / pixels, 4), b: round(sumB / pixels, 4) };
};

const importPhoto = async (file, { imageDir, keepGps }) => {
  const id = toId(file);
  const { exif, data, info } = await readPhoto(file, LONG_EDGE);
  const image = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  const [tone, blur] = await Promise.all([
    readTone(image),
    image.clone().resize(20, 20, { fit: "inside" }).webp({ quality: 50 }).toBuffer(),
    image.clone().webp({ quality: QUALITY, effort: 5 }).toFile(path.join(imageDir, `${id}.webp`)),
  ]);

  return {
    id,
    width: info.width,
    height: info.height,
    blur: `data:image/webp;base64,${blur.toString("base64")}`,
    tone,
    ...readCapture(exif, keepGps),
  };
};

/** Decoding a HEIC blocks its thread for seconds, so the photos are shared out between workers. */
const importAll = async (files, options) => {
  const imported = [];
  const failed = [];
  const queue = [...files];
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, files.length) }, async () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: options });
      for (let file = queue.shift(); file; file = queue.shift()) {
        const { photo, error } = await new Promise((resolve, reject) => {
          worker.once("message", resolve);
          worker.once("error", reject);
          worker.postMessage(file);
        });
        worker.removeAllListeners("error");
        if (photo) imported.push(photo);
        else failed.push(`${path.basename(file)}: ${error}`);
        console.log(`  ${imported.length + failed.length}/${files.length} ${path.basename(file)}`);
      }
      await worker.terminate();
    }),
  );
  return { imported, failed };
};

/** Starting point for a new trip: everything the photos can say by themselves. */
const writeIndexStub = (file, slug, photos) => {
  const located = photos.filter((photo) => photo.coords);
  const middle = (index) =>
    located.map((photo) => photo.coords[index]).sort((a, b) => a - b)[Math.floor(located.length / 2)];
  const place = slug.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  const minutes = (photo) => Date.parse(`${photo.takenAt}Z`) / 60_000;
  const starts = photos.filter(
    (photo, index) => photo.takenAt && !(minutes(photo) - minutes(photos[index - 1] ?? {}) < MOMENT_GAP_MINUTES),
  );

  fs.writeFileSync(
    file,
    [
      "---",
      `place: ${place}`,
      "region:",
      "country: Vietnam",
      located.length > 0 ? `coords: [${middle(0)}, ${middle(1)}]` : "coords: # [latitude, longitude], required",
      "summary:",
      "cover: [] # up to three photo ids, the large one first",
      "# What each photo shows. Anything not listed is a place.",
      "me: []",
      "food: []",
      "# A moment starts at this photo and runs until the next one.",
      "moments:",
      ...starts.map((photo) => `  ${photo.id}: # ${photo.takenAt.slice(0, 16).replace("T", " ")}`),
      "captions:",
      ...photos.map((photo) => `  ${photo.id}:`),
      "---",
      "",
    ].join("\n"),
  );
};

const main = async () => {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const keepGps = !args.includes("--no-gps");
  const [folder, slugArg] = args.filter((arg) => !arg.startsWith("--"));

  if (!folder) fail("Usage: pnpm travel:import <folder> [trip-slug] [--no-gps] [--force]");
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) fail(`Not a folder: ${folder}`);
  if (path.resolve(folder).startsWith(path.join(process.cwd(), "public"))) {
    fail("Originals inside public/ can be downloaded by anyone. Move them to travel-originals/<trip>/ first.");
  }
  const slug = toSlug(slugArg ?? path.basename(path.resolve(folder)));
  if (!slug) fail("Could not make a slug from that folder name. Pass one as the second argument.");

  const imageDir = path.join(process.cwd(), "public", "images", "travel", slug);
  const contentDir = path.join(process.cwd(), "content", "travel", slug);
  const photosFile = path.join(contentDir, "photos.json");
  const imageOf = (id) => path.join(imageDir, `${id}.webp`);

  const files = fs
    .readdirSync(folder)
    .filter((name) => EXTENSIONS.has(path.extname(name).toLowerCase()))
    .map((name) => path.join(folder, name));
  if (files.length === 0) fail(`No photos found in ${folder}`);
  const names = files.map(toId);
  const clash = names.find((name, index) => !name || names.indexOf(name) !== index);
  if (clash !== undefined) fail(`Two photos would share the name "${clash}". Rename one and run again.`);

  fs.mkdirSync(imageDir, { recursive: true });
  fs.mkdirSync(contentDir, { recursive: true });
  const saved = fs.existsSync(photosFile) ? JSON.parse(fs.readFileSync(photosFile, "utf8")) : [];
  const previous = saved.filter(({ id }) => fs.existsSync(imageOf(id)));
  const known = new Set(previous.map(({ id }) => id));
  const isDone = (file) =>
    known.has(toId(file)) && fs.statSync(imageOf(toId(file))).mtimeMs >= fs.statSync(file).mtimeMs;

  const todo = files.filter((file) => force || !isDone(file));
  const { imported, failed } = await importAll(todo, { imageDir, keepGps });

  const fresh = new Set(imported.map(({ id }) => id));
  const photos = [...previous.filter(({ id }) => !fresh.has(id)), ...imported].sort(
    (a, b) => (a.takenAt ?? "9").localeCompare(b.takenAt ?? "9") || a.id.localeCompare(b.id),
  );
  fs.writeFileSync(photosFile, `${JSON.stringify(photos, null, 2)}\n`);

  const indexFile = path.join(contentDir, "index.md");
  if (!fs.existsSync(indexFile)) writeIndexStub(indexFile, slug, photos);

  const megabytes = photos.reduce((sum, { id }) => sum + fs.statSync(imageOf(id)).size, 0) / 1024 ** 2;
  console.log(
    `${slug}: ${imported.length} imported, ${files.length - todo.length} unchanged, ${photos.length} in the trip (${round(megabytes, 1)} MB).`,
  );
  console.log(`Edit content/travel/${slug}/index.md for the place, moments, captions and story.`);
  if (!photos.some((photo) => photo.coords)) {
    console.log("No GPS in these photos, so set `coords` there to put the trip on the map.");
  }
  if (failed.length > 0) {
    console.error(`\n${failed.length} could not be read:\n  ${failed.join("\n  ")}`);
    process.exitCode = 1;
  }
};

if (isMainThread) await main();
else {
  parentPort.on("message", async (file) => {
    try {
      parentPort.postMessage({ photo: await importPhoto(file, workerData) });
    } catch (error) {
      parentPort.postMessage({ error: String(error?.message ?? error).split("\n")[0] });
    }
  });
}
