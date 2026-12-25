import type { PanInfo } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useUrlParam } from "~/hooks";
import type { UseViewerBodyProps } from "./type";

/** Pixels a drag has to travel, or pixels per second it has to reach, to turn the page. */
const SWIPE = { distance: 80, speed: 500 };

/** Which photo is open. It lives in the address, so a photo has a link and the back button closes it. */
export const usePhotoParam = () => {
  const [photoId, setPhotoId] = useUrlParam("photo");
  const pushed = useRef(false);

  return {
    photoId,
    open: (id: string) => {
      pushed.current = true;
      setPhotoId(id, "push");
    },
    step: (id: string) => setPhotoId(id),
    close: () => {
      // Someone who arrived on a photo link has no gallery entry to go back to.
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      } else setPhotoId(undefined);
    },
  };
};

export const useViewerBody = ({ photos, photo, onStep }: UseViewerBodyProps) => {
  const stripRef = useRef<HTMLUListElement>(null);
  // 0 until the first step: only the photo that was opened grows out of the grid.
  const [direction, setDirection] = useState(0);
  const index = photos.findIndex(({ id }) => id === photo.id);
  const previous = photos[index - 1];
  const next = photos[index + 1];

  const goTo = (id: string) => {
    const target = photos.findIndex((item) => item.id === id);
    if (target < 0 || target === index) return;
    setDirection(target > index ? 1 : -1);
    onStep(id);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const target = event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : undefined;
    if (!target) return;
    event.preventDefault();
    goTo(target.id);
  };

  const onDragEnd = (_: unknown, { offset, velocity }: PanInfo) => {
    const swiped = Math.abs(offset.x) > SWIPE.distance || Math.abs(velocity.x) > SWIPE.speed;
    const target = offset.x > 0 ? previous : next;
    if (swiped && target) goTo(target.id);
  };

  useEffect(() => {
    // Scroll the strip itself. `scrollIntoView` would move the page behind it too.
    const strip = stripRef.current;
    const thumb = strip?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!strip || !thumb) return;
    strip.scrollTo({ left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2, behavior: "smooth" });
  }, [photo.id]);

  return { stripRef, direction, index, previous, next, goTo, onKeyDown, onDragEnd };
};
