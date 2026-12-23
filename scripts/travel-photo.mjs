/** Reading camera files, shared by the travel scripts. */
import fs from "node:fs";
import path from "node:path";
import decodeHeic from "heic-decode";
import sharp from "sharp";

/** ASCII slug: "Đà Lạt 2026" → "da-lat-2026". The build is case-sensitive. */
export const toSlug = (value) =>
  value
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const toId = (file) => toSlug(path.parse(file).name);

export const toLinear = Float32Array.from({ length: 256 }, (_, value) => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

const LINEAR_STEPS = 8191;
const fromLinear = Uint8Array.from({ length: LINEAR_STEPS + 1 }, (_, step) => {
  const v = step / LINEAR_STEPS;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});

const encode = (value) => fromLinear[Math.round(Math.min(Math.max(value, 0), 1) * LINEAR_STEPS)];

/** iPhones shoot in Display P3. Shown as sRGB without this, every photo looks washed out. */
const p3ToSrgb = (data) => {
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = [toLinear[data[i]], toLinear[data[i + 1]], toLinear[data[i + 2]]];
    data[i] = encode(1.2249401 * r - 0.2249404 * g);
    data[i + 1] = encode(-0.0420569 * r + 1.0420571 * g);
    data[i + 2] = encode(-0.0196376 * r - 0.0786361 * g + 1.0982735 * b);
  }
};

/** Upright sRGB pixels, at most `longEdge` on the long side, plus the raw EXIF block. */
export const readPhoto = async (file, longEdge) => {
  const size = { width: longEdge, height: longEdge, fit: "inside", withoutEnlargement: true };
  const toPixels = (image) => image.resize(size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // iPhone HEICs are split into more tiles than the default safety limit allows.
  const { exif, icc } = await sharp(file, { unlimited: true }).metadata();

  if (!/\.hei[cf]$/i.test(file)) {
    return { exif, ...(await toPixels(sharp(file).autoOrient().toColourspace("srgb"))) };
  }
  // sharp ships without an HEVC decoder. This one has already applied the rotation.
  const { width, height, data: rgba } = await decodeHeic({ buffer: fs.readFileSync(file) });
  const pixels = await toPixels(sharp(rgba, { raw: { width, height, channels: 4 } }));
  if (icc?.toString("latin1").replaceAll("\0", "").includes("Display P3")) p3ToSrgb(pixels.data);
  return { exif, ...pixels };
};
