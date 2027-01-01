//
//  boxed.ts
//  d-exclaimation
//
//  Boxed In from your own chair: four of you chained to one table under one lamp, with a note each, one revolver, and the water already up round the legs.
//  It goes round three moments of the game, each as it had everyone posed (public/boxed/room.json): Lenny with the revolver on Priya, the water coming down
//  on Theo, and Priya reaching for the revolver in the middle
//

import type { Blueprint, Section } from "./engine";
import { Mesh, TAU, add, cross, norm, scale, sub, type Vec3 } from "./mesh";
import { U, blink, lying, model, plate, room, smooth, type Model } from "./posed";

/** How far down the camera looks, and how wide it sees. */
const LOOKS = 0.27;
const LENS = 104;
/** Half the table, how thick it is, and how far in its legs stand, in the game's units. */
const TABLE = 5.2;
const THICK = 0.5;
const LEG = { at: TABLE - 0.8, half: 0.425 };
/** How high the water stands, under a table whose top is at nothing. */
const WATER = -2.2;
/** Where your eye is in the game. */
const EYE: Vec3 = [0, 5.3, 10.8];
/** Seconds each moment holds for, seconds it takes to go to sand or come out of it, and how far each piece is behind the one before it. */
const SWAP = { hold: 4.4, turn: 0.75, after: 0.04 };
/** How far the streaks of water fall before they're back where they started. */
const FALLS = 1.6;

const ORDER = ["aim", "pour", "reach"] as const;
const PEOPLE = [
  ["lenny", -1],
  ["priya", 0],
  ["theo", 1],
] as const;
type Name = (typeof PEOPLE)[number][0];

// The game's colours for what they are and what they wear. Everything else in the room is paper
const PAINTS: Record<string, number> = { "#fa7a2a": 9, "#2f80ff": 10, "#33466e": 13, "#2b2b30": 13, "#e7b93c": 3, "#c5392c": 1, "#d8f03a": 3, "#55524c": 13 };

type Painted = Model & { color: string };
type Scene = {
  moments: Record<(typeof ORDER)[number], Record<Name, { parts: Painted[]; face: Model; mouth: Vec3 }>>;
  seats: Record<Name, { at: Vec3; chain: Model }>;
  guns: { held: Painted[]; lying: Painted[] };
  lamp: Model;
  bulb: Model;
  paws: Model[];
  /** Where, how far round it faces, and how big. */
  notes: [number, number, number, number, number][];
};

const EACH = SWAP.hold + 2 * SWAP.turn;
/** Seconds since a moment was last whole, below nothing while it's still coming out of the sand. */
const since = (moment: number, seconds: number) => {
  const all = ORDER.length * EACH;
  return ((((seconds - moment * EACH + SWAP.turn) % all) + all) % all) - SWAP.turn;
};
/** How much is there of something that's up from one moment to another. */
const during = (first: number, last: number, seconds: number) => {
  const [t, stays] = [since(first, seconds), (last - first) * EACH + SWAP.hold];
  return t < 0 ? smooth((t + SWAP.turn) / SWAP.turn) : t < stays ? 1 : 1 - smooth((t - stays) / SWAP.turn);
};

/** A stroke of a pen, thickest in its middle and turned to face you wherever it runs. */
function stroke(M: Mesh, points: Vec3[], wide: number) {
  const sides = points.map((p, i) => {
    const way = sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]);
    const half = scale(norm(cross(sub(room(EYE), p), way)), wide * (0.3 + 0.7 * Math.sin((i / (points.length - 1)) * Math.PI)));
    return [add(p, half), sub(p, half)];
  });
  const facing = norm(sub(room(EYE), points[0]));
  for (let i = 0; i < sides.length - 1; i++) M.quad(sides[i][1], sides[i + 1][1], sides[i + 1][0], sides[i][0], facing);
}

/** A drop of water, longer than it's wide. */
function drop(M: Mesh, at: Vec3, r: number) {
  const round = Array.from({ length: 9 }, (_, k): [number, number] => [Math.sin((k / 8) * Math.PI) * r * U, -Math.cos((k / 8) * Math.PI) * r * 1.35 * U]);
  M.lathe({ origin: room(at), along: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, round, 14);
}

export async function boxed(): Promise<Blueprint> {
  const scene: Scene = await fetch("/boxed/room.json").then((r) => r.json());
  const M = new Mesh("triangles");
  const sections: Section[] = [];
  const part = (rank: number, offset: Vec3, rest: Partial<Section> = {}) => {
    M.section = sections.length;
    M.ink = false;
    M.thin = false;
    M.paint = 0;
    sections.push({ offset, rank, ...rest });
  };

  // The table, on legs that go down into the water
  part(0, [0, 0, -200]);
  plate(M, { o: [0, 0, 0], across: [U, 0, 0], down: [0, -U, 0], out: [0, 0, 1] }, [-TABLE, -TABLE, TABLE, TABLE], -THICK * U, 0);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      part(0.2, [0, 0, -260]);
      const high = -THICK - WATER;
      M.block(room([x * LEG.at, -THICK - high / 2, z * LEG.at]), [LEG.half * U, 0, 0], [0, LEG.half * U, 0], [0, 0, (high / 2) * U]);
    }
  }

  // A note each, scribbled on
  scene.notes.forEach(([x, y, z, turn, size], i) => {
    part(1 + i * 0.15, [0, 0, 260]);
    const f = lying(x, y, z, turn, size);
    M.ink = true;
    plate(M, f, [-0.385, -0.495, 0.385, 0.495], 0, 1);
    M.ink = false;
    plate(M, f, [-0.37, -0.48, 0.37, 0.48], 1, 1.6);
    M.ink = true;
    for (let line = 0; line < 7; line++) {
      const long = line === 6 ? 0.3 : 0.54 - ((line * 37) % 50) / 400;
      const at = (u: number) => add(add(f.o, scale(f.across, -0.275 + u)), add(scale(f.down, -0.35 + line * 0.115 + 0.012 * Math.sin(u * 90 + line * 2)), [0, 0, 2.4]));
      for (let u = 0; u < long; u += 0.018) {
        const [a, b, half] = [at(u), at(u + 0.018), scale(f.down, 0.012)];
        M.quad(add(a, half), add(b, half), sub(b, half), sub(a, half), [0, 0, 1]);
      }
    }
  });

  // The three of them in each moment: what they are, what they've got on, and their eyes. The first moment builds in order with everything else, and the
  // others wait out of sight for their turn
  const bob = (seconds: number, seat: number): Vec3 => [0, 0, 4 * Math.sin(seconds * 1.5 + seat * 2)];
  ORDER.forEach((moment, m) => {
    PEOPLE.forEach(([name, side], seat) => {
      const { parts, face, mouth } = scene.moments[moment][name];
      const { at } = scene.seats[name];
      const moves = (seconds: number): Vec3 => {
        const t = since(m, seconds);
        // Priya goes for it as slowly as she can, and Theo shudders for as long as it's coming down on him
        if (moment === "reach" && name === "priya") return add(bob(seconds, seat), room([0, 0, 0.55 * smooth(t / SWAP.hold)]));
        if (moment === "pour" && name === "theo") return add(bob(seconds, seat), [2.2 * Math.sin(seconds * 31), 0, 1.6 * Math.sin(seconds * 23)]);
        return bob(seconds, seat);
      };
      const piece = (n: number, from: Vec3, rest: Partial<Section> = {}) => {
        const form = (seconds: number) => (m === 0 && seconds < SWAP.hold ? 1 : during(m, m, seconds - n * SWAP.after)) * 1.02;
        const own = rest.idle;
        const idle = (seconds: number) => ({ offset: moves(seconds), ...own?.(seconds, 0), form: form(seconds) });
        part(m ? 4.2 : 2 + seat * 0.3 + n * 0.05, m ? [0, 0, 0] : from, { late: m > 0, ...rest, idle });
      };
      const from: Vec3 = [side * 260, side ? 0 : 260, 180];
      parts.forEach((p, i) => {
        piece(i, i ? add(from, [0, 0, 140]) : from);
        M.paint = PAINTS[p.color] ?? 0;
        model(M, p, room, room);
      });
      const inside = room([at[0], mouth[1], at[2]]);
      piece(parts.length, from, { idle: (seconds) => ({ squash: blink(seconds, seat) }), pivot: [room(mouth)[1], room(mouth)[2]] });
      M.ink = true;
      M.thin = true;
      model(M, face, (p) => add(room(p), scale(norm(sub(room(p), inside)), 4)), room);
    });
  });
  PEOPLE.forEach(([name, side], seat) => {
    part(1.9 + seat * 0.3, [side * 120, side ? 0 : 120, -160]);
    model(M, scene.seats[name].chain, room, room);
  });

  // The revolver: in the air wherever Lenny is and never quite still, and then lying in the middle for the other two moments
  const revolver = (gun: Painted[]) => {
    for (const piece of gun) {
      M.paint = PAINTS[piece.color] ?? 0;
      M.ink = piece.color === "#141414";
      model(M, piece, room, room);
    }
  };
  part(3.4, [-160, 0, 200], {
    idle: (seconds) => ({
      form: (seconds < SWAP.hold ? 1 : during(0, 0, seconds)) * 1.02,
      offset: add(bob(seconds, 0), [0, 0, 1.6 * Math.sin(seconds * 7) * Math.sin(seconds * 2.3)]),
    }),
  });
  revolver(scene.guns.held);
  part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: during(1, 2, seconds) * 1.02 }) });
  revolver(scene.guns.lying);

  // Your own two hands
  scene.paws.forEach((paw, side) => {
    part(3.6 + side * 0.1, [side ? 240 : -240, -200, 0]);
    M.paint = PAINTS["#2f80ff"];
    model(M, paw, room, room);
  });

  // The lamp, swinging on its wire
  const hung = 9.4;
  const sway = (seconds: number) => ({ offset: [9 * Math.sin(seconds * 2.05), 0, 0] as Vec3, angle: 0.05 * Math.sin(seconds * 1.37 + 1) });
  part(4, [0, 0, 300], { pivot: [0, hung * U], idle: sway });
  M.thin = true;
  model(M, scene.lamp, room, room);
  M.thin = false;
  M.ink = true;
  M.tube([room([0, 7.4, 0]), room([0, hung, 0])], 3);
  part(4.1, [0, 0, 300], { pivot: [0, hung * U], idle: sway });
  model(M, scene.bulb, room, room);

  // The water: rings off whatever stands in it where you can see it, and long broken strokes between them
  const water = (lag: number) => {
    part(0.4, [0, 0, -160], { idle: (seconds) => ({ offset: [6 * Math.sin(seconds * 0.7 + lag), 0, 4 * Math.sin(seconds * 1.1 + lag)] as Vec3 }) });
    M.ink = true;
    M.thin = true;
  };
  const rings = (x: number, z: number, r: number, outs: number[], lag: number) => {
    water(lag);
    outs.forEach((out, ring) => {
      const [from, long] = [ring * 2.1 + x, TAU * (0.92 - ring * 0.25)];
      const points = Array.from({ length: 41 }, (_, k): Vec3 => {
        const a = from + (k / 40) * long;
        const far = r + out + 0.04 * Math.sin(a * 5 + ring);
        return room([x + Math.cos(a) * far, WATER, z + Math.sin(a) * far]);
      });
      stroke(M, points, 3.4 - ring * 0.6);
    });
  };
  const loose = (count: number, [x0, x1, z0, z1]: number[], lag: number) => {
    water(lag);
    for (let i = 0; i < count; i++) {
      const [u, v, w] = [0.618, 0.755, 0.57].map((k) => (i * k + 0.3) % 1);
      const long = 0.7 + w * 1.1;
      const [x, z] = [x0 + u * (x1 - x0 - long), z0 + v * (z1 - z0)];
      stroke(M, Array.from({ length: 13 }, (_, k) => room([x + (k / 12) * long, WATER, z + 0.09 * Math.sin((k / 12) * 7 + i)])), 2.8);
    }
  };
  for (const side of [-1, 1]) {
    rings(side * LEG.at, LEG.at, 0.6, [0, 0.32, 0.68], side);
    rings(scene.seats[side < 0 ? "lenny" : "theo"].at[0], 0, 1.4, [0, 0.4, 0.85], side + 1.5);
    loose(6, side < 0 ? [-9.6, -6, -7.5, -2.6] : [6, 9.6, -7.5, -2.6], side + 3);
  }
  loose(9, [-3, 3, 3.3, 5.2], 2);

  // What comes down on Theo: streaks that run into his hat, and the drops that come off it. The same few streaks fall over and over
  const pouring = (seconds: number) => during(1, 1, seconds - 0.2) * 1.02;
  const over = scene.seats.theo.at;
  [5.2, 7.4].forEach((speed, layer) => {
    part(4.2, [0, 0, 0], { late: true, idle: (seconds) => ({ form: pouring(seconds), offset: [0, 0, -((seconds * speed) % FALLS) * U] }) });
    M.ink = true;
    M.thin = true;
    for (let i = 0; i < 9; i++) {
      const a = (i + layer / 2) * 2.4;
      const far = 1.25 * Math.sqrt((i + 0.5) / 9);
      const [long, late] = [FALLS * (0.45 + ((i * 0.618) % 1) * 0.42), ((i * 0.755) % 1) * FALLS];
      for (let y = 1.9 + late; y < 9.2; y += FALLS) {
        stroke(M, Array.from({ length: 5 }, (_, k) => room([over[0] + Math.cos(a) * far, y + (k / 4) * long, over[2] + Math.sin(a) * far])), 3 + (i % 3) * 2);
      }
    }
  });
  for (let i = 0; i < 9; i++) {
    // Off his hat, up a little, and down past him, each on its own time
    const a = i * 2.4 + 0.4;
    const [far, high, takes] = [1 + (i % 3) * 0.3, 1.6 + ((i * 0.618) % 1) * 1.6, 0.8 + (i % 4) * 0.09];
    part(4.2, [0, 0, 0], {
      late: true,
      idle: (seconds) => {
        const k = ((seconds + i * 0.23) % takes) / takes;
        return { form: pouring(seconds), offset: room([Math.cos(a) * far * k * 0.9, high * k - 5.2 * k * k, Math.sin(a) * far * k * 0.6]) };
      },
    });
    M.thin = true;
    drop(M, [over[0] + Math.cos(a) * far, 4.3, over[2] + Math.sin(a) * far], 0.1 + (i % 3) * 0.035);
  }

  return {
    mesh: M,
    sections,
    camera: { yaw: 0.087, pitch: LOOKS, lens: LENS },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.45, move: 0.5 },
    light: [-0.5, -0.46, 0.72],
    hatch: 4.5,
    grains: 240_000,
    flow: 0.7,
    loop: false,
  };
}
