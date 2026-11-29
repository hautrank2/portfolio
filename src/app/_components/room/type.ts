import type { Group, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from "three";

export type RoomChapterId = "overview" | "desk" | "collection" | "keepsakes" | "corgi";
export type RoomSpot = Exclude<RoomChapterId, "overview">;
/** Objects that switch something on or off instead of moving the camera. */
export type RoomToggle = "lights" | "lamp";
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
export type FigureEntry = {
  name: string;
  series: string;
  accent: string;
  spec: FigureSpec;
  row: number;
  column: number;
  rowSize: number;
};
export type RoomChapter = {
  id: RoomChapterId;
  label: string;
  subtitle: string;
  title: string;
  caption: string;
  techniques: string[];
  camera: [number, number, number];
  target: [number, number, number];
};
export type RoomSceneOptions = {
  container: HTMLDivElement;
  tooltip: HTMLDivElement | null;
  onReady: () => void;
  onError: () => void;
  onSelect: (spot: RoomSpot) => void;
  onInspect: (figure: number | null) => void;
  onLights: (on: boolean) => void;
};
export type FigureCabinet = {
  group: Group;
  /** Figure index behind a raycast hit, or `null` when the hit is not a figure. */
  figureAt: (object: Object3D, instanceId: number | undefined) => number | null;
  setHidden: (index: number, hidden: boolean) => void;
  /** A standalone copy with its feet at the origin, for the turntable. */
  buildFigure: (index: number) => Group;
  /** Where the figure's feet stand, in world space. */
  worldOrigin: (index: number, target: Vector3) => Vector3;
  /** A copy that only the outline pass sees, placed over the real figure. */
  ghost: (index: number) => Group;
  dispose: () => void;
};
export type Corgi = {
  group: Group;
  setTarget: (point: Vector3 | null) => void;
  setObstacle: (center: Vector3 | null, radius: number) => void;
  hop: () => void;
  /** Advances the animation; returns `true` while the corgi is still moving. */
  update: (delta: number, time: number, reduced: boolean) => boolean;
};
export type Turntable = {
  /** World position of the pedestal top, where a figure's feet stand. */
  top: Vector3;
  open: (figure: Group, from: Vector3) => void;
  swap: (figure: Group) => void;
  close: (to: Vector3, done: () => void) => void;
  spin: (delta: number) => void;
  active: () => boolean;
  update: (delta: number, reduced: boolean) => boolean;
  dispose: () => void;
};
export type RoomBuild = {
  root: Group;
  cabinet: FigureCabinet;
  corgi: Corgi;
  /** Screen materials, dimmed while the intro turns the room on. */
  screens: MeshBasicMaterial[];
  shade: MeshStandardMaterial;
  /** Seen only by the bloom pass; a smaller stand-in for the lamp shade. */
  shadeGlow: MeshBasicMaterial;
  shelfLight: MeshBasicMaterial;
  setSwitch: (on: boolean) => void;
  animate: (time: number, playing: boolean, reduced: boolean) => void;
  setLighting: (dark: boolean) => void;
};
