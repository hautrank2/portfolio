"use client";

import Image from "next/image";
import Link from "next/link";
import { useId } from "react";
import { toPathData } from "~/utils/travel-walk";
import type { WalkBox, WalkShape } from "~/utils/travel-walk";
import { PhotoPrint } from "../photo-print";
import { Sticker } from "../sticker";
import { useTripWalk } from "./hook";
import type { TripWalkProps } from "./type";

const shapes: WalkShape[] = ["narrow", "wide"];

/** Hands a box to the stylesheet for both page widths. */
const boxStyle = (wide: WalkBox | null, narrow: WalkBox | null) =>
  ({
    "--wx": wide?.x,
    "--wy": wide?.y,
    "--ww": wide?.w,
    "--nx": narrow?.x,
    "--ny": narrow?.y,
    "--nw": narrow?.w,
  }) as React.CSSProperties;

/**
 * The trip as a line across the page, one stop after another. Scrolling walks the
 * traveller along it, and back again.
 */
export const TripWalk = ({ stops, href, walker }: TripWalkProps) => {
  const { stageRef, figureRef, layouts } = useTripWalk({ stops });
  const id = useId();

  return (
    <div className="walk mx-auto max-w-[80rem]">
      <div
        ref={stageRef}
        className="walk-stage"
        style={{ "--wh": layouts.wide.height, "--nh": layouts.narrow.height } as React.CSSProperties}
      >
        {shapes.map((shape) => (
          <svg key={shape} aria-hidden data-shape={shape} viewBox={`0 0 ${layouts[shape].width} ${layouts[shape].height}`} className="walk-line" fill="none">
            <clipPath id={`${id}-${shape}`}>
              <rect width={layouts[shape].width} height={0} />
            </clipPath>
            <g strokeLinecap="round" strokeWidth={shape === "wide" ? 4 : 3} strokeDasharray={shape === "wide" ? "0 13" : "0 9"}>
              <path d={toPathData(layouts[shape].curves)} className="stroke-foreground/30" />
              <path d={toPathData(layouts[shape].curves)} className="stroke-(--lettering)" clipPath={`url(#${id}-${shape})`} />
            </g>
          </svg>
        ))}

        {walker && (
          <div ref={figureRef} aria-hidden data-facing="front" className="walk-figure sticker grid *:[grid-area:1/1]" style={{ "--wx": layouts.wide.curves[0][0][0], "--nx": layouts.narrow.curves[0][0][0] } as React.CSSProperties}>
            {[walker.front, walker.back].map((cutout) => (
              <Image key={cutout.name} src={cutout.src} alt="" width={cutout.width} height={cutout.height} sizes="4rem" className="h-auto w-full" />
            ))}
          </div>
        )}

        {stops.map(({ moment, startsDay, photos, cutouts }, index) => {
          const [wide, narrow] = [layouts.wide.stops[index], layouts.narrow.stops[index]];
          return (
            <section key={moment.id} aria-label={moment.name ?? moment.time}>
              {cutouts.map((cutout, nth) => (
                <Sticker
                  key={cutout.name}
                  cutout={cutout}
                  sizes="14rem"
                  className="walk-box"
                  style={boxStyle(wide.stickers[nth], narrow.stickers[nth])}
                />
              ))}
              {photos.map((photo, nth) => (
                <Link
                  key={photo.id}
                  href={`${href}?photo=${photo.id}`}
                  data-narrow={narrow.prints[nth] ? undefined : "off"}
                  className="walk-box outline-offset-4 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-ring"
                  style={boxStyle(wide.prints[nth], narrow.prints[nth])}
                >
                  <PhotoPrint photo={photo} sizes="15rem" />
                </Link>
              ))}
              <h2 className="walk-box leading-snug" style={boxStyle(wide.label, narrow.label)}>
                {/* On paper of its own, so the walker passes behind the words. */}
                <span className="-ml-1 block w-fit bg-background px-1 text-sm text-muted-foreground tabular-nums">
                  {[startsDay && moment.dayLabel, moment.time].filter(Boolean).join(", ")}
                </span>
                {moment.name && <span className="-ml-1 block w-fit bg-background px-1 font-semibold">{moment.name}</span>}
              </h2>
            </section>
          );
        })}
      </div>
    </div>
  );
};
