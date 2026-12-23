"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Image from "next/image";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { exposureOf, toneStyle } from "~/utils/travel-view";
import { useViewerBody } from "./hook";
import type { PhotoDetailsProps, PhotoViewerProps, ViewerBodyProps } from "./type";

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

const slide = {
  enter: (direction: number) => ({ x: direction * 90, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  leave: (direction: number) => ({ x: direction * -90, opacity: 0 }),
};

/** What the camera wrote down. Anything it did not record is left out. */
const PhotoDetails = ({ photo }: PhotoDetailsProps) => {
  const exposure = exposureOf(photo);
  const [lat, lng] = photo.coords ?? [];

  return (
    <div className="text-[0.9375rem]">
      {photo.caption && <p className="text-lg leading-snug font-semibold text-balance">{photo.caption}</p>}
      {photo.takenLabel && <p className="mt-1 text-muted-foreground">{photo.takenLabel}</p>}
      <div className="mt-3 text-sm text-muted-foreground max-sm:hidden">
        {exposure.length > 0 && (
          <p className="flex flex-wrap gap-x-3 tabular-nums">
            {exposure.map((part) => (
              <span key={part}>{part}</span>
            ))}
          </p>
        )}
        {photo.camera && <p>{[photo.camera, photo.lens].filter(Boolean).join(", ")}</p>}
        {photo.coords && (
          <a
            href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=12/${lat}/${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tabular-nums underline underline-offset-4 hover:text-foreground"
          >
            {lat}, {lng}
          </a>
        )}
      </div>
    </div>
  );
};

const ViewerBody = ({ photos, photo, place, layoutIdOf, onStep, onClose }: ViewerBodyProps) => {
  const { stripRef, direction, index, previous, next, goTo, onKeyDown, onDragEnd } = useViewerBody({
    photos,
    photo,
    onStep,
  });

  return (
    <DialogPrimitive.Content
      forceMount
      asChild
      aria-describedby={undefined}
      onKeyDown={onKeyDown}
      onCloseAutoFocus={(event) => {
        // Land on the photo being looked at, not on the one first opened.
        event.preventDefault();
        document.querySelector<HTMLElement>(`[data-photo="${CSS.escape(layoutIdOf(photo.id))}"]`)?.focus();
      }}
    >
      <motion.div
        layoutRoot
        className="travel travel-tone fixed inset-0 z-50 grid grid-rows-[auto_minmax(0,1fr)_auto] bg-transparent outline-none"
        style={toneStyle(photo.tone)}
      >
        <motion.div {...fade} className="absolute inset-0 bg-background" />

        <motion.div {...fade} className="relative flex h-16 items-center gap-4 px-(--gutter)">
          <DialogPrimitive.Title className="travel-name text-2xl">{place}</DialogPrimitive.Title>
          <p className="text-muted-foreground tabular-nums" aria-live="polite">
            {index + 1} of {photos.length}
          </p>
          <Button variant="ghost" size="icon" className="ml-auto size-11" onClick={onClose} aria-label="Close">
            <X className="size-5" />
          </Button>
        </motion.div>

        {/* A print on a page, not a full screen: the photo stays small, with its caption beside it. */}
        <div className="relative grid min-h-0 place-items-center px-(--gutter)">
          <div className="flex min-w-0 flex-col items-center gap-6 sm:flex-row sm:items-end sm:gap-8">
            <div className="grid min-w-0 touch-pan-y justify-items-center sm:w-[18rem] sm:justify-items-end">
              <AnimatePresence initial={false} custom={direction} mode="popLayout">
                <motion.div
                  key={photo.id}
                  layoutId={direction === 0 ? layoutIdOf(photo.id) : undefined}
                  custom={direction}
                  variants={slide}
                  initial={direction === 0 ? false : "enter"}
                  animate="center"
                  exit="leave"
                  drag="x"
                  dragSnapToOrigin
                  dragElastic={0.5}
                  onDragEnd={onDragEnd}
                  className="print cursor-grab active:cursor-grabbing"
                  style={{ width: `min(18rem, 64vw, ${(42 * photo.width) / photo.height}svh, ${(23 * photo.width) / photo.height}rem)` }}
                >
                  <div className="relative overflow-hidden" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
                    {/* The print's own file is already loaded; it holds the frame until the sharper one is in. */}
                    <Image src={photo.src} alt="" fill sizes="11rem" loading="eager" draggable={false} />
                    <Image src={photo.src} alt={photo.alt} fill sizes="18rem" loading="eager" draggable={false} />
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <motion.div {...fade} className="w-full max-w-[20rem] sm:w-[20rem]">
              <PhotoDetails photo={photo} />
              <div className="mt-4 -ml-3 flex">
                <Button variant="ghost" size="icon" className="size-11" disabled={!previous} onClick={() => previous && goTo(previous.id)} aria-label="Previous photo">
                  <ArrowLeft className="size-5" />
                </Button>
                <Button variant="ghost" size="icon" className="size-11" disabled={!next} onClick={() => next && goTo(next.id)} aria-label="Next photo">
                  <ArrowRight className="size-5" />
                </Button>
              </div>
            </motion.div>
          </div>
        </div>

        <motion.ul {...fade} ref={stripRef} className="relative flex gap-1.5 overflow-x-auto px-(--gutter) pt-3 pb-5 [scrollbar-width:none]">
          {photos.map((item) => (
            <li key={item.id} className="shrink-0 first:ml-auto last:mr-auto">
              <button
                type="button"
                onClick={() => goTo(item.id)}
                aria-label={item.alt}
                aria-current={item.id === photo.id}
                className={cn(
                  "relative block h-12 overflow-hidden outline-offset-2 transition-opacity focus-visible:outline-2 focus-visible:outline-ring sm:h-16",
                  item.id === photo.id ? "opacity-100 outline-2 outline-primary" : "opacity-55 hover:opacity-100",
                )}
                style={{ aspectRatio: `${item.width} / ${item.height}` }}
              >
                <Image src={item.src} alt="" fill sizes="8rem" placeholder="blur" blurDataURL={item.blur} />
              </button>
            </li>
          ))}
        </motion.ul>

        {/* Fetch the neighbours so stepping never waits. */}
        <div hidden>
          {[previous, next].map(
            (item) => item && <Image key={item.id} src={item.src} alt="" width={item.width} height={item.height} sizes="18rem" loading="eager" />,
          )}
        </div>
      </motion.div>
    </DialogPrimitive.Content>
  );
};

/**
 * One photo on a page of its own. It moves out of its place in the gallery and
 * back into it. Not portalled, so it keeps the gallery's font and colours.
 */
export const PhotoViewer = ({ photoId, photos, onClose, ...props }: PhotoViewerProps) => {
  const photo = photos.find(({ id }) => id === photoId);

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
      <DialogPrimitive.Root open={photo !== undefined} onOpenChange={(open) => !open && onClose()}>
        <AnimatePresence>
          {photo && <ViewerBody key="viewer" photo={photo} photos={photos} onClose={onClose} {...props} />}
        </AnimatePresence>
      </DialogPrimitive.Root>
    </MotionConfig>
  );
};
