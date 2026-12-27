import type { Material, Mesh } from "three";

export type AvatarOutfit = "smart" | "studio" | "dalat";

export type AvatarCameraPreset =
  | "face"
  | "three-quarter"
  | "profile"
  | "back-head"
  | "bust"
  | "full";

export type AvatarShadingMode = "pbr" | "clay" | "wireframe";

export type AvatarMotionMode = "alive" | "turntable" | "still";

export type AvatarStatus = "loading" | "ready" | "error";

export type AvatarTheme = "dark" | "light";

export type ReferencePhoto = {
  src: string;
  label: string;
  angle: string;
  preset: AvatarCameraPreset;
};

export type AvatarStudioProps = {
  modelUrl: string;
};

export type UseAvatarStudioProps = Pick<AvatarStudioProps, "modelUrl">;

export type AvatarSceneOptions = AvatarStudioProps & {
  container: HTMLElement;
  initialTheme: AvatarTheme;
  onReady: () => void;
  onError: () => void;
};

export type AvatarScene = {
  setOutfit: (outfit: AvatarOutfit) => void;
  setGlasses: (visible: boolean) => void;
  setShading: (mode: AvatarShadingMode) => void;
  setMotion: (mode: AvatarMotionMode) => void;
  setCameraPreset: (preset: AvatarCameraPreset) => void;
  setTheme: (theme: AvatarTheme) => void;
  dispose: () => void;
};

export type OriginalMaterialMap = Map<Mesh, Material | Material[]>;
