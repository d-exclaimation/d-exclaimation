//
//  vibeLiving.ts
//  d-exclaimation
//
//  A day in Austin. Vibe Living's own bike and street furniture, coffee shop, workstation and bedroom,
//  with Marcus as the game poses him for riding, working and sleeping.
//

import type { Blueprint, Section } from "./engine";
import { Mesh, RAD, type Vec3 } from "./mesh";
import { U, blink, model, room, smooth, type Model } from "./posed";
import { PALETTE } from "./shaders";

const colours = { claude: 9, cap: PALETTE + 1, white: 0, ink: 0, steel: 7, cloth: 12 };
const SHADE = PALETTE + 2;
type Piece = Model & { paint: keyof typeof colours };
type Face = { eyes: Model; eyeHeight: number };
type Street = Record<"rider" | "bike" | "front" | "rear" | "sign", Piece[]> & Face;
type Places = Record<"cafe" | "steam" | "plant" | "desk" | "chair" | "typing" | "window" | "lamp" | "bed" | "sleeping", Piece[]> & Face;

// As in Boxed In, hold for 4.4 seconds. Overlap the two clouds of sand by half a second.
const HOLD = 4.4;
const TURN = 0.75;
const STEP = HOLD + 2 * TURN - 0.5;
const DAY = 3 * STEP;

/** A patch of diagonal pen strokes on the ground. */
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
  const [street, places]: [Street, Places] = await Promise.all([
    fetch("/vibe-living/commute.json").then((r) => r.json()),
    fetch("/vibe-living/places.json").then((r) => r.json()),
  ]);
  const M = new Mesh("triangles");
  const sections: Section[] = [];
  const moment = (index: number) => {
    // Local time starts at -TURN while the scene gathers, and reaches zero when it's whole.
    const local = (seconds: number) => (seconds + DAY - index * STEP + TURN) % DAY - TURN;
    const scene = (seconds: number) => {
      const t = local(seconds);
      return smooth(1 + Math.min(t, HOLD - t) / TURN);
    };
    return (pieces: Piece[], { idle, ...rest }: Partial<Section> = {}, at = room, facing = room) => {
      M.section = sections.length;
      sections.push({
        offset: [0, 0, 0], rank: 3, ...rest, scene,
        idle: idle && ((seconds, turned) => idle(local(seconds), turned)),
      });
      for (const piece of pieces) {
        M.paint = colours[piece.paint];
        M.ink = piece.paint === "ink";
        model(M, piece, at, facing);
      }
    };
  };

  // Past the coffee shop and the bus stop. Each wheel rolls as far as the frame moves.
  const city = moment(0);
  city(places.cafe, { offset: [0, 0, -110], rank: 0 });
  shadow(M, 1.55, -5.25, 0.42, 1.52);
  city(places.steam, {
    offset: [0, 0, 85], rank: 0.2,
    idle: (t) => ({ offset: room([0, 0.036 * Math.sin(t * 3), 0.03 * Math.sin(t * 2)]) }),
  });
  city(street.sign, { offset: [0, 0, -140], rank: 0.3 },
    ([x, y, z]) => room([-0.43 - z, y, -6.03 + x]),
    ([x, y, z]) => room([-z, y, x])
  );
  shadow(M, -0.32, -6.03, 0.19, 0.12);

  const roll = (t: number) => 0.8 * smooth(t / HOLD);
  const ride = (t: number) => ({ offset: room([0, 0, roll(t)]) });
  const from: Vec3 = [0, 150, 50];
  for (const [wheel, z] of [["rear", -0.38], ["front", 0.84]] as const) {
    city(street[wheel], {
      offset: from, rank: 1, pivot: [-z * U, 0.37 * U],
      idle: (t) => ({ ...ride(t), angle: roll(t) / 0.4 }),
    });
  }
  city(street.bike, { offset: from, rank: 1, idle: ride });
  shadow(M, 0.06, 0.23, 0.45, 1.06);
  const above: Vec3 = [0, 80, 145];
  city(street.rider, { offset: above, rank: 2, idle: ride });
  city([{ ...street.eyes, paint: "ink" }], {
    offset: above, rank: 2, pivot: [0, street.eyeHeight * U], idle: (t) => ({ ...ride(t), squash: blink(t, 1) }),
  });

  // A run of keys, a pause, then another. Keep the hands at the height of the keyboard.
  const office = moment(1);
  office(places.plant);
  shadow(M, -1.08, -4.44, 0.36, 0.34);
  office(places.desk);
  shadow(M, -0.23, -0.25, 1.68, 0.84);
  office(places.chair);
  shadow(M, -0.61, -1.89, 0.67, 0.65);
  const keys = 0.85 * 1.66;
  const tap = (t: number) => 0.013 * Math.sin(2.8 * t) - 0.026 * Math.max(0, Math.sin(16 * t) * Math.sin(3.7 * t));
  office(places.typing, { pivot: [0, keys * U], idle: (t) => ({ squash: 1 + tap(t) }) });
  office([{ ...places.eyes, paint: "ink" }], {
    pivot: [0, places.eyeHeight * U],
    idle: (t) => ({ offset: room([0, (places.eyeHeight - keys) * tap(t), 0]), squash: blink(t, 2) }),
  });

  // Home, still wearing his cap. Eyes shut, breathing slowly.
  const home = moment(2);
  home(places.window);
  home(places.lamp);
  home(places.bed);
  shadow(M, -0.67, -1.08, 1.46, 1.74);
  home(places.sleeping, { pivot: [0, 0.72 * U], idle: (t) => ({ squash: 1 + 0.036 * Math.sin(t * 1.7) }) });

  const grey: Vec3 = [0.58, 0.57, 0.55];
  return {
    mesh: M,
    sections,
    tints: [{ face: [0.77, 0.22, 0.17] }, { face: grey, line: grey }],
    camera: { yaw: -44 * RAD, pitch: 22 * RAD, lens: 16 },
    pace: { spread: 0.7, form: 1.1, start: 2, stagger: 0.5, move: 0.5 },
    light: [-0.61, -0.78, 0.61],
    hatch: 4.5,
    grains: 140_000,
    flow: 0.6,
    loop: false,
  };
}
