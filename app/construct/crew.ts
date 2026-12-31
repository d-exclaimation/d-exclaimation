//
//  crew.ts
//  d-exclaimation
//
//  The jet, and then everyone from the games turning up on it: still building it, toasting marshmallows on it, and already in the air. It's always the same
//  six places, taken by one of each family, who drop in once it's running and leap from one job to the next while it stays where it is. Whoever's got
//  somebody else to be goes to ink on the way and lands as them
//

import type { Blueprint, Stamp, Tint } from "./engine";
import { NOZZLE, jet, petal } from "./jet";
import { TALL, larry, sword, type Piece, type Wear } from "./larry";
import { Mesh, RAD, TAU, add, cross, norm, scale, sub, type Vec3 } from "./mesh";
import { blink, model, plate, smooth } from "./posed";

/** Construct units to one of the games', and drawings a second. */
const SIZE = 60;
const RATE = 12;
/** Colours every construct has, before any of its own. */
const PALETTE = 13;
/** Room for this many separate pieces to each of them. */
const PIECES = 12;
/** Seconds the jet has to itself, that each scene lasts, that a leap takes, and to drop in the first time. */
const ALONE = 7;
const EACH = 9;
const LEAP = 1.2;
const DROP = 0.55;

type Face = { color: string; grid: number[] };
type Model = { parts: { color: string; i: string; p: string[]; n: string[]; at: number[] }[]; eyes: number[][]; marks: Face[]; hands: (Vec3 | null)[][] };
type Who = "claude" | "cowork" | "duet" | "dots" | "codex" | "skydive" | "gemini" | "grok" | "muse" | "larry";
/** How someone's standing at a moment: which of their poses, how far they lean forward, roll over and turn, and how tall and how open-eyed they are. */
type Stand = { pose?: number; lean?: number; roll?: number; turn?: number; squash?: number; eyes?: number; move?: Vec3 };
/** From their own x across, y up and z in front to the construct's, around wherever they are. */
type Put = { point: (p: Vec3) => Vec3; way: (n: Vec3) => Vec3; pose: number[] };
type Role = {
  who: Who;
  wear?: Wear;
  /** Where the point `hold` of them is, from their feet if left out. */
  at: Vec3;
  hold?: Vec3;
  /** Which way they face, 0 for away from you along -y. */
  turn: number;
  size?: number;
  act?: (frame: number) => Stand;
  /** Whatever they do too smoothly to be drawn. */
  glide?: (seconds: number) => Vec3;
  holds?: (M: Mesh, put: Put, hands: (Vec3 | null)[], now: Stand) => void;
  /** Whatever they're using without holding it, wherever it's got to. */
  tools?: (frame: number, put: Put, where: Vec3) => Tool[];
  /** What they've got floating by them, and where it is from their middle. */
  beside?: { pieces: Piece[]; at: Vec3; lean: number; roll: number };
};
/** A thing in the construct's units round its own middle, and where that is. `pose` is where its own x, y and z end up. */
type Tool = { key: string; draw: (M: Mesh) => void; at: Vec3; pose?: number[] };
/** Something that's only there for one of the scenes, drawn around its own middle. */
type Prop = { at: Vec3; whose: number; draw: (M: Mesh) => void };
type Scene = { roles: Role[]; props: Prop[] };

/** Facing you, or `off` to one side. */
const YOU = Math.PI - 0.82;
const wave = (frame: number, loop: number, lag = 0) => Math.sin((frame / loop + lag) * TAU);
const shudder = (s: number): Vec3 => [3 * Math.sin(s * 41), 0, 4 * Math.sin(s * 33) + 9 * Math.sin(s * 1.9)];
/** Out towards you, so whoever's in the air goes past the front of the jet and not through it. */
const past = (much: number): Vec3 => scale([0.683, 0.638, 0.352], 360 * smooth(much));
/** Up a bit too far, and back. */
const pop = (t: number) => {
  const k = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.9 * k * k * k + 1.9 * k * k;
};

/** How far up the middle of each of them is, and how many times and which way they go over in a leap. */
const MIDDLE: Record<Who, number> = { claude: 1.7, cowork: 1.7, duet: 1.7, dots: 1.2, codex: 1.2, skydive: 1.2, gemini: 1.75, grok: 1.5, muse: 1.6, larry: TALL / 2 };
const AIR: Partial<Record<Who, number>> = { claude: 5, cowork: 2, duet: 4, muse: 5 };
const FLIPS: { lean?: number; roll?: number; turn?: number }[] = [{ lean: 1 }, { roll: 1 }, { roll: -1 }, { lean: -1 }, { turn: 1 }, { roll: 2 }];
/** Seconds each of them is behind the first to go. */
const LAG = [0.1, 0, 0.42, 0.28, 0.55, 0.2];

export function crew(): Blueprint {
  const blueprint = jet();
  const { sections } = blueprint;
  const tints: Tint[] = [];
  const dyes = new Map<string, number>();
  const paint = (color: string) => {
    if (!dyes.has(color)) {
      tints.push({ face: [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16) / 255) as Vec3 });
      dyes.set(color, PALETTE + tints.length);
    }
    return dyes.get(color)!;
  };

  const shapes: (() => Mesh)[] = [];
  const kept = new Map<string, number>();
  const shape = (key: string, draw: (M: Mesh) => void) => {
    if (!kept.has(key)) {
      kept.set(key, shapes.length);
      shapes.push(() => {
        const M = new Mesh();
        draw(M);
        return M;
      });
    }
    return kept.get(key)!;
  };
  /** How many grains each shape goes to, for the ones that ever do. */
  const grit = new Map<number, number>();
  /** Drawn in the games' units, and kept in the construct's. */
  const sized = (draw: (M: Mesh) => void) => (M: Mesh) => {
    draw(M);
    M.positions = M.positions.map((v) => v * SIZE);
  };

  // They're sent for once the jet's on its way, and it doesn't wait for them
  let cast: Record<string, Model> | null = null;
  let start = ALONE;
  let before = 0;
  /** Seconds since they started turning up, however late that is. */
  const since = (seconds: number) => {
    if (seconds < before) start = ALONE;
    before = seconds;
    if (!cast) start = Math.max(ALONE, seconds + 0.1);
    return seconds - start;
  };
  /** Whether a scene's on for someone, from 0 to 1 and back with a moment either side. */
  const during = (scene: number, player: number, t: number) => {
    const here = t - LAG[player];
    const round = Math.floor(here / EACH);
    if (round < 0 || round % SCENES.length !== scene) return 0;
    const local = here - round * EACH;
    return smooth((local - LEAP) / 0.3) * (1 - smooth((local - EACH + 0.2) / 0.2));
  };

  // The petal Gemini's got on is one of the jet's own, and in the air the whole of it shudders
  const [building, , flying] = [0, 1, 2];
  for (const s of sections) {
    const loose = Math.abs(s.rank - NOZZLE - 0.02) < 1e-6;
    s.idle = (seconds) => {
      const t = seconds - start;
      const much = during(flying, 1, t);
      return { offset: much > 0 ? scale(shudder(seconds), much) : [0, 0, 0], ...(loose && during(building, 2, t) > 0.4 ? { form: 0 } : {}) };
    };
  }

  const stood = (role: Role, { lean = 0, roll = 0, turn = 0, squash = 1 }: Stand): Put => {
    const [cl, sl, cr, sr] = [Math.cos(lean), Math.sin(lean), Math.cos(roll), Math.sin(roll)];
    const [ct, st] = [Math.cos(role.turn + turn), Math.sin(role.turn + turn)];
    const way = ([x, y, z]: Vec3): Vec3 => {
      const [y1, z1] = [cl * y - sl * z, sl * y + cl * z];
      const [x2, y2] = [cr * x - sr * y1, sr * x + cr * y1];
      return [ct * x2 + st * z1, st * x2 - ct * z1, y2];
    };
    const [fat, big] = [1 / Math.sqrt(squash), role.size ?? 1];
    const pose = [...way([fat * big, 0, 0]), ...way([0, squash * big, 0]), ...way([0, 0, fat * big])];
    const point = ([x, y, z]: Vec3): Vec3 => scale([0, 1, 2].map((k) => pose[k] * x + pose[3 + k] * y + pose[6 + k] * z) as Vec3, SIZE);
    return { point, way, pose };
  };

  /** Someone standing some way with their own `about` at a point, a stamp for each thing they're made of. */
  const drawn = (r: number, role: Role, now: Stand, where: Vec3, about: Vec3, seconds: number, busy: boolean, ink?: { form: number; drift: Vec3 }): Stamp[] => {
    const put = stood(role, now);
    const shift = sub(where, put.point(about));
    const gone: Partial<Stamp> = ink ? { form: ink.form, loose: { core: [0, MIDDLE[role.who] * SIZE, 0], drift: ink.drift } } : {};
    const stamp = (as: number, index: number, rest: Partial<Stamp> = {}): Stamp => {
      if (ink && !grit.has(index)) grit.set(index, as ? 2600 : 6500);
      return { shape: index, shift, size: 1, form: 1.02, as: r * PIECES + as, pose: put.pose, ...gone, ...rest };
    };
    const open = Math.round((now.eyes ?? blink(seconds, r)) * 5) / 5;
    const made = (name: string, pieces: Piece[], from: number, rest: Partial<Stamp> = {}) =>
      pieces.map(({ color, draw }, k) => {
        const own = k === 1 && name.startsWith("larry") ? open : 1;
        return stamp(from + k, shape(`${name} ${k} ${own}`, sized((M) => {
          const dye = (other: string) => void (M.paint = paint(other));
          dye(color);
          draw(M, dye, own);
        })), rest);
      });
    if (role.who === "larry") {
      const out = made(`larry ${role.wear}`, larry(role.wear ?? "nothing"), 0);
      if (busy && role.beside) {
        const { pieces, at, lean, roll } = role.beside;
        const aim = stood(role, { lean, roll });
        out.push(...made("beside", pieces, 8, { pose: aim.pose, shift: add(shift, put.point(at)) }));
      }
      return out;
    }
    const { parts, eyes, marks, hands } = cast![role.who];
    const pose = Math.min(now.pose ?? 0, hands.length - 1);
    // (Duet's sunglasses are drawn without a line, which would be wider than their frames)
    const out = parts.map(({ color, i, p, n, at }, k) =>
      stamp(role.who === "duet" ? 0 : k, shape(`${role.who} ${k} ${at[pose]}`, sized((M) => {
        M.paint = paint(color);
        model(M, { i, p: p[at[pose]], n: n[at[pose]] }, (v) => v, (v) => v);
      })))
    );
    // (what's painted on a face is part of it, so there's no line round it)
    if (marks.length) out.push(stamp(0, shape(`${role.who} marks`, sized((M) => marks.forEach(({ color, grid }, k) => look(M, grid, 1, k ? 0.035 : 0.02, color === "#141414" ? 0 : paint(color)))))));
    out.push(stamp(parts.length, shape(`${role.who} eyes ${open}`, sized((M) => eyes.forEach((grid) => look(M, grid, Math.max(0.12, open), 0.05, 0))))));
    if (busy && role.holds) {
      const key = [now.lean, now.roll, now.turn, now.squash].map((v) => (v ?? 0).toFixed(3));
      const own: Put = { ...put, point: (p) => sub(put.point(p), put.point(role.hold ?? [0, 0, 0])) };
      out.push(stamp(parts.length + 1, shape(`${role.who} ${SCENES.findIndex(({ roles }) => roles.includes(role))} holds ${pose} ${key}`, (M) => role.holds!(M, own, hands[pose], now)), { pose: undefined, shift: where }));
    }
    return out;
  };

  /** Everyone, so many seconds after they started turning up. */
  const film = (t: number): Stamp[] => {
    const out: Stamp[] = [];
    FLIPS.forEach((flips, r) => {
      const here = t - LAG[r];
      const round = Math.floor(here / EACH);
      if (round < 0) return;
      const local = here - round * EACH;
      const role = SCENES[round % SCENES.length].roles[r];
      const frame = Math.floor((t - round * EACH) * RATE);
      const acting = (which: Role, at: number) => {
        const now = which.act?.(at) ?? {};
        const much = which.glide === shudder ? during(flying, 1, t) : 1;
        return { now, where: add(add(which.at, now.move ?? [0, 0, 0]), scale(which.glide?.(t + start) ?? [0, 0, 0], much)) };
      };
      const about = role.hold ?? [0, 0, 0];
      const takes = round ? LEAP : DROP;
      if (local >= takes) {
        // Landing, and getting ready to go again
        const { now, where } = acting(role, frame);
        const after = Math.floor((local - takes) * RATE * 1.5);
        const left = Math.floor((EACH - local) * RATE * 1.5);
        const give = [0.72, 0.86, 1.1, 1.05, 0.97][after] ?? [0.74, 0.8, 0.9][left] ?? 1;
        const busy = after > 2 && left > 2;
        const stand = { ...now, squash: (now.squash ?? 1) * give, ...(busy ? {} : { eyes: 1 }) };
        out.push(...drawn(r, role, stand, where, about, t, busy));
        const there = pop((local - takes) / 0.3) * (1 - smooth((local - EACH + 0.24) / 0.2));
        if (there > 0.02) {
          role.tools?.(frame, stood(role, now), where).forEach(({ key, draw, at, pose }, k) =>
            out.push({ shape: shape(`tool ${key}`, draw), shift: at, size: there, form: 1.02, as: r * PIECES + 8 + k, pose })
          );
        }
        return;
      }
      // In the air, 24 drawings a second, with whatever they had on before until they're halfway
      const k = Math.max(0, (Math.floor(local * RATE * 2) / RATE / 2) / takes);
      const to = acting(role, 0);
      const heart = (which: Role, now: Stand, where: Vec3) => {
        const put = stood(which, now);
        return add(where, sub(put.point([0, MIDDLE[which.who], 0]), put.point(which.hold ?? [0, 0, 0])));
      };
      const end = heart(role, to.now, to.where);
      if (!round) {
        const height = 1500 * (1 - k * (0.35 + 0.65 * k));
        const fallen = add(add(end, [0, 0, height]), past(height / 240));
        out.push(...drawn(r, role, { ...to.now, pose: AIR[role.who], squash: 1.16, roll: (to.now.roll ?? 0) + (1 - k) * (r % 2 ? 0.7 : -0.7), eyes: 1 }, fallen, [0, MIDDLE[role.who], 0], t, false));
        return;
      }
      const last = SCENES[(round - 1) % SCENES.length].roles[r];
      const from = acting(last, Math.floor(EACH * RATE));
      const [a, b] = [heart(last, from.now, from.where), end];
      const far = Math.hypot(...sub(b, a));
      const high = 230 + far * 0.22;
      const ease = smooth(k);
      const blend = (one = 0, two = 0) => one + (two - one) * ease;
      const facing = Math.atan2(Math.sin(role.turn - last.turn), Math.cos(role.turn - last.turn));
      const leaping = (on: Role, ink?: { form: number; drift: Vec3 }) =>
        out.push(...drawn(
          r,
          { ...on, turn: last.turn + facing * ease },
          {
            pose: AIR[on.who],
            lean: blend(from.now.lean, to.now.lean) + (flips.lean ?? 0) * TAU * ease,
            roll: blend(from.now.roll, to.now.roll) + (flips.roll ?? 0) * TAU * ease,
            turn: blend(from.now.turn, to.now.turn) + (flips.turn ?? 0) * TAU * ease,
            squash: 1 + 0.18 * Math.abs(2 * k - 1),
            eyes: 1,
          },
          add(add(add(scale(a, 1 - k), scale(b, k)), [0, 0, 4 * high * k * (1 - k)]), past(Math.min(k, 1 - k) / 0.2)),
          [0, MIDDLE[on.who], 0],
          t,
          false,
          ink
        ));
      if (last.who === role.who && last.wear === role.wear) {
        leaping(role);
        return;
      }
      // To ink as one of them and back as the other, with the grains left hanging where they were
      const done = local / takes;
      const drift = scale(add(sub(b, a), [0, 0, 4 * high * (1 - 2 * k)]), -0.2);
      const [going, coming] = [1 - smooth((done - 0.08) / 0.4), smooth((done - 0.4) / 0.44)];
      if (going > 0.01) leaping(last, { form: going * 1.02, drift });
      if (coming > 0.01) leaping(role, { form: coming * 1.02, drift });
    });
    SCENES.forEach(({ props }, scene) =>
      props.forEach(({ at, whose, draw }, n) => {
        // Down just before whoever it's for, and gone as they go
        const here = t - LAG[whose];
        const round = Math.floor((here - 0.2) / EACH);
        if (round < 0 || round % SCENES.length !== scene) return;
        const local = here - round * EACH;
        const size = pop((local - 0.2) / 0.3) * (1 - smooth((local - EACH) / 0.16));
        if (size > 0.02) out.push({ shape: shape(`prop ${scene} ${n}`, draw), shift: at, size, form: 1.02, as: FLIPS.length * PIECES + scene * 12 + n });
      })
    );
    return out;
  };

  fetch("/crew/everyone.json")
    .then((r) => r.json())
    .then((all) => {
      cast = all;
      // Every shape there'll be, in the order they're needed
      for (let t = 0; t < EACH * (SCENES.length + 1); t += 0.5 / RATE) film(t);
    })
    // Without them it's still a jet
    .catch(() => {});

  return {
    ...blueprint,
    tints,
    film: {
      get shapes() {
        return shapes.length;
      },
      shape: (index) => shapes[index](),
      grains: (index) => grit.get(index) ?? 0,
      at: (seconds) => {
        const t = since(seconds);
        return cast && t > 0 ? film(t) : [];
      },
    },
    // Room for all of them wherever they go, from when they turn up, so the jet's only ever moved back once
    extent: SCENES.flatMap(({ roles }) =>
      roles.flatMap(({ who, at, hold, size = 1 }) =>
        [-90, 90].flatMap((x) => [-90, 90].flatMap((y) => (hold ? [-60, 60] : [0, MIDDLE[who] * 2 * SIZE * size]).map((z): Vec3 => [at[0] + x, at[1] + y, at[2] + z])))
      )
    ),
    extends: ALONE - 0.5,
  };
}

/** Something painted flat on their face, out from it by a little, and shut by however much. */
function look(M: Mesh, grid: number[], open: number, out: number, color: number) {
  const points = Array.from({ length: 35 }, (_, k): Vec3 => [grid[k * 3], grid[k * 3 + 1], grid[k * 3 + 2]]);
  const middle = points[17];
  const at = points.map(([x, y, z]): Vec3 => [x, middle[1] + (y - middle[1]) * open, z + out]);
  M.ink = !color;
  M.paint = color;
  M.thin = true;
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 4; i++) M.quad(at[j * 5 + i], at[j * 5 + i + 1], at[(j + 1) * 5 + i + 1], at[(j + 1) * 5 + i], [0, 0, 1]);
  }
  M.ink = false;
}

/** A stick from one point to another. */
function stick(M: Mesh, from: Vec3, to: Vec3, thick = 4) {
  M.thin = true;
  M.tube([from, scale(add(from, to), 0.5), to], thick, 10);
  M.thin = false;
}

/** What they've got on the end of it: a soft little drum, lying across the stick. */
function marshmallow(M: Mesh, at: Vec3, along: Vec3, burnt: boolean) {
  const [r, h] = [21, 19];
  const help: Vec3 = Math.abs(along[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u = norm([along[1] * help[2] - along[2] * help[1], along[2] * help[0] - along[0] * help[2], along[0] * help[1] - along[1] * help[0]]);
  const v: Vec3 = [along[1] * u[2] - along[2] * u[1], along[2] * u[0] - along[0] * u[2], along[0] * u[1] - along[1] * u[0]];
  M.ink = burnt;
  M.lathe({ origin: at, along, u, v }, [[0.5, -h], [r - 6, -h], [r, -h + 6], [r, h - 6], [r - 6, h], [0.5, h]], 24);
  M.ink = false;
}

/** A spanner from its jaws back along its handle, in the games' units: `along` from the grip and `over` to one side. */
function spanner(M: Mesh, at: (along: number, over: number) => Vec3) {
  stick(M, at(-0.35, 0), at(1.35, 0), 9);
  stick(M, at(1.3, 0), at(1.52, 0.3), 11);
  stick(M, at(1.52, 0.3), at(1.92, 0.24), 9);
  stick(M, at(1.3, 0), at(1.52, -0.3), 11);
  stick(M, at(1.52, -0.3), at(1.92, -0.24), 9);
}
/** Lines coming off wherever something's been hit, fanned out to you. */
function hit(M: Mesh, from: Vec3) {
  M.ink = true;
  for (const a of [-1.1, -0.45, 0.2, 0.85]) {
    const out: Vec3 = [Math.sin(a) * 0.731, Math.sin(a) * 0.682, Math.cos(a)];
    stick(M, add(from, scale(out, 46)), add(from, scale(out, 84)), 3.4);
  }
  M.ink = false;
}

/** A few strokes on the ground under someone, so they're standing somewhere. */
const shade = ([x, y, z]: Vec3, whose: number, wide: number): Prop => ({
  at: [x, y, z],
  whose,
  draw: (M) => {
    M.ink = M.thin = true;
    // Along the way you're looking across, so they lie flat to you
    const [ax, ay] = [-0.682, 0.731];
    for (let i = 0; i < 6; i++) {
      const far = (i - 2.5) * 11;
      const half = wide * Math.sqrt(Math.max(0.1, 1 - (far / 42) ** 2)) * (0.86 + ((i * 37) % 10) / 45);
      const c: Vec3 = [ay * far * 0.9 + ax * ((i * 23) % 9), -ax * far * 0.9 + ay * ((i * 23) % 9), 0];
      const [a, b]: Vec3[] = [[c[0] - ax * half, c[1] - ay * half, 0], [c[0] + ax * half, c[1] + ay * half, 0]];
      const t: Vec3 = [ay * 1.7, -ax * 1.7, 0];
      M.quad(sub(a, t), sub(b, t), add(b, t), add(a, t), [0, 0, 1]);
    }
    M.ink = M.thin = false;
  },
});
/** A paper box to stand or sit on, from the ground up. */
const box = ([x, y, z]: Vec3, whose: number, w: number, d: number, h: number): Prop => ({ at: [x, y, z], whose, draw: (M) => M.block([0, 0, h / 2], [w, 0, 0], [0, d, 0], [0, 0, h / 2]) });

const toast = (burnt: boolean, tip: Vec3) => (M: Mesh, put: Put, hands: (Vec3 | null)[]) => {
  const hand = hands[1];
  if (!hand) return;
  const from = put.point(hand);
  const way = norm(sub(tip, from));
  stick(M, sub(from, scale(way, 22)), tip, 4);
  marshmallow(M, tip, way, burnt);
};

/** Where each stroke goes in the ledger, in fives across two pages. */
const tally = (k: number): [number, number] => {
  const five = Math.floor(k / 5);
  return [[-58, 12, -58][five] + (k % 5 === 4 ? 16 : (k % 5) * 11), [22, 22, -20][five]];
};
/** Who owes who, open at the marshmallows. */
function ledger(M: Mesh, count: number) {
  M.ink = true;
  M.block([-37, 0, -3], [37, 0, 0], [0, 50, 0], [0, 0, 3]);
  M.block([37, 0, -3], [37, 0, 0], [0, 50, 0], [0, 0, 3]);
  M.ink = false;
  M.block([-35, 0, 3], [33, 0, 0], [0, 45, 0], [0, 0, 3]);
  M.block([35, 0, 3], [33, 0, 0], [0, 45, 0], [0, 0, 3]);
  M.ink = true;
  for (let k = 0; k < count; k++) {
    const [x, y] = tally(k);
    if (k % 5 === 4) stick(M, [x - 22, y - 9, 7], [x + 22, y + 9, 7], 2);
    else stick(M, [x, y - 13, 7], [x, y + 13, 7], 2);
  }
  M.ink = false;
}
function pencil(M: Mesh, way: Vec3) {
  M.ink = true;
  stick(M, [0, 0, 0], scale(way, 12), 2.4);
  M.ink = false;
  stick(M, scale(way, 12), scale(way, 66), 5);
}

/** Frames of Claude's spanner going up and coming down, and the one it lands on. */
const SWING = [0, 1, 2, 3, 4, 5, 5, 5, 5, 3, 0, 0, 0, 1, 0, 0];
const HIT = 10;
/** Everyone under the engine feels it. */
const felt = (f: number) => (f % 16 === HIT ? 0.94 : f % 16 === HIT + 1 ? 1.02 : 1);
/** The ground they've each got for it. */
const [FLOOR, CAMP, FIELD] = [-462, -206, -480];
const SEAT = -76;
/** How high up Dots gets, the nut he's on and the way it faces, and where the jet's missing a piece. */
const PERCH = -56;
const NUT: Vec3 = [104, 191, 34];
const OUT = norm([0, 191, 34]);
const GAP: Vec3 = [615, 74, 92];
/** Three goes at the nut and then a check, 14 drawings each. */
const shift = (f: number) => ({ looking: f % 56 >= 42, stroke: f % 14, strokes: Math.floor(f / 56) * 3 + Math.min(3, Math.floor((f % 56) / 14)) });
/** Which way round Gemini's trying the piece, 16 drawings each. */
const attempt = (f: number) => {
  const go = Math.min(3, Math.floor(Math.max(0, f - 20) / 16));
  return { go, step: Math.max(0, f - 20) - go * 16 };
};

// In the same order each time: one of Claude's family, one of Dots', Gemini, Grok Bot, Muse and Larry
const SCENES: Scene[] = [
  // Still building it, with it running: Claude's hitting it, Dots is doing it properly and Gemini's got the last piece, on top of Muse and Larry who've got it over their heads and Grok who's bouncing on it
  {
    roles: [
      {
        who: "claude", at: [372, 6, 140], turn: 1.95,
        act: (f) => ({ pose: SWING[f % 16], lean: [0, -0.02, -0.05, -0.08, -0.1, -0.12, -0.13, -0.13, -0.1, 0.08, 0.2, 0.17, 0.14, 0.1, 0.06, 0.02][f % 16], squash: f % 16 === HIT ? 0.93 : f % 16 === HIT + 1 ? 1.03 : 1 }),
        holds: (M, put, hands, { lean = 0 }) => {
          const hand = hands[1]!;
          const way = norm(sub(hand, [1.2, 2.1, 0.1]));
          const at = (along: number, over: number): Vec3 => put.point(add(add(hand, scale(way, along)), [over, 0, 0]));
          spanner(M, at);
          if (lean >= 0.16) hit(M, add(at(1.8, 0), [40, 40, 0]));
        },
      },
      {
        // Doing it properly: a few turns of the nut, then a look at the plans
        who: "dots", at: [-205, 215, PERCH], turn: 1.8, size: 1.12,
        act: (f) => {
          const { looking, stroke } = shift(f);
          if (looking) return { turn: 0.4, lean: 0.24, squash: stroke === 0 || stroke === 13 ? 0.94 : 1 };
          return { lean: stroke < 6 ? 0.05 + 0.02 * stroke : 0.04, roll: stroke < 6 ? 0.05 : -0.02, squash: stroke < 5 ? 0.96 : stroke === 6 ? 1.05 : 1 };
        },
        tools: (f) => {
          const { looking, stroke, strokes } = shift(f);
          // Down on it, off, and back up for another go
          const done = Math.min(1, stroke / 5);
          const back = smooth((stroke - 7) / 4);
          const angle = looking ? 0.65 + 0.06 * wave(f, 14) : 0.65 - 1.15 * done * done + 1.15 * back;
          const off = looking ? 34 : stroke > 5 && stroke < 12 ? 26 : 0;
          const turned = -1.15 * (strokes + (looking ? 0 : done * done));
          const about = (a: number) => {
            const along = add(scale([-1, 0, 0], Math.cos(a)), scale(cross(OUT, [-1, 0, 0]), Math.sin(a)));
            return [...along, ...cross(OUT, along), ...OUT];
          };
          return [
            { key: "spanner", draw: (M) => spanner(M, (along, over) => [(1.72 - along) * SIZE, over * SIZE, 0]), at: add(NUT, scale(OUT, 10 + off)), pose: about(angle) },
            {
              key: "nut", at: NUT, pose: about(turned),
              draw: (M) => {
                M.ink = true;
                const corner = (k: number, z: number): Vec3 => [17 * Math.cos((k * TAU) / 6), 17 * Math.sin((k * TAU) / 6), z];
                for (let k = 0; k < 6; k++) {
                  M.quad(corner(k, -6), corner(k + 1, -6), corner(k + 1, 15), corner(k, 15), norm(add(corner(k, 0), corner(k + 1, 0))));
                  M.quad([0, 0, 15], corner(k, 15), corner(k + 1, 15), corner(k + 1, 15), [0, 0, 1]);
                }
                M.ink = false;
              },
            },
          ];
        },
      },
      {
        // Putting the last piece in, every way round but the right one, until it turns out to be a hat
        who: "gemini", at: [782, -60, 194], turn: YOU + 0.12, glide: (s) => [0, 0, 13 * Math.sin(s * 1.7)],
        act: (f) => {
          const { go, step } = attempt(f);
          if (go > 2) return { roll: -0.07, lean: -0.1, squash: step === 5 ? 0.9 : step === 6 ? 1.07 : 1 };
          if (step > 3 && step < 7) return { move: [-60, 20, -40], lean: 0.12, squash: step === 6 ? 0.9 : 1, eyes: step === 6 ? 0.3 : 1 };
          return { roll: go % 2 ? 0.16 : -0.14 };
        },
        tools: (f, put, where) => {
          const { go, step } = attempt(f);
          const draw = (M: Mesh) => {
            petal(M, 90 * RAD);
            M.positions = M.positions.map((v, i) => v - [615, 0, 118][i % 3]);
          };
          const turn = Math.min(2, go) + (go < 2 ? smooth((step - 9) / 5) : 0);
          const [ca, sa] = [Math.cos(Math.PI * (1 + turn / 2)), Math.sin(Math.PI * (1 + turn / 2))];
          const over = Math.max(0, turn - 1) * Math.PI;
          // (it's made for the top of the nozzle, and the gap's a petal round from there)
          const [co, so] = [Math.cos(over), Math.sin(over)];
          const slope = ([x, y, z]: Vec3): Vec3 => [x, 0.782 * y + 0.623 * z, -0.623 * y + 0.782 * z];
          const flat = [...slope([ca, co * sa, so * sa]), ...slope([-sa, co * ca, so * ca]), ...slope([0, -so, co])];
          // Held up next to them, and down on the gap for a moment
          const held = add(GAP, [95 + 5 * wave(f, 12), 0, 178]);
          const down = step < 4 ? 0 : [0.45, 0.9, 1, 0.6, 0.15, -0.06][step - 4] ?? 0;
          const near = add(scale(held, 1 - down), scale(add(GAP, slope([6, 0, 20])), down));
          if (go < 3) {
            const piece: Tool = { key: "petal", draw, at: near, pose: flat };
            return step === 6 ? [piece, { key: "bonk", draw: (M) => hit(M, [0, 0, 0]), at: add(GAP, slope([0, 0, 40])) }] : [piece];
          }
          const k = smooth(step / 5);
          const worn = [...scale(put.way([0, 0.62, -0.78]), 1.36), ...scale(put.way([-1, 0, 0]), 1.5), ...scale(put.way([0, 0.78, 0.62]), 1.36)];
          const head = add(where, put.point([0, 3.84, -0.36]));
          return [{ key: "petal", draw, at: add(add(scale(near, 1 - k), scale(head, k)), [0, 0, 150 * k * (1 - k)]), pose: worn.map((v, i) => v * k + flat[i] * (1 - k)) }];
        },
      },
      {
        who: "grok", at: [54, 0, 186], turn: YOU, size: 0.95,
        act: (f) => {
          const k = (f % 7) / 7;
          return { move: [0, 0, 74 * 4 * k * (1 - k)], squash: f % 7 === 0 ? 0.74 : f % 7 === 1 || f % 7 === 6 ? 1.12 : 1, roll: (f % 14 < 7 ? 1 : -1) * 0.2 * Math.sin(k * Math.PI) };
        },
      },
      { who: "muse", at: [40, 20, FLOOR], turn: YOU - 0.15, size: 1.04, act: (f) => ({ pose: f % 4 < 2 ? 0 : 1, squash: felt(f), roll: 0.03 * wave(f % 8, 8) }) },
      { who: "larry", at: [500, 0, FLOOR + 92], turn: YOU + 0.1, size: 1.18, act: (f) => ({ squash: felt(f) }) },
    ],
    props: [
      {
        // The plans, which are of a paper plane
        at: [90, 350, FLOOR],
        whose: 1,
        draw: (M) => {
          const [c, s] = [Math.cos(0.5), Math.sin(0.5)];
          const f = { o: [0, 0, 0] as Vec3, across: [-c * 150, s * 150, 0] as Vec3, down: [s * 150, c * 150, 0] as Vec3, out: [0, 0, 1] as Vec3 };
          M.ink = true;
          plate(M, f, [-0.71, -0.51, 0.71, 0.51], 0, 1);
          M.ink = false;
          plate(M, f, [-0.68, -0.48, 0.68, 0.48], 1, 2);
          M.ink = true;
          const at = ([u, v]: number[]): Vec3 => add(add(scale(f.across, u), scale(f.down, v)), [0, 0, 4]);
          for (const [a, b] of [[[-0.5, -0.1], [0.5, -0.3]], [[0.5, -0.3], [-0.2, 0.32]], [[-0.2, 0.32], [-0.18, 0.04]], [[-0.18, 0.04], [-0.5, -0.1]], [[-0.18, 0.04], [0.5, -0.3]]]) stick(M, at(a), at(b), 2.4);
          M.ink = false;
        },
      },
      box([500, 0, FLOOR], 5, 92, 78, 92),
      shade([40, 20, FLOOR], 4, 74),
      {
        // As high as he can get
        at: [-205, 215, FLOOR],
        whose: 1,
        draw: (M) =>
          [[60, 0.12, 0], [54, -0.2, 6], [57, 0.3, -5], [48, 0.02, 3]].forEach(([half, twist, off], k) => {
            const tall = (PERCH - FLOOR) / 4;
            const [c, s] = [Math.cos(twist) * half, Math.sin(twist) * half];
            M.block([off, -off, tall * (k + 0.5)], [c, s, 0], [-s, c, 0], [0, 0, tall / 2]);
          }),
      },
    ],
  },

  // It's a very expensive campfire
  {
    roles: [
      {
        // As far from it as an arm goes, and hiding whenever it spits
        who: "cowork", at: [736, -250, SEAT], turn: Math.PI - 0.2,
        act: (f) => (f % 40 > 25 ? { pose: 1, lean: -0.14, squash: f % 40 === 26 ? 0.8 : 0.87, turn: f % 4 < 2 ? 0.02 : -0.02, eyes: 0.12 } : { pose: 0, squash: f % 40 === 0 ? 1.05 : 1 }),
        holds: toast(false, [-24, 226, 160]),
      },
      {
        // Keeping count of who's had how many
        who: "codex", at: [975, -250, SEAT + 62], turn: Math.PI - 0.35, size: 1.12, act: (f) => ({ roll: f % 12 < 3 ? -0.05 : 0, squash: f % 12 === 1 ? 0.97 : 1 }),
        tools: (f) => {
          const across: Vec3 = [-0.682, 0.731, 0];
          const face = norm([0.683, 0.638, 0.6]);
          const up = cross(face, across);
          const middle: Vec3 = [1012, -250, SEAT + 288 + 6 * wave(f, 30)];
          const count = Math.min(12, 3 + Math.floor(f / 12));
          const [x, y] = tally(count - 1);
          const writing = f % 12 < 3;
          const at = add(middle, add(add(scale(across, x + (writing ? 2 * (f % 2) : 10)), scale(up, y - 9 + (writing ? 9 * (f % 12) : 0))), scale(face, writing ? 6 : 20)));
          const lean = norm(add(add(scale(across, 0.6), scale(up, 0.55)), scale(face, 0.6)));
          return [
            { key: `ledger ${count}`, draw: (M) => ledger(M, count), at: middle, pose: [...across, ...up, ...face] },
            { key: "pencil", draw: (M) => pencil(M, lean), at },
          ];
        },
        holds: (M) => {
          // No hands, so it's stuck in the box, and it's been there a while
          const [from, tip]: Vec3[] = [[-70, 62, -8], [-6, 214, 66]];
          stick(M, from, tip, 4);
          marshmallow(M, tip, norm(sub(tip, from)), true);
        },
      },
      { who: "gemini", at: [360, 0, 128], turn: YOU, act: (f) => ({ squash: 1 + 0.03 * wave(Math.floor((f % 36) / 3), 12), eyes: 0.12, roll: 0.14 }) },
      { who: "grok", at: [330, 300, CAMP], turn: YOU - 0.1, size: 1.02, act: (f) => ({ roll: f % 30 > 20 ? 0.07 * wave(f % 5, 5) : 0 }) },
      { who: "muse", at: [1190, -250, SEAT], turn: Math.PI - 0.45, size: 1.04, act: (f) => ({ pose: 2, roll: 0.03 * wave(f % 24, 24) }), holds: toast(false, [-20, 236, 128]) },
      { who: "larry", wear: "disguise", at: [760, 330, CAMP], turn: YOU + 0.12, size: 1.05, act: (f) => ({ turn: f % 44 > 30 ? 0.5 : 0, squash: f % 44 === 31 || f % 44 === 0 ? 0.95 : 1 }) },
    ],
    props: [
      box([736, -250, CAMP], 0, 84, 78, SEAT - CAMP),
      box([975, -250, CAMP], 1, 96, 78, SEAT + 62 - CAMP),
      box([1190, -250, CAMP], 4, 84, 78, SEAT - CAMP),
      shade([330, 300, CAMP], 3, 92),
      shade([760, 330, CAMP], 5, 66),
    ],
  },

  // One of them's already in the air, two of them are with him, and everyone else is still arguing about it
  {
    roles: [
      {
        // Making her point, and then making an entrance
        who: "duet", at: [330, 150, FIELD], turn: YOU + 0.55,
        act: (f) => {
          const k = f % 48;
          if (k < 24) return { pose: [0, 1, 2, 3, 3, 2, 3, 3, 2, 3, 3, 1][k % 12], lean: k % 12 > 2 && k % 12 < 11 ? 0.09 : 0 };
          return { pose: 4, turn: -0.55, roll: 0.13 * wave(k, 8), squash: k === 24 ? 0.8 : k % 4 === 0 ? 0.95 : 1.02, move: [0, 0, k % 4 === 2 ? 16 : k % 4 === 0 ? 0 : 9] };
        },
      },
      { who: "skydive", at: [52, 0, 184], turn: YOU - 0.35, size: 1.12, act: (f) => ({ roll: -0.16 + 0.09 * wave(f % 24, 24), squash: 1 + 0.03 * wave(f % 12, 12) }), glide: shudder },
      { who: "gemini", at: [90, 300, FIELD], turn: YOU - 0.6, act: (f) => ({ squash: f % 24 > 11 ? [0.86, 1.08, 1.02, 0.9, 1.06, 1][f % 6] : 1, move: [0, 0, 14 + (f % 24 > 11 ? [0, 16, 9, 0, 12, 5][f % 6] : 0)] }) },
      { who: "grok", at: [-170, 320, FIELD], turn: YOU, act: (f) => ({ roll: 0.09 * wave(f % 12, 12), move: [0, 0, f % 6 < 3 ? 0 : 12] }) },
      { who: "muse", at: [566, 40, 172], hold: [0, 4.5, 0.2], turn: Math.PI - 0.25, size: 1.04, glide: shudder, act: (f) => ({ pose: 3, roll: -80 * RAD + 0.13 * wave(f % 12, 12), turn: 0.06 * wave(f % 12, 12, 0.3), squash: 1.03 + 0.03 * wave(f % 6, 6) }) },
      { who: "larry", wear: "armour", at: [372, 4, 134], turn: YOU - 0.12, glide: shudder, act: (f) => ({ roll: 0.03 * wave(f % 8, 8) }), beside: { pieces: sword, at: [-2.35, 1.3, 0.5], lean: 0.2, roll: 0.5 } },
    ],
    props: [shade([330, 150, FIELD], 0, 78), shade([90, 300, FIELD], 2, 70), shade([-170, 320, FIELD], 3, 84)],
  },
];
