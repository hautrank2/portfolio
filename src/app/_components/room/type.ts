import type { Group } from "three";

export type RoomSpot = "about" | "collection" | "tech" | "life" | "dog" | "contact";
export type RoomSection = "experience" | "projects" | "education" | "contact";
export type FigureSpec = {
  name: string;
  hair: string;
  outfit: string;
  skin?: string;
  pants?: string;
  accessory?: string;
  hairstyle?: "bangs" | "side-part" | "bob" | "bun" | "spiky" | "afro";
  height?: number;
  build?: number;
};
export type RoomChapter = {
  id: "overview" | RoomSection;
  label: string;
  subtitle: string;
  title: string;
  camera: [number, number, number];
  target: [number, number, number];
};
export type RoomDetailsProps = { selected: RoomSection };
export type RoomSceneOptions = {
  container: HTMLDivElement;
  onReady: () => void;
  onError: () => void;
  onSelect: (spot: RoomSpot) => void;
};
export type RoomBuild = {
  root: Group;
  dog: Group;
  animate: (time: number, playing: boolean, reduced: boolean) => void;
  setLighting: (dark: boolean) => void;
};
