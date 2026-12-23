"use client";

import Link from "next/link";
import { useId } from "react";
import { cn } from "~/lib/utils";
import type { TravelMapModel } from "~/types";

export type TravelMapProps = React.ComponentProps<"svg"> & {
  map: TravelMapModel;
  /** Where each pin leads, by trip slug. */
  links: Record<string, { place: string; href: string }>;
  active?: string;
  onPinEnter?: (slug: string) => void;
};

export const TravelMap = ({ map, links, active, onPinEnter, className, ...props }: TravelMapProps) => {
  const fade = useId();

  return (
    <svg
      viewBox={`0 0 ${map.width} ${map.height}`}
      role="group"
      aria-label="Map of the trips"
      className={cn("overflow-visible", className)}
      {...props}
    >
      <defs>
        <radialGradient id={`${fade}-gradient`}>
          <stop offset="45%" stopColor="white" />
          <stop offset="100%" stopColor="black" />
        </radialGradient>
        <mask id={fade} maskUnits="userSpaceOnUse" x={-map.width * 0.25} y={-map.height * 0.1} width={map.width * 1.5} height={map.height * 1.2}>
          <rect x={-map.width * 0.25} y={-map.height * 0.1} width={map.width * 1.5} height={map.height * 1.2} fill={`url(#${fade}-gradient)`} />
        </mask>
      </defs>

      <path d={map.neighbours} mask={`url(#${fade})`} className="fill-foreground/12 stroke-background" strokeWidth={1.5} />
      <path d={map.visited} className="fill-(--lettering)" />
      {map.islands.map((group) => (
        <g key={group.name} className="fill-foreground/50">
          {group.points.map((point) => (
            <circle key={`${point.x},${point.y}`} cx={point.x} cy={point.y} r={2.6} />
          ))}
          <text x={group.label.x} y={group.label.y} textAnchor="middle" paintOrder="stroke" strokeWidth={6} className="fill-muted-foreground stroke-background text-[17px]">
            {group.name}
          </text>
        </g>
      ))}

      {map.pins.map((pin) => {
        const link = links[pin.slug];
        const isActive = pin.slug === active;
        const flip = pin.x > map.width * 0.6;
        return (
          <Link
            key={pin.slug}
            href={link.href}
            aria-label={link.place}
            aria-current={isActive ? "true" : undefined}
            onPointerEnter={() => onPinEnter?.(pin.slug)}
            onFocus={() => onPinEnter?.(pin.slug)}
            className="group/pin outline-none"
            data-pin={pin.slug}
          >
            <circle cx={pin.x} cy={pin.y} r={20} fill="transparent" />
            <circle
              cx={pin.x}
              cy={pin.y}
              r={isActive ? 11 : 6.5}
              strokeWidth={4}
              className={cn(
                "stroke-background transition-[r,fill] duration-300 group-focus-visible/pin:stroke-ring",
                isActive ? "fill-primary" : "fill-foreground group-hover/pin:fill-primary",
              )}
            />
            <text
              x={pin.x + (flip ? -20 : 20)}
              y={pin.y + 7}
              textAnchor={flip ? "end" : "start"}
              paintOrder="stroke"
              strokeWidth={6}
              className="pointer-events-none fill-foreground stroke-background text-[21px] font-semibold opacity-0 transition-opacity group-hover/pin:opacity-100 group-focus-visible/pin:opacity-100"
            >
              {link.place}
            </text>
          </Link>
        );
      })}
    </svg>
  );
};
