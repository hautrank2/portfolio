/**
 * Book proportions in world units. A page is one unit wide; everything else is
 * relative to that, close to a cloth-bound A5 hardback.
 */
export const BOOK = {
  /** Page width and height. */
  width: 1,
  height: 1.4,
  /** How far the boards stand proud of the pages. */
  overhang: 0.03,
  /** Board thickness. */
  board: 0.022,
  /** Spacing between modelled leaves. */
  sheet: 0.0032,
  /** The unmodelled pages, split between the two sides as you read. */
  block: 0.085,
} as const;

export const BOARD_W = BOOK.width + BOOK.overhang;
export const BOARD_H = BOOK.height + BOOK.overhang * 2;

/** Board-sized canvases (cover, endpapers) keep the board's aspect. */
export const COVER_W = 1024;
export const COVER_H = Math.round((COVER_W * BOARD_H) / BOARD_W);
