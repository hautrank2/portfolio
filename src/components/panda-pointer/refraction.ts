import type { DisplacementMapOptions } from "./type";

const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));

// Only Chromium feeds an SVG filter into backdrop-filter. Safari and Firefox
// parse the url() yet render nothing, so they keep the frosted fallback.
// userAgentData exists only in Chromium, which makes it the engine test.
export const supportsRefraction = () => (
  typeof navigator !== "undefined"
  && "userAgentData" in navigator
  && CSS.supports("backdrop-filter", "url(#glass)")
);

export const subscribeToNothing = () => () => {};

/**
 * Encodes a rounded-rectangle lens for feDisplacementMap: red and green hold
 * the x / y offset, 128 meaning none. Light bends most at the rim, so the
 * centre stays clear like real glass; `magnify` adds a gentle pull toward
 * the centre for round lenses.
 */
export const createDisplacementMap = ({
  width,
  height,
  radius,
  bevel,
  magnify = 0,
  rimStrength = 1,
}: DisplacementMapOptions) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return "";

  const image = context.createImageData(width, height);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corner = Math.min(radius, halfWidth, halfHeight);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const px = x + 0.5 - halfWidth;
      const py = y + 0.5 - halfHeight;
      const qx = Math.abs(px) - (halfWidth - corner);
      const qy = Math.abs(py) - (halfHeight - corner);
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const depth = corner - outside - Math.min(Math.max(qx, qy), 0);
      let normalX = 0;
      let normalY = 0;
      if (qx > 0 && qy > 0) {
        const length = Math.hypot(qx, qy) || 1;
        normalX = (qx / length) * Math.sign(px);
        normalY = (qy / length) * Math.sign(py);
      } else if (qx > qy) {
        normalX = Math.sign(px);
      } else {
        normalY = Math.sign(py);
      }
      const rim = depth < 0 ? 0 : clamp(1 - depth / bevel, 0, 1) ** 2 * rimStrength;
      const offsetX = -normalX * rim - (px / halfWidth) * magnify;
      const offsetY = -normalY * rim - (py / halfHeight) * magnify;
      const index = (y * width + x) * 4;
      image.data[index] = clamp(128 + offsetX * 127, 0, 255);
      image.data[index + 1] = clamp(128 + offsetY * 127, 0, 255);
      image.data[index + 2] = 128;
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
};
