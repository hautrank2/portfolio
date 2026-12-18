import type { HomeVariantModel, KeepsakeModel } from "~/types";

/**
 * The experimental home pages. `/` stays the 3D room; these live under
 * `/home/<slug>` so they can be compared side by side before one is promoted.
 */
export const homeVariantData: HomeVariantModel[] = [
  {
    slug: "1",
    title: "Bento Pop",
    mood: "Sunny · playful · tiles",
    description:
      "A candy-coloured grid of everything in my room — a clock set to Saigon, a corgi that watches your cursor and all 46 figures as dots.",
  },
  {
    slug: "2",
    title: "Kinetic Poster",
    mood: "Swiss · loud · editorial",
    description:
      "Giant type, crossing marquees and the artwork on my walls following your cursor. A poster you can scroll.",
  },
  {
    slug: "3",
    title: "Aurora Glass",
    mood: "Luminous · soft · glass",
    description:
      "Frosted cards floating over a moving aurora, a spotlight that tracks the pointer and an orbit of side quests around me.",
  },
  {
    slug: "4",
    title: "Player Select",
    mood: "Arcade · pixel · game UI",
    description:
      "Press start. Pick any figure off the shelf on a character-select screen, then read the quest log and check the inventory.",
  },
];

/** Straight from the room's keepsakes corner — see `room/keepsakes.ts`. */
export const keepsakeData: KeepsakeModel[] = [
  { id: "gear5", name: "Gear 5 poster", detail: "Luffy’s Gear Five, split across five frames." },
  { id: "straw-hat", name: "Straw hat", detail: "Luffy’s hat, red band and all." },
  { id: "gi", name: "Goku’s gi", detail: "Orange training gi with the blue belt." },
  { id: "headband", name: "Leaf headband", detail: "A Hidden Leaf forehead protector." },
];

/** What the room is about, in one line — the note pinned on `/`. */
export const mottoData = { day: "Code by day.", night: "Side quests by night." };

/** The pin on the room's intro note. */
export const coordinatesData = "10.8231° N / 106.6297° E";
