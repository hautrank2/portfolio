import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** Time to cross the gap between the chip and the popup before it closes. */
const CLOSE_DELAY = 180;

/**
 * Opens on hover with a mouse, and on click for touch and keyboard, where
 * there is no hover.
 */
export const useDemoLinks = () => {
  const [open, setOpen] = useState(false);
  const hovering = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const hoverProps = {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(timer.current);
      hovering.current = true;
      setOpen(true);
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      hovering.current = false;
      timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
    },
  };

  // Hover has already opened it: a mouse click must not toggle it shut.
  const onTriggerClick = (event: MouseEvent) => {
    if (!hovering.current || event.detail === 0) return;
    event.preventDefault();
    setOpen(true);
  };

  // Opening by hover must not pull keyboard focus into the popup.
  const onOpenAutoFocus = (event: Event) => {
    if (hovering.current) event.preventDefault();
  };

  return { open, setOpen, hoverProps, onTriggerClick, onOpenAutoFocus };
};
