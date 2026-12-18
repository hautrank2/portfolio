export type ScenePose = {
  x: number;
  y: number;
  scale: number;
  turn: number;
  head: number;
  leftArm: number;
  leftElbow: number;
  rightArm: number;
  rightElbow: number;
  laptop: number;
  halo: number;
  portrait: number;
};

export type Chapter = {
  id: string;
  label: string;
  pose: ScenePose;
};
