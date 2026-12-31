//
//  larry.ts
//  d-exclaimation
//
//  Larry, Partly's own: the hexagon off their logo with its two Torx eyes, as thick as a nut is, and whatever he's got on
//

import { Mesh, TAU, add, axis, norm, scale, type Vec3 } from "./mesh";

export type Wear = "nothing" | "armour" | "disguise";
/** One thing he's made of, in the games' units: x across, y up from his feet and z out of his face. */
export type Piece = { color: string; draw: (M: Mesh, dye: (color: string) => void, open: number) => void };

type Flat = [number, number];

/** Partly's drawing of him, and of the first six-lobed eye, both around their own middles. */
const BODY =
  "M-118 -284 L118 -284 Q130 -284 142 -277 L172 -259 Q181 -254 187 -244 L302 -44 Q308 -34 308 -20 L308 20 Q308 34 302 44 L187 244 Q181 254 172 259 L142 277 Q130 284 118 284 L-118 284 Q-130 284 -142 277 L-172 259 Q-181 254 -187 244 L-302 44 Q-308 34 -308 20 L-308 -20 Q-308 -34 -302 -44 L-187 -244 Q-181 -254 -172 -259 L-142 -277 Q-130 -284 -118 -284";
const EYE =
  "M75 0 C76 -15 66 -17 56 -23 C43 -30 47 -39 47 -52 C48 -62 41 -64 34 -68 C26 -74 20 -66 9 -60 C-1 -54 -5 -56 -15 -62 C-28 -72 -31 -73 -41 -66 C-51 -61 -47 -53 -47 -39 C-46 -25 -59 -23 -70 -16 C-78 -12 -75 -5 -75 5 C-76 16 -66 17 -56 23 C-44 30 -47 39 -47 52 C-48 62 -40 65 -34 68 C-27 73 -20 67 -10 61 C0 54 5 58 16 64 C28 73 31 71 40 65 C50 60 46 51 47 38 C46 25 61 23 71 16 C77 13 75 6 75 0";

/** The logo's units to the games', which makes him as big as the rest of them. */
const UNIT = 3.2 / 616;
export const TALL = 568 * UNIT;
const HALF = 0.56;
const BEVEL = 0.17;
const EYES: Flat[] = [
  [-0.6, TALL / 2 + 0.12],
  [0.6, TALL / 2 + 0.12],
];
const FRONT: Vec3 = [0, 0, 1];
const STEEL = "#c9d6dd";

/** Points along a path of straight lines and curves, `steps` to a curve. */
function trace(path: string, steps: number): Flat[] {
  const out: Flat[] = [];
  for (const [, kind, rest] of path.matchAll(/([MLQC])([^MLQC]*)/g)) {
    const n = rest.trim().split(/\s+/).map(Number);
    const hooks = Array.from({ length: n.length / 2 }, (_, i): Flat => [n[i * 2], n[i * 2 + 1]]);
    if (kind === "M" || kind === "L") {
      out.push(hooks[0]);
      continue;
    }
    const bend = [out[out.length - 1], ...hooks];
    for (let i = 1; i <= steps; i++) {
      let left = bend;
      while (left.length > 1) left = left.slice(1).map(([x, y], k): Flat => [left[k][0] + ((x - left[k][0]) * i) / steps, left[k][1] + ((y - left[k][1]) * i) / steps]);
      out.push(left[0]);
    }
  }
  // (the way up the games have it, and it ends where it started)
  return out.slice(0, -1).map(([x, y]): Flat => [x * UNIT, -y * UNIT]);
}

const outline = trace(BODY, 5);
const lobes = trace(EYE, 5);

/** The hexagon at a depth, pulled in to `size` of itself. */
const ring = (size: number, z: number) => outline.map(([x, y]): Vec3 => [x * size, TALL / 2 + y * size, z]);

/** A band between two of those, facing `out` from the middle and `front` towards you. */
function band(M: Mesh, a: Vec3[], b: Vec3[], out: number, front: number) {
  const n = a.length;
  // Square to each edge, and shared where two of them meet gently
  const square = outline.map(([x, y], i): Vec3 => {
    const [u, v] = outline[(i + 1) % n];
    return norm([y - v, u - x, 0]);
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const flip = square[i][0] * a[i][0] + square[i][1] * (a[i][1] - TALL / 2) < 0 ? -1 : 1;
    const way = norm(add(scale(square[i], out * flip), [0, 0, front]));
    M.quad(a[i], a[j], b[j], b[i], way);
  }
}

const body: Piece = {
  color: "#1b1b1e",
  draw: (M, dye) => {
    M.thin = true;
    M.fan(ring(0.88, HALF), FRONT);
    M.fan(ring(0.88, -HALF), [0, 0, -1]);
    dye("#4a4a52");
    band(M, ring(0.88, HALF), ring(1, HALF - BEVEL), 0.8, 0.6);
    band(M, ring(0.88, -HALF), ring(1, BEVEL - HALF), 0.8, -0.6);
    dye("#303036");
    band(M, ring(1, HALF - BEVEL), ring(1, BEVEL - HALF), 1, 0);
    M.thin = false;
  },
};

const eyes: Piece = {
  color: "#ffffff",
  draw: (M, _, open) => {
    M.thin = true;
    for (const [x, y] of EYES) M.fan(lobes.map(([u, v]): Vec3 => [x + u * 1.06, y + v * 1.06 * open, HALF + 0.03]), FRONT);
    M.thin = false;
  },
};

/** A shell round him, wider than it's deep: how far round from his right, how high, and how far out. */
const shell = (a: number, y: number, out = 1): Vec3 => [1.74 * out * Math.cos(a), y, 1.02 * out * Math.sin(a)];
const sweep = (n: number, from: number, to: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
/** A grid of points as a skin, whichever way round it's been given. */
function sheet(M: Mesh, grid: Vec3[][]) {
  M.thin = true;
  M.skin(grid);
  M.thin = false;
}

const BROW = 2.2;
/** A knight's helmet with the visor up: the dome, what comes down round the back, the visor with its slots, a ridge over the top and a hinge each side. */
const armour: Piece[] = [
  {
    color: STEEL,
    draw: (M) => {
      sheet(M, sweep(12, 0, 0.995).map((k) => sweep(48, 0, TAU).map((a) => shell(a, BROW + 1.34 * Math.sin((k * TAU) / 4), Math.cos((k * TAU) / 4)))));
      // Round the back and in at the neck, with his face left open
      sheet(M, sweep(6, 0, 1).map((k) => sweep(36, 0.86 * Math.PI, 2.14 * Math.PI).map((a) => shell(a, BROW - 1.6 * k, 1 - 0.08 * k * k))));
    },
  },
  {
    color: "#e6eef2",
    draw: (M) => {
      const [low, high] = [-0.22, 0.56];
      const lift = (a: number) => 0.42 * Math.sin(a);
      sheet(M, sweep(4, 0, 1).map((k) => sweep(36, 0.02 * Math.PI, 0.98 * Math.PI).map((a) => shell(a, BROW + low + (high - low) * k + lift(a), 1.12 - 0.12 * k))));
      M.paint = 0;
      M.ink = M.thin = true;
      for (const a of sweep(7, 0.16 * Math.PI, 0.84 * Math.PI)) {
        const at = (side: number, k: number) => shell(a + side * 0.055, BROW + low + (high - low) * k + lift(a), 1.16 - 0.12 * k);
        M.quad(at(-1, 0.22), at(1, 0.22), at(1, 0.8), at(-1, 0.8), norm([Math.cos(a), 0, Math.sin(a)]));
      }
      M.ink = M.thin = false;
    },
  },
  {
    color: "#ffffff",
    draw: (M) => {
      // From the brow, over the top and down the back
      const over = sweep(24, 0.2, 0.94).map((k): Vec3 => [0, BROW + 1.36 * Math.sin(k * Math.PI), 1.04 * Math.cos(k * Math.PI)]);
      const out = (p: Vec3, by: number): Vec3 => add(p, scale(norm([0, p[1] - BROW, p[2]]), by));
      const tall = (i: number) => 0.05 + 0.16 * Math.sin((i / (over.length - 1)) * Math.PI);
      sheet(M, over.map((p, i): Vec3[] => [add(p, [-0.17, 0, 0]), add(out(p, tall(i)), [-0.12, 0, 0]), add(out(p, tall(i)), [0.12, 0, 0]), add(p, [0.17, 0, 0])]));
    },
  },
  {
    color: "#8fa3b2",
    draw: (M) => {
      for (const side of [-1, 1]) M.lathe(axis([side * 1.68, BROW - 0.02, 0.12], [side, 0, 0]), [[0.01, 0.26], [0.16, 0.24], [0.2, 0.16], [0.3, 0.14], [0.34, 0.06], [0.34, 0]].reverse() as [number, number][], 28);
    },
  },
];

/** Glasses and a moustache, so nobody knows it's him. */
const disguise: Piece[] = [
  {
    color: "#f2b93b",
    draw: (M) => {
      const z = HALF + 0.12;
      for (const [x, y] of EYES) M.tube(sweep(40, 0, TAU).map((a): Vec3 => [x + 0.53 * Math.cos(a), y + 0.53 * Math.sin(a), z]), 0.08, 10);
      M.tube(sweep(8, -1, 1).map((k): Vec3 => [k * 0.1, EYES[0][1] + 0.14 - 0.05 * k * k, z + 0.03]), 0.055, 8);
      for (const side of [-1, 1]) M.tube([[side * 1.12, EYES[0][1] + 0.1, z], [side * 1.4, EYES[0][1] + 0.12, z - 0.12], [side * 1.62, EYES[0][1] + 0.1, HALF - 0.3], [side * 1.66, EYES[0][1] + 0.04, -HALF]], 0.05, 8);
    },
  },
  {
    color: "#c9823f",
    draw: (M) => {
      // Thick by the middle, down, and up again to a point
      for (const side of [-1, 1]) {
        const spine = (t: number): Vec3 => {
          const u = 1 - t;
          return [side * (3 * u * u * t * 0.34 + 3 * u * t * t * 0.7 + t * t * t * 1.12), EYES[0][1] - 0.86 + 3 * u * u * t * 0.12 - 3 * u * t * t * 0.44 + t * t * t * 0.3, HALF + 0.06];
        };
        const fat = (t: number) => 0.045 + 0.25 * Math.sin(Math.min(1, t * 1.5 + 0.28) * Math.PI * 0.5) * Math.pow(1 - t, 0.62);
        sheet(M, sweep(18, 0, 1).map((t) => {
          const [a, b] = [spine(Math.max(0, t - 0.02)), spine(Math.min(1, t + 0.02))];
          const across = norm([a[1] - b[1], b[0] - a[0], 0]);
          return sweep(12, 0, TAU).map((k): Vec3 => add(spine(t), add(scale(across, fat(t) * Math.cos(k)), [0, 0, fat(t) * 0.7 * Math.sin(k)])));
        }));
      }
    },
  },
];

export const larry = (wear: Wear): Piece[] => [body, eyes, ...(wear === "armour" ? armour : wear === "disguise" ? disguise : [])];

/** His sword, from the end of the grip at the origin with the blade up y. */
export const sword: Piece[] = [
  {
    color: "#e6eef2",
    draw: (M) => {
      const edge: Vec3[] = [[0, 0.62, 0.08], [0.27, 0.62, 0], [0, 0.62, -0.08], [-0.27, 0.62, 0], [0, 0.62, 0.08]];
      const top = edge.map(([x, , z]): Vec3 => [x * 0.9, 2.6, z]);
      M.thin = true;
      for (let i = 0; i < 4; i++) {
        const way = norm([edge[i][0] + edge[i + 1][0], 0, (edge[i][2] + edge[i + 1][2]) * 8]);
        M.quad(edge[i], edge[i + 1], top[i + 1], top[i], way);
        M.quad(top[i], top[i + 1], [0, 3.05, 0], [0, 3.05, 0], way);
      }
      M.thin = false;
    },
  },
  {
    color: "#7a4a2c",
    draw: (M, dye) => {
      M.lathe(axis([0, 0.06, 0], [0, 1, 0]), [[0.1, 0], [0.12, 0.2], [0.1, 0.48]], 16);
      dye("#8fa3b2");
      M.block([0, 0.57, 0], [0.56, 0, 0], [0, 0.09, 0], [0, 0, 0.12]);
      M.lathe(axis([0, -0.06, 0], [0, 1, 0]), [[0.005, -0.16], [0.13, -0.1], [0.17, 0.0], [0.13, 0.1], [0.005, 0.16]], 16);
    },
  },
];
