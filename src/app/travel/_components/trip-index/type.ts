import type { TravelMomentModel } from "~/types";

export type TripIndexProps = {
  moments: TravelMomentModel[];
  className?: string;
};

export type UseTripIndexProps = Pick<TripIndexProps, "moments">;
