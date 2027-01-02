//
//  vibeLiving.ts
//  d-exclaimation
//
//  Marcus on the way to work in Austin. The rider, cap, bike and bus stop come from Vibe Living.
//

import type { Blueprint, Section } from "./engine";
import { Mesh, RAD, type Vec3 } from "./mesh";
import { U, blink, model, room, type Model } from "./posed";
import { PALETTE } from "./shaders";

const colours = { claude: 9, cap: PALETTE + 1, white: 0, ink: 0, steel: 7 };
const SHADE = PALETTE + 2;
type Piece = Model & { paint: keyof typeof colours };
type Street = Record<"rider" | "bike" | "front" | "rear" | "seat" | "sign", Piece[]> & { eyes: Model; eyeHeight: number };

/** A patch of diagonal pen strokes on the road. */
function shadow(M: Mesh, x: number, z: number, width: number, length: number) {
  M.ink = false;
  M.paint = SHADE;
  const rows = Math.ceil(length * 8);
  for (let i = -rows; i <= rows; i++) {
    const row = z + (i / rows) * length;
    const half = width * Math.sqrt(1 - (i / (rows + 0.5)) ** 2);
    const a = room([x - half, 0, row + half * 0.55]);
    const b = room([x + half, 0, row - half * 0.55]);
    M.quad(a, b, [b[0], b[1] + 2, 0], [a[0], a[1] + 2, 0], [0, 0, 1]);
  }
}

export async function vibeLiving(): Promise<Blueprint> {
  const street: Street = await fetch("/vibe-living/commute.json").then((r) => r.json());
  const M = new Mesh("triangles");
  const sections: Section[] = [];
  const part = (section: Section) => {
    M.section = sections.length;
    sections.push(section);
  };
  const draw = (pieces: Piece[], at = room, facing = room) => {
    for (const piece of pieces) {
      M.paint = colours[piece.paint];
      M.ink = piece.paint === "ink";
      model(M, piece, at, facing);
    }
  };

  // The bench and its sign face the kerb.
  const across = ([x, y, z]: Vec3) => room([-z, y, x]);
  part({ offset: [0, 0, -110], rank: 0 });
  shadow(M, 0.65, -3.65, 0.42, 0.95);
  draw(street.seat, ([x, y, z]) => room([0.65 - z, y, -3.65 + x]), across);
  part({ offset: [0, 0, -140], rank: 0.3 });
  shadow(M, 0.31, -5.08, 0.19, 0.12);
  draw(street.sign, ([x, y, z]) => room([0.2 - z, y, -5.08 + x]), across);
  part({ offset: [0, 0, -70], rank: 0.5 });
  shadow(M, 0.06, 0.23, 0.45, 1.06);

  // Rock a little on the pedals. Both tyres roll as far as the frame moves.
  const roll = (s: number) => 0.11 * Math.sin(s * 1.8);
  const idle = (s: number) => ({ offset: room([0, 0, roll(s)]) });
  const from: Vec3 = [0, 150, 50];
  for (const [wheel, z] of [["rear", -0.38], ["front", 0.84]] as const) {
    part({ offset: from, rank: 1, pivot: [-z * U, 0.37 * U], idle: (s) => ({ ...idle(s), angle: roll(s) / 0.4 }) });
    draw(street[wheel]);
  }
  part({ offset: from, rank: 1, idle });
  draw(street.bike);

  const above: Vec3 = [0, 80, 145];
  part({ offset: above, rank: 2, idle });
  draw(street.rider);
  part({ offset: above, rank: 2, pivot: [0, street.eyeHeight * U], idle: (s) => ({ ...idle(s), squash: blink(s, 1) }) });
  M.paint = 0;
  M.ink = true;
  model(M, street.eyes, room, room);

  const grey: Vec3 = [0.58, 0.57, 0.55];
  return {
    mesh: M,
    sections,
    tints: [{ face: [0.77, 0.22, 0.17] }, { face: grey, line: grey }],
    camera: { yaw: -47 * RAD, pitch: 18 * RAD, lens: 16 },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.5, move: 0.5 },
    light: [-0.61, -0.78, 0.61],
    hatch: 4.5,
    grains: 140_000,
    flow: 0.6,
    loop: false,
  };
}
