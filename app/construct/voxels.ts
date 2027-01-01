//
//  voxels.ts
//  d-exclaimation
//
//  Turns voxels exported from a game into construct geometry, so its scenes build like anything else here
//

import { add, type Mesh, type Vec3 } from "./mesh";

/** A game's world uses y for up, in metres. */
export type Placement = {
  /** Metres per voxel. */
  size: number;
  /** The point in the model's own voxels that it stands from. */
  anchor: readonly number[];
  /** Metres in the game's world. */
  at: [number, number];
  /** Radians it's turned around the game's up axis. */
  yaw: number;
};

/** The six faces of a voxel from its low corner, each with the bit that says it's open. */
const FACES: { normal: Vec3; corners: [Vec3, Vec3, Vec3, Vec3] }[] = [
  { normal: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] },
  { normal: [0, 1, 0], corners: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  { normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { normal: [0, 0, -1], corners: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] },
];

/** Roughly how bright a colour reads, from 0 to 1. */
export const brightness = (hex: number) =>
  (0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255)) / 255;

/** Eyes shut for a moment every few seconds, each pair on its own time. */
export const blink = (seconds: number, lag: number) => {
  const shut = (seconds + lag) % 4.2;
  return shut < 0.16 ? Math.max(0.08, Math.abs(shut - 0.08) / 0.08) : 1;
};

/**
 * Adds one exported group to the mesh, from the game's axes to a construct's, and returns the middle of it.
 * @param M The mesh, with its section already chosen
 * @param data The group, as packed by the export
 * @param palette The colours its voxels index into
 * @param place Where the model stands
 * @param units Construct units per metre
 * @param ink Whether a colour is drawn solid black rather than paper
 */
export function addVoxels(
  M: Mesh,
  data: string,
  palette: readonly number[],
  { size, anchor, at, yaw }: Placement,
  units: number,
  ink: (hex: number) => boolean
): Vec3 {
  const bytes = atob(data);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // Turned in the game's world, then its y up and z towards the viewer become a construct's z up and -y
  const turn = ([x, y, z]: Vec3): Vec3 => [x * c + z * s, -(z * c - x * s), y];
  const put = (p: Vec3): Vec3 => {
    const [x, y, z] = turn([(p[0] - anchor[0]) * size, (p[1] - anchor[1]) * size, (p[2] - anchor[2]) * size]);
    return [(x + at[0]) * units, (y - at[1]) * units, z * units];
  };
  // Adjacent faces in the same ink can be one rectangle. Leave a gap between
  // the byte-sized coordinates so a step past an edge can't wrap to the next row.
  const stride = [1, 512, 512 * 512];
  const black = 512 ** 3;
  const sides = FACES.map(() => new Set<number>());
  let middle: Vec3 = [0, 0, 0];
  for (let i = 0; i < bytes.length; i += 5) {
    const x = bytes.charCodeAt(i), y = bytes.charCodeAt(i + 1), z = bytes.charCodeAt(i + 2);
    const cell = x + y * stride[1] + z * stride[2] + (ink(palette[bytes.charCodeAt(i + 3)]) ? black : 0);
    const mask = bytes.charCodeAt(i + 4);
    for (let face = 0; face < sides.length; face++) if (mask & (1 << face)) sides[face].add(cell);
    middle = add(middle, put([x - 128, y - 128, z - 128]));
  }
  FACES.forEach(({ normal, corners }, face) => {
    const tiles = sides[face];
    const u = normal[0] ? 1 : 0;
    const v = normal[2] ? 1 : 2;
    const facing = turn(normal);
    for (const cell of tiles) {
      tiles.delete(cell);
      let width = 1, height = 1;
      while (tiles.delete(cell + width * stride[u])) width++;
      rows: for (;; height++) {
        const next = cell + height * stride[v];
        for (let i = 0; i < width; i++) if (!tiles.has(next + i * stride[u])) break rows;
        for (let i = 0; i < width; i++) tiles.delete(next + i * stride[u]);
      }
      const origin = stride.map((step) => (Math.floor(cell / step) % 512) - 128) as Vec3;
      const [a, b, d, e] = corners.map((corner) => {
        const p = add(origin, corner);
        p[u] += corner[u] * (width - 1);
        p[v] += corner[v] * (height - 1);
        return put(p);
      });
      M.ink = cell >= black;
      M.quad(a, b, d, e, facing);
    }
  });
  const count = bytes.length / 5 || 1;
  return [middle[0] / count, middle[1] / count, middle[2] / count];
}
