/**
 * Tips a trip's photos out over a page: sizes, places and angles are random, but no
 * photo is buried under another and near-identical ones do not end up side by side.
 *
 * The same seed always gives the same mess, so a rebuild does not change the page.
 */

/** The page is laid out once per width: a phone, a tablet and a desktop. */
export type ScatterShape = "narrow" | "medium" | "wide";

/** What lies on the page, as far as the layout cares. */
export type ScatterPiece = {
  /** Width over height. */
  ratio: number;
  /** Pieces that look alike share a group, and are kept apart. */
  group: string;
  /** Cut-outs are smaller than photos and fill what is left. */
  loose?: boolean;
};

/** Left, top and width, in units of the stage. The height follows from the ratio. */
export type ScatterBox = { x: number; y: number; w: number };

export type ScatterStage = {
  height: number;
  /** One per piece, in the order they were given. */
  boxes: ScatterBox[];
  /** The clearing the place name stands in. */
  name: ScatterBox & { h: number };
};

export type Scatter = {
  stages: Record<ScatterShape, ScatterStage>;
  /** Degrees each piece is turned. */
  turns: number[];
  /** Which piece lies on which: 1 is the bottom one. */
  depths: number[];
};

type StageSpec = {
  width: number;
  /** Smallest and largest photo. Kept under 230 px on screen: these are phone photos. */
  photo: [number, number];
  /** Longest side of a cut-out. */
  loose: [number, number];
  /** Size of the clearing for the name, and how far down it starts. */
  name: { w: number; h: number; top: number };
  /** Share of the page that is covered. Above 1 everything has to overlap. */
  fill: number;
};

const specs: Record<ScatterShape, StageSpec> = {
  narrow: { width: 390, photo: [118, 178], loose: [68, 108], name: { w: 352, h: 276, top: 176 }, fill: 0.96 },
  medium: { width: 760, photo: [112, 176], loose: [70, 116], name: { w: 520, h: 330, top: 190 }, fill: 0.92 },
  wide: { width: 1200, photo: [118, 196], loose: [78, 130], name: { w: 640, h: 370, top: 190 }, fill: 0.9 },
};

/** How much of its side a piece may slide under its neighbour, and under the name. */
const OVERLAP = 0.17;
const NAME_OVERLAP = 0.02;
const MAX_TURN = 9;
const ROUNDS = 140;
const SPOTS = 14;
/** Side of a square of page that looks empty when nothing lies in it. */
const PATCH = 70;

/** Mulberry32: small, fast, and the same everywhere. */
const randomFrom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

type Random = () => number;

const shuffled = <T>(items: T[], random: Random): T[] => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
};

/** Evenly spread between 0 and 1, handed out in random order: there are always some big ones and some small ones. */
const spread = (count: number, random: Random) =>
  shuffled(
    Array.from({ length: count }, (_, index) => (count > 1 ? index / (count - 1) : 0.5)),
    random,
  );

const round = (value: number) => Math.round(value * 10) / 10;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/** A piece while it is being pushed around, by its middle. */
type Body = { x: number; y: number; w: number; h: number };

const sharedArea = (a: Body, b: Body) =>
  Math.max(0, (a.w + b.w) / 2 - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 - Math.abs(a.y - b.y));

/** Drops the pieces one by one, each where the page is still emptiest out of a few random spots. */
const drop = (sizes: { w: number; h: number }[], stage: { width: number; height: number }, name: Body, random: Random): Body[] => {
  const bodies: Body[] = [];
  for (const { w, h } of sizes) {
    const spots = Array.from({ length: SPOTS }, () => ({ w, h, x: w / 2 + random() * (stage.width - w), y: h / 2 + random() * (stage.height - h) }));
    const emptiness = spots.map((spot) => {
      const distances = bodies.map((body) => {
        const [dx, dy] = [(spot.x - body.x) / (w + body.w), (spot.y - body.y) / (h + body.h)];
        return dx * dx + dy * dy;
      });
      return Math.min(4, ...distances) - (sharedArea(spot, name) / (w * h)) * 4;
    });
    bodies.push(spots[emptiness.indexOf(Math.max(...emptiness))]);
  }
  return bodies;
};

/**
 * Pushes every body off its neighbours, a little further than it has to, so the gaps
 * even out as well. Two bodies move along the side they overlap least on.
 */
const settle = (bodies: Body[], stage: { width: number; height: number }, name: Body) => {
  for (let step = 0; step < ROUNDS; step++) {
    // Loose at first, strict at the end.
    const slack = 1 + 0.22 * (1 - step / ROUNDS);

    for (let one = 0; one < bodies.length; one++) {
      const a = bodies[one];
      for (let two = one + 1; two < bodies.length; two++) {
        const b = bodies[two];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const overX = ((a.w + b.w) / 2) * (1 - OVERLAP) * slack - Math.abs(dx);
        const overY = ((a.h + b.h) / 2) * (1 - OVERLAP) * slack - Math.abs(dy);
        if (overX <= 0 || overY <= 0) continue;
        if (overX < overY) {
          const push = (overX / 2) * 0.55 * (dx < 0 ? -1 : 1);
          a.x -= push;
          b.x += push;
        } else {
          const push = (overY / 2) * 0.55 * (dy < 0 ? -1 : 1);
          a.y -= push;
          b.y += push;
        }
      }
    }

    for (const body of bodies) {
      const [dx, dy] = [body.x - name.x, body.y - name.y];
      const overX = (name.w + body.w) / 2 - body.w * NAME_OVERLAP - Math.abs(dx);
      const overY = (name.h + body.h) / 2 - body.h * NAME_OVERLAP - Math.abs(dy);
      if (overX > 0 && overY > 0) {
        // On a phone there is no room beside the name, and not always enough above it.
        const fitsBeside = (stage.width - name.w) / 2 > body.w * 0.8;
        const fitsAbove = name.y - name.h / 2 > body.h * 0.85;
        if (overX < overY && fitsBeside) body.x += overX * (dx < 0 ? -1 : 1);
        else body.y += dy < 0 && fitsAbove ? -overY : (name.h + body.h) / 2 - body.h * NAME_OVERLAP - dy;
      }
      body.x = clamp(body.x, body.w / 2, stage.width - body.w / 2);
      body.y = clamp(body.y, body.h / 2, stage.height - body.h / 2);
    }
  }
};

/** What is wrong with a layout: pieces buried under others or lying on the name, and bare patches of page. */
const flaws = (bodies: Body[], stage: { width: number; height: number }, name: Body) => {
  let score = 0;
  bodies.forEach((a, index) => {
    for (const b of bodies.slice(index + 1)) {
      const share = sharedArea(a, b) / Math.min(a.w * a.h, b.w * b.h);
      // Corners may touch. From a fifth on, a photo starts to disappear.
      score += share * share + Math.max(0, share - 0.2) * 12;
    }
    score += Math.max(0, sharedArea(a, name) / (a.w * a.h) - 0.08) * 12;
  });

  const things = [...bodies, name];
  for (let x = PATCH / 2; x < stage.width; x += PATCH) {
    for (let y = PATCH / 2; y < stage.height; y += PATCH) {
      const patch: Body = { x, y, w: PATCH, h: PATCH };
      if (!things.some((thing) => sharedArea(patch, thing) > 0)) score += 0.7;
    }
  }
  return score;
};

/** Trades places between pieces of one format until those of a group lie far apart. */
const keepApart = (order: number[], bodies: Body[], pieces: ScatterPiece[]) => {
  const pull = (slot: number, piece: number) =>
    order.reduce((sum, other, at) => {
      if (at === slot || other === piece || pieces[other].group !== pieces[piece].group) return sum;
      const [dx, dy] = [bodies[slot].x - bodies[at].x, bodies[slot].y - bodies[at].y];
      return sum + 1 / (dx * dx + dy * dy + 1);
    }, 0);

  for (let pass = 0; pass < 6; pass++) {
    for (let one = 0; one < order.length; one++) {
      for (let two = one + 1; two < order.length; two++) {
        const [a, b] = [pieces[order[one]], pieces[order[two]]];
        if (a.loose || b.loose || a.group === b.group || Math.abs(a.ratio - b.ratio) > 0.02) continue;
        const now = pull(one, order[one]) + pull(two, order[two]);
        [order[one], order[two]] = [order[two], order[one]];
        if (pull(one, order[one]) + pull(two, order[two]) >= now) [order[one], order[two]] = [order[two], order[one]];
      }
    }
  }
};

const layOut = (pieces: ScatterPiece[], shape: ScatterShape, random: Random, tosses: number): ScatterStage => {
  const spec = specs[shape];
  const photos = spread(pieces.filter((piece) => !piece.loose).length, random);
  const loose = spread(pieces.length - photos.length, random);

  const sizes = pieces.map((piece) => {
    if (piece.loose) {
      const longest = spec.loose[0] + (loose.pop() ?? 0) * (spec.loose[1] - spec.loose[0]);
      return { w: longest * Math.min(1, piece.ratio), h: longest / Math.max(1, piece.ratio) };
    }
    const w = spec.photo[0] + (photos.pop() ?? 0) * (spec.photo[1] - spec.photo[0]);
    // A tall photo at the width of the others would be the largest one on the page.
    const fitted = w * Math.min(1, Math.sqrt(piece.ratio / 0.75));
    return { w: fitted, h: fitted / piece.ratio };
  });

  const covered = sizes.reduce((sum, { w, h }) => sum + w * h, 0);
  const height = Math.max(spec.name.top + spec.name.h, (covered / spec.fill + spec.name.w * spec.name.h) / spec.width);
  const stage = { width: spec.width, height };
  const name: Body = { x: spec.width / 2, y: spec.name.top + spec.name.h / 2, w: spec.name.w, h: spec.name.h };

  // A few throws, and the tidiest mess wins.
  let best: { bodies: Body[]; score: number } | undefined;
  for (let toss = 0; toss < tosses; toss++) {
    const bodies = drop(sizes, stage, name, random);
    settle(bodies, stage, name);
    const score = flaws(bodies, stage, name);
    if (!best || score < best.score) best = { bodies, score };
  }
  const bodies = best?.bodies ?? [];

  const order = pieces.map((_, index) => index);
  keepApart(order, bodies, pieces);
  const slotOf = new Map(order.map((piece, slot) => [piece, slot]));

  return {
    height: round(height),
    name: { x: round(name.x - name.w / 2), y: spec.name.top, w: name.w, h: name.h },
    boxes: pieces.map((_, index) => {
      const { x, y, w, h } = bodies[slotOf.get(index) ?? index];
      return { x: round(x - w / 2), y: round(y - h / 2), w: round(w) };
    }),
  };
};

/** `tosses` is how many times it tries per width before settling for the best one. */
export const scatter = (pieces: ScatterPiece[], seed: number, tosses = 12): Scatter => {
  const random = randomFrom(seed);
  // Cut-outs are small, so they go on top of the photos.
  const depths = shuffled(
    pieces.map((_, index) => index),
    random,
  ).sort((a, b) => Number(pieces[a].loose ?? false) - Number(pieces[b].loose ?? false));

  return {
    turns: pieces.map(() => round((random() * 2 - 1) * MAX_TURN)),
    depths: pieces.map((_, index) => depths.indexOf(index) + 1),
    stages: {
      narrow: layOut(pieces, "narrow", random, tosses),
      medium: layOut(pieces, "medium", random, tosses),
      wide: layOut(pieces, "wide", random, tosses),
    },
  };
};
