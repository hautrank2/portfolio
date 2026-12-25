import type { Metadata } from "next";
import Link from "next/link";
import { getLatestTrip } from "~/utils/travel";
import { scatter } from "~/utils/travel-scatter";
import { inkStyle, photoCount, toScatterPieces } from "~/utils/travel-view";
import { EmptyShelf } from "./_components/empty-shelf";
import { TravelFooter } from "./_components/travel-footer";
import { TravelHeader } from "./_components/travel-header";
import { TripName } from "./_components/trip-name";
import { TripScatter } from "./_components/trip-scatter";

export const metadata: Metadata = {
  title: "travel",
  description: "Hậu Trần's travel photos: the places, the food, and a few of me.",
};

/** Another number is another mess. The page has time for more tries than the shuffle button does. */
const FIRST_THROW = { seed: 5, tosses: 60 };

/** Every photo of the latest trip at once, tipped out around its name. */
const TravelPage = () => {
  const trip = getLatestTrip();
  if (!trip) return <EmptyShelf />;

  return (
    <div className="travel overflow-x-clip" style={inkStyle(trip.ink)}>
      <TravelHeader current={trip.slug} />
      <div className="mx-auto max-w-[90rem] px-(--gutter) pt-6 lg:pt-8">
        <TripScatter trip={trip} initial={scatter(toScatterPieces(trip), FIRST_THROW.seed, FIRST_THROW.tosses)}>
          <TripName
            trip={trip}
            as="h1"
            withFigures
            className="scatter-lettering"
            // How wide the name is in em of its own size.
            style={{ "--em": trip.place.length * 0.465 } as React.CSSProperties}
          />
          <p className="pl-3 font-semibold">{[trip.region, trip.datesLabel].filter(Boolean).join(", ")}</p>
          <p className="pl-3 text-muted-foreground">{photoCount(trip.photoCount)}, in no order. Drag them around.</p>
        </TripScatter>
      </div>

      <p className="px-(--gutter) pt-16 pb-10 text-center">
        <Link href={trip.href} className="underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
          See them in order instead
        </Link>
      </p>
      <TravelFooter />
    </div>
  );
};

export default TravelPage;
