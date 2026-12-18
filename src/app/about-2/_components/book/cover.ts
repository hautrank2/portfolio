import type { CvModel } from "~/types";

import { toRoman } from "./chapters";
import { BOOK, BOARD_W, COVER_H, COVER_W } from "./dimensions";
import { goldFill, type Grain, makeCanvas, marble, paintLeather, surfaceMap } from "./textures";
import { applyStyle, fontOf, wrapWords } from "./typeset";
import type { BookFonts, BookPage, BookPalette } from "./type";

/*
 * The binding: foil-stamped front board, the spine, and the marbled endpapers
 * with their leather turn-ins and a bookplate.
 */

type Paint = string | CanvasGradient;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase()).join("").slice(0, 3);
const city = (location: string) => location.split(",")[0]?.trim() ?? "";

/** A small diamond with two curls — the corner and divider ornament. */
const fleuron = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, paint: Paint, rotation = 0) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = paint;
  ctx.strokeStyle = paint;
  ctx.lineWidth = size * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.5); ctx.lineTo(size * 0.32, 0); ctx.lineTo(0, size * 0.5); ctx.lineTo(-size * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * size * 0.78, 0, size * 0.34, side > 0 ? Math.PI * 0.8 : Math.PI * 1.8, side > 0 ? Math.PI * 2.2 : Math.PI * 3.2);
    ctx.stroke();
  }
  ctx.restore();
};

/** A rule broken by a diamond in the middle. */
export const ornamentRule = (ctx: CanvasRenderingContext2D, cx: number, y: number, width: number, paint: Paint, weight = 2) => {
  ctx.fillStyle = paint;
  ctx.fillRect(cx - width / 2, y - weight / 2, width / 2 - 22, weight);
  ctx.fillRect(cx + 22, y - weight / 2, width / 2 - 22, weight);
  ctx.beginPath();
  ctx.moveTo(cx, y - 9); ctx.lineTo(cx + 9, y); ctx.lineTo(cx, y + 9); ctx.lineTo(cx - 9, y);
  ctx.closePath();
  ctx.fill();
};

/** Everything stamped on the front board, drawn once in gold and once as the foil mask. */
const stampCover = (ctx: CanvasRenderingContext2D, cv: CvModel, year: number, fonts: BookFonts, paint: Paint) => {
  const w = COVER_W;
  const h = COVER_H;
  // The hinge sits on the left; the frame keeps clear of it.
  const left = 96;
  const right = w - 64;
  const top = 64;
  const bottom = h - 64;
  const cx = (left + right) / 2;
  ctx.strokeStyle = paint;
  ctx.fillStyle = paint;
  ctx.lineWidth = 5;
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(left + 16, top + 16, right - left - 32, bottom - top - 32);
  for (const [x, y, r] of [[left + 16, top + 16, Math.PI * 0.25], [right - 16, top + 16, Math.PI * 0.75], [right - 16, bottom - 16, Math.PI * 1.25], [left + 16, bottom - 16, Math.PI * 1.75]] as const) {
    fleuron(ctx, x, y, 30, paint, r);
  }

  const small = { family: fonts.sans, size: 22, weight: 700, color: "", tracking: 9, uppercase: true } as const;
  applyStyle(ctx, { ...small });
  ctx.fillStyle = paint;
  ctx.textAlign = "center";
  ctx.fillText("A PORTFOLIO IN PRINT", cx, top + 150);

  const title = { family: fonts.serif, size: 94, weight: 600, color: "", tracking: 10 } as const;
  applyStyle(ctx, title);
  ctx.fillStyle = paint;
  const lines = wrapWords(ctx, cv.name.toUpperCase(), () => right - left - 150);
  let y = h * 0.29;
  ctx.textAlign = "center";
  for (const words of lines) { ctx.fillText(words.join(" "), cx + 5, y); y += 112; }
  ornamentRule(ctx, cx, y - 30, 360, paint, 2.4);
  ctx.font = fontOf({ family: fonts.serif, size: 50, italic: true });
  ctx.letterSpacing = "1px";
  ctx.fillText(cv.title, cx, y + 52);

  // Monogram seal.
  const sealY = h * 0.66;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, sealY, 98, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, sealY, 84, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(angle) * 91, sealY + Math.sin(angle) * 91, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = fontOf({ family: fonts.serif, size: 70, weight: 600 });
  ctx.letterSpacing = "2px";
  ctx.textBaseline = "middle";
  ctx.fillText(initials(cv.name), cx + 1, sealY + 4);
  ctx.textBaseline = "alphabetic";

  applyStyle(ctx, { ...small, size: 21, tracking: 7 });
  ctx.fillStyle = paint;
  ctx.textAlign = "center";
  ctx.fillText([city(cv.location), toRoman(year)].filter(Boolean).join("  ·  ").toUpperCase(), cx, bottom - 110);
};

/** Groove where the board bends — pressed in, never foiled. */
const stampHinge = (ctx: CanvasRenderingContext2D, paint: Paint) => {
  ctx.fillStyle = paint;
  ctx.fillRect(38, 0, 7, COVER_H);
};

export const buildCover = (cv: CvModel, year: number, fonts: BookFonts, palette: BookPalette, grain: Grain) => {
  const color = makeCanvas(COVER_W, COVER_H);
  paintLeather(color.ctx, COVER_W, COVER_H, palette.leather, palette.leatherDark, grain);
  stampHinge(color.ctx, "rgba(0, 0, 0, 0.32)");
  // A faint sheen along the top edge, where the board has been handled.
  const sheen = color.ctx.createLinearGradient(0, 0, COVER_W, COVER_H);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.05)");
  sheen.addColorStop(0.5, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(1, "rgba(0, 0, 0, 0.12)");
  color.ctx.fillStyle = sheen;
  color.ctx.fillRect(0, 0, COVER_W, COVER_H);
  stampCover(color.ctx, cv, year, fonts, goldFill(color.ctx, palette, 0, COVER_H / 9));

  const mask = makeCanvas(COVER_W, COVER_H);
  mask.ctx.fillStyle = "#000";
  mask.ctx.fillRect(0, 0, COVER_W, COVER_H);
  stampCover(mask.ctx, cv, year, fonts, "#fff");
  const surface = surfaceMap(mask.canvas, grain);
  // The hinge groove is blind-stamped: lower the bump without adding metal.
  const sctx = surface.getContext("2d");
  if (sctx) { sctx.fillStyle = "rgb(20, 215, 0)"; sctx.fillRect(38, 0, 7, COVER_H); }
  return { cover: color.canvas, coverSurface: surface };
};

/** Spine canvas: x runs head → tail, y runs around the curve. */
export const buildSpine = (cv: CvModel, fonts: BookFonts, palette: BookPalette, grain: Grain) => {
  const width = COVER_H;
  const height = 256;
  const draw = (ctx: CanvasRenderingContext2D, paint: Paint) => {
    ctx.fillStyle = paint;
    for (const x of [90, 104, width - 104, width - 90]) ctx.fillRect(x, 26, x % 2 ? 2 : 5, height - 52);
    applyStyle(ctx, { family: fonts.serif, size: 60, weight: 600, color: "", tracking: 8 });
    ctx.fillStyle = paint;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cv.name.toUpperCase(), width / 2 - 120, height / 2 + 4);
    ctx.font = fontOf({ family: fonts.serif, size: 36, italic: true });
    ctx.letterSpacing = "1px";
    ctx.fillText(cv.title, width / 2 + 330, height / 2 + 4);
    ctx.textBaseline = "alphabetic";
  };
  const color = makeCanvas(width, height);
  paintLeather(color.ctx, width, height, palette.leather, palette.leatherDark, grain);
  draw(color.ctx, goldFill(color.ctx, palette, 60, height - 60));
  const mask = makeCanvas(width, height);
  mask.ctx.fillStyle = "#000";
  mask.ctx.fillRect(0, 0, width, height);
  draw(mask.ctx, "#fff");
  return { spine: color.canvas, spineSurface: surfaceMap(mask.canvas, grain) };
};

/**
 * Marbled endpaper pasted onto a board. The leather turns in around the three
 * outer edges; the gutter edge (`inner`) has none.
 */
const endpaper = (palette: BookPalette, grain: Grain, inner: "left" | "right", seed: number) => {
  const { canvas, ctx } = makeCanvas(COVER_W, COVER_H);
  paintLeather(ctx, COVER_W, COVER_H, palette.leather, palette.leatherDark, grain);
  const turnIn = Math.round((BOOK.overhang / BOARD_W) * COVER_W) + 6;
  const x = inner === "left" ? 0 : turnIn;
  const paperWidth = COVER_W - turnIn;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 6;
  ctx.drawImage(marble(palette, paperWidth, COVER_H - turnIn * 2, seed), x, turnIn, paperWidth, COVER_H - turnIn * 2);
  ctx.restore();
  // Paste-down shading toward the gutter.
  const gutter = ctx.createLinearGradient(inner === "left" ? 0 : COVER_W, 0, inner === "left" ? 120 : COVER_W - 120, 0);
  gutter.addColorStop(0, "rgba(0, 0, 0, 0.35)");
  gutter.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, COVER_W, COVER_H);
  return { canvas, ctx, turnIn };
};

const paperCard = (ctx: CanvasRenderingContext2D, palette: BookPalette, noise: HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = palette.paper;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  const pattern = ctx.createPattern(noise, "repeat");
  if (pattern) { ctx.save(); ctx.globalAlpha = 0.8; ctx.fillStyle = pattern; ctx.fillRect(x, y, w, h); ctx.restore(); }
};

export const buildEndpapers = (cv: CvModel, year: number, fonts: BookFonts, palette: BookPalette, grain: Grain, noise: HTMLCanvasElement) => {
  const front = endpaper(palette, grain, "right", 1);
  const { ctx } = front;
  // Ex libris plate, a little off-centre toward the outer edge like a real paste-in.
  const plateW = 440;
  const plateH = 560;
  const px = COVER_W / 2 - plateW / 2 - 10;
  const py = COVER_H / 2 - plateH / 2 - 40;
  paperCard(ctx, palette, noise, px, py, plateW, plateH);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 22, py + 22, plateW - 44, plateH - 44);
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 32, py + 32, plateW - 64, plateH - 64);
  const cx = px + plateW / 2;
  applyStyle(ctx, { family: fonts.sans, size: 22, weight: 800, color: palette.accent, tracking: 12 });
  ctx.textAlign = "center";
  ctx.fillText("EX LIBRIS", cx + 6, py + 112);
  ornamentRule(ctx, cx, py + 150, 220, palette.accent, 1.5);
  // An open book, drawn in two strokes.
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, py + 300); ctx.quadraticCurveTo(cx - 60, py + 270, cx - 120, py + 282); ctx.lineTo(cx - 120, py + 200); ctx.quadraticCurveTo(cx - 60, py + 188, cx, py + 218);
  ctx.quadraticCurveTo(cx + 60, py + 188, cx + 120, py + 200); ctx.lineTo(cx + 120, py + 282); ctx.quadraticCurveTo(cx + 60, py + 270, cx, py + 300);
  ctx.lineTo(cx, py + 218);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 20, py + 228 + i * 14);
      ctx.quadraticCurveTo(cx + side * 60, py + 212 + i * 14, cx + side * 100, py + 218 + i * 14);
      ctx.stroke();
    }
  }
  ctx.font = fontOf({ family: fonts.serif, size: 48, italic: true });
  ctx.letterSpacing = "0px";
  ctx.fillStyle = palette.ink;
  ctx.fillText(cv.name, cx, py + 392);
  ctx.font = fontOf({ family: fonts.hand, size: 36 });
  ctx.fillStyle = palette.inkSoft;
  ctx.fillText("if found, please say hello", cx, py + 452);
  applyStyle(ctx, { family: fonts.sans, size: 17, weight: 700, color: palette.inkSoft, tracking: 6 });
  ctx.textAlign = "center";
  ctx.fillText(`NO. 001 · ${toRoman(year)}`, cx + 3, py + plateH - 62);

  const back = endpaper(palette, grain, "left", 2);
  const label = { w: 330, h: 96 };
  const lx = COVER_W - back.turnIn - label.w - 70;
  const ly = COVER_H - back.turnIn - label.h - 70;
  paperCard(back.ctx, palette, noise, lx, ly, label.w, label.h);
  applyStyle(back.ctx, { family: fonts.sans, size: 15, weight: 800, color: palette.accent, tracking: 5 });
  back.ctx.textAlign = "center";
  back.ctx.fillText("BOUND IN THREE.JS", lx + label.w / 2 + 2, ly + 40);
  back.ctx.font = fontOf({ family: fonts.serif, size: 24, italic: true });
  back.ctx.letterSpacing = "0px";
  back.ctx.fillStyle = palette.ink;
  back.ctx.fillText(`${city(cv.location)}, ${year}`, lx + label.w / 2, ly + 72);

  const page = (canvas: HTMLCanvasElement): BookPage => ({ canvas, hotspots: [], width: COVER_W, height: COVER_H });
  return { frontEndpaper: page(front.canvas), backEndpaper: page(back.canvas) };
};
