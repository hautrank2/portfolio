"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "~/lib/utils";
import { PhotoPrint } from "../photo-print";
import { PhotoViewer } from "../photo-viewer";
import { Sticker } from "../sticker";
import { useTripGallery } from "./hook";
import type { MomentGroupProps, TripGalleryProps } from "./type";

/** A stop: when, what, and its photos as small prints of one height. */
const MomentGroup = ({ group: { moment, photos, cutouts }, withDay, layoutIdOf, onOpen }: MomentGroupProps) => (
  <section id={`moment-${moment.id}`} data-moment={moment.id} className="scroll-mt-[calc(var(--header)+6rem)]">
    <h3 className="flex flex-wrap items-baseline gap-x-3 pb-3">
      <span className="text-sm text-muted-foreground tabular-nums">
        {[withDay && moment.dayShort, moment.time].filter(Boolean).join(", ")}
      </span>
      {moment.name && <span className="font-semibold">{moment.name}</span>}
    </h3>
    <div className="flex flex-wrap items-end gap-3 sm:gap-4">
      {photos.map((photo) => (
        <button
          key={photo.id}
          type="button"
          data-photo={layoutIdOf(photo.id)}
          onClick={() => onOpen(photo.id)}
          className="cursor-pointer outline-offset-4 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <motion.span layoutId={layoutIdOf(photo.id)} className="block">
            <PhotoPrint photo={photo} sizes="11rem" className="h-(--print-height)" />
          </motion.span>
        </button>
      ))}
      {/* One is enough next to every photo of the stop. */}
      {cutouts.slice(0, 1).map((cutout) => (
        <Sticker
          key={cutout.name}
          cutout={cutout}
          sizes="9rem"
          className="relative"
          style={{ width: `calc(var(--print-height) * ${(0.62 * Math.min(1, cutout.width / cutout.height)).toFixed(3)})` }}
        />
      ))}
    </div>
  </section>
);

/** The story, then every photo in the order it happened, like a contact sheet. */
export const TripGallery = ({ trip }: TripGalleryProps) => {
  const { galleryRef, kind, filters, days, gridIdOf, photoId, viewerPhotos, choose, open, step, close } = useTripGallery({ trip });

  return (
    <div className="min-w-0 px-(--gutter) [--print-height:9.5rem] sm:[--print-height:11.5rem] lg:pl-3">
      {trip.story.length > 0 && (
        <div className="max-w-[62ch] space-y-4 pb-6 text-lg leading-relaxed">
          {trip.story.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      )}

      <div ref={galleryRef} className="scroll-mt-(--header)">
        {filters.length > 1 && (
          <div role="group" aria-label="Show" className="sticky top-(--header) z-10 -mx-(--gutter) flex h-14 items-center gap-5 bg-background px-(--gutter) lg:-ml-3 lg:h-16 lg:pl-3">
            {[{ kind: undefined, label: "All", count: trip.photoCount }, ...filters].map((filter) => (
              <button
                key={filter.label}
                type="button"
                aria-pressed={filter.kind === kind}
                onClick={() => choose(filter.kind)}
                className={cn(
                  "cursor-pointer py-2 underline-offset-[0.4em] outline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                  filter.kind === kind ? "font-semibold text-foreground underline decoration-primary decoration-2" : "text-muted-foreground",
                )}
              >
                {filter.label} <span className="text-sm font-normal tabular-nums">{filter.count}</span>
              </button>
            ))}
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={kind ?? "all"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="space-y-16 pt-6 lg:space-y-24"
          >
            {days.map(([day, groups]) => (
              <section key={day}>
                {day && <h2 className="travel-name pb-6 text-3xl text-(--lettering) lg:text-4xl">{day}</h2>}
                <div className="flex flex-wrap gap-x-14 gap-y-10">
                  {groups.map((group) => (
                    <MomentGroup key={group.moment.id} group={group} withDay={kind !== undefined} layoutIdOf={gridIdOf} onOpen={open} />
                  ))}
                </div>
              </section>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      <PhotoViewer photos={viewerPhotos} photoId={photoId} place={trip.place} layoutIdOf={gridIdOf} onStep={step} onClose={close} />
    </div>
  );
};
