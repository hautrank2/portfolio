import { useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { useUrlParam } from "~/hooks";
import type { TravelMomentModel } from "~/types";
import type { UseTripIndexProps } from "./type";

export const useTripIndex = ({ moments }: UseTripIndexProps) => {
  const [kind] = useUrlParam("kind");
  const [activeId, setActiveId] = useState<string>();
  const { scrollY } = useScroll();

  // The moment being looked at is the last one whose heading has passed the middle of the window.
  useMotionValueEvent(scrollY, "change", () => {
    const line = window.innerHeight * 0.55;
    const passed = [...document.querySelectorAll<HTMLElement>("[data-moment]")].filter(
      (element) => element.getBoundingClientRect().top < line,
    );
    setActiveId(passed.at(-1)?.dataset.moment);
  });

  // With a filter on, only the moments that still have a photo on the page.
  const shown = moments.filter((moment) => !kind || moment.kinds.some((item) => item === kind));
  const days = new Map<string, TravelMomentModel[]>();
  for (const moment of shown) {
    const key = moment.dayLabel ?? "";
    days.set(key, [...(days.get(key) ?? []), moment]);
  }

  return { days: [...days], activeId };
};
