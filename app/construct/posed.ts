//
//  posed.ts
//  d-exclaimation
//
//  What the two games played round a table share: models packed as the game had them posed, and thin plates for whatever lies on it
//

import { Mesh, add, norm, scale, type Vec3 } from "./mesh";

/** Construct units to one of the games'. */
export const U = 110;

/** A model as the game had it posed: thousandths of its units, normals out of 127, and corners. */
export type Model = { p: string; n: string; i: string };

export const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/** Eyes shut for a moment every few seconds, each pair on its own time. */
export const blink = (seconds: number, lag: number) => {
  const shut = (seconds + lag * 1.7) % 4.6;
  return shut < 0.18 ? Math.max(0.08, Math.abs(shut - 0.09) / 0.09) : 1;
};

/** From the game's room, x across, y up and z towards you, to the construct's. */
export const room = ([x, y, z]: Vec3): Vec3 => [x * U, -z * U, y * U];

function bytes(text: string) {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

/** One of the game's models, put through `at` for its points and `facing` for which way they look. */
export function model(M: Mesh, { p, n, i }: Model, at: (p: Vec3) => Vec3, facing: (n: Vec3) => Vec3) {
  const points = new Int16Array(bytes(p));
  const normals = new Int8Array(bytes(n));
  const corners = new Uint16Array(bytes(i));
  // Neighbouring triangles share corners. Pose each point and normal only once.
  const placed: Vec3[] = [];
  const turned: Vec3[] = [];
  for (let k = 0; k < points.length; k += 3) {
    placed.push(at([points[k] / 1000, points[k + 1] / 1000, points[k + 2] / 1000]));
    turned.push(norm(facing([normals[k] / 127, normals[k + 1] / 127, normals[k + 2] / 127])));
  }
  for (let t = 0; t < corners.length; t += 3) {
    const a = corners[t], b = corners[t + 1], c = corners[t + 2];
    M.quad(placed[a], placed[b], placed[c], placed[c], turned[a], turned[b], turned[c], turned[c]);
  }
}

/** A card's own directions in the construct: its middle, a card's height across, down and out of its face. */
export type Frame = { o: Vec3; across: Vec3; down: Vec3; out: Vec3 };

/** A thin plate on a card, from `lo` to `hi` out of its face, over a rectangle of it in card heights from its middle. Its face can be `lean`ed off the light,
 *  the same way whichever way the card lies, so it's hatched that much darker. */
export function plate(M: Mesh, { o, across, down, out }: Frame, [u0, v0, u1, v1]: number[], lo: number, hi: number, lean = 0) {
  const at = (u: number, v: number, h: number) => add(add(o, scale(across, u)), add(scale(down, v), scale(norm(out), h)));
  const [a, b, c, d] = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
  const face = norm(add(norm(out), [lean, 0, 0]));
  M.quad(at(a[0], a[1], hi), at(b[0], b[1], hi), at(c[0], c[1], hi), at(d[0], d[1], hi), face);
  M.quad(at(d[0], d[1], lo), at(c[0], c[1], lo), at(b[0], b[1], lo), at(a[0], a[1], lo), scale(norm(out), -1));
  for (const [p, q, way] of [[a, b, down], [b, c, across], [c, d, scale(down, -1)], [d, a, scale(across, -1)]] as [number[], number[], Vec3][]) {
    M.quad(at(p[0], p[1], lo), at(q[0], q[1], lo), at(q[0], q[1], hi), at(p[0], p[1], hi), norm(way));
  }
}

/** Something lying on the table, turned to face its owner. */
export const lying = (x: number, y: number, z: number, turn: number, size = 1): Frame => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { o: room([x, y, z]), across: scale(room([c, 0, -s]), size), down: scale(room([s, 0, c]), size), out: [0, 0, 1] };
};
