//
//  crosstalk.ts
//  d-exclaimation
//
//  Mercer Street, 00:00.10. Atlas, Jinx, Moss and Kit waiting on Wren's first call.
//  Their poses and equipment come from the game's opening formation, centred on the four players.
//

import type { Blueprint, Section } from "./engine";
import { Mesh, RAD, type Flat, type Vec3 } from "./mesh";
import { U, blink, model, room, type Model } from "./posed";
import { PALETTE } from "./shaders";

const colours = { claude: 9, dots: 10, helmet: PALETTE + 1, white: 0, ink: 0, steel: 13, chrome: 7 };
const SHADE = PALETTE + 2;
const CROSSING = PALETTE + 3;

type Soldier = {
  post: Flat;
  parts: (Model & { paint: keyof typeof colours })[];
  eyes: Model;
  eyeHeight: number;
};

/** A pencil stroke on the street, in tiles. */
function stroke(M: Mesh, [x, z]: Flat, [u, v]: Flat) {
  const d = 0.011 / Math.hypot(u - x, v - z);
  const across = (u - x) * d, down = (v - z) * d;
  const edge = (a: number, b: number, k: number) => room([a + k * down, 0, b - k * across]);
  M.quad(edge(x, z, 1), edge(u, v, 1), edge(u, v, -1), edge(x, z, -1), [0, 0, 1]);
}

/** A low crate at the crossing, with a lip and a handhold. */
function crate(M: Mesh, x: number, z: number) {
  const [left, front] = room([x - 0.4725, 0, z + 0.4725]);
  M.box(left, front, 0, 0.945 * U, 0.945 * U, 0.47 * U);
  M.ink = true;
  M.box(left, front - 0.5, 0.39 * U, 0.945 * U, 1, 1);
  M.box(left + 0.34 * U, front - 1, 0.27 * U, 0.26 * U, 1.5, 0.044 * U);
  M.ink = false;
  M.paint = SHADE;
  for (let i = -4; i <= 4; i++) {
    const row = z + i * 0.11;
    stroke(M, [x + 0.47, row], [x + 0.85, row - 0.22]);
  }
}

/** The patch of pen strokes under a pair of boots. */
function shadow(M: Mesh, x: number, z: number) {
  M.paint = SHADE;
  for (let i = -3; i <= 3; i++) {
    const half = 0.47 * Math.sqrt(1 - (i / 3.5) ** 2);
    const row = z + i * 0.092;
    stroke(M, [x - half, row + half * 0.32], [x + half, row - half * 0.32]);
  }
}

export async function crosstalk(): Promise<Blueprint> {
  const squad: Soldier[] = await fetch("/crosstalk/squad.json").then((r) => r.json());
  const M = new Mesh("triangles");
  const sections: Section[] = [];
  const part = (rank: number, offset: Vec3, rest: Partial<Section> = {}) => {
    M.section = sections.length;
    M.ink = false;
    M.paint = 0;
    sections.push({ offset, rank, ...rest });
  };

  for (const [x, z] of [[-3, 0], [2, -2], [2, -3], [-2, 3]]) {
    part(0, [0, 0, -120]);
    crate(M, x, z);
  }
  part(0, [0, 0, -100]);
  M.paint = CROSSING;
  for (let i = 0; i < 6; i++) {
    const z = -0.81 + i * 0.45;
    stroke(M, [2.46, z], [3.12, z]);
    stroke(M, [3.12, z], [3.12, z + 0.24]);
    stroke(M, [3.12, z + 0.24], [2.46, z + 0.24]);
    stroke(M, [2.46, z + 0.24], [2.46, z]);
  }

  squad.forEach(({ post: [x, z], parts, eyes, eyeHeight }, i) => {
    part(0.5, [0, 0, -80]);
    shadow(M, x, z);

    // Each takes a breath on their own time. Keep their gear and eyes with them.
    const from: Vec3 = [-110, z * 65, 120];
    const rise = (s: number) => (x > 0 ? 3.3 : 1.5) * Math.sin(2.5 * s + i * 7);
    const idle = (s: number) => ({ offset: [0, 0, rise(s)] as Vec3 });
    part(1 + i, from, { idle });
    for (const piece of parts) {
      M.paint = colours[piece.paint];
      M.ink = piece.paint === "ink";
      model(M, piece, room, room);
    }
    part(1.1 + i, from, { pivot: [0, eyeHeight * U], idle: (s) => ({ ...idle(s), squash: blink(s, i + 1) }) });
    M.ink = true;
    model(M, eyes, room, room);
  });

  const pencil = (face: Vec3) => ({ face, line: face });
  return {
    mesh: M,
    sections,
    tints: [{ face: [0.14, 0.26, 0.56] }, pencil([0.61, 0.6, 0.58]), pencil([0.79, 0.78, 0.76])],
    camera: { yaw: 24 * RAD, pitch: 38 * RAD, lens: 12 },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.5, move: 0.5 },
    light: [0.61, -0.51, 0.71],
    hatch: 4.5,
    grains: 220_000,
    flow: 0.6,
    loop: false,
  };
}
