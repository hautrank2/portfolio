import type { TravelMapModel, TripSummaryModel } from "~/types";

export type DestinationListProps = {
  trips: TripSummaryModel[];
  map: TravelMapModel;
};

export type UseDestinationListProps = Pick<DestinationListProps, "trips">;

export type DestinationRowProps = {
  trip: TripSummaryModel;
  onActivate: () => void;
};
