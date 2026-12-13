import type { FigureSpec } from "~/app/_components/room/type";

/** A pixel map plus the colours its keys stand for. Colours describe things, not UI. */
export type SpriteType = {
  rows: string[];
  palette: Record<string, string>;
};

const ink = "oklch(0.2 0.02 270)";

/*
 * A 10 × 14 chibi built from the same spec as the 3D figure in the room:
 * H hair, S skin, E eyes, O outfit, P pants, K boots. Hairstyles and a few
 * accessories rewrite rows, so Luffy keeps his hat and Kakashi his mask.
 */
const base = [
  "..........",
  "...HHHH...",
  "..HHHHHH..",
  ".HHHHHHHH.",
  ".HSSSSSSH.",
  ".HSESSESH.",
  ".HSSSSSSH.",
  "..SSSSSS..",
  "...OOOO...",
  "..OOOOOO..",
  ".SOOOOOOS.",
  "...PPPP...",
  "...P..P...",
  "..KK..KK..",
];

type RowPatchType = Record<number, string>;

const hairstyles: Record<string, RowPatchType> = {
  bangs: { 4: ".HHHSSHHH." },
  "side-part": { 4: ".HHHHHSSH." },
  bob: { 6: ".HSSSSSSH.", 7: ".HSSSSSSH." },
  bun: { 0: "....HH....", 1: "...HHHH..." },
  spiky: { 0: ".H.H..H.H.", 1: ".HHHHHHHH.", 2: "HHHHHHHHHH", 3: ".HHHHHHHH." },
  afro: { 0: "..HHHHHH..", 1: ".HHHHHHHH.", 2: "HHHHHHHHHH", 3: "HHHHHHHHHH", 4: "HHHSSSSHHH", 5: "HHSESSESHH" },
};

const accessories: Record<string, RowPatchType> = {
  spikes: hairstyles.spiky,
  "long-hair": { 6: ".HSSSSSSH.", 7: ".HSSSSSSH.", 8: ".HHOOOOHH.", 9: ".HOOOOOOH." },
  ponytail: { 2: "..HHHHHHH.", 3: ".HHHHHHHHH", 4: ".HSSSSSSHH" },
  "straw-hat": { 0: "...YYYY...", 1: "..YRRRRY..", 2: "YYYYYYYYYY" },
  "top-hat": { 0: "..TTTTTT..", 1: "..TTTTTT..", 2: "TTTTTTTTTT" },
  heisenberg: { 0: "...TTTT...", 1: "..TTTTTT..", 2: ".TTTTTTTT." },
  fedora: { 0: "...TTTT...", 1: "..TTTTTT..", 2: ".TTTTTTTT." },
  cap: { 1: "..CCCCCC..", 2: ".CCCCCCCCC" },
  beanie: { 0: "...CCCC...", 1: "..CCCCCC..", 2: ".CCCCCCCC." },
  headband: { 3: ".GGGGGGGG." },
  mask: { 6: ".HMMMMMMH.", 7: "..MMMMMM.." },
  glasses: { 5: ".HKEKKEKH." },
  scarf: { 8: "..RRRRRR.." },
  antlers: { 0: "A.A....A.A" },
};

const hatColor: Record<string, string> = {
  "top-hat": ink,
  heisenberg: ink,
  fedora: "oklch(0.48 0.06 60)",
  cap: "oklch(0.58 0.17 25)",
  beanie: "oklch(0.38 0.02 260)",
};

export const figureSprite = (spec: FigureSpec): SpriteType => {
  const rows = [...base];
  const patches = [spec.hairstyle && hairstyles[spec.hairstyle], spec.accessory && accessories[spec.accessory]];
  for (const patch of patches) {
    if (!patch) continue;
    for (const [index, row] of Object.entries(patch)) rows[Number(index)] = row;
  }
  // Bald figures keep the head shape, in skin instead of hair.
  const bald = spec.accessory === "bald";
  return {
    rows: bald ? rows.map((row, index) => (index < 7 ? row.replaceAll("H", "S") : row)) : rows,
    palette: {
      H: spec.hair,
      S: spec.skin ?? "oklch(0.86 0.06 60)",
      E: ink,
      O: spec.outfit,
      P: spec.pants ?? "oklch(0.34 0.03 260)",
      K: ink,
      Y: "oklch(0.86 0.13 90)",
      R: "oklch(0.56 0.2 25)",
      T: hatColor[spec.accessory ?? ""] ?? ink,
      C: hatColor[spec.accessory ?? ""] ?? spec.outfit,
      G: "oklch(0.8 0.02 240)",
      M: "oklch(0.32 0.03 250)",
      A: "oklch(0.5 0.08 60)",
    },
  };
};

/** Inventory items: the keepsakes from the room, plus the coffee and the corgi. */
export const itemSprites: Record<string, SpriteType> = {
  gear5: {
    rows: [
      "KKKKKKKKKK",
      "KWWWWWWWWK",
      "KWWSSSSWWK",
      "KWSSESESWK",
      "KWSSSSSSWK",
      "KWWSRRSWWK",
      "KWWWSSWWWK",
      "KYYWWWWRRK",
      "KWWWWWWWWK",
      "KKKKKKKKKK",
    ],
    palette: { K: ink, W: "oklch(0.97 0.01 95)", S: "oklch(0.8 0.08 55)", E: ink, R: "oklch(0.58 0.21 27)", Y: "oklch(0.85 0.15 90)" },
  },
  "straw-hat": {
    rows: [
      "..........",
      "..........",
      "...YYYY...",
      "..YYYYYY..",
      "..RRRRRR..",
      "YYYYYYYYYY",
      "yYYYYYYYYy",
      ".yyyyyyyy.",
      "..........",
      "..........",
    ],
    palette: { Y: "oklch(0.86 0.13 90)", y: "oklch(0.72 0.12 80)", R: "oklch(0.56 0.21 27)" },
  },
  gi: {
    rows: [
      "..........",
      ".OOObbOOO.",
      "OOOObbOOOO",
      "OO.OOOO.OO",
      "OO.OWWO.OO",
      "SS.OOOO.SS",
      "...bbbb...",
      "...OOOO...",
      "..OOO.OOO.",
      "..bbb.bbb.",
    ],
    palette: { O: "oklch(0.72 0.18 50)", b: "oklch(0.48 0.16 258)", W: "oklch(0.97 0.01 95)", S: "oklch(0.8 0.08 55)" },
  },
  headband: {
    rows: [
      "..........",
      "..........",
      "..GGGGGG..",
      "BBGgGGgGBB",
      "BBGGggGGBB",
      "..GGGGGG..",
      "BB........",
      ".BB.......",
      "..B.......",
      "..........",
    ],
    palette: { G: "oklch(0.82 0.02 240)", g: "oklch(0.45 0.03 240)", B: "oklch(0.42 0.12 258)" },
  },
  coffee: {
    rows: [
      "...w.w....",
      "..w.w.....",
      ".KKKKKKK..",
      "..KKKKK...",
      "KKKKKKKKK.",
      ".GBBBBBG..",
      ".GBBBBBG..",
      ".GCCCCCG..",
      ".GCCCCCG..",
      "..GGGGG...",
    ],
    palette: { w: "oklch(0.85 0.01 260)", K: "oklch(0.55 0.02 260)", G: "oklch(0.9 0.03 220)", B: "oklch(0.36 0.06 50)", C: "oklch(0.9 0.05 80)" },
  },
  corgi: {
    rows: [
      ".O......O.",
      "OPO....OPO",
      "OPPO..OPPO",
      "OOOOOOOOOO",
      "OOEOWWOEOO",
      "OOOOWWOOOO",
      ".OOWWWWOO.",
      ".OWWNNWWO.",
      "..WWWWWW..",
      "...WWWW...",
    ],
    palette: { O: "oklch(0.72 0.14 58)", P: "oklch(0.82 0.08 20)", W: "oklch(0.97 0.02 85)", E: ink, N: ink },
  },
};
