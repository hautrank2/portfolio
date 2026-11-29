import type { BookPalette } from "./type";

/*
 * Procedural materials: paper fibre, pebbled leather, marbled endpapers, a
 * walnut desk, page edges. All drawn into canvases at load time — the book
 * ships no image files apart from the portrait.
 */

export const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
};

/** Resolves the `--book-*` tokens (OKLCH) to sRGB through a 1px canvas. */
export const resolvePalette = (element: HTMLElement): BookPalette => {
  const styles = getComputedStyle(element);
  const { ctx } = makeCanvas(1, 1);
  const token = (name: string) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = styles.getPropertyValue(name).trim() || "#000";
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };
  return {
    paper: token("--book-paper"),
    ink: token("--book-ink"),
    inkSoft: token("--book-ink-soft"),
    accent: token("--book-accent"),
    gold: token("--book-gold"),
    goldDark: token("--book-gold-dark"),
    leather: token("--book-leather"),
    leatherDark: token("--book-leather-dark"),
    ribbon: token("--book-ribbon"),
    desk: token("--book-desk"),
    deskDark: token("--book-desk-dark"),
    note: token("--book-note"),
    lamp: token("--book-lamp"),
    daylight: token("--book-daylight"),
    background: token("--background"),
  };
};

const rgb = (color: string) => {
  const match = color.match(/\d+/g);
  return [Number(match?.[0] ?? 0), Number(match?.[1] ?? 0), Number(match?.[2] ?? 0)] as const;
};

/** Deterministic noise so every visit gets the same book. */
export const random = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Speckles and short fibres, laid over every page at low opacity. */
export const paperNoise = () => {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = random(7);
  for (let i = 0; i < 2600; i++) {
    const shade = rand() > 0.5 ? 255 : 60;
    ctx.fillStyle = `rgba(${shade}, ${shade - 10}, ${shade - 30}, ${0.04 + rand() * 0.07})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 1.6, 1 + rand() * 1.6);
  }
  ctx.lineCap = "round";
  for (let i = 0; i < 70; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const angle = rand() * Math.PI;
    const length = 4 + rand() * 12;
    ctx.strokeStyle = `rgba(110, 90, 60, ${0.05 + rand() * 0.06})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(angle) * length * 0.5 + rand() * 3, y + Math.sin(angle) * length * 0.5, x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
  return canvas;
};

/**
 * Tileable cellular noise — pebbles with creases between them, which is what
 * book leather looks like up close. Returns 0 (crease) … 1 (pebble top).
 */
export const leatherGrain = (size = 256, cells = 22) => {
  const rand = random(11);
  const points: [number, number][] = [];
  for (let i = 0; i < cells * cells; i++) points.push([((i % cells) + rand()) / cells, (Math.floor(i / cells) + rand()) / cells]);
  const field = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const cx = Math.floor(u * cells);
      const cy = Math.floor(v * cells);
      let first = 9;
      let second = 9;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const gx = (cx + ox + cells) % cells;
          const gy = (cy + oy + cells) % cells;
          const point = points[gy * cells + gx];
          if (!point) continue;
          // Wrap the neighbour into the same tile so the texture repeats seamlessly.
          const px = point[0] + (cx + ox < 0 ? -1 : cx + ox >= cells ? 1 : 0);
          const py = point[1] + (cy + oy < 0 ? -1 : cy + oy >= cells ? 1 : 0);
          const distance = Math.hypot(px - u, py - v) * cells;
          if (distance < first) { second = first; first = distance; } else if (distance < second) second = distance;
        }
      }
      const crease = Math.min(1, (second - first) * 2.6);
      field[y * size + x] = crease * (0.75 + 0.25 * (1 - Math.min(1, first)));
    }
  }
  return { field, size };
};

export type Grain = ReturnType<typeof leatherGrain>;

const sample = (grain: Grain, x: number, y: number) => grain.field[(((y % grain.size) + grain.size) % grain.size) * grain.size + (((x % grain.size) + grain.size) % grain.size)] ?? 0;

/** Fills a canvas with leather in the given colours, pebble by pebble. */
export const paintLeather = (ctx: CanvasRenderingContext2D, width: number, height: number, light: string, dark: string, grain: Grain) => {
  const image = ctx.createImageData(width, height);
  const [lr, lg, lb] = rgb(light);
  const [dr, dg, db] = rgb(dark);
  const rand = random(3);
  for (let y = 0; y < height; y++) {
    // A slow mottle so the board does not look printed.
    const row = 0.5 + 0.5 * Math.sin(y * 0.011 + Math.sin(y * 0.003) * 2);
    for (let x = 0; x < width; x++) {
      const mottle = 0.5 + 0.5 * Math.sin(x * 0.009 + row * 2.3);
      const t = Math.min(1, Math.max(0, sample(grain, x, y) * 0.8 + mottle * 0.12 + (rand() - 0.5) * 0.06));
      const index = (y * width + x) * 4;
      image.data[index] = dr + (lr - dr) * t;
      image.data[index + 1] = dg + (lg - dg) * t;
      image.data[index + 2] = db + (lb - db) * t;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
};

/**
 * Bump (R), roughness (G), metalness (B) in one map. `mask` is white where gold
 * foil was stamped: foil sits pressed into the leather, smooth and metallic.
 */
export const surfaceMap = (mask: HTMLCanvasElement, grain: Grain) => {
  const { width, height } = mask;
  const { canvas, ctx } = makeCanvas(width, height);
  const maskCtx = mask.getContext("2d");
  if (!maskCtx) return canvas;
  const source = maskCtx.getImageData(0, 0, width, height).data;
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const foil = (source[index] ?? 0) / 255;
      const pebble = sample(grain, x, y);
      image.data[index] = (80 + pebble * 140) * (1 - foil) + 40 * foil;
      image.data[index + 1] = 215 * (1 - foil) + 70 * foil;
      image.data[index + 2] = 255 * foil;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
};

/** Gold that reads as metal even before the lights hit it. */
export const goldFill = (ctx: CanvasRenderingContext2D, palette: BookPalette, top: number, bottom: number) => {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, palette.gold);
  gradient.addColorStop(0.45, palette.goldDark);
  gradient.addColorStop(0.55, palette.gold);
  gradient.addColorStop(1, palette.goldDark);
  return gradient;
};

/** Combed marbling: warped bands with fine light veins, in the cover's colours. */
export const marble = (palette: BookPalette, width: number, height: number, seed: number) => {
  const w = Math.round(width / 3);
  const h = Math.round(height / 3);
  const small = makeCanvas(w, h);
  const image = small.ctx.createImageData(w, h);
  const colors = [rgb(palette.leatherDark), rgb(palette.leather), rgb(palette.accent), rgb(palette.leatherDark)];
  const vein = rgb(palette.paper);
  const gold = rgb(palette.gold);
  const phase = seed * 1.7;
  const wave = (x: number, y: number) => Math.sin(x * 1.7 + Math.sin(y * 2.3 + phase) * 1.2) * Math.cos(y * 1.3 + Math.sin(x * 2.9 - phase) * 0.9);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x / w) * 3;
      const v = (y / h) * 4.2;
      const wx = u + 0.8 * wave(u * 1.6, v * 1.6) + 0.3 * wave(u * 4 + 3, v * 4);
      const wy = v + 0.8 * wave(u * 1.6 + 5, v * 1.6 + 1) + 0.3 * wave(u * 4, v * 4 + 2);
      const band = Math.sin(wx * 3.2 + wy * 2.1 + Math.sin(wy * 5) * 0.6);
      const t = (band * 0.5 + 0.5) * (colors.length - 1);
      const from = colors[Math.floor(t)] ?? colors[0];
      const to = colors[Math.min(colors.length - 1, Math.floor(t) + 1)] ?? from;
      const k = t - Math.floor(t);
      let r = (from?.[0] ?? 0) + ((to?.[0] ?? 0) - (from?.[0] ?? 0)) * k;
      let g = (from?.[1] ?? 0) + ((to?.[1] ?? 0) - (from?.[1] ?? 0)) * k;
      let b = (from?.[2] ?? 0) + ((to?.[2] ?? 0) - (from?.[2] ?? 0)) * k;
      const fine = Math.abs(Math.sin(wx * 11 + wy * 7));
      if (fine < 0.07) { const m = 1 - fine / 0.07; r += (vein[0] - r) * m * 0.75; g += (vein[1] - g) * m * 0.75; b += (vein[2] - b) * m * 0.75; }
      const sparkle = Math.abs(Math.sin(wx * 5.3 - wy * 3.1 + 1));
      if (sparkle < 0.035) { const m = 1 - sparkle / 0.035; r += (gold[0] - r) * m * 0.6; g += (gold[1] - g) * m * 0.6; b += (gold[2] - b) * m * 0.6; }
      const index = (y * w + x) * 4;
      image.data[index] = r;
      image.data[index + 1] = g;
      image.data[index + 2] = b;
      image.data[index + 3] = 255;
    }
  }
  small.ctx.putImageData(image, 0, 0);
  return small.canvas;
};

/** Walnut boards with long grain lines and the odd knot of figure. */
export const walnut = (palette: BookPalette) => {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const image = ctx.createImageData(size, size);
  const [lr, lg, lb] = rgb(palette.desk);
  const [dr, dg, db] = rgb(palette.deskDark);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      // Periodic in both axes so the desk tiles without seams.
      const plank = Math.floor((x / size) * 4);
      const warp = Math.sin(v * 2 + Math.sin(u * 3 + plank) * 0.8) * 0.22 + Math.sin(v * 5 + u) * 0.07;
      const rings = Math.sin(u * 44 + warp * 7 + plank * 1.9);
      const fine = Math.sin(u * 188 + warp * 16 + Math.sin(v * 9) * 0.4);
      const tone = Math.min(1, Math.max(0, 0.55 + rings * 0.13 + fine * 0.05 + (plank % 2 ? 0.05 : -0.03)));
      const index = (y * size + x) * 4;
      image.data[index] = dr + (lr - dr) * tone;
      image.data[index + 1] = dg + (lg - dg) * tone;
      image.data[index + 2] = db + (lb - db) * tone;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  // Plank seams.
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  for (let i = 0; i < 4; i++) ctx.fillRect((i * size) / 4, 0, 1.5, size);
  return canvas;
};

/** The fore-edge seen from the side: one fine line per sheet. */
export const pageEdges = (palette: BookPalette) => {
  const { canvas, ctx } = makeCanvas(8, 128);
  const [r, g, b] = rgb(palette.paper);
  const rand = random(5);
  for (let y = 0; y < 128; y++) {
    const shade = 0.82 + rand() * 0.16 - (y % 2 ? 0.06 : 0);
    ctx.fillStyle = `rgb(${r * shade}, ${g * shade}, ${b * shade * 0.97})`;
    ctx.fillRect(0, y, 8, 1);
  }
  return canvas;
};

/** A soft round puff for the coffee steam. */
export const puff = () => {
  const { canvas, ctx } = makeCanvas(64, 64);
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.9)");
  gradient.addColorStop(0.5, "rgba(255, 255, 255, 0.35)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
};
