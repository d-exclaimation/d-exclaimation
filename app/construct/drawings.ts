//
//  drawings.ts
//  d-exclaimation
//
//  Every drawing there is, each worked out when it's wanted and let go a while after
//

import { arcade } from "./arcade";
import { bodyshop } from "./bodyshop";
import { boxed } from "./boxed";
import { capture } from "./capture";
import { commander } from "./commander";
import { crew } from "./crew";
import { crosstalk } from "./crosstalk";
import { drifter } from "./drifter";
import type { Blueprint } from "./engine";
import { exploded } from "./exploded";
import { repair } from "./repair";
import { shelf } from "./shelf";
import { vibeLiving } from "./vibeLiving";

const blueprints = { jet: crew, drifter, commander, boxed, crosstalk, "vibe-living": vibeLiving, bodyshop, exploded, partly: repair, capture, shelf, arcade };

export type Drawing = keyof typeof blueprints;

/** How many are kept worked out at once. */
const KEPT = 6;
const worked = new Map<Drawing, Promise<Blueprint>>();

/** Works a drawing out, or has it ready from last time. Worth calling a moment before it's wanted. */
export function ready(name: Drawing) {
  const made = worked.get(name) ?? Promise.resolve().then(() => blueprints[name]());
  // (the latest goes to the back, and the front is what's let go)
  worked.delete(name);
  worked.set(name, made);
  for (const old of [...worked.keys()].slice(0, -KEPT)) worked.delete(old);
  made.catch(() => worked.delete(name));
  return made;
}
