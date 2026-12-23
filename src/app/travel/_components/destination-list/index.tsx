"use client";

import Link from "next/link";
import { cn } from "~/lib/utils";
import { photoCount } from "~/utils/travel-view";
import { PhotoPrint } from "../photo-print";
import { TravelHeader } from "../travel-header";
import { TravelMap } from "../travel-map";
import { TripName } from "../trip-name";
import { useDestinationList } from "./hook";
import type { DestinationListProps, DestinationRowProps } from "./type";

const DestinationRow = ({ trip, onActivate }: DestinationRowProps) => (
  <li data-row={trip.slug}>
    <Link
      href={trip.href}
      onPointerEnter={onActivate}
      onFocus={onActivate}
      className="group block rounded-sm outline-offset-8 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <TripName trip={trip} as="h2" className="w-fit text-[5.5rem] lg:text-[7rem]" />
      <span className="mt-7 block lg:mt-9">
        <span className="font-semibold">{[trip.region, trip.datesLabel].filter(Boolean).join(", ")}</span>
        <span className="block text-muted-foreground underline-offset-4 group-hover:underline">{photoCount(trip.photoCount)}</span>
      </span>
      <span className="mt-5 flex flex-wrap gap-3">
        {trip.preview.map((photo) => (
          <PhotoPrint key={photo.id} photo={photo} sizes="8rem" className="h-32 transition-transform duration-300 group-hover:-translate-y-0.5" />
        ))}
      </span>
    </Link>
  </li>
);

/** Every place with a handful of small prints, tied to its pin on the map by a dotted line. */
export const DestinationList = ({ trips, map }: DestinationListProps) => {
  const { rootRef, active, setActive, lines } = useDestinationList({ trips });

  return (
    <div ref={rootRef} className="relative lg:grid lg:min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col lg:sticky lg:top-0 lg:h-svh lg:pb-8">
        <TravelHeader current="/travel/destinations" />
        <h1 className="px-(--gutter) pt-2 text-lg">
          {trips.length === 1 ? "One destination so far" : `${trips.length} destinations, north to south`}
        </h1>
        <TravelMap
          map={map}
          active={active}
          onPinEnter={setActive}
          links={Object.fromEntries(trips.map((trip) => [trip.slug, { place: trip.place, href: trip.href }]))}
          className="relative z-10 my-6 h-80 w-full px-(--gutter) lg:h-auto lg:min-h-0 lg:flex-1"
        />
      </div>

      <ul className="space-y-20 px-(--gutter) pt-6 pb-20 lg:self-center lg:py-28">
        {trips.map((trip) => (
          <DestinationRow key={trip.slug} trip={trip} onActivate={() => setActive(trip.slug)} />
        ))}
      </ul>

      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full max-lg:hidden" fill="none" strokeWidth={4} strokeLinecap="round" strokeDasharray="0 12">
        {lines.map((line) => (
          <path key={line.slug} d={line.d} className={cn("transition-[stroke] duration-300", line.slug === active ? "stroke-(--lettering)" : "stroke-foreground/30")} />
        ))}
      </svg>
    </div>
  );
};
