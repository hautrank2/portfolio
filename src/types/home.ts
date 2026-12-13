/** One of the experimental home pages under `/home/<slug>`. */
export type HomeVariantModel = {
  slug: string;
  title: string;
  /** Two or three words on the look, shown as a chip. */
  mood: string;
  description: string;
};

/** Something kept in the room, shown as a sticker, a row or an inventory slot. */
export type KeepsakeModel = {
  id: string;
  name: string;
  detail: string;
};

export type HomeLinkModel = {
  title: string;
  href: string;
};

export type HomeSeriesModel = {
  title: string;
  /** The rim colour of the series' shelf in the room — character data, not a UI token. */
  accent: string;
  count: number;
};

export type HomeTrackModel = HomeLinkModel & {
  done: number;
  total: number;
  sections: (HomeLinkModel & { done: number; total: number })[];
};

export type HomeRecipeModel = HomeLinkModel & {
  category: string;
  /** Prep plus cook time, in minutes. */
  minutes?: number;
};

/** Everything the home variants read from disk at build time. */
export type HomeFactsModel = {
  figures: number;
  series: HomeSeriesModel[];
  tracks: HomeTrackModel[];
  posts: HomeLinkModel[];
  /** Notes written across every track, plus single posts. */
  notes: number;
  recipes: HomeRecipeModel[];
  demos: HomeLinkModel[];
};
