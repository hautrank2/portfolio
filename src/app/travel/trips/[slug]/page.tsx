import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllTrips, getTrip } from "~/utils/travel";
import { inkStyle } from "~/utils/travel-view";
import { PhotoPrint } from "../../_components/photo-print";
import { TravelFooter } from "../../_components/travel-footer";
import { TravelHeader } from "../../_components/travel-header";
import { TripGallery } from "../../_components/trip-gallery";
import { TripIndex } from "../../_components/trip-index";
import { TripName } from "../../_components/trip-name";

export const dynamicParams = false;

export const generateStaticParams = () => getAllTrips().map(({ slug }) => ({ slug }));

export const generateMetadata = async ({ params }: PageProps<"/travel/trips/[slug]">): Promise<Metadata> => {
  const trip = getTrip((await params).slug);
  if (!trip) return {};
  return {
    title: `travel | ${trip.slug}`,
    description: trip.summary ?? `Photos from ${trip.place}.`,
    openGraph: { title: trip.place, images: [trip.opening[0].src] },
  };
};

const TripPage = async ({ params }: PageProps<"/travel/trips/[slug]">) => {
  const { slug } = await params;
  const trip = getTrip(slug);
  if (!trip) notFound();

  const trips = getAllTrips();
  const index = trips.findIndex((item) => item.slug === slug);
  const next = trips[index + 1] ?? trips[0];

  return (
    <div className="travel" style={inkStyle(trip.ink)}>
      <TravelHeader current={trip.slug} />
      <div className="lg:grid lg:grid-cols-[var(--rail)_minmax(0,1fr)]">
        <div className="px-(--gutter) pt-8 pb-6 lg:sticky lg:top-(--header) lg:flex lg:h-[calc(100svh-var(--header))] lg:flex-col lg:justify-between lg:gap-8 lg:py-8">
          <div>
            <TripName trip={trip} as="h1" className="text-[5.5rem] lg:text-[clamp(4.5rem,7vw,6.5rem)]" />
            <p className="mt-9 font-semibold">{[trip.region, trip.datesLabel].filter(Boolean).join(", ")}</p>
            {trip.summary && <p className="mt-1.5 max-w-[42ch] leading-relaxed text-pretty">{trip.summary}</p>}
          </div>
          <TripIndex moments={trip.moments} className="max-lg:hidden lg:min-h-0 lg:overflow-y-auto" />
        </div>
        <TripGallery trip={trip} />
      </div>

      {next.slug !== trip.slug && (
        <Link
          href={next.href}
          className="group mt-24 flex flex-wrap items-end gap-x-10 gap-y-6 px-(--gutter) py-6 outline-none focus-visible:bg-accent lg:mt-32"
        >
          <span>
            <span className="text-muted-foreground">{trips[index + 1] ? "Next, further south" : "Back up north"}</span>
            <TripName trip={next} className="mt-2 block text-[5.5rem] lg:text-[7rem]" />
          </span>
          <span className="flex flex-wrap gap-3">
            {next.opening.map((photo) => (
              <PhotoPrint key={photo.id} photo={photo} sizes="8rem" className="h-32 transition-transform duration-300 group-hover:-translate-y-0.5" />
            ))}
          </span>
        </Link>
      )}
      <TravelFooter className="mt-16" />
    </div>
  );
};

export default TripPage;
