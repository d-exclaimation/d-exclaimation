//
//  drifter.ts
//  d-exclaimation
//
//  The Drifter game being played, eight moments of it going round, each coming out of sand, moving for a few seconds, and going back to sand for the next.
//  His and Eleanor's take turns. The Heart Hoarder's Heartstorm, caught once he's already rolled out of the first of it; her Thousand Cuts through three
//  machines in the grown forest; his Star Blast; her cutting the Hoarder from behind on the tram tracks; the Hoarder stepping out of the ground beside him
//  to throw swords at him; her Thousand Cuts on the Hoarder; his rifle, rolling between shots; and him and Kit running up the broken viaduct as it's torn
//  up behind them.
//  Everyone in them and everything they throw is the game's own drawing in the game's own colours, taken off the game twenty times a second as it was
//  played (public/drifter/fight.webp, and where each was in fight.json), given depth pixel for pixel. The ground's the game's too, tile for tile, and
//  breaks as it does there, but it's only a place, so it stays paper and ink
//

import type { Blueprint, Section, Stamp, Tint } from "./engine";
import { Mesh, add, dot, norm, scale, sub, type Vec3 } from "./mesh";
import { brightness } from "./voxels";

/** Construct units per metre. */
const U = 100;

// The game's own page and camera (render/book.ts), and the page its pen strokes were as wide as they say on
const PIXELS = 29.5;
const PITCH = (30 * Math.PI) / 180;
const VIEW: Vec3 = [0, Math.sin(PITCH), Math.cos(PITCH)];
const PEN = 27.43;
/** One of the game's pixels of height, in metres. */
const PX = 1 / (PIXELS * VIEW[2]);

/** A drawing: which it is on the sheet, where in the room it stands, and where its top left pixel is from there, across and up the page. */
type Drawing = { draw: number; at: Vec3; left: number; top: number; scale: number };
/** Who or what it is, and whether the game draws it over him or behind him. */
const WHO = ["him", "her", "kit", "it", "sword", "burst", "rifle"] as const;
type Card = Drawing & { who: (typeof WHO)[number]; order: number };
/** A stroke of the game's pen through the room: how wide, its style (past 3.5 is the Hoarder's red), and each point with how far along it is. */
type Stroke = [weight: number, style: number, points: [number, number, number, number][]];
/** What the game draws flat on its page over everyone: his cannon and the light out of it, from here to there in its own pixels, or her cuts, each lot
 *  hung on the middle of whoever she's cut. */
type Flash = Drawing & { from?: [number, number]; to?: [number, number]; marks?: Vec3[] };
/** A twentieth of a second of it. Its cards are packed: which drawing, who, where in the room, its corner, its scale, and its order. */
type Frame = { c: number[][]; s?: Stroke[]; f?: Flash };
type Fight = {
  pieces: [number, number, number, number][];
  moments: Record<Name, Frame[]>;
  lamp: Drawing;
  plants: Drawing[];
  road: (Omit<Drawing, "at"> & { tile: [number, number] })[];
};

/** In the order they come round, and where each is. */
const ORDER = [
  { name: "storm", place: "quay" },
  { name: "cuts", place: "forest" },
  { name: "blast", place: "quay" },
  { name: "crescent", place: "street" },
  { name: "swords", place: "quay" },
  { name: "tracks", place: "street" },
  { name: "rifle", place: "quay" },
  { name: "run", place: "road" },
] as const;
type Name = (typeof ORDER)[number]["name"];
type Place = (typeof ORDER)[number]["place"];
/** Frames a second. */
const RATE = 20;
/** Seconds: how long each takes to come out of sand and to go back to it, how long it holds before it moves and after, and how far behind the one
 *  before each of its pieces comes. */
const SWAP = { turn: 1.1, lead: 0.35, tail: 0.5, after: 0.06 };

/** How deep each is made, in metres. */
const DEEP = { him: 0.34, her: 0.34, kit: 0.34, it: 0.6, sword: 0.12, burst: 0.14, rifle: 0.1 };
/** What light and hot metal are outlined in, rather than ink: his, the Hoarder's, the machines', and her cuts. */
const COLD: Vec3 = [0.1, 0.42, 0.68];
/** His rifle's too thin for that, so it's a lighter one. */
const CLEAR: Vec3 = [0.2, 0.62, 0.84];
const HOT: Vec3 = [0.52, 0.03, 0.07];
const MOLTEN: Vec3 = [0.62, 0.24, 0.02];
const KEEN: Vec3 = [0.7, 0.75, 0.2];
/** The Hoarder's swords as they come down. */
const LIT: Vec3 = [0.72, 0.1, 0.08];
/** A crack in the ground's its own colour to its edges, and down its middle too. */
const EMBER: Vec3 = [0.83, 0.1, 0.15];
const CORE: Vec3 = [1, 0.54, 0.43];

/** The Star Blast, in its drawing's pixels: how thick the light is from its middle, and how far out from its start the cannon's pieces go. */
const LIGHT = { thick: 13, cannon: 27 };

/** A side of one of the quay's tiles in metres across the page: they're laid corner on. */
const TILE = 1.0847;
/** The piece of the quay that's here: its tiles by how far across and how far down the page they are. */
const HERE = { across: [66, 78], down: [30, 46] };
/** How high the wall along its edge is, how deep the channel through it goes, and how thick the piece is cut, in metres. */
const LIP = 0.744;
const SUNK = -1.5;
const CUT = -0.95;
/** Each place: its middle in the game's room, and how big it's drawn. The wider the fight, the further back the game stands for it. */
const PLACES: Record<Place, { middle: Vec3; size: number }> = {
  quay: { middle: [78.6, 0, 42], size: 1 },
  forest: { middle: [6, 0.313, 39.4], size: 0.8 },
  street: { middle: [3.8, 0, 40.4], size: 0.9 },
  road: { middle: [0, 0, 0], size: 0.84 },
};
/** The pieces of the forest and the street that are here, as the quay's is; which of the forest's tiles are still paved, the rest being grown over; and
 *  the two tiles across that the street's tracks run along. */
const FOREST = { across: [-3, 13], down: [28, 43] };
const STREET = { across: [-4, 10], down: [30, 43] };
const PAVED = new Set(["14,14", "15,15", "15,16", "16,15", "16,16", "17,15", "22,15", "22,16", "23,14", "23,16", "24,16", "19,19", "19,20"]);
const TRACKS = [20, 21];
/** The viaduct's outer line (pursuit/rifts.ts, `spur`): the tiles across it, the two its rails are on, where the break starts, how fast it comes up the
 *  line in tiles a second, how far what it breaks drops in pixels, how long a tile glows before it goes, and how far into that he's running. How many
 *  rows of it there are ahead of him and behind him, and how many go by. */
const LINE = { across: [-8, -2], rails: [-4, -3], origin: [-4, 59], speed: 5.53, depth: 186, glow: 0.58, breaks: 1.4, since: 1.1, ahead: 4, behind: 8, rows: 20 };

/** Where the sun is. */
const SUN: Vec3 = [-0.45, -0.7, 0.55];

const way = ([x, y, z]: Vec3): Vec3 => [x * U, -z * U, y * U];

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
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

/** Lets the page draw a frame, between one big piece of this and the next. */
const breath = () => new Promise((done) => setTimeout(done));

export async function drifter(): Promise<Blueprint> {
  const [fight, sheet] = await Promise.all([
    fetch("/drifter/fight.json").then((r) => r.json() as Promise<Fight>),
    fetch("/drifter/fight.webp")
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b)),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const context = canvas.getContext("2d")!;
  context.drawImage(sheet, 0, 0);
  const { data } = context.getImageData(0, 0, sheet.width, sheet.height);

  await breath();

  const whole = new Mesh();
  let M = whole;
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
  };

  // How long each moves for, when each is whole, and how long it is till they've all been round
  const { turn, lead, tail, after } = SWAP;
  const [first, last] = [fight.moments.run[0].c, fight.moments.run.at(-1)!.c].map((c) => c.find((card) => WHO[card[1]] === "him")!);
  const row = (x: number, z: number) => (z - x) / TILE / 2;
  /** How many rows of the viaduct he runs in a second. */
  const pace = ((row(first[2], first[4]) - row(last[2], last[4])) * RATE) / (fight.moments.run.length - 1);
  const long = ORDER.map(({ name }) => (name === "run" ? LINE.rows / pace : (fight.moments[name].length - 1) / RATE));
  const whens = long.map((_, i) => long.slice(0, i).reduce((sum, each) => sum + each + lead + tail + 2 * turn, 0));
  const all = whens[long.length - 1] + long[long.length - 1] + lead + tail + 2 * turn;
  /** Seconds since one of them was whole, or till it is. */
  const since = (moment: number, seconds: number) => ((((seconds - whens[moment] + turn) % all) + all) % all) - turn;
  /** How much there is of the first of it, which is what the sand makes, and of the last of it, which is what goes back to sand. */
  const opening = (moment: number, seconds: number, late: number) => {
    const t = since(moment, seconds);
    return t < 0 ? smooth((t + turn - late) / (turn - 0.2)) : t < lead ? 1 : 0;
  };
  const closing = (moment: number, seconds: number, late: number) => {
    const t = since(moment, seconds) - lead - long[moment];
    return t < 0 ? 0 : 1 - smooth((t - tail - late) / turn);
  };
  /** How much of a place is there: all of it for as long as anything's going on in it. */
  const standing = (place: Place, seconds: number) =>
    Math.max(
      ...ORDER.map((moment, i) => {
        if (moment.place !== place) return 0;
        const t = since(i, seconds);
        return t < 0 ? smooth((t + turn) / turn) : 1 - smooth((t - lead - long[i] - tail) / turn);
      })
    );
  const part = (rank: number, offset: Vec3, rest: Partial<Section> = {}) => {
    M.section = sections.length;
    sections.push({ offset, rank, ...rest });
  };

  // Every colour in the fight, as it is, and what it's outlined in if it's light
  const tints: Tint[] = [];
  const known = new Map<Vec3 | undefined, Map<number, number>>();
  const tint = (rgb: Vec3, line?: Vec3) => {
    if (!known.has(line)) known.set(line, new Map());
    const lined = known.get(line)!;
    const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
    if (!lined.has(key)) {
      tints.push({ face: scale(rgb, 1 / 255), line });
      lined.set(key, 13 + tints.length);
    }
    return lined.get(key)!;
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

  const { pieces } = fight;
  const at = ({ draw }: Drawing, i: number, j: number): Vec3 | null => {
    const [x, y, w, h] = pieces[draw];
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
  const deep = ({ at: p }: { at: number[] }) => p[1] * VIEW[1] + p[2] * VIEW[2];

  const flat0: Vec3 = [0, 0, 0];

  // What moves is a film: shapes that are each made once, and where every one of them goes from one moment to the next
  const shapes: (() => Mesh)[] = [];
  const kept = new Map<string, number>();
  const shape = (key: string, draw: () => void) => {
    if (!kept.has(key)) {
      kept.set(key, shapes.length);
      shapes.push(() => {
        const mesh = new Mesh();
        M = mesh;
        draw();
        M = whole;
        return mesh;
      });
    }
    return kept.get(key)!;
  };

  /** Someone or something in the fight. What the game draws over him is nearer than he is, what it draws under him isn't, and none of it's in the ground. */
  const stand = (card: Card, him: Card, machine: boolean) => {
    const half = DEEP[card.who] / 2;
    const [, , w, h] = pieces[card.draw];
    const lowest = card.at[1] - middle[1] + ((card.top - h * card.scale) / PIXELS) * VIEW[2];
    let nearer = Math.max(0, 0.02 - lowest / VIEW[1] - half);
    const gap = deep(card) + nearer - deep(him);
    const clear = half + DEEP.him / 2 + 0.03;
    if (card.order < 0) nearer += Math.min(0, -clear - gap);
    if (card.order > 0 && card.who !== "kit") nearer += Math.max(0, clear - gap);
    const { origin, right: r, up: t, out } = facing(card, nearer);
    return {
      shift: origin,
      shape: shape(`${card.draw} ${card.who} ${card.scale} ${machine}`, () =>
        carve(w, h, { origin: flat0, right: r, up: t, out }, (i, j) => {
          const rgb = at(card, i, j);
          if (!rgb) return null;
          const molten = card.who === "it" && rgb[0] > 200 && rgb[1] > 90 && rgb[2] < 80;
          const glows = card.who === "rifle" || card.who === "burst" || card.who === "sword" || (card.who === "it" && !machine && rgb[0] > 80 && rgb[0] > rgb[2] * 1.65);
          return { paint: tint(rgb, (machine && molten) || (card.who === "burst" && rgb[0] > rgb[2] && rgb[1] > 90) ? MOLTEN : card.who === "rifle" ? CLEAR : glows ? (rgb[0] > rgb[2] ? HOT : COLD) : undefined), lo: -half * U, hi: half * U };
        })
      ),
    };
  };

  /** His Star Blast: the cannon's pieces round where the light starts, the light a round shaft going away from him into the Hoarder, and its rings. */
  const blast = (d: Flash, him: Card, on: Card) => {
    const [, , w, h] = pieces[d.draw];
    const { thick, cannon } = LIGHT;
    const pixel = (U / PIXELS) * d.scale;
    const { from, to } = d as { from: [number, number]; to: [number, number] };
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const [ax, ay] = [(to[0] - from[0]) / far, (to[1] - from[1]) / far];
    const start = 0.75 * U;
    const slope = ((deep(on) - deep(him)) * U + 0.4 * U - start) / Math.max(1, to[0] - from[0]);
    carve(w, h, facing(d, 0), (i, j) => {
      const rgb = at(d, i, j);
      if (!rgb) return null;
      const [x, y] = [i + 0.5 - from[0], j + 0.5 - from[1]];
      const [along, off] = [x * ax + y * ay, Math.abs(y * ax - x * ay)];
      const deepest = start + Math.max(0, x) * slope;
      const paint = tint(rgb, COLD);
      if (along > 8 && off < thick) {
        const round = Math.sqrt(thick * thick - off * off) * pixel * 0.8;
        return { paint, lo: deepest - round, hi: deepest + round };
      }
      const near = (Math.hypot(x, y) < cannon ? 0.2 : 0.05) * U;
      return { paint, lo: deepest - near, hi: deepest + near };
    });
  };

  /** The game's pen strokes, on the same pixels as everything else: each as wide as the pen was there, and as far off as it was but over the two
   *  of them, as the game draws them. */
  const pen = (strokes: Stroke[], over: Card[]) => {
    const front = Math.max(...over.map((c) => dot(room(c.at), toward) + (DEEP[c.who] / 2 + 0.2) * U));
    for (const [weight, style, points] of strokes) {
      const red = style > 3.5;
      const paint = tint(red ? [235, 56, 38] : [214, 244, 255], red ? LIT : COLD);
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
  const slashes = (d: Flash, on: Card[]) => {
    const pixel = (U / PIXELS) * d.scale;
    const easel = facing(d, 0);
    const spots = (d.marks ?? on.map((card) => card.at)).map((mark) => {
      const off = sub(room(mark), easel.origin);
      const near = on.reduce((a, b) => (Math.abs(a.at[0] - mark[0]) < Math.abs(b.at[0] - mark[0]) ? a : b));
      return { i: dot(off, right) / pixel, j: -dot(off, up) / pixel, out: dot(sub(room(near.at), easel.origin), toward) + (DEEP.it / 2 + 0.12) * U };
    });
    carve(pieces[d.draw][2], pieces[d.draw][3], easel, (i, j) => {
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
  middle = PLACES.quay.middle;
  const quayside = (seconds: number) => ({ form: standing("quay", seconds) * 1.02 });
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
    carve(pieces[d.draw][2], pieces[d.draw][3], easel, (i, j) => {
      const rgb = at(d, i, j);
      if (!rgb) return null;
      const light = brightness((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]);
      return { paint: light < 0.12 ? INK : PAPER + (light >= 0.5 ? 0 : light >= 0.34 ? 1 : light >= 0.22 ? 2 : 3), lo: -half, hi: half };
    });
  const { lamp, plants, road, moments } = fight;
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

  await breath();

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
  part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: standing("forest", seconds - 0.1) * 1.02 }) });
  within("forest", () => plants.forEach((plant) => sketch(plant, facing(plant, 0.25), 10)));

  await breath();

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

  // The viaduct, a tile at a time, each on its own since each breaks on its own: its top, what's on it, and the two of its sides that can show
  const local = (u: number, v: number, y = 0): Vec3 => [(u - v) * TILE * U, -(u + v) * TILE * U, y * U];
  const top = (u: number, v: number) => {
    const rail = LINE.rails.indexOf(u);
    const worn = (((u * 7 + v * 13) % 4) + 4) % 4;
    return shape(`tile ${rail < 0 ? worn : `rail ${rail}`}`, () => {
      M.quad(local(0, 1), local(1, 1), local(1, 0), local(0, 0), flat);
      if (rail >= 0) {
        const along = (n: number) => scale(local(0, 1), n);
        const over = (n: number) => scale(local(1, 0), n);
        M.ink = true;
        M.block(add(local(rail ? 0.8 : 0.2, 0.5), [0, 0, 9]), over(0.035), along(0.5), [0, 0, 4]);
        M.ink = false;
        for (const k of [0.25, 0.75]) M.block(add(local(rail ? 0.47 : 0.53, k), [0, 0, 3]), over(0.47), along(0.085), [0, 0, 3]);
        return;
      }
      M.ink = true;
      const ends = (k: number) => [chance(worn, k, 1) * 0.16, 1 - chance(worn, k, 2) * 0.16];
      joint(local(1, ends(1)[0]), local(1, ends(1)[1]), 5.5);
      joint(local(ends(2)[0], 1), local(ends(2)[1], 1), 5.5);
      M.ink = false;
    });
  };
  const side = (across: boolean) =>
    shape(`side ${across}`, () => {
      const s = Math.SQRT1_2;
      if (across) M.quad(local(1, 1, CUT), local(1, 0, CUT), local(1, 0), local(1, 1), [s, -s, 0]);
      else M.quad(local(0, 1, CUT), local(1, 1, CUT), local(1, 1), local(0, 1), [-s, -s, 0]);
    });
  /** The cracks across a tile, which meet the next tile's, hot down their middles. */
  const cracks = (u: number, v: number) => {
    const [a, b] = [((u % 4) + 4) % 4, ((v % 4) + 4) % 4];
    return shape(`crack ${a} ${b}`, () => {
      const cross = (i: number, j: number, k: number) => 0.2 + chance((i + 4) % 4, (j + 4) % 4, k) * 0.6;
      const heart: [number, number] = [0.3 + chance(a, b, 11) * 0.4, 0.3 + chance(a, b, 12) * 0.4];
      const ways: [number, number][] = [[0, cross(a, b, 21)], [1, cross(a + 1, b, 21)], [cross(a, b, 22), 0], [cross(a, b + 1, 22), 1]];
      for (const [wide, high, paint] of [[11, 0.8, tint([212, 24, 38], EMBER)], [4, 1.5, tint([255, 138, 110], CORE)]]) {
        M.paint = paint;
        ways.forEach(([x, y], k) => {
          const bend: [number, number] = [(x + heart[0]) / 2 + (chance(a, b, k + 31) - 0.5) * 0.22, (y + heart[1]) / 2 + (chance(a, b, k + 41) - 0.5) * 0.22];
          const lift: Vec3 = [0, 0, high];
          joint(add(local(x, y), lift), add(local(...bend), lift), wide);
          joint(add(local(...bend), lift), add(local(...heart), lift), wide);
        });
      }
      M.paint = 0;
    });
  };
  /** Where a tile of it is so many seconds into the break, in metres up, how hot, and how much of it's left. */
  const torn = (u: number, v: number, elapsed: number) => {
    const crack = Math.sin(43 * Math.floor(u / 2) - 11 * Math.floor(v / 2));
    const over = (u - LINE.across[0] + 0.5) / 9;
    const t = elapsed - (LINE.origin[1] - v + Math.abs(u - LINE.origin[0]) * 0.16 + 0.08 * crack) / LINE.speed;
    const tilt = 12 + Math.round(25 * over + crack * 5);
    const fall = -LINE.depth + Math.round((over - 0.5) * 48 + 5 * crack);
    const age = t - LINE.breaks;
    if (t < LINE.glow) return { high: 0, heat: 0, left: 1 };
    if (age < 0) return { high: smooth((age + 0.51) / 0.51) * tilt * 0.58 * PX, heat: smooth((t - 0.72) * 1.95) * 0.88, left: 1 };
    const high = tilt * (0.58 + 0.42 * smooth(age / 0.22)) + (fall - tilt) * smooth((age - 0.2) / 0.84);
    return { high: high * PX, heat: 0.84 * (1 - smooth(age / 0.58)), left: 1 - smooth((age - 0.42) / 0.45) };
  };
  const start = row(first[2], first[4]);
  // So that whole rows of it are there when it starts and when it stops
  const ahead = start - Math.round(start - LINE.ahead);
  /** The viaduct with him where he is on it by then. It goes by under him, so the middle of the page keeps up with him. */
  const viaduct = (t: number): Stamp[] => {
    const now = start - pace * t;
    const { size } = PLACES.road;
    const stamps: Stamp[] = [];
    const [from, to] = [now - ahead, Math.ceil(now + LINE.behind)];
    const tiles = new Map<string, ReturnType<typeof torn>>();
    for (let v = Math.floor(from); v < to; v++) {
      for (let u = LINE.across[0]; u <= LINE.across[1]; u++) {
        const tile = torn(u, v, LINE.since + t);
        tiles.set(`${u},${v}`, { ...tile, left: Math.min(tile.left, smooth(v - from + 1.001)) });
      }
    }
    for (const [key, { high, heat, left }] of tiles) {
      if (left <= 0) continue;
      const [u, v] = key.split(",").map(Number);
      const put = (index: number, as: number, form = left * 1.02) => stamps.push({ shape: index, shift: scale(corner(u, v, high), size), size, form, as });
      put(top(u, v), 11);
      const open = (next?: ReturnType<typeof torn>) => !next || next.left < 1 || next.high < high - 0.01;
      if (open(tiles.get(`${u},${v + 1}`))) put(side(false), 11);
      if (open(tiles.get(`${u + 1},${v}`))) put(side(true), 11);
      if (heat > 0.05) put(cracks(u, v), 12, Math.min(left, heat * 1.3) * 1.02);
    }
    for (const thing of [...road, { ...lamp, tile: [-7.2, 49.4] as [number, number] }]) {
      const [u, v] = thing.tile;
      const under = tiles.get(`${Math.floor(u)},${Math.floor(v)}`);
      if (!under || under.left <= 0) continue;
      const easel = facing({ ...thing, at: [(u - v) * TILE, under.high, (u + v) * TILE] }, 0.25);
      const index = shape(`thing ${thing.draw}`, () => sketch({ ...thing, at: flat0 }, { ...easel, origin: flat0 }, 10));
      stamps.push({ shape: index, shift: scale(easel.origin, size), size, form: under.left * 1.02, as: 13 });
    }
    return stamps;
  };

  /** Everything that moves in one of them, so many seconds in. */
  const film = (moment: number, t: number): Stamp[] => {
    const { name, place } = ORDER[moment];
    const frames = moments[name];
    const n = Math.min(frames.length - 1, Math.floor(t * RATE + 1e-6));
    const { size } = PLACES[place];
    middle = PLACES[place].middle;
    if (name === "run") {
      const now = start - pace * t + 1;
      const u = (LINE.across[0] + LINE.across[1] + 1) / 2;
      middle = [(u - now) * TILE, 0, (u + now) * TILE];
    }
    const open = ([draw, who, x, y, z, left, high, big, order]: number[]): Card => ({ draw, who: WHO[who], at: [x, y, z], left, top: high, scale: big, order });
    const cards = frames[n].c.map(open);
    // Twenty times a second is enough for drawings but not for where people are, so they keep moving in between, unless they've gone somewhere else entirely
    const part = Math.min(1, Math.max(0, t * RATE - n));
    for (const card of cards) {
      if (card.who !== "him" && card.who !== "her" && card.who !== "kit") continue;
      const next = frames[Math.min(n + 1, frames.length - 1)].c.map(open).find((c) => c.who === card.who);
      if (next && Math.hypot(...sub(next.at, card.at)) < 0.8) card.at = add(card.at, scale(sub(next.at, card.at), part));
    }
    const him = cards.find((c) => c.who === "him")!;
    const its = cards.filter((c) => c.who === "it");
    const stamps: Stamp[] = name === "run" ? viaduct(t) : [];
    cards.forEach((card) => {
      const { shape: index, shift } = stand(card, him, place === "forest");
      stamps.push({ shape: index, shift: scale(shift, size), size, form: 1.02, as: card.who === "it" ? 3 + its.indexOf(card) : { him: 0, her: 1, kit: 2, sword: 7, burst: 8, rifle: 14 }[card.who] });
    });
    // What's drawn right across all of it is only ever there for the one frame
    const across = (key: string, as: number, draw: () => void) => {
      const here = middle;
      const index = shape(`${name} ${n} ${key}`, () => {
        middle = here;
        draw();
      });
      stamps.push({ shape: index, shift: flat0, size, form: 1.02, as });
    };
    const { s: strokes, f: flash } = frames[n];
    if (strokes) across("pen", 9, () => pen(strokes, [him, ...its]));
    if (flash?.from) across("light", 10, () => blast(flash, him, its[0] ?? him));
    else if (flash) across("cuts", 10, () => slashes(flash, its));
    return stamps;
  };

  /** One of its shapes, as part of what's there already. */
  const press = ({ shape: index, shift, size }: Stamp) => {
    const { positions, normals, marks } = shapes[index]();
    for (let i = 0; i < positions.length; i++) {
      whole.positions.push(positions[i] * size + shift[i % 3]);
      whole.normals.push(normals[i]);
    }
    for (const mark of marks) {
      whole.marks.push(mark);
      whole.sections.push(whole.section);
    }
  };
  // The first and the last of each are parts, for the sand to make and to take: him, whoever's with him, what they throw, and the ground if it moves
  const kinds = [[11, 13], [12], [0, 1, 2, 14], [3, 4, 5, 6], [7, 8, 9, 10]];
  for (const moment of ORDER.keys()) {
    for (const end of [false, true]) {
      await breath();
      const stamps = film(moment, end ? long[moment] : 0);
      kinds.forEach((kind, n) => {
        const these = stamps.filter((stamp) => kind.includes(stamp.as) && stamp.form > 0.6);
        if (!these.length) return;
        const form = (seconds: number) => (end ? closing : opening)(moment, seconds, n * after) * 1.02;
        if (moment || end) part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: form(seconds) }) });
        else part(4 + n * 0.25, [0, 0, 260 + n * 30], { idle: (seconds) => ({ form: form(seconds) }) });
        these.forEach(press);
      });
    }
  }
  // Every shape there'll be, in the order they're needed
  for (const [moment, each] of long.entries()) {
    await breath();
    for (let t = 0; t <= each; t += 1 / RATE) film(moment, t);
  }

  return {
    mesh: whole,
    sections,
    tints,
    film: {
      shapes: shapes.length,
      shape: (index) => shapes[index](),
      at: (seconds) => {
        const moment = ORDER.findIndex((_, i) => {
          const t = since(i, seconds) - lead;
          return t >= 0 && t < long[i];
        });
        return moment < 0 ? [] : film(moment, since(moment, seconds) - lead);
      },
    },
    camera: { yaw: 0.22, pitch: PITCH },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.6, move: 0.5 },
    light: SUN,
    hatch: 4.5,
    grains: 480_000,
    flow: 0.7,
    loop: false,
  };
}
