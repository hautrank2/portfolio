/**
 * Lays the stops of a trip out along a winding line: small prints with room
 * around them, on alternating sides. Pure arithmetic in stage units, done once for
 * a wide page and once for a phone, so the static HTML is already complete.
 */

export type WalkShape = "wide" | "narrow";

export type WalkBox = { x: number; y: number; w: number };

export type WalkStop = {
  /** Width-to-height of every print and cut-out. */
  prints: number[];
  stickers: { ratio: number; leans: boolean }[];
};

export type WalkStopLayout = {
  label: WalkBox;
  /** `null` where the page is too narrow for it. */
  prints: (WalkBox | null)[];
  stickers: (WalkBox | null)[];
};

type Point = [x: number, y: number];
/** A cubic curve: start, two handles, end. */
type Curve = [Point, Point, Point, Point];

/** The line always runs downwards, so everything above a point on it has been walked. */
export type WalkLayout = { width: number; height: number; curves: Curve[]; stops: WalkStopLayout[] };

/** How far down the figure called `lean` its hand is. The rest of it hides behind the print. */
const LEAN = 0.765;

/** Heights and distances, varied by stop so that no two neighbours look the same. */
const shapeData = {
  wide: {
    width: 1200,
    anchors: [350, 270, 420, 310, 240],
    mains: [286, 250, 300, 264],
    others: [190, 150],
    drops: [0.42, 0.06, 0.5, 0.2],
    sticker: 150,
    room: 56,
    between: 24,
    label: { width: 300, height: 58 },
    gap: 92,
  },
  narrow: {
    width: 390,
    anchors: [42, 34, 50],
    mains: [204, 184, 214],
    others: [128],
    drops: [0.3, 0.05, 0.4, 0.15],
    sticker: 86,
    room: 34,
    between: 12,
    label: { width: 250, height: 62 },
    gap: 70,
  },
};

export const layOutWalk = (stops: WalkStop[], shape: WalkShape): WalkLayout => {
  const size = shapeData[shape];
  const pick = (values: number[], index: number) => values[index % values.length];
  const round = (value: number) => Math.round(value * 10) / 10;
  const laid: WalkStopLayout[] = [];
  const curves: Curve[] = [];
  let top = 0;
  let last: Point = [size.anchors[0], 0];
  const drawTo = (first: Point, second: Point, end: Point) => {
    curves.push([last, first, second, end]);
    last = end;
  };

  stops.forEach((stop, index) => {
    const anchor = pick(size.anchors, index);
    const height = pick(size.mains, index);
    const main = { x: anchor + size.room, y: top, w: height * stop.prints[0] };
    const lean = stop.stickers.find(({ leans }) => leans);
    const leanHeight = lean ? (main.w * 0.96) / lean.ratio : 0;
    main.y += leanHeight * LEAN;

    const boxes = { prints: [main] as (WalkBox | null)[], stickers: [] as (WalkBox | null)[] };
    let bottom = main.y + height + size.label.height;
    let x = main.x + main.w + size.between;
    let column = main.y + height * pick(size.drops, index);
    const keep = (box: WalkBox, boxHeight: number) => {
      bottom = Math.max(bottom, box.y + boxHeight);
      return box;
    };

    stop.prints.slice(1).forEach((ratio, nth) => {
      const own = size.others[nth];
      if (!own) return boxes.prints.push(null);
      const y = main.y + height * pick(size.drops, index + nth * 3);
      boxes.prints.push(keep({ x, y, w: own * ratio }, own));
      if (shape === "wide") x += own * ratio + size.between;
      else column = y + own + size.between;
    });

    let loose = 0;
    for (const { ratio, leans } of stop.stickers) {
      if (leans) {
        boxes.stickers.push({ x: main.x + main.w * 0.02, y: main.y - leanHeight * LEAN, w: main.w * 0.96 });
        continue;
      }
      const w = size.sticker * Math.min(1, ratio);
      const h = w / ratio;
      const nth = loose++;
      if (shape === "narrow") {
        boxes.stickers.push(keep({ x: Math.min(x, size.width - w - 14), y: column, w }, h));
        column += h + size.between;
      } else if (nth === 0) {
        boxes.stickers.push(keep({ x: anchor - size.room - w, y: main.y + height * 0.3, w }, h));
      } else {
        boxes.stickers.push(keep({ x: x + size.between, y: main.y + height * 0.24, w }, h));
      }
    }

    // Every other stop is the mirror image.
    const mirror = (box: WalkBox): WalkBox => {
      const flipped = index % 2 === 1 ? size.width - box.x - box.w : box.x;
      return { x: round(flipped), y: round(box.y), w: round(box.w) };
    };
    const printed = mirror(main);
    laid.push({
      prints: boxes.prints.map((box) => box && mirror(box)),
      stickers: boxes.stickers.map((box) => box && mirror(box)),
      label: { x: printed.x, y: round(main.y + height + 14), w: size.label.width },
    });

    const lineX = index % 2 === 1 ? size.width - anchor : anchor;
    const start = top + 24;
    const end = round(bottom - 8);
    const reach = (start - last[1]) * 0.85;
    drawTo([last[0], round(last[1] + reach)], [lineX, round(start - reach)], [lineX, start]);
    // A slight sway: a ruler never drew this line.
    drawTo([lineX - 16, round(start + (end - start) * 0.35)], [lineX + 16, round(start + (end - start) * 0.65)], [lineX, end]);
    top = Math.round(bottom + size.gap);
  });

  const height = top + size.gap * 0.5;
  const middle = size.width / 2;
  drawTo([last[0], height], [middle, last[1]], [middle, height]);
  return { width: size.width, height, curves, stops: laid };
};

export const toPathData = (curves: Curve[]) =>
  curves.map(([start, ...rest], index) => `${index === 0 ? `M${start.join(" ")}` : ""}C${rest.map((point) => point.join(" ")).join(" ")}`).join("");

/**
 * How much of the walker's pace follows the length of the line rather than its
 * height. At 0 he keeps one height on the screen but races across it; at 1 he walks
 * evenly and drifts out of view.
 */
const EVEN_PACE = 0.25;
const STEPS_PER_CURVE = 24;

export type WalkTrace = {
  x: number;
  y: number;
  /** Distance walked so far, in stage units. */
  length: number;
  /** Share of the scroll at which he gets here. */
  at: number;
}[];

/** The line as a list of close points. Worked out here because measuring an SVG path is slow. */
export const traceWalk = ({ curves, height }: WalkLayout): WalkTrace => {
  const points = [{ x: curves[0][0][0], y: curves[0][0][1], length: 0 }];
  for (const [a, b, c, d] of curves) {
    for (let step = 1; step <= STEPS_PER_CURVE; step++) {
      const t = step / STEPS_PER_CURVE;
      const u = 1 - t;
      const on = (axis: 0 | 1) => u ** 3 * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis];
      const [x, y] = [on(0), on(1)];
      const from = points[points.length - 1];
      points.push({ x, y, length: from.length + Math.hypot(x - from.x, y - from.y) });
    }
  }
  const total = points[points.length - 1].length;
  return points.map((point) => ({ ...point, at: (EVEN_PACE * point.length) / total + ((1 - EVEN_PACE) * point.y) / height }));
};

/** Where he is at a share of the scroll. */
export const walkTo = (trace: WalkTrace, share: number) => {
  const next = trace.findIndex(({ at }) => at >= share);
  if (next === 0) return trace[0];
  if (next < 0) return trace[trace.length - 1];
  const [a, b] = [trace[next - 1], trace[next]];
  const t = (share - a.at) / (b.at - a.at || 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, length: a.length + (b.length - a.length) * t };
};
