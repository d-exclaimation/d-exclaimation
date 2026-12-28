//
//  drifter.ts
//  d-exclaimation
//
//  The Drifter game's fights, eight moments of them going round, each to sand as the next comes out of it. On the quay: the Heart Hoarder's Heartstorm
//  coming down round him, his Star Blast right across it, its ring sweeping over him as he rolls, his Glyph Slash, and the two of it with him in the middle.
//  With Eleanor: her Thousand Cuts hanging on three machines in the grown forest, then on the Hoarder out on the tram tracks, and her cutting it from behind.
//  Everyone in them and everything they throw is the game's own drawing in the game's own colours, taken off the game as it drew that moment
//  (public/drifter/fight.png, and where each stood in fight.json), given depth pixel for pixel. The ground's the game's too, tile for tile, but it's only
//  a place, so it stays paper and ink
//

import type { Blueprint, Section, Tint } from "./engine";
import { Mesh, add, dot, norm, scale, sub, type Vec3 } from "./mesh";
import { brightness } from "./voxels";

/** Construct units per metre. */
const U = 100;

// The game's own page and camera (render/book.ts), and the page its pen strokes were as wide as they say on
const PIXELS = 29.5;
const PITCH = (30 * Math.PI) / 180;
const VIEW: Vec3 = [0, Math.sin(PITCH), Math.cos(PITCH)];
const PEN = 27.43;

/** A drawing on the sheet: the rectangle it's cut from, where in the room it stands, and where its top left pixel is from there, across and up the page. */
type Drawing = { cut: [number, number, number, number]; at: Vec3; left: number; top: number; scale: number };
/** Who or what it is, and whether the game draws it over him or behind him. */
type Card = Drawing & { who: "him" | "her" | "kit" | "it" | "sword" | "burst"; order: number };
/** A stroke of the game's pen through the room, each point with how far along it is. Past 3.5 its style is the Hoarder's red, under that his light. */
type Stroke = { weight: number; style: number; points: [number, number, number, number][] };
/** Her cuts hang on whoever she's cut, each lot in the middle of one of them. */
type Moment = { cards: Card[]; strokes: Stroke[]; light?: Drawing; pools?: Drawing[]; cuts?: Drawing & { marks: Vec3[] } };
type Fight = { moments: Record<(typeof ORDER)[number]["name"], Moment>; lamp: Drawing; plants: Drawing[] };

/** In the order they come round, and where each is. */
const ORDER = [
  { name: "storm", place: "quay" },
  { name: "blast", place: "quay" },
  { name: "cuts", place: "forest" },
  { name: "crescent", place: "street" },
  { name: "tracks", place: "street" },
  { name: "whirl", place: "quay" },
  { name: "slash", place: "quay" },
  { name: "crossfire", place: "quay" },
] as const;
type Place = (typeof ORDER)[number]["place"];
/** How long each holds once it's whole, how long one takes to go to sand and the next to come out of it, and how far behind the one before each of
 *  its pieces comes, in seconds. */
const SWAP = { hold: 5, turn: 1.1, after: 0.05 };

/** How deep each is made, in metres. */
const DEEP = { him: 0.34, her: 0.34, kit: 0.34, it: 0.6, sword: 0.12, burst: 0.14 };
/** What light and hot metal are outlined in, rather than ink: his, the Hoarder's, the machines', and her cuts. */
const COLD: Vec3 = [0.1, 0.42, 0.68];
const HOT: Vec3 = [0.52, 0.03, 0.07];
const MOLTEN: Vec3 = [0.62, 0.24, 0.02];
const KEEN: Vec3 = [0.7, 0.75, 0.2];

/** The Star Blast's drawing, in its pixels: the middle of the cannon, where the light ends, how thick the light is from its middle, how far out the cannon's
 *  pieces go, and the middle of its rings, which stand square across the light and so lean this much nearer with each pixel across. */
const LIGHT = { from: [37, 85], to: [262, 65], thick: 13, cannon: 27, rings: 62, lean: 2.2 };

/** A side of one of the quay's tiles in metres across the page: they're laid corner on. */
const TILE = 1.0847;
/** The piece of the quay that's here: its tiles by how far across and how far down the page they are. */
const HERE = { across: [67, 78], down: [27, 43] };
/** How high the wall along its edge is, how deep the channel through it goes, and how thick the piece is cut, in metres. */
const LIP = 0.744;
const SUNK = -1.5;
const CUT = -0.95;
/** Each place: its middle in the game's room, and how big it's drawn. The forest's the widest fight, so the game stands further back for it. */
const PLACES: Record<Place, { middle: Vec3; size: number }> = {
  quay: { middle: [79, 0, 40], size: 1 },
  forest: { middle: [8.14, 0.313, 38.4], size: 0.87 },
  street: { middle: [4.9, 0, 40], size: 1 },
};
/** The pieces of the forest and the street that are here, as the quay's is; which of the forest's tiles are still paved, the rest being grown over; and
 *  the two tiles across that the street's tracks run along. */
const FOREST = { across: [1, 14], down: [23, 41] };
const STREET = { across: [-1, 10], down: [30, 42] };
const PAVED = new Set(["14,14", "15,15", "15,16", "16,15", "16,16", "17,15", "22,15", "22,16", "23,14", "23,16", "24,16", "19,19", "19,20"]);
const TRACKS = [20, 21];

/** Where the sun is. */
const SUN: Vec3 = [-0.45, -0.7, 0.55];

const way = ([x, y, z]: Vec3): Vec3 => [x * U, -z * U, y * U];

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
/** How much of one of them is there, given the seconds since the first was whole: each holds, goes to sand, and the next comes out of it. A place holds
 *  for as many of them as are on it. */
const shown = (moment: number, seconds: number, count = 1) => {
  const { hold, turn } = SWAP;
  const each = hold + 2 * turn;
  const all = ORDER.length * each;
  const held = count * each - 2 * turn;
  const t = ((((seconds - moment * each + turn) % all) + all) % all) - turn;
  return t < 0 ? smooth((t + turn) / turn) : t < held ? 1 : t < held + turn ? 1 - smooth((t - held) / turn) : 0;
};
/** The same for a place, from the first of the moments on it to the last, right round past the end if that's how they fall. */
const standing = (place: Place, seconds: number) => {
  const on = ORDER.map((m) => m.place === place);
  const first = on.findIndex((is, i) => is && !on[(i + on.length - 1) % on.length]);
  return shown(first, seconds, on.filter(Boolean).length);
};

/** How high the quay stands at one of its tiles, or nothing where it's the water. */
function quay(u: number, v: number) {
  if (u - v < HERE.across[0] || u - v > HERE.across[1] || u + v < HERE.down[0] || u + v > HERE.down[1]) return null;
  if (v < -24 || (u < 52 && v < -19)) return null;
  if (u === 52 ? v <= -19 : v === -19 && u < 52) return LIP;
  return (v === -22 || v === -21) && u > 52 ? SUNK : 0;
}

/** Pixels stood up in the room: where the grid's top left corner is, a pixel across, a pixel up, and out of its face. */
type Easel = { origin: Vec3; right: Vec3; up: Vec3; out: Vec3 };
/** One of its pixels: how it's painted, and how far out of the page it goes from and to. */
type Pixel = { paint: number; lo: number; hi: number };

export async function drifter(): Promise<Blueprint> {
  const [fight, sheet] = await Promise.all([
    fetch("/drifter/fight.json").then((r) => r.json() as Promise<Fight>),
    fetch("/drifter/fight.png")
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b)),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const context = canvas.getContext("2d")!;
  context.drawImage(sheet, 0, 0);
  const { data } = context.getImageData(0, 0, sheet.width, sheet.height);

  const M = new Mesh();
  const sections: Section[] = [];

  // A point in the game's room in the construct's, wherever in the game it's being drawn: the game stands things up y with its camera out along +z
  let middle = PLACES.quay.middle;
  const room = ([x, y, z]: Vec3): Vec3 => [(x - middle[0]) * U, (middle[2] - z) * U, (y - middle[1]) * U];
  /** Whatever's drawn here is drawn there, and as big as it is there. */
  const within = (place: Place, draw: () => void) => {
    middle = PLACES[place].middle;
    const from = M.positions.length;
    draw();
    for (let i = from; i < M.positions.length; i++) M.positions[i] *= PLACES[place].size;
    middle = PLACES.quay.middle;
  };
  const part = (rank: number, offset: Vec3, rest: Partial<Section> = {}) => {
    M.section = sections.length;
    sections.push({ offset, rank, ...rest });
  };

  // Every colour in the fight, as it is, and what it's outlined in if it's light
  const tints: Tint[] = [];
  const known = new Map<string, number>();
  const tint = (rgb: Vec3, line?: Vec3) => {
    const key = `${rgb}${line ?? ""}`;
    if (!known.has(key)) {
      tints.push({ face: scale(rgb, 1 / 255), line });
      known.set(key, 13 + tints.length);
    }
    return known.get(key)!;
  };

  const toward = way(VIEW).map((c) => c / U) as Vec3;
  const right: Vec3 = [1, 0, 0];
  const up: Vec3 = way([0, VIEW[2], -VIEW[1]]).map((c) => c / U) as Vec3;
  // How far paper leans off the sun for each step of tone, turned away from it but still toward the camera, so it's hatched that much
  const sun = norm(SUN);
  const away = norm(scale(sub(sun, scale(toward, dot(sun, toward))), -1));
  const LEANS = [0, 0.55, 0.81, 1.06].map((turn) => norm(add(scale(toward, Math.cos(turn)), scale(away, Math.sin(turn)))));
  // Paint below nothing is ink, and from here on it's paper with that much tone
  const INK = -1;
  const PAPER = 1e5;
  const HAIR = 0.03;

  const at = ({ cut: [x, y, w, h] }: Drawing, i: number, j: number): Vec3 | null => {
    if (i < 0 || j < 0 || i >= w || j >= h) return null;
    const p = ((y + j) * sheet.width + x + i) * 4;
    return data[p + 3] > 127 ? [data[p], data[p + 1], data[p + 2]] : null;
  };

  /** Pixels given depth, each its own block, and every step between them a step of the solid. */
  const carve = (w: number, h: number, { origin, right: r, up: t, out }: Easel, pixel: (i: number, j: number) => Pixel | null) => {
    const cells = Array.from({ length: w * h }, (_, k) => pixel(k % w, Math.floor(k / w)));
    const cell = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? null : cells[j * w + i]);
    const [side, top, face] = [norm(r), norm(t), norm(out)];
    const put = (i: number, j: number, d: number): Vec3 => add(add(origin, scale(r, i)), add(scale(t, -j), scale(face, d)));
    const use = (paint: number) => {
      M.ink = paint === INK;
      M.paint = paint > 0 && paint < PAPER ? paint : 0;
      return paint >= PAPER ? LEANS[paint - PAPER] : toward;
    };
    for (let j = 0; j < h; j++) {
      // Its face, a run of the same at a time
      for (let i = 0; i < w; ) {
        const c = cell(i, j);
        let e = i + 1;
        if (c) {
          for (let n = cell(e, j); n && n.paint === c.paint && n.hi === c.hi; n = cell(e, j)) e++;
          // (each a hair over the next, or what's behind shows between them)
          const [l, r, t, b] = [i - HAIR, e + HAIR, j - HAIR, j + 1 + HAIR];
          M.quad(put(l, b, c.hi), put(r, b, c.hi), put(r, t, c.hi), put(l, t, c.hi), use(c.paint));
        }
        i = e;
      }
      // Its sides, wherever what's next to a pixel doesn't come out as far
      for (let i = 0; i < w; i++) {
        const c = cell(i, j);
        if (!c) continue;
        const wall = (n: Pixel | null, a: [number, number], b: [number, number], facing: Vec3) => {
          const lo = n ? Math.max(c.lo, n.hi) : c.lo;
          if (lo >= c.hi) return;
          use(c.paint);
          // (a step in the middle of it is lit as its face is, or it'd be speckled with them)
          M.quad(put(...a, lo), put(...b, lo), put(...b, c.hi), put(...a, c.hi), n ? toward : facing);
        };
        wall(cell(i + 1, j), [i + 1, j + 1], [i + 1, j], side);
        wall(cell(i - 1, j), [i, j], [i, j + 1], scale(side, -1));
        wall(cell(i, j - 1), [i + 1, j], [i, j], top);
        wall(cell(i, j + 1), [i, j + 1], [i + 1, j + 1], scale(top, -1));
      }
    }
    M.ink = false;
    M.paint = 0;
  };

  /** A drawing's pixels facing the camera from where it stands, brought `nearer` along the way it looks so they stay where they are on the page. */
  const facing = (d: Drawing, nearer: number): Easel => {
    const pixel = (U / PIXELS) * d.scale;
    const corner = add(scale(right, (d.left / PIXELS) * U), scale(up, (d.top / PIXELS) * U));
    return { origin: add(room(d.at), add(corner, scale(toward, nearer * U))), right: scale(right, pixel), up: scale(up, pixel), out: toward };
  };
  /** The same, but lying on the ground: what's up the page is away along it. */
  const lying = (d: Drawing): Easel => {
    const pixel = (U / PIXELS) * d.scale;
    const back = 1 / VIEW[1];
    const corner: Vec3 = [(d.left / PIXELS) * U, (d.top / PIXELS) * U * back, 0];
    return { origin: add(room([d.at[0], 0, d.at[2]]), corner), right: [pixel, 0, 0], up: [0, pixel * back, 0], out: [0, 0, 1] };
  };
  const deep = ({ at: p }: { at: number[] }) => p[1] * VIEW[1] + p[2] * VIEW[2];

  /** Someone or something in the fight. What the game draws over him is nearer than he is, what it draws under him isn't, and none of it's in the ground. */
  const stand = (card: Card, him: Card, machine = false) => {
    const half = DEEP[card.who] / 2;
    const [, , w, h] = card.cut;
    const lowest = card.at[1] - middle[1] + ((card.top - h * card.scale) / PIXELS) * VIEW[2];
    let nearer = Math.max(0, 0.02 - lowest / VIEW[1] - half);
    const gap = deep(card) + nearer - deep(him);
    const clear = half + DEEP.him / 2 + 0.03;
    if (card.order < 0) nearer += Math.min(0, -clear - gap);
    if (card.order > 0 && card.who !== "kit") nearer += Math.max(0, clear - gap);
    carve(w, h, facing(card, nearer), (i, j) => {
      const rgb = at(card, i, j);
      if (!rgb) return null;
      const molten = card.who === "it" && rgb[0] > 200 && rgb[1] > 90 && rgb[2] < 80;
      const glows = card.who === "burst" || card.who === "sword" || (card.who === "it" && !machine && rgb[0] > 80 && rgb[0] > rgb[2] * 1.65);
      return { paint: tint(rgb, machine && molten ? MOLTEN : glows ? (rgb[0] > rgb[2] ? HOT : COLD) : undefined), lo: -half * U, hi: half * U };
    });
  };

  /** His Star Blast: the light a round shaft going away from him into the Hoarder, its rings square across it, and the cannon's pieces round its start. */
  const blast = (d: Drawing, him: Card, on: Card) => {
    const [, , w, h] = d.cut;
    const { from, to, thick, cannon, rings, lean } = LIGHT;
    const pixel = (U / PIXELS) * d.scale;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [ax, ay] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const start = 0.75 * U;
    const slope = ((deep(on) - deep(him)) * U + 0.4 * U - start) / (to[0] - from[0]);
    const lit = (i: number, j: number) => {
      const along = (i + 0.5 - from[0]) * ax + (j + 0.5 - from[1]) * ay;
      const off = Math.abs((j + 0.5 - from[1]) * ax - (i + 0.5 - from[0]) * ay);
      return { along, off };
    };
    const shape = (i: number, j: number, beam: boolean): Pixel | null => {
      const rgb = at(d, i, j);
      if (!rgb) return null;
      const { along, off } = lit(i, j);
      const isBeam = along > 8 && off < thick;
      if (isBeam !== beam) return null;
      const middle = start + (i - from[0]) * slope;
      const paint = tint(rgb, COLD);
      if (isBeam) {
        const round = Math.sqrt(thick * thick - off * off) * pixel * 0.8;
        return { paint, lo: middle - round, hi: middle + round };
      }
      const ring = rgb[2] - rgb[0] > 60 && Math.hypot(i - from[0], j - from[1]) > 9;
      if (ring) {
        const out = start + (rings - from[0]) * slope + (i - rings) * lean * pixel;
        return { paint: tint(rgb, scale(rgb, 0.8 / 255)), lo: out - pixel * 1.6, hi: out + pixel * 1.6 };
      }
      const near = Math.hypot(i - from[0], j - from[1]) < cannon ? 0.2 : 0.05;
      return { paint, lo: middle - near * U, hi: middle + near * U };
    };
    return (beam: boolean) => carve(w, h, facing({ ...d, at: him.at }, 0), (i, j) => shape(i, j, beam));
  };

  /** The game's pen strokes, on the same pixels as everything else: each as wide as the pen was there, and as far off as it was but over the two
   *  of them, as the game draws them. */
  const pen = (strokes: Stroke[], over: Card[]) => {
    const front = Math.max(...over.map((c) => dot(room(c.at), toward) + (DEEP[c.who] / 2 + 0.2) * U));
    for (const { weight, style, points } of strokes) {
      const red = style > 3.5;
      const paint = tint(red ? [235, 56, 38] : [214, 244, 255], red ? [0.72, 0.1, 0.08] : COLD);
      const spots = points.map((p) => {
        const q = room([p[0], p[1], p[2]]);
        return [dot(q, right), dot(q, up), dot(q, toward), p[3]].map((c, k) => (k < 2 ? (c / U) * PIXELS : c));
      });
      const reach = weight + 2;
      const [x0, y1] = [Math.floor(Math.min(...spots.map((s) => s[0])) - reach), Math.ceil(Math.max(...spots.map((s) => s[1])) + reach)];
      const [x1, y0] = [Math.ceil(Math.max(...spots.map((s) => s[0])) + reach), Math.floor(Math.min(...spots.map((s) => s[1])) - reach)];
      const [w, h] = [x1 - x0, y1 - y0];
      const far = new Map<number, number>();
      for (let k = 0; k < spots.length - 1; k++) {
        for (let n = 0; n < 40; n++) {
          const [x, y, z, s] = spots[k].map((c, a) => c + (spots[k + 1][a] - c) * (n / 40));
          const taper = style > 1.5 ? (1 - s) ** 0.85 * smooth((s + 0.012) / 0.04) : smooth(s / 0.08) * smooth((1 - s) / 0.08);
          const r = Math.max(0.5, (weight * taper * PIXELS) / PEN / 2);
          for (let j = Math.floor(y1 - y - r); j <= y1 - y + r; j++) {
            for (let i = Math.floor(x - x0 - r); i <= x - x0 + r; i++) {
              if (Math.hypot(i + 0.5 - (x - x0), j + 0.5 - (y1 - y)) <= Math.max(r, 0.71)) far.set(j * w + i, Math.max(z, front));
            }
          }
        }
      }
      const origin = add(scale(right, (x0 / PIXELS) * U), scale(up, (y1 / PIXELS) * U));
      carve(w, h, { origin, right: scale(right, U / PIXELS), up: scale(up, U / PIXELS), out: toward }, (i, j) => {
        const z = far.get(j * w + i);
        return z === undefined ? null : { paint, lo: z - 4, hi: z + 4 };
      });
    }
  };

  /** Her cuts, over whoever each lot of them is on. */
  const slashes = (d: NonNullable<Moment["cuts"]>, on: Card[]) => {
    const pixel = (U / PIXELS) * d.scale;
    const easel = facing(d, 0);
    const spots = d.marks.map((mark) => {
      const off = sub(room(mark), easel.origin);
      const near = on.reduce((a, b) => (Math.abs(a.at[0] - mark[0]) < Math.abs(b.at[0] - mark[0]) ? a : b));
      return { i: dot(off, right) / pixel, j: -dot(off, up) / pixel, out: dot(sub(room(near.at), easel.origin), toward) + (DEEP.it / 2 + 0.12) * U };
    });
    carve(d.cut[2], d.cut[3], easel, (i, j) => {
      const rgb = at(d, i, j);
      if (!rgb) return null;
      const { out } = spots.reduce((a, b) => (Math.hypot(a.i - i, a.j - j) < Math.hypot(b.i - i, b.j - j) ? a : b));
      return { paint: tint(rgb, KEEN), lo: out, hi: out + 0.05 * U };
    });
  };

  // The quay, a few tiles at a time: each tile's top, whatever of its sides shows, and the joints between them in ink
  const flat: Vec3 = norm(add([0, 0, 1], scale(sun, 0.5)));
  const corner = (u: number, v: number, y: number) => room([(u - v) * TILE, y, (u + v) * TILE]);
  const blocks = new Map<string, [number, number, number][]>();
  for (let u = 40; u < 66; u++) {
    for (let v = -30; v < -4; v++) {
      const high = quay(u, v);
      if (high === null) continue;
      const key = high === LIP ? `lip ${u === 52 ? 1 : 0} ${Math.floor((u - v) / 6)}` : `${high === SUNK ? "sunk" : v < -22 ? "far" : ""} ${Math.floor((u - v) / 4)} ${Math.floor((u + v) / 5)}`;
      blocks.set(key, [...(blocks.get(key) ?? []), [u, v, high]]);
    }
  }
  const chance = (u: number, v: number, k: number) => Math.abs(Math.sin(u * 127.1 + v * 311.7 + k * 74.7) * 43758.5453) % 1;
  const joint = (a: Vec3, b: Vec3, wide: number) => {
    const across = scale(norm([a[1] - b[1], b[0] - a[0], 0]), wide / 2);
    const lift: Vec3 = [0, 0, 0.6];
    M.quad(add(sub(a, across), lift), add(sub(b, across), lift), add(add(b, across), lift), add(add(a, across), lift), flat);
  };
  // Till the first of the others the quay's just been built, so it's whole, and from then on it comes and goes
  const quayside = (seconds: number) => ({ form: seconds < SWAP.hold ? 1.02 : standing("quay", seconds) * 1.02 });
  [...blocks.values()].forEach((tiles, n) => {
    part(n * 0.12, [0, 0, -160 - (n % 3) * 40], { idle: quayside });
    for (const [u, v, high] of tiles) {
      M.quad(corner(u, v + 1, high), corner(u + 1, v + 1, high), corner(u + 1, v, high), corner(u, v, high), high === SUNK ? LEANS[3] : flat);
      // Its two sides that face the camera, down to what's next to it or to where it's cut
      const left = quay(u, v + 1) ?? CUT;
      const side = quay(u + 1, v) ?? CUT;
      const s = Math.SQRT1_2;
      if (left < high) M.quad(corner(u, v + 1, left), corner(u + 1, v + 1, left), corner(u + 1, v + 1, high), corner(u, v + 1, high), [-s, -s, 0]);
      if (side < high) M.quad(corner(u + 1, v + 1, side), corner(u + 1, v, side), corner(u + 1, v, high), corner(u + 1, v + 1, high), [s, -s, 0]);
      if (high !== 0) continue;
      M.ink = true;
      const along = (a: Vec3, b: Vec3, k: number) => {
        // A joint stops and starts where it's worn
        const [p, q] = [chance(u, v, k) * 0.16, 1 - chance(u, v, k + 1) * 0.16];
        joint(add(a, scale(sub(b, a), p)), add(a, scale(sub(b, a), q)), 5.5);
      };
      if (quay(u + 1, v) === 0) along(corner(u + 1, v, 0), corner(u + 1, v + 1, 0), 1);
      if (quay(u, v + 1) === 0) along(corner(u, v + 1, 0), corner(u + 1, v + 1, 0), 3);
      M.ink = false;
    }
  });

  /** One of the game's drawings of something that's only there, as a drawing: what's darkest inked, the rest hatched as dark as it is. */
  const sketch = (d: Drawing, easel: Easel, half: number) =>
    carve(d.cut[2], d.cut[3], easel, (i, j) => {
      const rgb = at(d, i, j);
      if (!rgb) return null;
      const light = brightness((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]);
      return { paint: light < 0.12 ? INK : PAPER + (light >= 0.5 ? 0 : light >= 0.34 ? 1 : light >= 0.22 ? 2 : 3), lo: -half, hi: half };
    });
  const { lamp, plants, moments } = fight;
  part(blocks.size * 0.12 + 0.2, [0, 0, 240], { idle: quayside });
  sketch(lamp, facing(lamp, 0.25), 10);

  /** The ground of one of the other places: its tiles, cut out as the quay's are, and what's drawn on each. */
  const ground = (place: Place, { across, down }: typeof HERE, on: (u: number, v: number, here: (u: number, v: number) => boolean) => void) => {
    const here = (u: number, v: number) => u - v >= across[0] && u - v <= across[1] && u + v >= down[0] && u + v <= down[1];
    const y = PLACES[place].middle[1];
    const s = Math.SQRT1_2;
    part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: standing(place, seconds) * 1.02 }) });
    within(place, () => {
      for (let k = across[0]; k <= across[1]; k++) {
        for (let sum = down[0]; sum <= down[1]; sum++) {
          if ((sum + k) % 2) continue;
          const [u, v] = [(sum + k) / 2, (sum - k) / 2];
          M.quad(corner(u, v + 1, y), corner(u + 1, v + 1, y), corner(u + 1, v, y), corner(u, v, y), flat);
          if (!here(u, v + 1)) M.quad(corner(u, v + 1, y + CUT), corner(u + 1, v + 1, y + CUT), corner(u + 1, v + 1, y), corner(u, v + 1, y), [-s, -s, 0]);
          if (!here(u + 1, v)) M.quad(corner(u + 1, v + 1, y + CUT), corner(u + 1, v, y + CUT), corner(u + 1, v, y), corner(u + 1, v + 1, y), [s, -s, 0]);
          M.ink = true;
          on(u, v, here);
          M.ink = false;
        }
      }
    });
  };
  const worn = (a: Vec3, b: Vec3, from: number, to: number) => joint(add(a, scale(sub(b, a), from)), add(a, scale(sub(b, a), 1 - to)), 5.5);

  // The forest: what's left of its paving, and grass over the rest of it
  ground("forest", FOREST, (u, v) => {
    const y = PLACES.forest.middle[1];
    if (PAVED.has(`${u},${v}`)) {
      const round = [corner(u, v, y), corner(u + 1, v, y), corner(u + 1, v + 1, y), corner(u, v + 1, y)];
      round.forEach((a, k) => worn(a, round[(k + 1) % 4], chance(u, v, k) * 0.12, chance(u, v, k + 5) * 0.12));
      // Cracked across
      const [p, q] = [0.25 + chance(u, v, 9) * 0.5, 0.25 + chance(u, v, 10) * 0.5];
      const mid = corner(u + 0.5, v + 0.45, y);
      joint(corner(u + p, v, y), mid, 4);
      joint(mid, corner(u + q, v + 1, y), 4);
      return;
    }
    for (let k = 0; k < 3; k++) {
      const root = corner(u + 0.12 + chance(u, v, k) * 0.76, v + 0.12 + chance(u, v, k + 3) * 0.76, y);
      const tall = 14 + chance(u, v, k + 6) * 10;
      for (const lean of [-7, 0, 7]) {
        const tip = add(root, [lean * 1.3, 0, tall * (lean ? 0.75 : 1)]);
        M.quad(add(root, [lean * 0.35 - 1.6, 0, 0]), add(root, [lean * 0.35 + 1.6, 0, 0]), tip, tip, toward);
      }
    }
  });
  for (const plant of plants) {
    part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: standing("forest", seconds - 0.2) * 1.02 }) });
    within("forest", () => sketch(plant, facing(plant, 0.25), 10));
  }

  // The street: its slabs, and the tram's tracks through them, two rails on their sleepers
  ground("street", STREET, (u, v, here) => {
    if (!TRACKS.includes(u)) {
      if (!TRACKS.includes(u + 1)) worn(corner(u + 1, v, 0), corner(u + 1, v + 1, 0), chance(u, v, 1) * 0.16, chance(u, v, 2) * 0.16);
      worn(corner(u, v + 1, 0), corner(u + 1, v + 1, 0), chance(u, v, 3) * 0.16, chance(u, v, 4) * 0.16);
      return;
    }
    const along = (n: number) => scale(sub(corner(0, 1, 0), corner(0, 0, 0)), n);
    const over = (n: number) => scale(sub(corner(1, 0, 0), corner(0, 0, 0)), n);
    if (!TRACKS.every((track) => here(track, v))) return;
    M.block(add(corner(u + (u === TRACKS[0] ? 0.2 : 0.8), v + 0.5, 0), [0, 0, 9]), over(0.035), along(0.5), [0, 0, 4]);
    if (u !== TRACKS[0]) return;
    M.ink = false;
    for (const k of [0.25, 0.75]) M.block(add(corner(u + 1, v + k, 0), [0, 0, 3]), over(0.94), along(0.085), [0, 0, 3]);
  });

  ORDER.forEach(({ name, place }, moment) => {
    const { cards, strokes, light, cuts, pools = [] } = moments[name];
    const [him, it] = (["him", "it"] as const).map((who) => cards.find((c) => c.who === who)!);
    let n = 0;
    const piece = (draw: () => void) => {
      const after = n * SWAP.after;
      const form = (seconds: number) => shown(moment, seconds - after) * 1.02;
      if (moment) part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: form(seconds) }) });
      else part(4 + n * 0.25, [0, 0, 260 + n * 30], { idle: (seconds) => ({ form: seconds < SWAP.hold ? 1.02 : form(seconds) }) });
      n++;
      within(place, draw);
    };
    for (const pool of pools) {
      piece(() => {
        const easel = lying(pool);
        carve(pool.cut[2], pool.cut[3], easel, (i, j) => {
          const rgb = at(pool, i, j);
          if (!rgb) return null;
          // Only where there's ground for it to lie on
          const [x, y] = add(easel.origin, add(scale(easel.right, i + 0.5), scale(easel.up, -j - 0.5)));
          const [a, b] = [(x / U + middle[0]) / TILE, (middle[2] - y / U) / TILE];
          if (quay(Math.floor((a + b) / 2), Math.floor((b - a) / 2)) !== 0) return null;
          return { paint: tint(rgb, HOT), lo: 0, hi: 2.5 };
        });
      });
    }
    // The people and the bursts one by one, the swords together, those behind him and those in front
    for (const card of cards) if (card.who !== "sword") piece(() => stand(card, him, place === "forest"));
    for (const over of [false, true]) {
      const swords = cards.filter((c) => c.who === "sword" && c.order > 0 === over);
      if (swords.length) piece(() => swords.forEach((card) => stand(card, him)));
    }
    if (strokes.length) piece(() => pen(strokes, [him, it]));
    if (cuts) {
      piece(() =>
        slashes(
          cuts,
          cards.filter((c) => c.who === "it")
        )
      );
    }
    if (light) {
      const draw = blast(light, him, it);
      piece(() => draw(false));
      piece(() => draw(true));
    }
  });

  return {
    mesh: M,
    sections,
    tints,
    camera: { yaw: 0.22, pitch: PITCH },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.6, move: 0.5 },
    light: SUN,
    hatch: 4.5,
    grains: 480_000,
    flow: 0.7,
    loop: false,
  };
}
