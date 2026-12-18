import { useEffect, useRef, useState } from "react";

import type { ModelPreviewStatus, ModelScene, ModelView, UseModelPreviewProps } from "./type";

export const useModelPreview = ({ modelUrl }: UseModelPreviewProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ModelScene | null>(null);
  const [status, setStatus] = useState<ModelPreviewStatus>("loading");
  const [wireframe, setWireframe] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("./scene").then(({ createModelScene }) => {
      if (cancelled || !stageRef.current) return;
      sceneRef.current = createModelScene({
        container: stageRef.current,
        modelUrl,
        onReady: () => setStatus("ready"),
        onError: () => setStatus("error"),
      });
    }).catch(() => { if (!cancelled) setStatus("error"); });
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [modelUrl]);

  const setView = (view: ModelView) => sceneRef.current?.setView(view);
  const toggleWireframe = () => {
    const enabled = !wireframe;
    sceneRef.current?.setWireframe(enabled);
    setWireframe(enabled);
  };

  return { stageRef, status, wireframe, setView, toggleWireframe };
};
