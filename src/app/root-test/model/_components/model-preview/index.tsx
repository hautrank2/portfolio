"use client";

import { Button } from "~/components/ui/button";

import { useModelPreview } from "./hook";
import type { ModelPreviewProps } from "./type";

export const ModelPreview = (props: ModelPreviewProps) => {
  const { stageRef, status, wireframe, setView, toggleWireframe } = useModelPreview(props);
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap gap-2 border-b border-border p-3">
        <Button variant="outline" size="sm" onClick={() => setView("front")} disabled={status !== "ready"}>Chính diện</Button>
        <Button variant="outline" size="sm" onClick={() => setView("face")} disabled={status !== "ready"}>Cận mặt</Button>
        <Button variant="outline" size="sm" onClick={() => setView("side")} disabled={status !== "ready"}>Góc nghiêng</Button>
        <Button variant="outline" size="sm" onClick={() => setView("back")} disabled={status !== "ready"}>Mặt sau</Button>
        <Button variant={wireframe ? "secondary" : "outline"} size="sm" aria-pressed={wireframe} onClick={toggleWireframe} disabled={status !== "ready"}>Lưới mesh</Button>
        <Button asChild variant="link" size="sm" className="ml-auto"><a href={props.modelUrl} download>Tải GLB</a></Button>
      </div>
      <div className="relative">
        <div ref={stageRef} className="touch-none" style={{ height: "min(70svh,720px)", minHeight: 320 }} />
        <p role="status" className="pointer-events-none absolute bottom-4 left-4 text-xs text-muted-foreground">
          {status === "loading" ? "Đang tải model…" : status === "error" ? "Chưa tải được GLB." : "Kéo để xoay · Cuộn để zoom"}
        </p>
      </div>
    </div>
  );
};
