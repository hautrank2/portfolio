import type { CvModel } from "~/types";

export type BookChapterId =
  | "cover"
  | "contents"
  | "about"
  | "education"
  | "certifications"
  | "skills"
  | "experience"
  | "projects"
  | "contact";

export type BookSide = "left" | "right";

export type BookStat = { label: string; value: string };

export type AboutBookProps = {
  cv: CvModel;
  stats: BookStat[];
  /** Build year, printed on the cover and the title page. */
  year: number;
};

export type UseAboutBookProps = Pick<AboutBookProps, "cv" | "stats" | "year">;

export type BookChapterSpec = {
  id: BookChapterId;
  label: string;
  /** Roman chapter number; empty for the cover and the contents. */
  numeral: string;
};

/** Where a chapter opens, known once the pages have been typeset. */
export type BookChapterStart = { id: BookChapterId; spread: number; side: BookSide; page: number };

/** What the camera is showing. `side` only matters in single-page mode (phones). */
export type BookView = {
  spread: number;
  side: BookSide;
  single: boolean;
  zoomed: boolean;
  /** Index of the last spread — all leaves turned. */
  lastSpread: number;
};

/** A clickable area on a page, in page-canvas pixels. */
export type BookHotspot = {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  href?: string;
  /** Internal jump, e.g. from the contents. */
  spread?: number;
  side?: BookSide;
};

export type BookPage = {
  canvas: HTMLCanvasElement;
  hotspots: BookHotspot[];
  /** Logical size the hotspots are measured in; the canvas may be scaled down. */
  width: number;
  height: number;
};

export type BookFonts = { serif: string; sans: string; hand: string };

export type BookPalette = {
  paper: string;
  ink: string;
  inkSoft: string;
  accent: string;
  gold: string;
  goldDark: string;
  leather: string;
  leatherDark: string;
  ribbon: string;
  desk: string;
  deskDark: string;
  note: string;
  lamp: string;
  daylight: string;
  background: string;
};

export type BookSceneOptions = {
  container: HTMLDivElement;
  tooltip: HTMLDivElement | null;
  /** Hidden element holding the SVG icons the pages print. */
  icons: HTMLElement | null;
  cv: CvModel;
  stats: BookStat[];
  year: number;
  onReady: (chapters: BookChapterStart[]) => void;
  onError: () => void;
  onView: (view: BookView) => void;
  onLink: (href: string) => void;
};

export type BookScene = {
  goTo: (spread: number, side?: BookSide) => void;
  step: (direction: 1 | -1) => void;
  toggleZoom: () => void;
  dispose: () => void;
};
