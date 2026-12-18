import type { Chapter } from "./type";

export const chapters: Chapter[] = [
  { id: "hello", label: "Hello", pose: { x: 22, y: 2, scale: 1.06, turn: -9, head: -7, leftArm: -18, leftElbow: -77, rightArm: 18, rightElbow: 77, laptop: 0, halo: -25, portrait: 1 } },
  { id: "about", label: "About", pose: { x: -22, y: 12, scale: 1.28, turn: 9, head: 7, leftArm: -18, leftElbow: -77, rightArm: 25, rightElbow: 145, laptop: 0, halo: 15, portrait: 0 } },
  { id: "toolbox", label: "Toolbox", pose: { x: 23, y: 1, scale: 0.94, turn: -7, head: -5, leftArm: -18, leftElbow: -77, rightArm: -32, rightElbow: -115, laptop: 0, halo: 65, portrait: 0 } },
  { id: "work", label: "Work", pose: { x: -24, y: 2, scale: 0.96, turn: 10, head: 12, leftArm: -25, leftElbow: -58, rightArm: 20, rightElbow: 65, laptop: 1, halo: 115, portrait: 0 } },
  { id: "contact", label: "Say hello", pose: { x: 13, y: 13, scale: 1.16, turn: -5, head: -7, leftArm: -18, leftElbow: -77, rightArm: -95, rightElbow: -25, laptop: 0, halo: 155, portrait: 0 } },
];
