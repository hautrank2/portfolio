import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { isInternalUrl } from "~/utils/cv";

import { bookChapterSpecs } from "./chapters";
import type { BookChapterId, BookChapterStart, BookScene, BookView, UseAboutBookProps } from "./type";

const initialView: BookView = { spread: 0, side: "right", single: false, zoomed: false, lastSpread: 0 };

/** Page numbers on screen: the spread's pair, or the one page a phone shows. 0 and past-the-end are endpapers. */
const visiblePages = (view: BookView) => {
  if (view.spread === 0) return [];
  const left = view.spread * 2 - 2;
  const right = view.spread * 2 - 1;
  const total = (view.lastSpread - 1) * 2;
  const pages = view.single ? [view.side === "left" ? left : right] : [left, right];
  return pages.filter((page) => page >= 1 && page <= total);
};

export const useAboutBook = ({ cv, stats, year }: UseAboutBookProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BookScene | null>(null);
  const viewRef = useRef<BookView>(initialView);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [view, setView] = useState<BookView>(initialView);
  const [starts, setStarts] = useState<BookChapterStart[]>([]);
  const specs = useMemo(() => bookChapterSpecs(cv), [cv]);
  const router = useRouter();

  // Every technology the pages print an icon for.
  const techNames = useMemo(() => {
    const names = [...cv.skills.flatMap((group) => group.items), ...cv.projects.flatMap((project) => project.stack)];
    return [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  }, [cv]);

  const openLink = useCallback((href: string) => {
    if (isInternalUrl(href)) router.push(href);
    else if (href.startsWith("mailto:") || href.startsWith("tel:")) window.location.href = href;
    else window.open(href, "_blank", "noopener,noreferrer");
  }, [router]);
  const linkRef = useRef(openLink);
  useEffect(() => { linkRef.current = openLink; }, [openLink]);

  const handleView = useCallback((next: BookView) => { viewRef.current = next; setView(next); }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let scene: BookScene | null = null;
    import("./scene")
      .then(({ createBookScene }) => createBookScene({
        container,
        tooltip: tooltipRef.current,
        icons: iconsRef.current,
        cv,
        stats,
        year,
        onReady: (chapters) => { if (!cancelled) { setStarts(chapters); setStatus("ready"); } },
        onError: () => { if (!cancelled) setStatus("error"); },
        onView: (next) => { if (!cancelled) handleView(next); },
        onLink: (href) => linkRef.current(href),
      }))
      .then((created) => {
        // Strict Mode mounts twice; the first book may finish after it was unmounted.
        if (cancelled) { created.dispose(); return; }
        scene = created;
        sceneRef.current = created;
      })
      .catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; scene?.dispose(); sceneRef.current = null; };
  }, [cv, stats, year, handleView]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest("header, input, textarea, select, [contenteditable=true]")) return;
      const scene = sceneRef.current;
      if (!scene || event.metaKey || event.ctrlKey || event.altKey) return;
      if (["ArrowRight", "ArrowDown", "PageDown"].includes(event.key)) { event.preventDefault(); scene.step(1); }
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) { event.preventDefault(); scene.step(-1); }
      else if (event.key === "Home") { event.preventDefault(); scene.goTo(0); }
      else if (event.key === "End") { event.preventDefault(); scene.goTo(viewRef.current.lastSpread, "left"); }
      else if (event.key === "z" || event.key === "Z") scene.toggleZoom();
      else if (event.key === "Escape" && viewRef.current.zoomed) scene.toggleZoom();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const pages = visiblePages(view);
  // The chapter is the last one that opens on or before the first page in view.
  const firstPage = view.spread === 0 ? 0 : pages[0] ?? (view.spread === 1 ? 1 : (view.lastSpread - 1) * 2);
  const current = [...starts].sort((a, b) => a.page - b.page).filter((start) => start.page <= firstPage).at(-1)?.id ?? "cover";
  const currentSpec = specs.find((spec) => spec.id === current);
  const pageLabel = view.spread === 0 ? "Cover" : pages.length === 0 ? "Endpaper" : pages.length === 1 ? `p. ${pages[0]}` : `pp. ${pages[0]}–${pages[1]}`;

  const goToChapter = useCallback((id: BookChapterId) => {
    const start = starts.find((item) => item.id === id);
    if (start) sceneRef.current?.goTo(start.spread, start.side);
  }, [starts]);
  const step = useCallback((direction: 1 | -1) => sceneRef.current?.step(direction), []);
  const toggleZoom = useCallback(() => sceneRef.current?.toggleZoom(), []);

  const atStart = view.spread === 0;
  const atEnd = view.single ? view.spread === view.lastSpread && view.side === "right" : view.spread === view.lastSpread;

  return {
    containerRef, tooltipRef, iconsRef, status, view, specs, current, currentSpec, pageLabel,
    techNames, atStart, atEnd, goToChapter, step, toggleZoom,
  };
};
