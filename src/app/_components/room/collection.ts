import type { FigureEntry, FigureSpec } from "./type";

// Rows are ordered from top to bottom. Colors describe the characters, not UI tokens.
// `accent` colours the rim of each figure base, so a series reads as one shelf.
export const collectionRows: { title: string; accent: string; figures: FigureSpec[] }[] = [
  { title: "Attack on Titan", accent: "#8a6a45", figures: [
    { name: "Eren", hair: "#3c2d24", outfit: "#9d7955", accessory: "cloak", hairstyle: "bangs" },
    { name: "Mikasa", hair: "#171c24", outfit: "#9d7955", accessory: "scarf", hairstyle: "bob" },
    { name: "Armin", hair: "#e8ce79", outfit: "#9d7955", accessory: "cloak", hairstyle: "bob", height: .94 },
    { name: "Levi", hair: "#212630", outfit: "#8e7157", accessory: "blades", hairstyle: "side-part", height: .94 },
    { name: "Hange", hair: "#63442f", outfit: "#9d7955", accessory: "glasses", hairstyle: "bun" },
    { name: "Erwin", hair: "#dbb668", outfit: "#9d7955", accessory: "cloak", hairstyle: "side-part", height: 1.08 },
    { name: "Sasha", hair: "#76513a", outfit: "#9d7955", accessory: "ponytail", hairstyle: "bangs" },
    { name: "Jean", hair: "#8c7660", outfit: "#9d7955", hairstyle: "side-part", height: 1.07 },
  ] },
  { title: "One Piece · after the timeskip", accent: "#c73b35", figures: [
    { name: "Luffy", hair: "#171c24", outfit: "#c73b35", pants: "#3d78a2", accessory: "straw-hat", hairstyle: "bangs" },
    { name: "Zoro", hair: "#77ad66", outfit: "#396453", accessory: "swords", hairstyle: "spiky" },
    { name: "Nami", hair: "#e68a33", outfit: "#69a963", pants: "#447ca6", accessory: "long-hair" },
    { name: "Usopp", hair: "#302822", outfit: "#d4b268", accessory: "goggles", hairstyle: "afro" },
    { name: "Sanji", hair: "#eccb69", outfit: "#202938", accessory: "suit", hairstyle: "side-part" },
    { name: "Chopper", hair: "#aa7d55", skin: "#be884e", outfit: "#c38e65", pants: "#dc6d54", accessory: "antlers", height: .78 },
    { name: "Robin", hair: "#171c24", outfit: "#8b609f", pants: "#d28a48", accessory: "long-hair" },
    { name: "Franky", hair: "#58b5d2", outfit: "#b94b40", accessory: "cyborg", hairstyle: "spiky", build: 1.12 },
    { name: "Brook", hair: "#171c24", skin: "#e9e7d9", outfit: "#222b38", accessory: "top-hat", hairstyle: "afro", build: .86 },
    { name: "Jinbe", hair: "#222b38", skin: "#7eafb9", outfit: "#cd9147", accessory: "kimono", hairstyle: "bun", build: 1.22 },
  ] },
  { title: "Naruto", accent: "#ee8b32", figures: [
    { name: "Naruto", hair: "#efd36e", outfit: "#ee8b32", pants: "#ee8b32", accessory: "headband", hairstyle: "spiky" },
    { name: "Sasuke", hair: "#24283b", outfit: "#d2d6de", pants: "#393c64", accessory: "sword", hairstyle: "spiky" },
    { name: "Sakura", hair: "#da899f", outfit: "#bd4c63", accessory: "headband", hairstyle: "bob" },
    { name: "Kakashi", hair: "#b9c6cc", outfit: "#587257", accessory: "mask" },
    { name: "Hinata", hair: "#3c3854", outfit: "#b3a5d2", accessory: "long-hair" },
    { name: "Itachi", hair: "#202530", outfit: "#282a34", accessory: "akatsuki", hairstyle: "side-part" },
    { name: "Gaara", hair: "#984e3d", outfit: "#985f53", accessory: "gourd" },
  ] },
  { title: "Dragon Ball", accent: "#e8b53a", figures: [
    { name: "Goku", hair: "#1a202b", outfit: "#ed8635", pants: "#ed8635", accessory: "spikes", height: 1.08 },
    { name: "Vegeta", hair: "#1a202b", outfit: "#40639b", pants: "#40639b", accessory: "armor" },
    { name: "Gohan", hair: "#1a202b", outfit: "#8265a2", pants: "#8265a2", accessory: "spikes" },
    { name: "Trunks", hair: "#b1a0d2", outfit: "#5f7fbc", accessory: "sword", hairstyle: "side-part" },
    { name: "Goten", hair: "#1a202b", outfit: "#ed8635", pants: "#ed8635", accessory: "spikes", height: .8 },
    { name: "Piccolo", hair: "#76a366", skin: "#76a366", outfit: "#8061a2", pants: "#8061a2", accessory: "cape", height: 1.1 },
    { name: "Krillin", hair: "#e5b794", outfit: "#ed8635", pants: "#ed8635", accessory: "bald", height: .84 },
  ] },
  { title: "Stranger Things", accent: "#b23a3a", figures: [
    { name: "Eleven", hair: "#80533b", outfit: "#dc9ba9", accessory: "waffle", height: .9 },
    { name: "Mike", hair: "#302821", outfit: "#557a9c", accessory: "walkie", hairstyle: "bangs" },
    { name: "Dustin", hair: "#76513b", outfit: "#c6b795", accessory: "cap", hairstyle: "afro", build: 1.08 },
    { name: "Lucas", hair: "#252723", skin: "#9d7152", outfit: "#a86e51", accessory: "headband" },
    { name: "Will", hair: "#805c40", outfit: "#779379", hairstyle: "bob", height: .92 },
    { name: "Max", hair: "#b9683f", outfit: "#b4574d", accessory: "skateboard", hairstyle: "side-part" },
    { name: "Steve", hair: "#5e4635", outfit: "#617da6", accessory: "bat", hairstyle: "side-part", height: 1.04 },
    { name: "Hopper", hair: "#80634a", outfit: "#9d8c69", accessory: "fedora", height: 1.06, build: 1.16 },
  ] },
  { title: "Breaking Bad", accent: "#4f7a4a", figures: [
    { name: "Walter White", hair: "#d9bc9f", outfit: "#62664c", accessory: "heisenberg" },
    { name: "Jesse Pinkman", hair: "#76533b", outfit: "#a38a45", accessory: "beanie", height: .95 },
    { name: "Saul Goodman", hair: "#79503a", outfit: "#8c6677", accessory: "suit", hairstyle: "side-part" },
    { name: "Gus Fring", hair: "#38322a", skin: "#ad8060", outfit: "#e3c771", accessory: "glasses" },
    { name: "Mike Ehrmantraut", hair: "#d9bc9f", outfit: "#6f7a78", accessory: "bald" },
    { name: "Hank Schrader", hair: "#d9bc9f", outfit: "#98715a", accessory: "bald" },
  ] },
];

/** The cabinet in reading order: top shelf first, left to right. */
export const figureList: FigureEntry[] = collectionRows.flatMap((row, rowIndex) =>
  row.figures.map((spec, column) => ({ name: spec.name, series: row.title, accent: row.accent, spec, row: rowIndex, column, rowSize: row.figures.length })),
);
