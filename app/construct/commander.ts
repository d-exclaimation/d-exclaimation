//
//  commander.ts
//  d-exclaimation
//
//  Mage Table from your own chair, the way the game shows it: your hand held up in front of you, everyone's cards laid out on the table, and Gemini, Dots
//  and Claude sat round it, looking at you because it's your turn. All of it is read off one position of a real game (public/magic/table.json): the game's
//  own models as they were posed then, and every card where it lay, with the table's two ends pulled in so all four of you fit one page. Once it's set,
//  the turn goes round and each of them swings in
//

import type { Blueprint, Section } from "./engine";
import { Mesh, add, cross, norm, scale, sub, type Vec3 } from "./mesh";

/** Construct units to one of the game's, which is a card's height. */
const U = 110;
const CARD_W = 63 / 88;
/** How far down the camera looks, and how wide it sees. */
const LOOKS = 0.5;
const LENS = 84;
/** Where your hand is held, in the game's units, how big next to how the game holds it up to your eye, and how far the other one's moved to rest on the
 *  table's edge. */
const HELD = { at: [0, 0.8, 5.9] as Vec3, middle: [0, -3.2, -6.2] as Vec3, size: 0.8, rests: [-0.1, 0.75, 0] as Vec3 };
/** Seconds each seat has the turn for. */
const TURN = 2.4;
const SEATS = 4;

// The page's colours for the three of them, for your own hands and for Dots' beret, which are the game's
const [CLAUDE, DOTS, GEMINI, PAW, FELT] = [9, 10, 11, 12, 13];

/** A model as the game had it posed: thousandths of its units, normals out of 127, and corners. */
type Model = { p: string; n: string; i: string };
type Scene = {
  people: Record<"gemini" | "dots" | "claude", { body: Model; beret?: Model; eyes: number[][]; fan: number[][] }>;
  /** Your cards as your eye sees them: across, up and away, how far each leans, and its height. Then your two hands. */
  hand: { cards: [number, number, number, number, number][]; left: Model[]; right: Model[] };
  /** Whose, where, how far round it faces, whether it's tapped, and whether it's a creature. */
  cards: [number, number, number, number, number, number, number][];
  /** Whose, which, where, how far round it faces, and how many are in it. */
  piles: [number, string, number, number, number, number][];
  /** Its left, right, back and front. */
  table: [number, number, number, number];
};

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/** How far into its attack a seat is: forward and tapped on its turn, back and straight up after. */
const swing = (seconds: number, seat: number) => {
  const into = (((seconds - seat * TURN) % (TURN * SEATS)) + TURN * SEATS) % (TURN * SEATS);
  return smooth((into - 0.4) / 0.35) * (1 - smooth((into - TURN + 0.4) / 0.35));
};

/** Eyes shut for a moment every few seconds, each pair on its own time. */
const blink = (seconds: number, lag: number) => {
  const shut = (seconds + lag * 1.7) % 4.6;
  return shut < 0.18 ? Math.max(0.08, Math.abs(shut - 0.09) / 0.09) : 1;
};

/** From the game's room, x across, y up and z towards you, to the construct's. */
const room = ([x, y, z]: Vec3): Vec3 => [x * U, -z * U, y * U];

function bytes(text: string) {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

/** One of the game's models, put through `at` for its points and `facing` for which way they look. */
function model(M: Mesh, { p, n, i }: Model, at: (p: Vec3) => Vec3, facing: (n: Vec3) => Vec3) {
  const points = new Int16Array(bytes(p));
  const normals = new Int8Array(bytes(n));
  const corners = new Uint16Array(bytes(i));
  const read = (list: Int16Array | Int8Array, k: number, by: number): Vec3 => [list[k * 3] / by, list[k * 3 + 1] / by, list[k * 3 + 2] / by];
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]];
    const [pa, pb, pc] = [a, b, c].map((k) => at(read(points, k, 1000)));
    const [na, nb, nc] = [a, b, c].map((k) => norm(facing(read(normals, k, 127))));
    M.quad(pa, pb, pc, pc, na, nb, nc, nc);
  }
}

/** A card's own directions in the construct: its middle, a card's height across, down and out of its face. */
type Frame = { o: Vec3; across: Vec3; down: Vec3; out: Vec3 };

/** A thin plate on a card, from `lo` to `hi` out of its face, over a rectangle of it in card heights from its middle. Its face can be `lean`ed off the light,
 *  the same way whichever way the card lies, so it's hatched that much darker. */
function plate(M: Mesh, { o, across, down, out }: Frame, [u0, v0, u1, v1]: number[], lo: number, hi: number, lean = 0) {
  const at = (u: number, v: number, h: number) => add(add(o, scale(across, u)), add(scale(down, v), scale(norm(out), h)));
  const [a, b, c, d] = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
  const face = norm(add(norm(out), [lean, 0, 0]));
  M.quad(at(a[0], a[1], hi), at(b[0], b[1], hi), at(c[0], c[1], hi), at(d[0], d[1], hi), face);
  M.quad(at(d[0], d[1], lo), at(c[0], c[1], lo), at(b[0], b[1], lo), at(a[0], a[1], lo), scale(norm(out), -1));
  for (const [p, q, way] of [[a, b, down], [b, c, across], [c, d, scale(down, -1)], [d, a, scale(across, -1)]] as [number[], number[], Vec3][]) {
    M.quad(at(p[0], p[1], lo), at(q[0], q[1], lo), at(q[0], q[1], hi), at(p[0], p[1], hi), norm(way));
  }
}

const HALF = CARD_W / 2;
/** A card face up: its black border, then its name, its picture and its words, as dark a picture as `tone` says. `close` is for one near enough to read. */
function face(M: Mesh, f: Frame, tone: number, close = false) {
  const rim = close ? 0.032 : 0.05;
  M.ink = true;
  plate(M, f, [-HALF, -0.5, HALF, 0.5], 0, 1.4);
  M.ink = false;
  const inside = HALF - rim;
  plate(M, f, [-inside, -0.5 + rim, inside, 0.5 - rim], 1.4, 2);
  M.ink = true;
  const line = close ? 0.008 : 0.016;
  const picture = [-inside, close ? -0.38 : -0.34, inside, 0.08];
  plate(M, f, [picture[0], picture[1] - line, picture[2], picture[3] + line], 2, 2.4);
  M.ink = false;
  plate(M, f, picture, 2.4, 2.8, tone);
  if (!close) return;
  M.ink = true;
  plate(M, f, [-inside + 0.03, -0.44, -inside + 0.34, -0.415], 2, 2.4);
  plate(M, f, [-inside + 0.03, 0.125, -inside + 0.26, 0.145], 2, 2.4);
  [0.46, 0.5, 0.3].forEach((long, i) => plate(M, f, [-inside + 0.04, 0.21 + i * 0.06, -inside + 0.04 + long, 0.222 + i * 0.06], 2, 2.4));
  M.ink = false;
}

/** The back everyone's cards share: white, with a line ruled round it. */
function back(M: Mesh, f: Frame, thick = 1.4) {
  plate(M, f, [-HALF, -0.5, HALF, 0.5], 0, thick);
  M.ink = true;
  plate(M, f, [-HALF + 0.08, -0.42, HALF - 0.08, 0.42], thick, thick + 0.3);
  M.ink = false;
  plate(M, f, [-HALF + 0.1, -0.4, HALF - 0.1, 0.4], thick + 0.3, thick + 0.6);
}

/** A card lying on the table, turned to face its owner and round again if it's tapped. */
const lying = (x: number, y: number, z: number, turn: number, size = 1): Frame => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { o: room([x, y, z]), across: scale(room([c, 0, -s]), size), down: scale(room([s, 0, c]), size), out: [0, 0, 1] };
};

export async function commander(): Promise<Blueprint> {
  const scene: Scene = await fetch("/magic/table.json").then((r) => r.json());
  const M = new Mesh();
  const sections: Section[] = [];
  const part = (rank: number, offset: Vec3, rest: Partial<Section> = {}) => {
    M.section = sections.length;
    M.ink = false;
    M.paint = 0;
    sections.push({ offset, rank, ...rest });
  };

  // The table
  const [left, right, rear, front] = scene.table;
  part(0, [0, 0, -200]);
  plate(M, { o: [0, 0, 0], across: [U, 0, 0], down: [0, -U, 0], out: [0, 0, 1] }, [left, rear, right, front], -0.42 * U, 0);

  // Everyone's cards, yours first and then round the table. A creature goes in towards the middle, tapped, when it's its owner's turn
  scene.cards.forEach(([seat, x, y, z, turn, tapped, creature], i) => {
    const f = lying(x, y + 0.006 * (i % 7), z, turn - (tapped ? Math.PI / 2 : 0));
    const middle = Math.hypot(x, z) || 1;
    const forward: Vec3 = [(-x / middle) * 0.45 * U, (z / middle) * 0.45 * U, 0];
    const attack = (seconds: number) => {
      const k = swing(seconds, seat);
      return { angle: (-k * Math.PI) / 2, offset: [forward[0] * k, forward[1] * k, 4 * k] as Vec3 };
    };
    part(1 + seat * 0.5 + i * 0.01, [0, 0, 260], creature ? { upright: true, pivot: [f.o[0], f.o[1]], idle: attack } : {});
    face(M, f, [0.5, 1, 0.75, 1.2][(i * 7) % 4]);
  });
  scene.piles.forEach(([seat, label, x, z, turn, count]) => {
    part(1.4 + seat * 0.5, [0, 0, 260]);
    const f = lying(x, 0.004, z, turn, 0.92);
    const tall = count * 0.0028 * U * 1.4;
    if (label === "Library") {
      back(M, f, tall);
      // The cards in it, as lines round its sides
      M.ink = true;
      for (let h = 5; h < tall - 3; h += 5) plate(M, { ...f, o: add(f.o, [0, 0, h]) }, [-HALF - 0.004, -0.504, HALF + 0.004, 0.504], 0, 1);
      M.ink = false;
    }
    else face(M, { ...f, o: add(f.o, [0, 0, Math.max(0, tall - 2)]) }, 0.9);
  });

  // The three of them: their bodies, what they wear and hold, and their eyes, all moving as one. Whoever's turn it is comes up off their seat
  const people = [
    ["gemini", GEMINI, 1],
    ["dots", DOTS, 2],
    ["claude", CLAUDE, 3],
  ] as const;
  people.forEach(([name, paint, seat]) => {
    const { body, beret, eyes, fan } = scene.people[name];
    const moves = (seconds: number): Vec3 => [0, 0, 26 * swing(seconds, seat) + 4 * Math.sin(seconds * 1.5 + seat * 2)];
    const idle = (seconds: number) => ({ offset: moves(seconds) });
    const from: Vec3 = [(seat - 2) * 260, seat === 2 ? 260 : 0, 180];
    const rank = 3 + seat * 0.3;
    part(rank, from, { idle });
    M.paint = paint;
    model(M, body, room, room);
    if (beret) {
      part(rank + 0.1, add(from, [0, 0, 140]), { idle });
      M.paint = FELT;
      model(M, beret, room, room);
    }
    const heart = eyes.flat().reduce((sum, v, k) => ((sum[k % 3] += v / (eyes.flat().length / 3)), sum), [0, 0, 0] as Vec3);
    const inside = room([heart[0] + (seat - 2) * 0.9, heart[1], heart[2] - (seat === 2 ? 0.9 : 0)]);
    const level = room(heart);
    part(rank + 0.2, from, { idle: (seconds) => ({ ...idle(seconds), squash: blink(seconds, seat) }), pivot: [level[1], level[2]] });
    M.ink = true;
    M.thin = true;
    for (const grid of eyes) {
      const points = Array.from({ length: grid.length / 3 }, (_, k) => room([grid[k * 3], grid[k * 3 + 1], grid[k * 3 + 2]]));
      const proud = points.map((p) => add(p, scale(norm(sub(p, inside)), 3)));
      for (let j = 0; j < 6; j++) {
        for (let i = 0; i < 4; i++) {
          const [a, b, c, d] = [j * 5 + i, j * 5 + i + 1, (j + 1) * 5 + i + 1, (j + 1) * 5 + i].map((k) => proud[k]);
          const n = norm(cross(sub(b, a), sub(d, a)));
          const outward = n[0] * (a[0] - inside[0]) + n[1] * (a[1] - inside[1]) + n[2] * (a[2] - inside[2]) > 0;
          if (outward) M.quad(a, b, c, d, n);
          else M.quad(d, c, b, a, scale(n, -1));
        }
      }
    }
    M.thin = false;
    if (!fan.length) return;
    part(rank + 0.25, add(from, [0, 0, 100]), { idle });
    for (const m of fan) {
      // Each card's own way across, up and out of its face. Its back is what the rest of the table sees, and its face is nobody's business
      const [across, high, out] = [0, 4, 8].map((k) => room([m[k], m[k + 1], m[k + 2]]));
      for (const way of [-1, 1]) {
        const f = { o: room([m[12], m[13], m[14]]), across: scale(across, way), down: scale(high, -1), out: scale(out, way) };
        M.ink = true;
        plate(M, f, [-HALF, -0.5, HALF, 0.5], 0, 0.5);
        M.ink = false;
        plate(M, f, [-HALF + 0.02, -0.48, HALF - 0.02, 0.48], 0.5, 0.9);
      }
    }
  });

  // Your hand, held up in front of you as the game holds it: turned to face you, one hand round its corner and the other waiting on the table's edge
  const [c, s] = [Math.cos(LOOKS), Math.sin(LOOKS)];
  const turned = ([x, y, z]: Vec3): Vec3 => room([x, y * c + z * s, z * c - y * s]);
  const held = (p: Vec3): Vec3 => add(room(HELD.at), scale(turned(sub(p, HELD.middle)), HELD.size));
  const yours = (seconds: number) => ({ offset: [0, 0, 16 * swing(seconds, 0) + 3 * Math.sin(seconds * 1.3)] as Vec3 });
  scene.hand.cards.forEach(([x, y, z, lean, tall], i) => {
    part(4.4 + i * 0.05, [0, -200, 160], { idle: yours });
    const size = tall * HELD.size;
    const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
    face(M, { o: held([x, y, z]), across: scale(turned([cos, sin, 0]), size), down: scale(turned([sin, -cos, 0]), size), out: turned([0, 0, 1]) }, [0.6, 1.1, 0.8, 0.95][i % 4], true);
  });
  [scene.hand.left, scene.hand.right].forEach((hand, side) => {
    part(4.8 + side * 0.1, [side ? 240 : -240, -200, 0], { idle: yours });
    M.paint = PAW;
    for (const piece of hand) model(M, piece, (p) => held(side ? add(p, HELD.rests) : p), turned);
  });

  return {
    mesh: M,
    sections,
    camera: { yaw: 0.1, pitch: LOOKS, lens: LENS },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.45, move: 0.5 },
    light: [-0.5, -0.46, 0.72],
    hatch: 4.5,
    grains: 240_000,
    flow: 0.7,
    loop: false,
  };
}
