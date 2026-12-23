import { TravelHeader } from "./travel-header";

/** Shown until the first `pnpm travel:import`. */
export const EmptyShelf = () => (
  <div className="travel min-h-svh">
    <TravelHeader current="/travel" />
    <p className="px-(--gutter) pt-10 text-lg">No trips yet. The first photos are on their way.</p>
  </div>
);
