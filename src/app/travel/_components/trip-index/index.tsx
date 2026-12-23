"use client";

import { cn } from "~/lib/utils";
import { useTripIndex } from "./hook";
import type { TripIndexProps } from "./type";

/** The trip as a timetable. It marks where the page is, and each line jumps there. */
export const TripIndex = ({ moments, className }: TripIndexProps) => {
  const { days, activeId } = useTripIndex({ moments });

  return (
    <nav aria-label="Moments of the trip" className={cn("text-[0.9375rem]", className)}>
      {days.map(([day, items]) => (
        <section key={day} className="not-first:mt-3">
          {day && <h2 className="font-semibold">{day}</h2>}
          <ol>
            {items.map((moment) => (
              <li key={moment.id}>
                <a
                  href={`#moment-${moment.id}`}
                  aria-current={moment.id === activeId ? "location" : undefined}
                  className={cn(
                    "grid grid-cols-[3.25rem_minmax(0,1fr)] py-0.5 underline-offset-4 transition-colors hover:text-foreground hover:underline",
                    moment.id === activeId ? "font-semibold text-primary" : "text-muted-foreground",
                  )}
                >
                  <span className="tabular-nums">{moment.time}</span>
                  <span>{moment.name}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </nav>
  );
};
