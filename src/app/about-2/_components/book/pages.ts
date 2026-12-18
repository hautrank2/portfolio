import type { CvModel } from "~/types";
import { isInternalUrl } from "~/utils/cv";

import { bookChapterSpecs, toRoman } from "./chapters";
import { ornamentRule } from "./cover";
import { makeCanvas } from "./textures";
import {
  applyStyle,
  type Block,
  CONTENT_BOTTOM,
  CONTENT_W,
  customBlock,
  type DrawEnv,
  type FlowChapter,
  fontOf,
  MARGIN,
  PAGE_H,
  PAGE_W,
  paginate,
  stackBlocks,
  textBlock,
  type TextStyle,
  wrapWords,
} from "./typeset";
import type { BookChapterId, BookChapterStart, BookFonts, BookHotspot, BookPage, BookPalette, BookSide, BookStat } from "./type";

/*
 * The text pages, typeset from the same cv.json as `/about`. Each chapter is a
 * list of blocks; the paginator decides where pages break, then every page is
 * painted on its own canvas with paper, gutter shading, running head and folio.
 */

export type PageAssets = {
  fonts: BookFonts;
  palette: BookPalette;
  noise: HTMLCanvasElement;
  /** Icons by key — `tech:React`, `ui:mail` — already rasterised from SVG. */
  icons: Map<string, HTMLImageElement>;
  avatar: HTMLImageElement | null;
};

type Kit = PageAssets & { ctx: CanvasRenderingContext2D; styles: ReturnType<typeof stylesFor> };

const stylesFor = (fonts: BookFonts, palette: BookPalette) => ({
  body: { family: fonts.serif, size: 31, color: palette.ink, lineHeight: 44, justify: true } satisfies TextStyle,
  lead: { family: fonts.serif, size: 41, color: palette.ink, lineHeight: 54 } satisfies TextStyle,
  label: { family: fonts.sans, size: 19, weight: 800, color: palette.accent, tracking: 5, uppercase: true } satisfies TextStyle,
  meta: { family: fonts.sans, size: 21, weight: 700, color: palette.inkSoft, tracking: 2.5, uppercase: true } satisfies TextStyle,
  title: { family: fonts.serif, size: 50, weight: 600, color: palette.ink, lineHeight: 58 } satisfies TextStyle,
  subtitle: { family: fonts.serif, size: 33, italic: true, color: palette.accent, lineHeight: 42 } satisfies TextStyle,
  small: { family: fonts.sans, size: 23, weight: 600, color: palette.ink, lineHeight: 32 } satisfies TextStyle,
});

const trimmed = (items: string[]) => items.map((item) => item.trim()).filter(Boolean);
const iconOf = (kit: Kit, key: string) => kit.icons.get(key) ?? null;

const linkIcon = (label: string) => {
  const key = label.trim().toLowerCase();
  return key === "github" ? "ui:github" : key === "linkedin" ? "ui:linkedin" : "ui:globe";
};

const hrefLabel = (href: string) => (isInternalUrl(href) ? `Open ${href}` : href.startsWith("mailto:") ? "Write an email" : href.startsWith("tel:") ? "Call" : `Open ${href.replace(/^https?:\/\//, "").replace(/\/$/, "")} ↗`);

// ---------------------------------------------------------------------------
// Blocks

/** "CHAPTER II" + title + ornament; the first thing on an opening page. */
const opener = (kit: Kit, numeral: string, title: string, kicker?: string): Block =>
  customBlock(kicker ? 280 : 250, ({ ctx, x, width }, y) => {
    applyStyle(ctx, kit.styles.label);
    ctx.fillText(numeral ? `CHAPTER ${numeral}` : kicker ?? "", x, y + 20);
    ctx.font = fontOf({ family: kit.fonts.serif, size: 92, weight: 500 });
    ctx.letterSpacing = "-1px";
    ctx.fillStyle = kit.palette.ink;
    ctx.fillText(title, x - 4, y + 128);
    if (kicker && numeral) {
      ctx.font = fontOf({ family: kit.fonts.serif, size: 32, italic: true });
      ctx.letterSpacing = "0px";
      ctx.fillStyle = kit.palette.inkSoft;
      ctx.fillText(kicker, x, y + 184);
    }
    const ruleY = y + (kicker ? 232 : 182);
    ctx.fillStyle = kit.palette.accent;
    ctx.fillRect(x, ruleY, 70, 4);
    ctx.fillStyle = kit.palette.inkSoft;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x + 86, ruleY + 1.5, width - 86, 1);
    ctx.globalAlpha = 1;
  });

/** A large, faint line icon in the page's lower outer corner. */
const watermark = (kit: Kit, key: string): Block =>
  customBlock(0, ({ ctx, side }) => {
    const image = iconOf(kit, key);
    if (!image) return;
    const size = 300;
    ctx.save();
    ctx.globalAlpha = 0.07;
    const x = side === "right" ? PAGE_W - MARGIN.outer - size + 30 : MARGIN.outer - 30;
    ctx.translate(x + size / 2, CONTENT_BOTTOM - size / 2 + 10);
    ctx.rotate(side === "right" ? -0.18 : 0.18);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  });

const divider = (kit: Kit, gap = 46): Block =>
  customBlock(30, ({ ctx, x, width }, y) => {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ornamentRule(ctx, x + width / 2, y + 15, 180, kit.palette.inkSoft, 1.4);
    ctx.restore();
  }, { gap });

/** A hanging bullet: small accent diamond, text indented beside it. */
const bullet = (kit: Kit, text: string, gap = 20): Block => {
  const body = textBlock(kit.ctx, text, { ...kit.styles.body, size: 29, lineHeight: 41 }, { indent: 40 });
  return customBlock(body.height, (env, y) => {
    const { ctx, x } = env;
    ctx.fillStyle = kit.palette.accent;
    ctx.beginPath();
    const cy = y + 16;
    ctx.moveTo(x + 9, cy - 8); ctx.lineTo(x + 17, cy); ctx.lineTo(x + 9, cy + 8); ctx.lineTo(x + 1, cy);
    ctx.closePath();
    ctx.fill();
    body.draw(env, y);
  }, { gap });
};

/** `Label ······ value` rows, like a colophon or an index. */
const leaderRow = (kit: Kit, label: string, value: string, gap = 18): Block => {
  const valueStyle: TextStyle = { family: kit.fonts.serif, size: 31, color: kit.palette.ink };
  return customBlock(40, ({ ctx, x, width }, y) => {
    applyStyle(ctx, kit.styles.meta);
    ctx.fillText(label.toUpperCase(), x, y + 30);
    const labelWidth = ctx.measureText(label.toUpperCase()).width;
    applyStyle(ctx, valueStyle);
    const valueWidth = ctx.measureText(value).width;
    ctx.fillText(value, x + width - valueWidth, y + 30);
    ctx.fillStyle = kit.palette.inkSoft;
    for (let dot = x + labelWidth + 18; dot < x + width - valueWidth - 14; dot += 12) ctx.fillRect(dot, y + 27, 2.4, 2.4);
  }, { gap });
};

/** Icon + small label + value, optionally a link. Used on the portrait and contact pages. */
const contactRow = (kit: Kit, icon: string, label: string, value: string, href?: string, gap = 14): Block =>
  customBlock(64, ({ ctx, x, width, hotspots }, y) => {
    const image = iconOf(kit, icon);
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = kit.palette.accent;
    ctx.beginPath(); ctx.arc(x + 28, y + 32, 28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (image) ctx.drawImage(image, x + 14, y + 18, 28, 28);
    applyStyle(ctx, { ...kit.styles.label, size: 16, tracking: 4, color: kit.palette.inkSoft });
    ctx.fillText(label.toUpperCase(), x + 76, y + 22);
    applyStyle(ctx, { family: kit.fonts.serif, size: 31, color: href ? kit.palette.accent : kit.palette.ink });
    let text = value;
    while (ctx.measureText(text).width > width - 90 && text.length > 4) text = `${text.slice(0, -2)}…`;
    ctx.fillText(text, x + 76, y + 58);
    if (href) {
      const textWidth = ctx.measureText(text).width;
      ctx.fillRect(x + 76, y + 64, textWidth, 1.6);
      hotspots.push({ x: x - 4, y: y - 4, w: textWidth + 90, h: 76, href, label: hrefLabel(href) });
    }
  }, { gap });

/** Icon chips in two columns; a name too long for a column takes the whole row. */
const chipGrid = (kit: Kit, items: string[], gap = 18): Block => {
  const columns = 2;
  const columnGap = 18;
  const chipH = 70;
  const columnWidth = (CONTENT_W - columnGap) / columns;
  const style: TextStyle = { family: kit.fonts.sans, size: 25, weight: 700, color: kit.palette.ink };
  applyStyle(kit.ctx, style);
  type Cell = { item: string; col: number; row: number; span: number; lines: string[][] };
  const cells: Cell[] = [];
  let row = 0;
  let col = 0;
  let rowHeight = chipH;
  const heights: number[] = [];
  for (const item of items) {
    const wide = kit.ctx.measureText(item).width > columnWidth - 92;
    if (wide && col > 0) { heights.push(rowHeight); row += 1; col = 0; rowHeight = chipH; }
    const lines = wide ? wrapWords(kit.ctx, item, () => CONTENT_W - 100) : [[item]];
    cells.push({ item, col, row, span: wide ? columns : 1, lines });
    rowHeight = Math.max(rowHeight, chipH + (lines.length - 1) * 32);
    col += wide ? columns : 1;
    if (col >= columns) { heights.push(rowHeight); row += 1; col = 0; rowHeight = chipH; }
  }
  if (col > 0) heights.push(rowHeight);
  const offsets = heights.map((_, index) => heights.slice(0, index).reduce((sum, h) => sum + h + 14, 0));
  const height = heights.reduce((sum, h) => sum + h, 0) + Math.max(0, heights.length - 1) * 14;
  return customBlock(height, ({ ctx, x }, y) => {
    for (const cell of cells) {
      const cx = x + cell.col * (columnWidth + columnGap);
      const cy = y + (offsets[cell.row] ?? 0);
      const w = cell.span > 1 ? CONTENT_W : columnWidth;
      const h = heights[cell.row] ?? chipH;
      ctx.strokeStyle = kit.palette.inkSoft;
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(cx, cy, w, h, 14); ctx.stroke();
      ctx.globalAlpha = 1;
      const icon = iconOf(kit, `tech:${cell.item}`);
      if (icon) ctx.drawImage(icon, cx + 18, cy + h / 2 - 19, 38, 38);
      applyStyle(ctx, style);
      cell.lines.forEach((words, index) => ctx.fillText(words.join(" "), cx + 74, cy + h / 2 + 9 - ((cell.lines.length - 1) * 32) / 2 + index * 32));
    }
  }, { gap });
};

/** Small inline chips for a project's stack. */
const stackLine = (kit: Kit, items: string[], gap = 18): Block => {
  const style: TextStyle = { family: kit.fonts.sans, size: 21, weight: 700, color: kit.palette.ink };
  applyStyle(kit.ctx, style);
  const placed: { item: string; x: number; row: number; w: number }[] = [];
  let x = 0;
  let row = 0;
  for (const item of items) {
    const w = kit.ctx.measureText(item).width + 70;
    if (x > 0 && x + w > CONTENT_W) { row += 1; x = 0; }
    placed.push({ item, x, row, w });
    x += w + 10;
  }
  const height = (row + 1) * 50 - 6;
  return customBlock(height, ({ ctx, x: left }, y) => {
    for (const chip of placed) {
      const cx = left + chip.x;
      const cy = y + chip.row * 50;
      ctx.fillStyle = kit.palette.accent;
      ctx.globalAlpha = 0.09;
      ctx.beginPath(); ctx.roundRect(cx, cy, chip.w, 44, 22); ctx.fill();
      ctx.globalAlpha = 1;
      const icon = iconOf(kit, `tech:${chip.item}`);
      if (icon) ctx.drawImage(icon, cx + 14, cy + 9, 26, 26);
      applyStyle(ctx, style);
      ctx.fillText(chip.item, cx + 50, cy + 30);
    }
  }, { gap });
};

/** Headline figures, set like a printed table between two rules. */
const statRow = (kit: Kit, stats: BookStat[], gap = 44): Block =>
  customBlock(176, ({ ctx, x, width }, y) => {
    ctx.fillStyle = kit.palette.ink;
    ctx.fillRect(x, y, width, 2);
    ctx.fillRect(x, y + 174, width, 1);
    const cell = width / Math.max(1, stats.length);
    stats.forEach((stat, index) => {
      const cx = x + cell * index + cell / 2;
      if (index > 0) { ctx.globalAlpha = 0.3; ctx.fillRect(x + cell * index, y + 28, 1, 118); ctx.globalAlpha = 1; }
      ctx.font = fontOf({ family: kit.fonts.serif, size: 82, weight: 500 });
      ctx.letterSpacing = "-1px";
      ctx.fillStyle = kit.palette.accent;
      ctx.textAlign = "center";
      ctx.fillText(stat.value, cx, y + 104);
      applyStyle(ctx, { ...kit.styles.meta, size: 17, tracking: 3 });
      ctx.textAlign = "center";
      ctx.fillText(stat.label.toUpperCase(), cx, y + 144);
      ctx.fillStyle = kit.palette.ink;
    });
    ctx.textAlign = "left";
  }, { gap });

/** The photo as a taped-in print, with a handwritten caption. */
const portrait = (kit: Kit, caption: string, gap = 30): Block =>
  customBlock(500, ({ ctx, x, width, side }, y) => {
    const photo = 316;
    const frameW = photo + 44;
    const frameH = photo + 120;
    const cx = x + width / 2 + (side === "left" ? -30 : 30);
    const cy = y + frameH / 2 + 24;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(side === "left" ? -0.045 : 0.04);
    ctx.shadowColor = "rgba(40, 25, 10, 0.35)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = "rgb(252, 250, 244)";
    ctx.fillRect(-frameW / 2, -frameH / 2, frameW, frameH);
    ctx.shadowColor = "transparent";
    if (kit.avatar) {
      const { naturalWidth: w, naturalHeight: h } = kit.avatar;
      const crop = Math.min(w, h);
      ctx.drawImage(kit.avatar, (w - crop) / 2, (h - crop) / 2, crop, crop, -photo / 2, -frameH / 2 + 22, photo, photo);
      // Slight warmth, like an old print.
      ctx.fillStyle = "rgba(255, 200, 120, 0.07)";
      ctx.fillRect(-photo / 2, -frameH / 2 + 22, photo, photo);
    } else {
      ctx.fillStyle = kit.palette.accent;
      ctx.fillRect(-photo / 2, -frameH / 2 + 22, photo, photo);
    }
    ctx.font = fontOf({ family: kit.fonts.hand, size: 46 });
    ctx.letterSpacing = "0px";
    ctx.fillStyle = "rgb(55, 60, 80)";
    ctx.textAlign = "center";
    ctx.fillText(caption, 0, frameH / 2 - 34);
    // Two strips of tape over the top corners.
    for (const sideSign of [-1, 1]) {
      ctx.save();
      ctx.translate(sideSign * (frameW / 2 - 26), -frameH / 2 + 4);
      ctx.rotate(sideSign * 0.7);
      ctx.fillStyle = "rgba(236, 226, 196, 0.78)";
      ctx.fillRect(-58, -18, 116, 36);
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fillRect(-58, -18, 116, 6);
      ctx.restore();
    }
    ctx.restore();
  }, { gap });

/** Writes the name like a signature at the foot of the contact page. */
const signature = (kit: Kit, name: string, gap = 50): Block =>
  customBlock(120, ({ ctx, x, width }, y) => {
    ctx.font = fontOf({ family: kit.fonts.hand, size: 78 });
    ctx.letterSpacing = "0px";
    ctx.fillStyle = kit.palette.accent;
    ctx.textAlign = "right";
    ctx.save();
    ctx.translate(x + width, y + 80);
    ctx.rotate(-0.06);
    ctx.fillText(name, 0, 0);
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = kit.palette.inkSoft;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x + width - 360, y + 104, 360, 1.2);
    ctx.globalAlpha = 1;
  }, { gap });

/** Clickable "View demo →" style links in a row. */
const linkRow = (kit: Kit, links: { text: string; href: string }[], gap = 16): Block =>
  customBlock(40, ({ ctx, x, hotspots }, y) => {
    let cursor = x;
    applyStyle(ctx, { family: kit.fonts.sans, size: 22, weight: 800, color: kit.palette.accent, tracking: 1.5 });
    for (const link of links) {
      const width = ctx.measureText(link.text).width;
      ctx.fillText(link.text, cursor, y + 28);
      ctx.fillRect(cursor, y + 35, width, 2);
      hotspots.push({ x: cursor - 8, y: y - 6, w: width + 16, h: 52, href: link.href, label: hrefLabel(link.href) });
      cursor += width + 44;
    }
  }, { gap });

// ---------------------------------------------------------------------------
// Chapters

const buildChapters = (cv: CvModel, stats: BookStat[], kit: Kit) => {
  const { styles } = kit;
  const specs = bookChapterSpecs(cv).filter((spec) => spec.id !== "cover" && spec.id !== "contents");
  const chapters: FlowChapter<BookChapterId>[] = [];
  const numeral = (id: BookChapterId) => specs.find((spec) => spec.id === id)?.numeral ?? "";
  const links = cv.links.filter((link) => link.url.trim());

  for (const spec of specs) {
    const blocks: Block[] = [];
    if (spec.id === "about") {
      const [lead, ...rest] = trimmed(cv.objective);
      blocks.push(opener(kit, numeral("about"), "About", cv.title));
      blocks.push(portrait(kit, cv.name));
      if (cv.location.trim()) blocks.push(contactRow(kit, "ui:map", "Based in", cv.location, undefined, 28));
      if (cv.email.trim()) blocks.push(contactRow(kit, "ui:mail", "Email", cv.email, `mailto:${cv.email.trim()}`));
      for (const link of links.slice(0, 2)) blocks.push(contactRow(kit, linkIcon(link.label), link.label, link.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), link.url.trim()));
      if (lead) blocks.push(textBlock(kit.ctx, lead, styles.lead, { breakBefore: true, dropCap: { family: kit.fonts.serif, color: kit.palette.accent, lines: 3 } }));
      if (stats.length > 0) blocks.push(statRow(kit, stats));
      rest.forEach((paragraph, index) => blocks.push(textBlock(kit.ctx, paragraph, styles.body, { gap: index === 0 ? 48 : 26 })));
    }
    if (spec.id === "education") {
      blocks.push(opener(kit, numeral("education"), "Education"));
      cv.education.forEach((edu, index) => {
        if (index > 0) blocks.push(divider(kit));
        blocks.push(stackBlocks([
          textBlock(kit.ctx, edu.period, styles.label),
          textBlock(kit.ctx, edu.school, styles.title, { gap: 18 }),
        ], { gap: index === 0 ? 10 : 30, keepWithNext: true }));
        if (edu.major.trim()) blocks.push(leaderRow(kit, "Major", edu.major, 34));
        if (edu.specialty.trim()) blocks.push(leaderRow(kit, "Specialty", edu.specialty));
        if (edu.gpa.trim()) blocks.push(leaderRow(kit, "GPA", edu.gpa));
      });
      blocks.push(watermark(kit, "ui:cap"));
    }
    if (spec.id === "certifications") {
      blocks.push(opener(kit, numeral("certifications"), "Certifications"));
      cv.certifications.forEach((cert, index) => {
        if (index > 0) blocks.push(divider(kit, 40));
        const meta = [cert.issuer, cert.date].map((part) => part.trim()).filter(Boolean).join(" · ");
        const certLinks = [
          ...(cert.demoUrl.trim() ? [{ text: "VIEW DEMO →", href: cert.demoUrl.trim() }] : []),
          ...(cert.url.trim() ? [{ text: "CREDENTIAL ↗", href: cert.url.trim() }] : []),
        ];
        blocks.push(stackBlocks([
          ...(meta ? [textBlock(kit.ctx, meta, styles.label)] : []),
          textBlock(kit.ctx, cert.name, { ...styles.title, size: 42, lineHeight: 50 }, { gap: 14 }),
          ...(certLinks.length > 0 ? [linkRow(kit, certLinks, 22)] : []),
        ], { gap: index === 0 ? 10 : 36 }));
      });
      blocks.push(watermark(kit, "ui:award"));
    }
    if (spec.id === "skills") {
      blocks.push(opener(kit, numeral("skills"), "Skills"));
      cv.skills.forEach((group, index) => {
        const items = trimmed(group.items);
        if (items.length === 0) return;
        blocks.push(textBlock(kit.ctx, `${group.label}  ·  ${String(items.length).padStart(2, "0")}`, styles.label, { gap: index === 0 ? 10 : 42, keepWithNext: true }));
        blocks.push(chipGrid(kit, items));
      });
    }
    if (spec.id === "experience") {
      blocks.push(opener(kit, numeral("experience"), "Experience"));
      cv.experiences.forEach((exp, index) => {
        if (index > 0) blocks.push(divider(kit));
        blocks.push(stackBlocks([
          textBlock(kit.ctx, exp.period, styles.label),
          textBlock(kit.ctx, exp.company, styles.title, { gap: 16 }),
          textBlock(kit.ctx, exp.role, styles.subtitle, { gap: 12 }),
          ...(exp.note.trim() ? [textBlock(kit.ctx, exp.note, { ...styles.meta, size: 19 }, { gap: 16 })] : []),
        ], { gap: index === 0 ? 10 : 30, keepWithNext: true }));
        trimmed(exp.highlights).forEach((item, itemIndex) => blocks.push(bullet(kit, item, itemIndex === 0 ? 40 : 20)));
      });
      blocks.push(watermark(kit, "ui:briefcase"));
    }
    if (spec.id === "projects") {
      blocks.push(opener(kit, numeral("projects"), "Projects"));
      cv.projects.forEach((project, index) => {
        if (index > 0) blocks.push(divider(kit, 40));
        const meta = [`No. ${String(index + 1).padStart(2, "0")}`, project.kind, project.period].map((part) => part.trim()).filter(Boolean).join("  ·  ");
        const stack = trimmed(project.stack);
        blocks.push(stackBlocks([
          textBlock(kit.ctx, meta, styles.label),
          textBlock(kit.ctx, project.name, { ...styles.title, size: 46, lineHeight: 54 }, { gap: 14 }),
          ...(project.role.trim() ? [textBlock(kit.ctx, project.role, styles.subtitle, { gap: 10 })] : []),
          ...(stack.length > 0 ? [stackLine(kit, stack, 22)] : []),
        ], { gap: index === 0 ? 10 : 36, keepWithNext: true }));
        trimmed(project.highlights).forEach((item, itemIndex) => blocks.push(bullet(kit, item, itemIndex === 0 ? 30 : 16)));
      });
    }
    if (spec.id === "contact") {
      blocks.push(opener(kit, numeral("contact"), "Contact"));
      blocks.push(textBlock(kit.ctx, "Have something useful to build?", { ...styles.lead, size: 50, lineHeight: 60 }, { gap: 6 }));
      blocks.push(textBlock(kit.ctx, "Let’s talk about it.", { ...styles.lead, size: 50, lineHeight: 60, italic: true, color: kit.palette.accent }, { gap: 4 }));
      if (cv.email.trim()) blocks.push(contactRow(kit, "ui:mail", "Email", cv.email, `mailto:${cv.email.trim()}`, 50));
      if (cv.phone.trim()) blocks.push(contactRow(kit, "ui:phone", "Phone", cv.phone, `tel:${cv.phone.replace(/[^+\d]/g, "")}`));
      for (const link of links) blocks.push(contactRow(kit, linkIcon(link.label), link.label, link.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), link.url.trim()));
      blocks.push(contactRow(kit, "ui:file", "Printable CV", "The A4 paper version", "/cv"));
      blocks.push(signature(kit, cv.name));
    }
    if (blocks.length > 0) chapters.push({ id: spec.id, label: spec.label, blocks });
  }
  return chapters;
};

// ---------------------------------------------------------------------------
// Painting

/** Paper, fibre and the shadow that pools in the gutter. */
const paintPaper = (ctx: CanvasRenderingContext2D, side: BookSide, assets: PageAssets) => {
  ctx.fillStyle = assets.palette.paper;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const pattern = ctx.createPattern(assets.noise, "repeat");
  if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, PAGE_W, PAGE_H); }
  const innerX = side === "right" ? 0 : PAGE_W;
  const gutter = ctx.createLinearGradient(innerX, 0, side === "right" ? 150 : PAGE_W - 150, 0);
  gutter.addColorStop(0, "rgba(70, 50, 25, 0.28)");
  gutter.addColorStop(0.25, "rgba(70, 50, 25, 0.1)");
  gutter.addColorStop(1, "rgba(70, 50, 25, 0)");
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const outer = ctx.createLinearGradient(side === "right" ? PAGE_W : 0, 0, side === "right" ? PAGE_W - 40 : 40, 0);
  outer.addColorStop(0, "rgba(90, 70, 40, 0.12)");
  outer.addColorStop(1, "rgba(90, 70, 40, 0)");
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
};

const columnX = (side: BookSide) => (side === "right" ? MARGIN.inner : MARGIN.outer);

const runningHead = (ctx: CanvasRenderingContext2D, side: BookSide, text: string, styles: Kit["styles"], palette: BookPalette) => {
  applyStyle(ctx, { ...styles.meta, size: 17, tracking: 5 });
  const x = columnX(side);
  const label = text.toUpperCase();
  const width = ctx.measureText(label).width;
  ctx.fillText(label, side === "right" ? x + CONTENT_W - width : x, 84);
  ctx.fillStyle = palette.inkSoft;
  ctx.globalAlpha = 0.3;
  ctx.fillRect(x, 102, CONTENT_W, 1);
  ctx.globalAlpha = 1;
};

const folio = (ctx: CanvasRenderingContext2D, side: BookSide, number: number, fonts: BookFonts, palette: BookPalette) => {
  ctx.font = fontOf({ family: fonts.serif, size: 27, italic: true });
  ctx.letterSpacing = "0px";
  ctx.fillStyle = palette.inkSoft;
  ctx.textAlign = "center";
  ctx.fillText(String(number), columnX(side) + CONTENT_W / 2, PAGE_H - 76);
  ctx.textAlign = "left";
};

type PagePlan = { side: BookSide; number: number; draw: (env: DrawEnv) => void; head?: string };

/** Pages are drawn at `scale` of their logical size; hotspots stay logical. */
const renderPage = (plan: PagePlan, assets: PageAssets, styles: Kit["styles"], scale: number): BookPage => {
  const { canvas, ctx } = makeCanvas(Math.round(PAGE_W * scale), Math.round(PAGE_H * scale));
  ctx.scale(scale, scale);
  paintPaper(ctx, plan.side, assets);
  if (plan.head) runningHead(ctx, plan.side, plan.head, styles, assets.palette);
  const hotspots: BookHotspot[] = [];
  plan.draw({ ctx, x: columnX(plan.side), width: CONTENT_W, side: plan.side, hotspots });
  if (plan.number > 0) folio(ctx, plan.side, plan.number, assets.fonts, assets.palette);
  return { canvas, hotspots, width: PAGE_W, height: PAGE_H };
};

/** Page n (1-based) sits on the right when odd. Spread of page n: P1 → 1, P2/P3 → 2. */
const sideOf = (number: number): BookSide => (number % 2 ? "right" : "left");
export const spreadOf = (number: number) => Math.floor(number / 2) + 1;

export const buildPages = (cv: CvModel, stats: BookStat[], year: number, assets: PageAssets, scale: number) => {
  const measure = makeCanvas(8, 8);
  const styles = stylesFor(assets.fonts, assets.palette);
  const kit: Kit = { ...assets, ctx: measure.ctx, styles };
  const flow = paginate(buildChapters(cv, stats, kit));

  // Page 1 is the title page; the flowed pages follow; the colophon closes the
  // book on a left page, with a ruled "Notes" page as padding when needed.
  const contentCount = 1 + flow.length + 1;
  const padding = contentCount % 2 === 1 ? 1 : 0;
  const total = contentCount + padding;

  const starts = new Map<BookChapterId, number>();
  flow.forEach((page, index) => { if (page.opener && !starts.has(page.chapter)) starts.set(page.chapter, index + 2); });
  const specs = bookChapterSpecs(cv);
  const chapters: BookChapterStart[] = specs.map((spec) => {
    const page = spec.id === "cover" ? 0 : spec.id === "contents" ? 1 : starts.get(spec.id) ?? 1;
    return { id: spec.id, page, spread: page === 0 ? 0 : spreadOf(page), side: page === 0 ? "right" : sideOf(page) };
  });

  const plans: PagePlan[] = [];
  plans.push({ side: "right", number: 0, draw: (env) => drawTitlePage(env, cv, year, chapters, kit) });
  flow.forEach((page, index) => {
    const number = index + 2;
    plans.push({
      side: sideOf(number),
      number,
      head: page.opener ? undefined : page.label,
      draw: (env) => page.items.forEach(({ block, y }) => block.draw(env, y)),
    });
  });
  if (padding) plans.push({ side: sideOf(total - 1), number: total - 1, head: "Notes", draw: (env) => drawNotes(env, kit) });
  plans.push({ side: sideOf(total), number: 0, draw: (env) => drawColophon(env, kit) });

  return { pages: plans.map((plan) => renderPage(plan, assets, styles, scale)), chapters };
};

// ---------------------------------------------------------------------------
// Fixed pages

const drawTitlePage = ({ ctx, x, width, hotspots }: DrawEnv, cv: CvModel, year: number, chapters: BookChapterStart[], kit: Kit) => {
  const { palette, fonts, styles } = kit;
  const cx = x + width / 2;
  applyStyle(ctx, { ...styles.label, tracking: 8 });
  ctx.textAlign = "center";
  ctx.fillText("THE ABOUT PAGE, BOUND", cx + 4, 190);
  ctx.font = fontOf({ family: fonts.serif, size: 98, weight: 500 });
  ctx.letterSpacing = "-1px";
  ctx.fillStyle = palette.ink;
  const lines = wrapWords(ctx, cv.name, () => width);
  let y = 320;
  for (const words of lines) { ctx.fillText(words.join(" "), cx, y); y += 104; }
  ctx.font = fontOf({ family: fonts.serif, size: 44, italic: true });
  ctx.letterSpacing = "0px";
  ctx.fillStyle = palette.accent;
  ctx.fillText(cv.title, cx, y - 20);
  ornamentRule(ctx, cx, y + 40, 300, palette.ink, 1.6);

  // Contents, with dot leaders and live links to each chapter.
  let row = y + 150;
  applyStyle(ctx, { ...styles.label, color: palette.inkSoft });
  ctx.fillText("CONTENTS", x, row);
  row += 34;
  const specs = bookChapterSpecs(cv).filter((spec) => spec.numeral);
  for (const spec of specs) {
    const start = chapters.find((chapter) => chapter.id === spec.id);
    if (!start) continue;
    row += 62;
    ctx.font = fontOf({ family: fonts.serif, size: 25, weight: 600 });
    ctx.letterSpacing = "1px";
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "left";
    ctx.fillText(spec.numeral, x, row);
    ctx.font = fontOf({ family: fonts.serif, size: 36 });
    ctx.letterSpacing = "0px";
    ctx.fillStyle = palette.ink;
    ctx.fillText(spec.label, x + 74, row);
    const labelWidth = ctx.measureText(spec.label).width;
    ctx.font = fontOf({ family: fonts.serif, size: 32, italic: true });
    const number = String(start.page);
    const numberWidth = ctx.measureText(number).width;
    ctx.fillText(number, x + width - numberWidth, row);
    ctx.fillStyle = palette.inkSoft;
    for (let dot = x + 74 + labelWidth + 18; dot < x + width - numberWidth - 16; dot += 13) ctx.fillRect(dot, row - 4, 2.4, 2.4);
    hotspots.push({ x: x - 10, y: row - 44, w: width + 20, h: 60, spread: start.spread, side: start.side, label: `Turn to ${spec.label} — page ${start.page}` });
  }

  applyStyle(ctx, { ...styles.meta, size: 18, tracking: 6 });
  ctx.textAlign = "center";
  ctx.fillText([cv.location.split(",")[0]?.trim(), toRoman(year)].filter(Boolean).join("  ·  ").toUpperCase(), cx + 3, PAGE_H - 96);
  ctx.textAlign = "left";
};

const drawNotes = ({ ctx, x, width }: DrawEnv, kit: Kit) => {
  ctx.fillStyle = kit.palette.accent;
  ctx.globalAlpha = 0.28;
  for (let y = MARGIN.top + 60; y < CONTENT_BOTTOM; y += 58) ctx.fillRect(x, y, width, 1.2);
  ctx.globalAlpha = 1;
  ctx.font = fontOf({ family: kit.fonts.hand, size: 44 });
  ctx.fillStyle = kit.palette.inkSoft;
  ctx.fillText("room for your next project…", x + 10, MARGIN.top + 108);
};

const drawColophon = ({ ctx, x, width, hotspots }: DrawEnv, kit: Kit) => {
  const { palette, fonts, styles } = kit;
  const cx = x + width / 2;
  const top = PAGE_H * 0.34;
  applyStyle(ctx, { ...styles.label, tracking: 8 });
  ctx.textAlign = "center";
  ctx.fillText("COLOPHON", cx + 4, top);
  const body = textBlock(ctx, "Set in EB Garamond, Nunito and Caveat. Every page is drawn onto a canvas when the book loads and bound in Three.js — the words come from the same cv.json as the web edition, so the two never disagree.", { family: fonts.serif, size: 30, italic: true, color: palette.ink, lineHeight: 44, align: "center" }, { width: width - 80 });
  body.draw({ ctx, x: x + 40, width: width - 80, side: "left", hotspots }, top + 50);
  const linksY = top + 60 + body.height + 60;
  const links = [{ text: "READ THE WEB EDITION →", href: "/about" }, { text: "PRINTABLE CV →", href: "/cv" }];
  applyStyle(ctx, { family: fonts.sans, size: 21, weight: 800, color: palette.accent, tracking: 2 });
  links.forEach((link, index) => {
    const w = ctx.measureText(link.text).width;
    const lx = cx - w / 2;
    const ly = linksY + index * 64;
    ctx.fillText(link.text, lx, ly);
    ctx.fillRect(lx, ly + 8, w, 2);
    hotspots.push({ x: lx - 10, y: ly - 34, w: w + 20, h: 54, href: link.href, label: hrefLabel(link.href) });
  });
  ornamentRule(ctx, cx, linksY + 180, 200, palette.inkSoft, 1.4);
  ctx.font = fontOf({ family: fonts.serif, size: 40, italic: true });
  ctx.letterSpacing = "0px";
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "center";
  ctx.fillText("Fin.", cx, linksY + 260);
  ctx.textAlign = "left";
};
