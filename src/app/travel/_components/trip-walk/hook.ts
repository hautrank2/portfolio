import { useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useMemo, useRef } from "react";
import { layOutWalk, traceWalk, walkTo } from "~/utils/travel-walk";
import type { TripWalkLayouts, UseTripWalkProps } from "./type";

/** Pixels walked per step. Each step is the mirror image of the one before. */
const STEP = 26;

export const useTripWalk = ({ stops }: UseTripWalkProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLDivElement>(null);
  const walked = useRef(0);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ["start 0.62", "end 0.8"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.0002 });

  const { layouts, traces } = useMemo(() => {
    const shapes = stops.map(({ photos, cutouts }) => ({
      prints: photos.map((photo) => photo.width / photo.height),
      stickers: cutouts.map((cutout) => ({ ratio: cutout.width / cutout.height, leans: cutout.name === "lean" })),
    }));
    const both: TripWalkLayouts = { wide: layOutWalk(shapes, "wide"), narrow: layOutWalk(shapes, "narrow") };
    return { layouts: both, traces: { wide: traceWalk(both.wide), narrow: traceWalk(both.narrow) } };
  }, [stops]);

  // Written straight to the elements: this runs on every frame of a scroll.
  useMotionValueEvent(progress, "change", (value) => {
    const stage = stageRef.current;
    // The stylesheet shows one of the two lines, by the width of the page.
    const line = [...(stage?.querySelectorAll<SVGSVGElement>("[data-shape]") ?? [])].find((svg) => svg.clientWidth > 0);
    if (!line || reduced) return;

    const shape = line.dataset.shape === "wide" ? "wide" : "narrow";
    const scale = line.clientWidth / layouts[shape].width;
    const { x, y, length } = walkTo(traces[shape], value);
    line.querySelector("rect")?.setAttribute("height", String(y));

    const figure = figureRef.current;
    if (!figure) return;
    const distance = length * scale;
    if (Math.abs(distance - walked.current) > 1) figure.dataset.facing = distance > walked.current ? "front" : "back";
    walked.current = distance;
    const side = Math.floor(distance / STEP) % 2 === 0 ? 1 : -1;
    figure.style.transform = `translate(${x * scale}px, ${y * scale}px) rotate(${side * 2.5}deg) scaleX(${side})`;
  });

  return { stageRef, figureRef, layouts };
};
