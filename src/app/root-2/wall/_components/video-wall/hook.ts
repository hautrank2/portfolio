import { type KeyboardEvent, useState, useSyncExternalStore } from "react";

import type { UseVideoWallProps } from "./type";

export const useVideoWall = ({ tiles }: UseVideoWallProps) => {
  const [open, setOpen] = useState<number | null>(null);

  const step = (by: number) => setOpen((current) => (current === null ? null : (current + by + tiles.length) % tiles.length));

  /** The arrow keys change channel while a tile is open. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  };

  return { open, setOpen, step, onKeyDown, tile: open === null ? undefined : tiles[open] };
};

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit" });

const subscribeToClock = (notify: () => void) => {
  const timer = window.setInterval(notify, 1000);
  return () => window.clearInterval(timer);
};

/** The time where I am. Empty in the static HTML, which cannot know it. */
export const useCityClock = () => useSyncExternalStore(subscribeToClock, () => clock.format(new Date()), () => "");
