/**
 * Cuts figures and dishes out of a trip's photos, the way scissors would: straight
 * snips and a white paper edge.
 *
 *   pnpm travel:cut <trip-slug>
 *
 * Reads `cutouts:` in `content/travel/<slug>/index.md` and the camera originals in
 * `travel-originals/<slug>/`, and writes:
 *
 *   public/images/travel/<slug>/cutouts/<name>.webp
 *   content/travel/<slug>/cutouts.json                their sizes
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import matter from "gray-matter";
import sharp from "sharp";
import { readPhoto, toId } from "./travel-photo.mjs";

/** Decoding an original is the slow part, so a few run at once. Each one takes about 100 MB. */
const PARALLEL = Math.min(4, Math.max(1, os.availableParallelism() - 2));
/** Long side of a cut-out. They are shown at a third of this or less. */
const SIZE = 760;
/** Width of the paper edge, as a share of the long side. */
const EDGE = 0.014;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

/** The outline in pixels of the published photo, and the box around it. */
const outlineOf = ({ points, round }) => {
  if (round) {
    const [x, y, rx, ry = rx] = round;
    return { box: [x - rx, y - ry, x + rx, y + ry], round: true };
  }
  const corners = points.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return { corners, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
};

const cut = async ({ name, photo, scale, outline, out }) => {
  const { corners, box, round } = outline;
  const k = photo.width / scale;
  const left = Math.max(0, Math.round(box[0] * k));
  const top = Math.max(0, Math.round(box[1] * k));
  const width = Math.min(photo.width, Math.round(box[2] * k)) - left;
  const height = Math.min(photo.height, Math.round(box[3] * k)) - top;
  const zoom = Math.min(1, SIZE / Math.max(width, height));
  // An oval plate was photographed at an angle; this puts it back to round.
  const [w, h] = round ? [Math.round(width * zoom), Math.round(width * zoom)] : [Math.round(width * zoom), Math.round(height * zoom)];
  const edge = Math.round(Math.max(w, h) * EDGE);

  const shape = round
    ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - 1}"/>`
    : `<polygon points="${corners.map(([x, y]) => `${((x * k - left) * zoom).toFixed(1)},${((y * k - top) * zoom).toFixed(1)}`).join(" ")}"/>`;
  const svg = (attributes, pad) =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w + pad * 2}" height="${h + pad * 2}" viewBox="${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}"><g ${attributes}>${shape}</g></svg>`,
    );

  const inside = await sharp(photo.data, { raw: { width: photo.width, height: photo.height, channels: 3 } })
    .extract({ left, top, width, height })
    .resize(w, h, { fit: "fill" })
    .toColourspace("srgb")
    .png()
    .toBuffer();
  const piece = await sharp(inside).composite([{ input: svg("", 0), blend: "dest-in" }]).png().toBuffer();
  const info = await sharp(svg(`fill="#fff" stroke="#fff" stroke-width="${edge * 2}" stroke-linejoin="round"`, edge))
    .composite([{ input: piece, left: edge, top: edge }])
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(path.join(out, `${name}.webp`));
  return { width: info.width, height: info.height, bytes: info.size };
};

/** Every piece that comes from one photo. */
const cutAll = async ({ file, scale, pieces, out }) => {
  const { data, info } = await readPhoto(file, 4032);
  const photo = { data, width: info.width, height: info.height };
  return Promise.all(pieces.map(async ({ name, ...piece }) => ({ name, ...(await cut({ name, photo, scale, outline: outlineOf(piece), out })) })));
};

const runAll = async (tasks) => {
  const queue = [...tasks];
  const results = [];
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, tasks.length) }, async () => {
      for (let task = queue.shift(); task; task = queue.shift()) {
        const done = await new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: task });
          worker.once("message", resolve);
          worker.once("error", reject);
        });
        results.push(...done);
      }
    }),
  );
  return results;
};

const main = async () => {
  const [slug] = process.argv.slice(2);
  if (!slug) fail("Usage: pnpm travel:cut <trip-slug>");
  const folder = path.join("content/travel", slug);
  const { data: trip } = matter(fs.readFileSync(path.join(folder, "index.md"), "utf8"));
  const pieces = Object.entries(trip.cutouts ?? {}).map(([name, piece]) => ({ name, ...piece }));
  if (pieces.length === 0) fail(`${folder}/index.md has no \`cutouts:\`.`);

  const originals = Object.fromEntries(
    fs.readdirSync(path.join("travel-originals", slug)).map((file) => [toId(file), path.join("travel-originals", slug, file)]),
  );
  const published = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(folder, "photos.json"), "utf8")).map((photo) => [photo.id, photo]));
  const ids = [...new Set(pieces.map(({ photo }) => photo))];
  const missing = ids.filter((id) => !originals[id] || !published[id]);
  if (missing.length > 0) fail(`No original for ${missing.join(", ")} in travel-originals/${slug}.`);

  const out = path.join("public/images/travel", slug, "cutouts");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const done = await runAll(
    ids.map((id) => ({ file: originals[id], scale: published[id].width, pieces: pieces.filter(({ photo }) => photo === id), out })),
  );

  const sizes = Object.fromEntries(done.map(({ name, width, height }) => [name, { width, height }]));
  const list = pieces.map(({ name, photo }) => ({ name, photo, ...sizes[name] }));
  fs.writeFileSync(path.join(folder, "cutouts.json"), `${JSON.stringify(list, null, 2)}\n`);
  const bytes = done.reduce((sum, piece) => sum + piece.bytes, 0);
  console.log(`${slug}: ${list.length} cut-outs (${Math.round(bytes / 1000)} kB) in ${out}`);
};

if (isMainThread) await main();
else parentPort.postMessage(await cutAll(workerData));
