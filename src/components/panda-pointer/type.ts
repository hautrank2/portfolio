import type { RefObject } from "react";

export type PandaExpression = {
  gazeX: number;
  gazeY: number;
  tilt: number;
  yaw: number;
  pitch: number;
  blink: number;
  hover: number;
  pointerX: number;
  pointerY: number;
  time: number;
};

export type PawRig = {
  draw: (left: number, right: number, expression?: PandaExpression) => void;
  resize: () => void;
  dispose: () => void;
};

export type DisplacementMapOptions = {
  width: number;
  height: number;
  radius: number;
  bevel: number;
  magnify?: number;
  rimStrength?: number;
};

export type PandaPointerRefs = {
  imageRef: RefObject<HTMLImageElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  wrapperRef: RefObject<HTMLSpanElement | null>;
};
