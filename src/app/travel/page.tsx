import type { Metadata } from "next";
import Link from "next/link";
import type { TripModel } from "~/types";
import { getLatestTrip } from "~/utils/travel";
import { inkStyle, looseCutouts } from "~/utils/travel-view";
import { EmptyShelf } from "./_components/empty-shelf";
import { TravelFooter } from "./_components/travel-footer";
import { TravelHeader } from "./_components/travel-header";
import { TripName } from "./_components/trip-name";
import { TripWalk } from "./_components/trip-walk";
import type { TripWalkStop } from "./_components/trip-walk/type";

export const metadata: Metadata = {
  title: "travel",
  description: "Hậu Trần's travel photos: the places, the food, and a few of me.",
};

/** Up to three prints per stop, spread over the photos taken there. Fewer where cut-outs lie as well. */
const toStops = ({ moments, photos, cutouts }: TripModel): TripWalkStop[] =>
  moments.map((moment, index) => {
    const pieces = looseCutouts(cutouts, moment.id);
    const taken = photos.filter((photo) => photo.momentId === moment.id);
    const count = Math.min(taken.length, pieces.length > 0 ? 2 : 3);
    return {
      moment,
      startsDay: moment.dayLabel !== moments[index - 1]?.dayLabel,
      photos: Array.from({ length: count }, (_, nth) => taken[Math.round((nth * (taken.length - 1)) / Math.max(1, count - 1))]),
      cutouts: pieces,
    };
  });

/** The latest trip on one long journal page: its name, then a walk past every stop. */
const TravelPage = () => {
  const trip = getLatestTrip();
  if (!trip) return <EmptyShelf />;

  const [front, back] = ["front", "back"].map((name) => trip.cutouts.find((cutout) => cutout.name === name));
  const words = trip.place.split(/\s+/);

  return (
    <div className="travel overflow-x-clip" style={inkStyle(trip.ink)}>
      <TravelHeader current="/travel" />
      <div className="mx-auto max-w-[90rem] px-(--gutter) pt-[clamp(3.5rem,7vw,6.5rem)] [container-type:inline-size]">
        <TripName
          trip={trip}
          as="h1"
          withFigures
          // A phone stacks the words, so there the longest one sets the size.
          className="text-[calc(var(--fit-word)*1cqw)] sm:text-[calc(var(--fit-line)*1cqw)]"
          style={{ "--fit-word": 100 / (Math.max(...words.map((word) => word.length)) * 0.5), "--fit-line": 90 / (trip.place.length * 0.44) } as React.CSSProperties}
        />
        <div className="mt-[clamp(3.5rem,6cqw,5.5rem)] max-w-[34ch]">
          <p className="font-semibold">{[trip.region, trip.datesLabel].filter(Boolean).join(", ")}</p>
          {trip.summary && <p className="mt-1.5 text-lg leading-relaxed text-pretty">{trip.summary}</p>}
        </div>
      </div>

      <div className="pt-28 md:pt-20 lg:pt-10">
        <TripWalk stops={toStops(trip)} href={trip.href} walker={front && back && { front, back }} />
      </div>

      <p className="px-(--gutter) pt-4 pb-24 text-center">
        <Link
          href={trip.href}
          className="travel-name text-4xl text-primary underline decoration-[0.08em] underline-offset-[0.18em] outline-offset-8 hover:decoration-[0.14em] focus-visible:outline-2 focus-visible:outline-ring lg:text-5xl"
        >
          All {trip.photoCount} photos
        </Link>
      </p>
      <TravelFooter />
    </div>
  );
};

export default TravelPage;
