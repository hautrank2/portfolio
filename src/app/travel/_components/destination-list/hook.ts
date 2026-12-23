import { useEffect, useRef, useState } from "react";
import type { UseDestinationListProps } from "./type";

type Line = { slug: string; d: string };

export const useDestinationList = ({ trips }: UseDestinationListProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(trips[0].slug);
  const [lines, setLines] = useState<Line[]>([]);

  // The lines join a map that scales to fit with rows sized by their content, so their ends have to be measured.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const measure = () => {
      const box = root.getBoundingClientRect();
      setLines(
        trips.flatMap(({ slug }) => {
          const pin = root.querySelector(`[data-pin="${slug}"] circle`)?.getBoundingClientRect();
          const row = root.querySelector(`[data-row="${slug}"] h2`)?.getBoundingClientRect();
          if (!pin || !row) return [];
          const from = { x: pin.x + pin.width / 2 - box.x, y: pin.y + pin.height / 2 - box.y };
          const to = { x: row.x - box.x - 14, y: row.y + row.height / 2 - box.y };
          const bend = from.x + (to.x - from.x) * 0.75;
          return [{ slug, d: `M${from.x} ${from.y}C${bend} ${from.y} ${bend} ${to.y} ${to.x} ${to.y}` }];
        }),
      );
    };

    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [trips]);

  return { rootRef, active, setActive, lines };
};
