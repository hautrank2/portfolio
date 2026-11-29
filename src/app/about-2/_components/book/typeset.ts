import type { BookHotspot, BookSide } from "./type";

/*
 * A small typesetter for the canvas pages: wrapped and justified text, blocks
 * that know their height, and a paginator that flows blocks onto pages the way
 * a book does — chapters start on a fresh page, a heading never ends a page.
 * Everything is measured in logical page pixels; the canvas may be scaled.
 */

export const PAGE_W = 1024;
export const PAGE_H = 1434;
export const MARGIN = { top: 136, bottom: 150, outer: 92, inner: 126 };
export const CONTENT_W = PAGE_W - MARGIN.outer - MARGIN.inner;
export const CONTENT_BOTTOM = PAGE_H - MARGIN.bottom;

export type DrawEnv = {
  ctx: CanvasRenderingContext2D;
  /** Left edge of the text column. */
  x: number;
  width: number;
  side: BookSide;
  hotspots: BookHotspot[];
};

export type Block = {
  height: number;
  /** Space above the block, dropped at the top of a page. */
  gap: number;
  keepWithNext?: boolean;
  breakBefore?: boolean;
  draw: (env: DrawEnv, y: number) => void;
};

export type TextStyle = {
  family: string;
  size: number;
  weight?: number;
  italic?: boolean;
  color: string;
  lineHeight?: number;
  /** Extra tracking in px, for small caps labels. */
  tracking?: number;
  uppercase?: boolean;
  align?: "left" | "center" | "right";
  justify?: boolean;
};

export const fontOf = (style: Pick<TextStyle, "family" | "size" | "weight" | "italic">) =>
  `${style.italic ? "italic " : ""}${style.weight ?? 400} ${style.size}px ${style.family}`;

export const applyStyle = (ctx: CanvasRenderingContext2D, style: TextStyle) => {
  ctx.font = fontOf(style);
  ctx.letterSpacing = `${style.tracking ?? 0}px`;
  ctx.fillStyle = style.color;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
};

const textOf = (text: string, style: TextStyle) => (style.uppercase ? text.toUpperCase() : text);

/** Greedy line breaking; `widthAt` lets a drop cap narrow the first lines. */
export const wrapWords = (ctx: CanvasRenderingContext2D, text: string, widthAt: (line: number) => number) => {
  const words = text.split(/\s+/).filter(Boolean);
  const space = ctx.measureText(" ").width;
  const lines: string[][] = [];
  let line: string[] = [];
  let width = 0;
  for (const word of words) {
    const wordWidth = ctx.measureText(word).width;
    if (line.length > 0 && width + space + wordWidth > widthAt(lines.length)) {
      lines.push(line);
      line = [word];
      width = wordWidth;
    } else {
      width = line.length > 0 ? width + space + wordWidth : wordWidth;
      line.push(word);
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
};

/** One line, justified when asked unless that would leave gaping word spaces. */
export const drawLine = (ctx: CanvasRenderingContext2D, words: string[], x: number, y: number, width: number, style: TextStyle, last: boolean) => {
  const text = words.join(" ");
  const natural = ctx.measureText(text).width;
  if (style.justify && !last && words.length > 1) {
    const space = ctx.measureText(" ").width;
    const widths = words.map((word) => ctx.measureText(word).width);
    const gap = (width - widths.reduce((sum, value) => sum + value, 0)) / (words.length - 1);
    if (gap < space * 2.4) {
      let cursor = x;
      words.forEach((word, index) => { ctx.fillText(word, cursor, y); cursor += (widths[index] ?? 0) + gap; });
      return natural;
    }
  }
  const start = style.align === "center" ? x + (width - natural) / 2 : style.align === "right" ? x + width - natural : x;
  ctx.fillText(text, start, y);
  return natural;
};

/** Ascent used to place the first baseline; close enough for Garamond and Nunito. */
const ascent = (style: TextStyle) => style.size * 0.86;

type TextOptions = {
  gap?: number;
  indent?: number;
  width?: number;
  keepWithNext?: boolean;
  breakBefore?: boolean;
  /** A coloured initial that spans this many lines. */
  dropCap?: { family: string; color: string; lines: number };
  /** Makes the whole paragraph a link. */
  link?: Omit<BookHotspot, "x" | "y" | "w" | "h">;
};

export const textBlock = (ctx: CanvasRenderingContext2D, raw: string, style: TextStyle, options: TextOptions = {}): Block => {
  const text = textOf(raw.trim(), style);
  const lineHeight = style.lineHeight ?? style.size * 1.4;
  const indent = options.indent ?? 0;
  const width = (options.width ?? CONTENT_W) - indent;
  const cap = options.dropCap && text.length > 1 ? options.dropCap : null;
  let capWidth = 0;
  let capSize = 0;
  if (cap) {
    capSize = (lineHeight * (cap.lines - 1) + style.size * 0.66) / 0.68;
    ctx.font = fontOf({ family: cap.family, size: capSize, weight: 500 });
    ctx.letterSpacing = "0px";
    capWidth = ctx.measureText(text.charAt(0)).width + 14;
  }
  applyStyle(ctx, style);
  const body = cap ? text.slice(1) : text;
  const lines = wrapWords(ctx, body, (line) => (cap && line < cap.lines ? width - capWidth : width));
  const height = Math.max(lines.length, cap ? cap.lines : 0) * lineHeight - (lineHeight - style.size) * 0.6;
  return {
    height,
    gap: options.gap ?? 0,
    keepWithNext: options.keepWithNext,
    breakBefore: options.breakBefore,
    draw: ({ ctx: page, x, hotspots }, y) => {
      const left = x + indent;
      if (cap) {
        page.font = fontOf({ family: cap.family, size: capSize, weight: 500 });
        page.letterSpacing = "0px";
        page.fillStyle = cap.color;
        page.textBaseline = "alphabetic";
        page.textAlign = "left";
        page.fillText(text.charAt(0), left - 4, y + ascent(style) + lineHeight * (cap.lines - 1));
      }
      applyStyle(page, style);
      let widest = 0;
      lines.forEach((words, index) => {
        const shift = cap && index < cap.lines ? capWidth : 0;
        const drawn = drawLine(page, words, left + shift, y + ascent(style) + index * lineHeight, width - shift, style, index === lines.length - 1);
        widest = Math.max(widest, drawn + shift);
      });
      if (options.link) {
        // Links are underlined like print, one rule per line.
        page.fillStyle = style.color;
        lines.forEach((words, index) => {
          const lineWidth = page.measureText(words.join(" ")).width;
          page.fillRect(left, y + ascent(style) + index * lineHeight + 6, lineWidth, 1.6);
        });
        hotspots.push({ ...options.link, x: left - 6, y: y - 6, w: widest + 12, h: height + 16 });
      }
    },
  };
};

/** A fixed-height block drawn by hand. */
export const customBlock = (height: number, draw: Block["draw"], options: Pick<Block, "gap" | "keepWithNext" | "breakBefore"> = { gap: 0 }): Block => ({
  height,
  gap: options.gap,
  keepWithNext: options.keepWithNext,
  breakBefore: options.breakBefore,
  draw,
});

/** Several blocks that must stay on one page together (a heading group). */
export const stackBlocks = (blocks: Block[], options: Pick<Block, "gap" | "keepWithNext" | "breakBefore">): Block => {
  const offsets: number[] = [];
  let height = 0;
  blocks.forEach((block, index) => {
    if (index > 0) height += block.gap;
    offsets.push(height);
    height += block.height;
  });
  return {
    height,
    gap: options.gap,
    keepWithNext: options.keepWithNext,
    breakBefore: options.breakBefore,
    draw: (env, y) => blocks.forEach((block, index) => block.draw(env, y + (offsets[index] ?? 0))),
  };
};

export type FlowChapter<Id extends string> = {
  id: Id;
  /** Running head on continuation pages. */
  label: string;
  blocks: Block[];
};

export type FlowPage<Id extends string> = {
  chapter: Id;
  label: string;
  opener: boolean;
  items: { block: Block; y: number }[];
};

/**
 * Flows each chapter onto pages. A chapter always starts a new page; a block
 * that does not fit moves to the next one, and a `keepWithNext` block moves
 * with it rather than being stranded at the foot of a page.
 */
export const paginate = <Id extends string>(chapters: FlowChapter<Id>[]) => {
  const pages: FlowPage<Id>[] = [];
  for (const chapter of chapters) {
    let page: FlowPage<Id> = { chapter: chapter.id, label: chapter.label, opener: true, items: [] };
    pages.push(page);
    let y = MARGIN.top;
    const fresh = () => {
      page = { chapter: chapter.id, label: chapter.label, opener: false, items: [] };
      pages.push(page);
      y = MARGIN.top;
    };
    chapter.blocks.forEach((block, index) => {
      if (block.breakBefore && page.items.length > 0) fresh();
      const top = page.items.length > 0 ? y + block.gap : y;
      let needed = block.height;
      const next = chapter.blocks[index + 1];
      if (block.keepWithNext && next) needed += next.gap + Math.min(next.height, 160);
      if (top + needed > CONTENT_BOTTOM && page.items.length > 0) {
        fresh();
        page.items.push({ block, y });
        y += block.height;
        return;
      }
      page.items.push({ block, y: top });
      y = top + block.height;
    });
  }
  return pages;
};
