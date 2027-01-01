//
//  stage.ts
//  d-exclaimation
//
//  The main spot. There's only ever one construct in it, and while that one goes back to sand the next is already on its way
//

import { ready, type Drawing } from "./drawings";
import { mountConstruct, type Card, type Construct } from "./engine";

export type Stage = {
  /** Builds something, out of a card if it has one. Whatever's there makes way for it, back into its own card if it's told where that is. */
  show: (drawing: Drawing, from?: Card, home?: Card) => Promise<boolean>;
  /** Empties it. */
  clear: (home?: Card) => void;
  /** Takes what's there off the page and brings the next thing on after it: 1 for on down the page, -1 for back up. */
  scroll: (way: number) => void;
  /** Picks a part of what's there, -1 for none. */
  pick: (part: number) => void;
  /** Which of its parts is at a point in the window, -1 for none. */
  find: (x: number, y: number) => number;
  /** Passes a touch on to its own controls, saying whether it landed on one. */
  press: (x: number, y: number) => boolean;
  destroy: () => void;
};

/** How far down the page what's coming starts, which is less than the cards since it stands behind them. */
const OFF = 45;

/** Each of the two canvases takes every other one, in the same `box`: its left, top, width and height. */
export function mountStage(canvases: HTMLCanvasElement[], box: () => number[], saving: () => boolean): Stage {
  const on: (Construct | null)[] = canvases.map(() => null);
  let front = 0;
  let turn = 0;
  let picked = -1;
  let way = 0;

  const slide = (at: number, from: number, to: number, duration: number, easing: string) => {
    if (saving() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    canvases[at].animate([{ translate: `0 ${from}%` }, { translate: `0 ${to}%` }], { duration, easing });
  };

  const clear = (home?: Card) => {
    turn++;
    picked = -1;
    const [at, world] = [front, on[front]];
    if (!world) return;
    world.pick(-1);
    // In power saving mode, keep the same canvas and its compiled shaders.
    // Let a card take its ink back, but never run two scenes together.
    const reuse = saving();
    if (reuse && !home) {
      world.destroy();
      on[at] = null;
      return;
    }
    world.leave(() => {
      world.destroy();
      on[at] = null;
    }, home);
    if (way) slide(at, 0, -way * OFF, 700, "cubic-bezier(0.5, 0, 0.9, 0.5)");
    if (!reuse) front = (front + 1) % canvases.length;
  };

  return {
    clear: (home) => {
      clear(home);
      way = 0;
    },
    scroll: (to) => {
      way = to;
    },
    show: async (drawing, from, home) => {
      const first = !turn;
      clear(home);
      const asked = turn;
      const coming = way;
      way = 0;
      // Paint the page or the tap before building the scene. A newer pick may have won by then.
      if (first || from) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
        if (asked !== turn) return false;
      }
      const blueprint = await ready(drawing).catch(() => null);
      if (!blueprint || asked !== turn) return false;
      // (one that's still on its way out there has run out of time)
      on[front]?.destroy();
      canvases[front].getAnimations().forEach((animation) => animation.cancel());
      const world = mountConstruct(canvases[front], box, blueprint, saving);
      on[front] = world;
      world.pick(picked);
      // The first thing anyone sees takes its time
      world.play(!first, from);
      if (coming) slide(front, coming * OFF, 0, 1150, "cubic-bezier(0.16, 1, 0.3, 1)");
      return true;
    },
    pick: (part) => {
      picked = part;
      on[front]?.pick(part);
    },
    find: (x, y) => on[front]?.find(x, y) ?? -1,
    press: (x, y) => on[front]?.press(x, y) ?? false,
    destroy: () => {
      turn = -1;
      on.forEach((world) => world?.destroy());
      on.fill(null);
    },
  };
}
