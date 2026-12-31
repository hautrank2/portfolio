import portrait from "./portrait.json";
import type { Dot, Scene, SceneId } from "./type";

/** As many as the markers on the VMS map. */
export const DOT_COUNT = 2000;

const TAU = Math.PI * 2;
const range = (length: number) => Array.from({ length }, (_, index) => index);

/** Seeded, so a scene looks the same on every visit. */
const createRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

/** Exactly `DOT_COUNT` dots: thins a longer list evenly, hides the spares of a shorter one. */
const fit = (dots: Dot[]): Dot[] =>
  range(DOT_COUNT).map((index) => {
    if (dots.length >= DOT_COUNT) return dots[Math.floor((index * dots.length) / DOT_COUNT)] ?? { x: 500, y: 500, r: 0 };
    return dots[index] ?? { ...(dots[index % Math.max(1, dots.length)] ?? { x: 500, y: 500 }), r: 0 };
  });

const frame = (x: number, y: number, w: number, h: number, count: number, r: number): Dot[] =>
  range(count).map((index) => {
    const at = (index / count) * 2 * (w + h);
    if (at < w) return { x: x + at, y, r };
    if (at < w + h) return { x: x + w, y: y + at - w, r };
    if (at < 2 * w + h) return { x: x + w - (at - w - h), y: y + h, r };
    return { x, y: y + h - (at - 2 * w - h), r };
  });

const row = (x: number, y: number, length: number, step: number, r: number, accent = false): Dot[] =>
  range(Math.max(1, Math.floor(length / step))).map((index) => ({ x: x + index * step, y, r, accent }));

const portraitScene = (): Scene => ({
  dots: range(DOT_COUNT).map((index) => ({
    x: (portrait[index * 3] ?? 0) + 60,
    y: portrait[index * 3 + 1] ?? 0,
    r: (portrait[index * 3 + 2] ?? 0) / 10,
  })),
});

const planScene = (): Scene => {
  const random = createRandom(7);
  return {
    dots: range(DOT_COUNT).map((index) => {
      if (index % 2) {
        const slot = (index - 1) / 2;
        return { x: 560 + (slot % 25) * 16.5, y: 180 + Math.floor(slot / 25) * 16.5, r: 5, accent: slot % 25 === 0 };
      }
      const angle = random() * TAU;
      const reach = Math.sqrt(random());
      return { x: 250 + Math.cos(angle) * reach * 230, y: 500 + Math.sin(angle) * reach * 360, r: 1.5 + random() * 7 };
    }),
    move: (index, seconds, dot) =>
      index % 2 ? dot : { x: dot.x + Math.sin(seconds * 0.9 + index) * 9, y: dot.y + Math.cos(seconds * 0.7 + index * 1.7) * 9 },
  };
};

/** One row a month since the internship began, one dot a day. */
const daysScene = (): Scene => {
  const now = new Date();
  const months = (now.getFullYear() - 2023) * 12 + now.getMonth() - 2 + 1;
  const height = Math.min(24, 920 / months);
  const dots = range(months).flatMap((month) => {
    const last = new Date(2023, 2 + month + 1, 0).getDate();
    const days = month === months - 1 ? now.getDate() : last;
    return range(days).map((day) => ({ x: 110 + day * 26, y: 40 + month * height, r: Math.min(8, height * 0.36), accent: month < 7 }));
  });
  return { dots: fit(dots) };
};

const streamsScene = (): Scene => ({
  dots: fit(range(32).flatMap((index) => {
    const x = 22 + (index % 8) * 121;
    const y = 200 + Math.floor(index / 8) * 152;
    return [
      ...frame(x, y, 104, 134, 46, 3.4),
      { x: x + 16, y: y + 18, r: 7, accent: true },
      ...range(15).map((dot) => ({ x: x + 20 + (dot % 5) * 16, y: y + 62 + Math.floor(dot / 5) * 20, r: 2 + ((dot * 7 + index * 5) % 6) })),
    ];
  })),
  // Each camera flickers at its own pace, the way a wall of video does.
  move: (index, seconds, dot) => ({ ...dot, r: index % 62 > 46 ? dot.r * (0.7 + 0.5 * Math.abs(Math.sin(seconds * 1.6 + index * 0.37))) : dot.r }),
});

const floorScene = (): Scene => {
  const robots = range(6).flatMap((robot) =>
    range(16).map((dot) => ({ x: 120 + (dot % 4) * 11, y: 242 + robot * 100 + Math.floor(dot / 4) * 11, r: 6, accent: true })));
  const racks = range(7).flatMap((line) =>
    range(4).flatMap((block) => range(42).map((dot) => ({ x: 130 + block * 195 + (dot % 14) * 12.5, y: 196 + line * 100 + Math.floor(dot / 14) * 12.5, r: 4.4 }))));
  return {
    dots: fit([...robots, ...frame(60, 130, 880, 740, 420, 4), ...racks]),
    move: (index, seconds, dot) => {
      if (index >= robots.length) return dot;
      const robot = Math.floor(index / 16);
      const travel = (1 - Math.cos(seconds * (0.35 + robot * 0.06) + robot * 1.3)) / 2;
      return { x: dot.x + travel * 720, y: dot.y };
    },
  };
};

const cityScene = (): Scene => {
  const random = createRandom(21);
  let x = 40;
  const dots: Dot[] = [];
  while (x < 940) {
    const columns = 3 + Math.floor(random() * 4);
    const floors = 8 + Math.floor(random() ** 1.4 * 40);
    for (let floor = 0; floor < floors; floor++) {
      for (let column = 0; column < columns; column++) {
        dots.push({ x: x + column * 15, y: 880 - floor * 15, r: random() > 0.25 ? 5.4 : 2, accent: random() > 0.94 });
      }
    }
    x += columns * 15 + 14;
  }
  return { dots: fit(dots), move: (index, seconds, dot) => (dot.accent ? { ...dot, r: 4 + 4 * Math.abs(Math.sin(seconds + index)) } : dot) };
};

const metersScene = (): Scene => ({
  dots: range(DOT_COUNT).map((index) => {
    const line = index % 4;
    return { x: 40 + (Math.floor(index / 4) / 500) * 920, y: 200 + line * 200, r: 4.6, accent: line === 0 };
  }),
  move: (index, seconds, dot) => {
    const line = index % 4;
    const phase = dot.x / (46 + line * 23) - seconds * (1.5 - line * 0.25);
    return { x: dot.x, y: dot.y + Math.sin(phase) * (54 - line * 8) + Math.sin(phase * 2.7) * 16 };
  },
});

const lakeScene = (): Scene => {
  const random = createRandom(33);
  return {
    dots: range(DOT_COUNT).map((index) => {
      if (index < 500) return { x: 40 + random() * 920, y: 60 + random() * 330, r: 2 + random() * 6, accent: random() > 0.9 };
      const slot = index - 500;
      return { x: 40 + (slot % 60) * 15.6, y: 460 + Math.floor(slot / 60) * 20, r: 2.6 + Math.floor(slot / 60) * 0.19 };
    }),
    move: (index, seconds, dot) => {
      if (index < 500) return { x: dot.x, y: dot.y + ((seconds * 26 + index * 7) % 60) - 30 };
      const depth = Math.floor((index - 500) / 60);
      return { x: dot.x, y: dot.y + Math.sin(dot.x / 80 + seconds * 1.1 + depth * 0.35) * Math.max(0, 22 - depth * 1.5) };
    },
  };
};

const hubs: [number, number][] = [[190, 200], [500, 130], [820, 230], [870, 600], [640, 860], [280, 830], [120, 540]];

const agentsScene = (): Scene => {
  const random = createRandom(5);
  const cloud = (x: number, y: number, reach: number, r: number, accent = false): Dot => {
    const angle = random() * TAU;
    const at = Math.sqrt(random()) * reach;
    return { x: x + Math.cos(angle) * at, y: y + Math.sin(angle) * at, r, accent };
  };
  return {
    dots: range(DOT_COUNT).map((index) => {
      if (index < 110) return cloud(500, 490, 46, 6, true);
      const [x, y] = hubs[index % hubs.length] ?? [500, 500];
      return cloud(x, y, 104, 3 + random() * 4);
    }),
    links: [1, 3, 5].map((hub) => [500, 490, hubs[hub]?.[0] ?? 0, hubs[hub]?.[1] ?? 0]),
    move: (index, seconds, dot) => ({ x: dot.x + Math.sin(seconds + index) * 4, y: dot.y + Math.cos(seconds * 0.8 + index) * 4 }),
  };
};

const windowsScene = (): Scene => {
  const random = createRandom(11);
  const panes: [number, number, number, number][] = [[50, 130, 560, 440], [650, 130, 300, 440], [50, 610, 900, 260]];
  return {
    dots: fit(panes.flatMap(([x, y, w, h]) => [
      ...frame(x, y, w, h, Math.floor((w + h) / 6), 4),
      ...row(x + 10, y + 44, w - 14, 12, 3),
      ...range(3).map((dot) => ({ x: x + 24 + dot * 22, y: y + 22, r: 7, accent: true })),
      ...range(Math.floor((h - 80) / 24)).flatMap((line) => row(x + 28 + (line % 3) * 24, y + 74 + line * 24, (w - 130) * (0.3 + random() * 0.7), 10, 3.6)),
    ])),
  };
};

const spiralScene = (): Scene => ({
  dots: range(DOT_COUNT).map((index) => {
    const at = index / DOT_COUNT;
    const angle = Math.sqrt(at) * TAU * 7;
    const reach = 30 + Math.sqrt(at) * 430;
    return { x: 500 + Math.cos(angle) * reach, y: 500 + Math.sin(angle) * reach, r: index % 53 < 2 ? 12 : 4, accent: index % 53 < 2 };
  }),
  move: (_, seconds, dot) => {
    const turn = seconds * 0.12;
    const x = dot.x - 500;
    const y = dot.y - 500;
    return { x: 500 + x * Math.cos(turn) - y * Math.sin(turn), y: 500 + x * Math.sin(turn) + y * Math.cos(turn) };
  },
});

const ticketsScene = (): Scene => ({
  dots: fit([
    ...frame(40, 190, 610, 560, 330, 4),
    ...row(52, 246, 590, 12, 3),
    ...range(9).flatMap((line) => [
      { x: 80, y: 296 + line * 49, r: 11, accent: line % 3 === 0 },
      ...row(116, 288 + line * 49, 480 - ((line * 67) % 190), 10, 4),
      ...row(116, 304 + line * 49, 260 - ((line * 41) % 120), 10, 2.6),
    ]),
    ...frame(710, 290, 240, 460, 220, 4.6),
    ...range(6).flatMap((line) => [
      { x: 744, y: 350 + line * 62, r: 11, accent: line % 3 === 0 },
      ...row(776, 342 + line * 62, 150 - ((line * 37) % 60), 10, 4),
      ...row(776, 358 + line * 62, 90, 10, 2.6),
    ]),
  ]),
});

const ballScene = (): Scene => {
  const golden = (1 + Math.sqrt(5)) / 2;
  const long = Math.hypot(1, golden);
  // A football's twelve black patches sit on the corners of an icosahedron.
  const patches = [-1, 1].flatMap((a) => [-golden, golden].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]].map((point) => point.map((value) => value / long))));
  const sphere = range(DOT_COUNT).map((index) => {
    const y = 1 - (2 * (index + 0.5)) / DOT_COUNT;
    const ring = Math.sqrt(1 - y * y);
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const point = [Math.cos(angle) * ring, y, Math.sin(angle) * ring];
    const patch = patches.some((corner) => point.reduce((sum, value, axis) => sum + value * (corner[axis] ?? 0), 0) > 0.94);
    return { point, patch };
  });
  return {
    dots: sphere.map(({ point, patch }) => ({ x: 500 + (point[0] ?? 0) * 420, y: 500 + (point[1] ?? 0) * 420, r: patch ? 13 : 3, accent: false })),
    move: (index, seconds, dot) => {
      const [x = 0, y = 0, z = 0] = sphere[index]?.point ?? [];
      const turn = seconds * 0.5;
      const depth = z * Math.cos(turn) - x * Math.sin(turn);
      return { x: 500 + (x * Math.cos(turn) + z * Math.sin(turn)) * 420, y: 500 + y * 420, r: depth > -0.05 ? dot.r * (0.45 + 0.55 * Math.max(0, depth)) : 0 };
    },
  };
};

const skillsScene = (counts: number[]): Scene => {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const each = Math.floor(DOT_COUNT / Math.max(1, total));
  const width = 920 / Math.max(1, counts.length);
  const rows = Math.ceil(each / 8);
  const step = Math.min((width - 24) / 8, 880 / (Math.max(1, ...counts) * (rows + 1.4)));
  return {
    dots: fit(counts.flatMap((count, column) => range(count).flatMap((item) => range(each).map((dot) => ({
      x: 40 + column * width + (dot % 8) * step,
      y: 930 - item * (rows + 1.4) * step - Math.floor(dot / 8) * step,
      r: step * 0.4,
      accent: item === count - 1 && column === 4,
    }))))),
  };
};

const papersScene = (): Scene => ({
  dots: fit(([[60, 90, 520, 380], [630, 90, 310, 380], [60, 530, 270, 380], [365, 530, 270, 380], [670, 530, 270, 380]] as const).flatMap(([x, y, w, h]) => [
    ...frame(x, y, w, h, Math.floor((w + h) / 5), 4),
    ...range(6).flatMap((line) => row(x + 34, y + 60 + line * 32, (w - 70) * (line === 0 ? 0.6 : 1 - ((line * 29) % 40) / 100), 11, line === 0 ? 5.4 : 3)),
    ...range(38).map((dot) => {
      const at = Math.sqrt(dot / 38) * 34;
      return { x: x + w - 66 + Math.cos(dot * 2.4) * at, y: y + h - 64 + Math.sin(dot * 2.4) * at, r: 5.4, accent: true };
    }),
  ])),
});

/** The name, sampled from the page's own typeface. Browser only. */
const nameScene = (family: string): Scene => {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 1000;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return { dots: fit([]) };
  context.font = `900 400px ${family}`;
  context.textAlign = "center";
  context.fillText("HẬU", 500, 620, 960);
  const { data } = context.getImageData(0, 0, 1000, 1000);
  const step = 11;
  const dots: Dot[] = [];
  for (let y = 0; y < 1000; y += step) {
    for (let x = (y / step) % 2 ? step / 2 : 0; x < 1000; x += step) {
      // Below the baseline there is only the dot under the Ậ.
      if ((data[(y * 1000 + Math.floor(x)) * 4 + 3] ?? 0) > 128) dots.push({ x, y, r: 5, accent: y > 632 });
    }
  }
  return { dots: fit(dots) };
};

export const buildScenes = (skillCounts: number[], family: string): Record<SceneId, Scene> => ({
  portrait: portraitScene(),
  plan: planScene(),
  days: daysScene(),
  streams: streamsScene(),
  floor: floorScene(),
  city: cityScene(),
  meters: metersScene(),
  lake: lakeScene(),
  agents: agentsScene(),
  windows: windowsScene(),
  spiral: spiralScene(),
  tickets: ticketsScene(),
  ball: ballScene(),
  skills: skillsScene(skillCounts),
  papers: papersScene(),
  name: nameScene(family),
});
