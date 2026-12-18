import type { Material, Mesh } from "three";

export type ModelPreviewProps = { modelUrl: string };
export type UseModelPreviewProps = Pick<ModelPreviewProps, "modelUrl">;
export type ModelView = "front" | "face" | "side" | "back";
export type ModelPreviewStatus = "loading" | "ready" | "error";
export type ModelSceneOptions = ModelPreviewProps & {
  container: HTMLElement;
  onReady: () => void;
  onError: () => void;
};
export type ModelScene = {
  dispose: () => void;
  setView: (view: ModelView) => void;
  setWireframe: (enabled: boolean) => void;
};
export type OriginalMaterials = Map<Mesh, Material | Material[]>;
