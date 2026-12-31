import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";

import type {
  AvatarCameraPreset,
  AvatarMotionMode,
  AvatarOutfit,
  AvatarScene,
  AvatarShadingMode,
  AvatarStatus,
  AvatarTheme,
  UseAvatarStudioProps,
} from "./type";

export const useAvatarStudio = ({ modelUrl }: UseAvatarStudioProps) => {
  const { resolvedTheme } = useTheme();
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<AvatarScene | null>(null);

  const [status, setStatus] = useState<AvatarStatus>("loading");
  const [outfit, setOutfitState] = useState<AvatarOutfit>("smart");
  const [cameraPreset, setCameraPresetState] = useState<AvatarCameraPreset>("full");
  const [shading, setShadingState] = useState<AvatarShadingMode>("pbr");
  const [motion, setMotionState] = useState<AvatarMotionMode>("alive");
  const [showGlasses, setShowGlassesState] = useState(true);
  const [showRefs, setShowRefs] = useState(false);

  const activeTheme: AvatarTheme = resolvedTheme === "light" ? "light" : "dark";

  useEffect(() => {
    let cancelled = false;
    import("./scene")
      .then(({ createAvatarScene }) => {
        if (cancelled || !stageRef.current) return;
        sceneRef.current = createAvatarScene({
          container: stageRef.current,
          modelUrl,
          initialTheme: activeTheme,
          onReady: () => setStatus("ready"),
          onError: () => setStatus("error"),
        });
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // Mount scene once per modelUrl; theme updates are forwarded cleanly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelUrl]);

  useEffect(() => {
    sceneRef.current?.setTheme(activeTheme);
  }, [activeTheme]);

  const setOutfit = (next: AvatarOutfit) => {
    setOutfitState(next);
    sceneRef.current?.setOutfit(next);
  };

  const setCameraPreset = (next: AvatarCameraPreset) => {
    setCameraPresetState(next);
    sceneRef.current?.setCameraPreset(next);
  };

  const setShading = (next: AvatarShadingMode) => {
    setShadingState(next);
    sceneRef.current?.setShading(next);
  };

  const setMotion = (next: AvatarMotionMode) => {
    setMotionState(next);
    sceneRef.current?.setMotion(next);
  };

  const toggleGlasses = () => {
    const next = !showGlasses;
    setShowGlassesState(next);
    sceneRef.current?.setGlasses(next);
  };

  const toggleRefs = () => setShowRefs((prev) => !prev);

  return {
    stageRef,
    status,
    outfit,
    cameraPreset,
    shading,
    motion,
    showGlasses,
    showRefs,
    setOutfit,
    setCameraPreset,
    setShading,
    setMotion,
    toggleGlasses,
    toggleRefs,
  };
};
