import fs from "node:fs";
import path from "node:path";
import { geoBounds, geoMercator, geoPath } from "d3-geo";
import type { MultiPoint } from "geojson";
import { cache } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { TravelCoordsModel, TravelIslandGroupModel, TravelMapModel, TripSummaryModel } from "~/types";

/** Longest side of the drawing in SVG units. */
const SIZE = 640;
/** Breathing room around the trips, in degrees. */
const MARGIN = 1.4;
/** One city break should still show the country around it. */
const MIN_SPAN = 9;
/** Countries up to this many degrees across are shown whole. Larger ones would shrink the trips to a dot. */
const WHOLE_COUNTRY_SPAN = 18;

/**
 * Natural Earth leaves the archipelagos out of its Vietnam shape, and at this
 * scale the islands would be under a pixel anyway, so they are drawn as dots.
 */
const VIETNAM_ISLANDS: { name: string; label: TravelCoordsModel; points: TravelCoordsModel[] }[] = [
  {
    name: "Hoàng Sa",
    label: [15.1, 112.1],
    points: [[16.83, 112.34], [16.53, 111.61], [15.78, 111.2], [16.67, 112.73], [16.45, 111.75]],
  },
  {
    name: "Trường Sa",
    label: [6.9, 113.1],
    points: [[8.64, 111.92], [11.43, 114.33], [10.18, 114.36], [9.88, 114.33], [10.37, 114.47], [7.87, 112.92], [8.85, 112.25]],
  },
];

type CountryProperties = { name: string };

const readCountries = cache(() => {
  // Read from disk instead of imported: TypeScript would infer a type for all 750 KB of it.
  const file = path.join(process.cwd(), "node_modules", "world-atlas", "countries-50m.json");
  const atlas = JSON.parse(fs.readFileSync(file, "utf8")) as Topology<{
    countries: GeometryCollection<CountryProperties>;
  }>;
  return feature(atlas, atlas.objects.countries).features;
});

/** The base map that fits every trip, wherever they are, projected at build time. */
export const getTravelMap = (trips: TripSummaryModel[]): TravelMapModel => {
  const countries = new Set(trips.map((trip) => trip.country));
  const islands = countries.has("Vietnam") ? VIETNAM_ISLANDS : [];

  const shapes = readCountries();
  const corners = shapes
    .filter((shape) => countries.has(shape.properties.name))
    .map((shape) => geoBounds(shape))
    .filter(([[west, south], [east, north]]) => Math.max(east - west, north - south) <= WHOLE_COUNTRY_SPAN)
    .flatMap(([[west, south], [east, north]]): TravelCoordsModel[] => [[south, west], [north, east]]);

  const points = [
    ...trips.map((trip) => trip.coords),
    ...corners,
    ...islands.flatMap((group) => [...group.points, group.label]),
  ];
  const lats = points.map(([lat]) => lat);
  const lngs = points.map(([, lng]) => lng);
  const span = (values: number[]) => {
    const [min, max] = [Math.min(...values), Math.max(...values)];
    const extra = Math.max(MARGIN, (MIN_SPAN - (max - min)) / 2);
    return [min - extra, max + extra];
  };
  const [south, north] = span(lats);
  const [west, east] = span(lngs);
  const frame: MultiPoint = { type: "MultiPoint", coordinates: [[west, south], [east, north]] };

  const projection = geoMercator().fitSize([SIZE, SIZE], frame);
  const project = ([lat, lng]: TravelCoordsModel) => {
    const [x, y] = projection([lng, lat]) ?? [0, 0];
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  };
  // `fitSize` centres the frame in a square; trim the square down to the frame.
  const topLeft = project([north, west]);
  const bottomRight = project([south, east]);
  const [tx, ty] = projection.translate();
  projection.translate([tx - topLeft.x, ty - topLeft.y]);
  const width = Math.round(bottomRight.x - topLeft.x);
  const height = Math.round(bottomRight.y - topLeft.y);
  projection.clipExtent([[-width * 0.25, -height * 0.1], [width * 1.25, height * 1.1]]);

  const draw = geoPath(projection).digits(1);
  const outline = (visited: boolean) =>
    shapes
      .filter((shape) => countries.has(shape.properties.name) === visited)
      .map((shape) => draw(shape) ?? "")
      .join("");

  return {
    width,
    height,
    visited: outline(true),
    neighbours: outline(false),
    islands: islands.map(
      (group): TravelIslandGroupModel => ({
        name: group.name,
        label: project(group.label),
        points: group.points.map(project),
      }),
    ),
    pins: trips.map((trip) => ({ slug: trip.slug, ...project(trip.coords) })),
  };
};
