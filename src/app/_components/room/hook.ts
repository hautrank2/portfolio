import { useCallback, useEffect, useRef, useState } from "react";

import { chapters } from "./chapters";
import { figureList } from "./collection";
import type { createRoomScene } from "./scene";
import type { RoomSpot } from "./type";

const collectionIndex = chapters.findIndex(chapter => chapter.id === "collection");

export const useRoom = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ReturnType<typeof createRoomScene> | null>(null);
  const chapterRef = useRef(0);
  const inspectedRef = useRef<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [active, setActive] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const [lightsOn, setLightsOn] = useState(true);
  const lightsRef = useRef(true);

  const handleLights = useCallback((on: boolean) => { lightsRef.current = on; setLightsOn(on); }, []);
  const toggleLights = useCallback(() => sceneRef.current?.setLights(!lightsRef.current), []);

  const goTo = useCallback((index: number) => {
    const next = Math.max(0, Math.min(chapters.length - 1, index));
    chapterRef.current = next;
    setActive(next);
    sceneRef.current?.goTo(next);
  }, []);

  const stepFigure = useCallback((step: number) => {
    const current = inspectedRef.current;
    if (current === null) return;
    const total = figureList.length;
    sceneRef.current?.inspect((current + step + total) % total);
  }, []);
  const closeInspect = useCallback(() => sceneRef.current?.closeInspect(), []);

  const handleInspect = useCallback((index: number | null) => {
    inspectedRef.current = index;
    setInspected(index);
    // A figure picked from another angle still belongs to the collection chapter.
    if (index !== null && chapterRef.current !== collectionIndex) {
      chapterRef.current = collectionIndex;
      setActive(collectionIndex);
    }
  }, []);

  const selectSpot = useCallback((spot: RoomSpot) => {
    const index = chapters.findIndex(chapter => chapter.id === spot);
    if (index >= 0 && index !== chapterRef.current) goTo(index);
  }, [goTo]);

  useEffect(() => {
    let cancelled = false;
    import("./scene").then(({ createRoomScene: create }) => {
      if (cancelled || !containerRef.current) return;
      try {
        sceneRef.current = create({
          container: containerRef.current,
          tooltip: tooltipRef.current,
          onReady: () => setStatus("ready"),
          onError: () => setStatus("error"),
          onSelect: selectSpot,
          onInspect: handleInspect,
          onLights: handleLights,
        });
        if (chapterRef.current > 0) sceneRef.current.goTo(chapterRef.current);
      } catch { setStatus("error"); }
    }).catch(() => setStatus("error"));
    return () => { cancelled = true; sceneRef.current?.dispose(); sceneRef.current = null; };
  }, [selectSpot, handleInspect, handleLights]);

  useEffect(() => {
    let accumulated = 0; let lockedUntil = 0; let lastWheel = 0; let touchY = 0;
    const wheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest("header")) return;
      if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
      event.preventDefault();
      const now = performance.now();
      if (now < lockedUntil) return;
      if (now - lastWheel > 200 || Math.sign(accumulated) !== Math.sign(event.deltaY)) accumulated = 0;
      lastWheel = now;
      accumulated += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
      if (Math.abs(accumulated) < 65) return;
      const direction = Math.sign(accumulated);
      accumulated = 0;
      // Scrolling while a figure is out puts it back first, rather than leaving it mid-air.
      if (inspectedRef.current !== null) { closeInspect(); lockedUntil = now + 1200; return; }
      const next = chapterRef.current + direction;
      if (next < 0 || next >= chapters.length) return;
      goTo(next); lockedUntil = now + 1900;
    };
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest("header, input, textarea, select, [contenteditable=true]")) return;
      if (event.key === "l" || event.key === "L") { toggleLights(); return; }
      if (inspectedRef.current !== null) {
        if (event.key === "Escape") { event.preventDefault(); closeInspect(); }
        else if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); stepFigure(event.key === "ArrowLeft" ? -1 : 1); }
        return;
      }
      if (["ArrowDown", "ArrowRight", "PageDown", "ArrowUp", "ArrowLeft", "PageUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        if (event.key === "Home") goTo(0);
        else if (event.key === "End") goTo(chapters.length - 1);
        else goTo(chapterRef.current + (["ArrowDown", "ArrowRight", "PageDown"].includes(event.key) ? 1 : -1));
      }
    };
    const start = (event: TouchEvent) => { touchY = event.touches[0]?.clientY ?? 0; };
    const end = (event: TouchEvent) => {
      if (inspectedRef.current !== null || (event.target instanceof Element && event.target.closest("button, a"))) return;
      const delta = touchY - (event.changedTouches[0]?.clientY ?? touchY);
      const next = chapterRef.current + Math.sign(delta);
      if (Math.abs(delta) > 65 && performance.now() > lockedUntil && next >= 0 && next < chapters.length) { goTo(next); lockedUntil = performance.now() + 1900; }
    };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchend", end, { passive: true });
    return () => { window.removeEventListener("wheel", wheel); window.removeEventListener("keydown", key); window.removeEventListener("touchstart", start); window.removeEventListener("touchend", end); };
  }, [goTo, stepFigure, closeInspect, toggleLights]);

  return { containerRef, tooltipRef, status, active, chapter: chapters[active], inspected, lightsOn, goTo, stepFigure, closeInspect, toggleLights };
};
