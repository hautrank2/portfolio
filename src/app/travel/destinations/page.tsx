import type { Metadata } from "next";
import { getTripSummaries } from "~/utils/travel";
import { getTravelMap } from "~/utils/travel-map";
import { inkStyle } from "~/utils/travel-view";
import { DestinationList } from "../_components/destination-list";
import { EmptyShelf } from "../_components/empty-shelf";
import { TravelFooter } from "../_components/travel-footer";
import { TravelHeader } from "../_components/travel-header";

export const metadata: Metadata = {
  title: "travel | destinations",
  description: "Every place in the travel gallery, on a map.",
};

const DestinationsPage = () => {
  const trips = getTripSummaries();
  if (trips.length === 0) return <EmptyShelf />;

  return (
    <div className="travel" style={inkStyle(trips[0].ink)}>
      <TravelHeader />
      <DestinationList trips={trips} map={getTravelMap(trips)} />
      <TravelFooter />
    </div>
  );
};

export default DestinationsPage;
