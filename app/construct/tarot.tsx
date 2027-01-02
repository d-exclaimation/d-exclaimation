"use client";

//
//  tarot.tsx
//  d-exclaimation
//
//  A card standing a little way off the page. It turns to whoever points at it, and goes to ink a grain at a time when it's picked
//

import { tw } from "@/(common)/tailwind";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import { drawCard, TALL, WIDE } from "./card";
import type { Card } from "./engine";
import { CARD } from "./shaders";
import { numberOf, numeralOf, type Thing } from "./things";

/** Dots of the drawing to each of the units it's drawn in, and how many of them go at once. */
const FINE = 2.2;
/** How many goes it takes them all in. */
const STEPS = 90;
const [W, H] = [Math.round(WIDE * FINE), Math.round(TALL * FINE)];

/** Where a card stands, in hundredths of the page from its top left, and how big, on a wide page and on a phone. */
export type Spot = { wide: [x: number, y: number, size: number]; tall: [x: number, y: number, size: number] };

/** How a card comes or goes: the seconds it waits, how long it takes, and where on it that starts. It's just there, or not, if they're left out. */
export type Turn = { there: boolean; wait?: number; takes?: number; from?: [number, number]; quick?: boolean; prepared?: Promise<boolean> };

/** Which way the page is going, 1 for down, and whether the card's coming or going with it. */
export type Scroll = { way: number; gone: boolean };

export type Handle = {
  /** Where it is in the window right now, and what's drawn on it. */
  lies: () => Card | undefined;
};

/** How each card's turned, in degrees round and then over to one side, so no two next to each other face the same way. */
const FACING = [[28, -2], [-34, 2.5], [-26, 2], [32, -2], [-20, -1], [26, 2], [35, -2.5], [-29, 1.5]];
/** Which way shadows fall across the ground, to the right and towards the viewer. */
const FALL = [-0.3, 0.95];

const drawn = new Map<string, Promise<HTMLCanvasElement>>();

/** Finds the tight non-transparent pixel bounds inside a card illustration so it centers cleanly in the die window. */
function cropOf(figure: HTMLImageElement): [number, number, number, number] | undefined {
  const [w, h] = [figure.naturalWidth, figure.naturalHeight];
  if (!w || !h) return;
  const probe = document.createElement("canvas");
  [probe.width, probe.height] = [w, h];
  const p = probe.getContext("2d")!;
  p.drawImage(figure, 0, 0);
  const { data } = p.getImageData(0, 0, w, h);
  let [minX, minY, maxX, maxY] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX >= minX ? [minX, minY, maxX - minX + 1, maxY - minY + 1] : undefined;
}

/** Draws a card, or has it from last time. */
export function printed({ key, drawing, titles, sun }: Thing) {
  const made =
    drawn.get(key) ??
    (async () => {
      const figure = new Image();
      figure.src = `/cards/${drawing}.webp`;
      const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono") || "monospace";
      await Promise.all([figure.decode(), document.fonts.load(`700 20px ${mono}`)]);
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [W, H];
      const g = canvas.getContext("2d")!;
      g.scale(FINE, FINE);
      drawCard(g, { numeral: numeralOf(key), name: titles[0], figure, crop: cropOf(figure), density: FINE, sun, mono });
      return canvas;
    })();
  drawn.set(key, made);
  made.catch(() => drawn.delete(key));
  return made;
}

/** The order the grains go in, in so many steps, and how long that is in seconds if it's spreading from somewhere. */
function shuffle(grain: number, from?: [number, number]) {
  const steps: number[][] = Array.from({ length: STEPS + 1 }, () => []);
  const [across, down] = [Math.ceil(W / grain), Math.ceil(H / grain)];
  const far = (x: number, y: number) => (from ? Math.hypot((x - from[0]) * CARD.shape, y - from[1]) * CARD.pour : 0);
  const spill = from ? CARD.spill : 1;
  const last = spill + Math.max(far(0, 0), far(1, 0), far(0, 1), far(1, 1));
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const when = far(x / across, y / down) + Math.random() * spill;
      steps[Math.floor((when / last) * STEPS)].push(x * grain, y * grain);
    }
  }
  return { steps, last };
}

type Props = {
  ref: Ref<Handle>;
  thing: Thing;
  spot: Spot;
  turn: Turn;
  scroll: Scroll;
  /** How near it is, from 0, which is how much faster than the rest of the page it goes by. */
  near: number;
  /** Raised from elsewhere on the page, like its item in the section list. */
  pointed?: boolean;
  reduced: boolean;
  saving: boolean;
  onPoint: () => void;
  onLeave: () => void;
  onPick: (at: [number, number]) => void;
};

/** The card's own edge, which is as thick as it gets. */
const edge = "absolute bg-[#f4f3ef] outline outline-[#141414] transition-opacity duration-200 group-data-[whole=false]:opacity-0";

function Tarot({ ref, thing, spot, turn, scroll, near, pointed, reduced, saving, onPoint, onLeave, onPick }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const face = useRef<HTMLCanvasElement>(null);
  const art = useRef<HTMLCanvasElement>(null);
  const corners = useRef<HTMLSpanElement[]>([]);
  // It's up off the page while it's coming and going, and only moves about the page while it's whole
  const [whole, setWhole] = useState(false);
  const [up, setUp] = useState(true);

  useImperativeHandle(ref, () => ({
    lies: () => {
      if (!art.current) return;
      const [a, b, c] = corners.current.map((corner) => corner.getBoundingClientRect());
      return { corner: [a.left, a.top], across: [b.left - a.left, b.top - a.top], down: [c.left - a.left, c.top - a.top], face: art.current };
    },
  }));

  const { there, wait = 0, takes = 0, from, quick, prepared } = turn;
  useEffect(() => {
    let raf = 0;
    let dead = false;
    const g = face.current!.getContext("2d")!;

    void printed(thing).then(async (print) => {
      if (dead) return;
      art.current = print;
      const settle = () => {
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, W, H);
        if (there) g.drawImage(print, 0, 0);
        setWhole(there);
        setUp(!there);
      };
      if (!there) {
        // (one that was never there has nothing to lose)
        setUp(button.current!.matches(":hover, :focus-visible") || button.current!.dataset.up === "true");
        if (prepared && !(await prepared)) return;
        if (dead) return;
        setWhole(false);
      }
      if (reduced || !(takes || from)) return settle();
      // Only a returning card needs a mask. On the way out we erase the face directly.
      const pen = there ? document.createElement("canvas").getContext("2d")! : g;
      if (there) [pen.canvas.width, pen.canvas.height] = [W, H];
      const grain = quick ? 12 : button.current!.clientWidth < 240 ? 6 : 4;
      const { steps, last } = shuffle(grain, from);
      const speed = quick ? CARD.quick : 1;
      const length = (from ? last : takes) / speed;
      const start = performance.now() + (wait * 1000) / speed;
      let done = 0;
      const tick = (now: number) => {
        const upTo = Math.min(STEPS + 1, Math.floor(((now - start) / 1000 / length) * STEPS));
        raf = requestAnimationFrame(tick);
        if (upTo <= done) return;
        pen.beginPath();
        for (; done < upTo; done++) for (let i = 0; i < steps[done].length; i += 2) pen.rect(steps[done][i], steps[done][i + 1], grain, grain);
        if (!there) g.globalCompositeOperation = "destination-out";
        pen.fill();
        if (there) {
          g.globalCompositeOperation = "copy";
          g.drawImage(pen.canvas, 0, 0);
          g.globalCompositeOperation = "source-in";
          g.drawImage(print, 0, 0);
        }
        if (done <= STEPS) return;
        cancelAnimationFrame(raf);
        settle();
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
    };
  }, [thing, there, wait, takes, from, quick, prepared, reduced]);

  const [turned, over] = FACING[(numberOf(thing.key) - 1) % FACING.length];
  const [[x, y, size], [tx, ty, tsize]] = [spot.wide, spot.tall];
  const off = `${(scroll.gone ? -scroll.way : scroll.way) * (105 + near * 45)}cqh`;
  // Keep the waiting card above the words, including when the links take three lines.
  const row = `calc(${ty} * var(--tall-unit))`;
  const top = tsize < 0.5 ? `min(${row}, max(50cqh, 93cqh - 5rem - var(--details, 7.5rem)))` : row;
  const place = { "--x": x, "--y": y, "--s": size, "--tx": tx, "--ty": top, "--ts": tsize, "--w": "min(46cqw, 24 * var(--tall-unit))", "--off": off, "--turned": turned };
  const [cos, sin] = [Math.cos((turned / 180) * Math.PI), Math.sin((turned / 180) * Math.PI)];
  const [side, front] = [FALL[0] * cos - FALL[1] * sin, FALL[0] * sin + FALL[1] * cos];
  const raised = "[transform:translate3d(0,-3%,30px)_rotateY(calc(var(--turned)*-0.55deg))_rotateX(6deg)]";
  return (
    <button
      ref={button}
      type="button"
      aria-label={thing.titles[0]}
      disabled={!there || scroll.gone}
      data-whole={whole}
      data-up={up || pointed}
      onPointerEnter={(e) => e.pointerType !== "touch" && onPoint()}
      onPointerLeave={onLeave}
      onFocus={(e) => e.target.matches(":focus-visible") && onPoint()}
      onBlur={onLeave}
      onClick={(e) => {
        e.stopPropagation();
        // Where on the card itself that was, however it's standing
        const [a, b, c] = corners.current.map((corner) => corner.getBoundingClientRect());
        const [ux, uy, vx, vy] = [b.left - a.left, b.top - a.top, c.left - a.left, c.top - a.top];
        const [px, py] = [e.clientX - a.left, e.clientY - a.top];
        const size = ux * vy - uy * vx;
        const at: [number, number] = [(px * vy - py * vx) / size, (ux * py - uy * px) / size];
        onPick(e.detail ? (at.map((v) => Math.min(1, Math.max(0, v))) as [number, number]) : [0.5, 0.5]);
      }}
      style={place as CSSProperties}
      className={tw(
        "group pointer-events-none absolute top-0 left-0 block aspect-5/6 w-(--w) focus-visible:outline-hidden wide:[--w:min(26cqw,37*var(--card-unit,1cqh))]!",
        "[transform:translate(calc(var(--tx)*1cqw-50%),calc(var(--ty)-50%))_scale(var(--ts))] wide:[transform:translate(calc(var(--x)*1cqw-50%),calc(var(--y)*var(--card-unit,1cqh)-50%))_scale(var(--s))]",
        whole && "transition-transform duration-500 ease-in-out motion-reduce:transition-none",
        !!scroll.way && (scroll.gone ? "animate-depart" : "animate-arrive"),
        "motion-reduce:animate-none"
      )}
    >
      <span className="absolute inset-0 [transform-style:preserve-3d] [transform:rotateX(-17deg)_rotateY(calc(var(--turned)*1deg))]">
        {/* Keeps hold of the pointer however the card turns */}
        <span className={tw("absolute inset-0", there && !scroll.gone && "pointer-events-auto cursor-pointer")} />
        {/* Its shadow on the ground, which stays put */}
        <span
          className="absolute top-full left-0 w-full origin-top bg-[repeating-linear-gradient(90deg,#141414_0_1.5px,transparent_1.5px_7px)] transition-opacity duration-300 group-data-[whole=false]:opacity-0"
          style={{ height: `${front * 23}%`, transform: `translateY(24px) rotateX(90deg) skewX(${Math.atan2(side, front)}rad)` }}
        />
        <span
          className={tw("absolute inset-0 [transform-style:preserve-3d] group-data-[whole=false]:[animation-play-state:paused] motion-reduce:animate-none", !saving && "animate-afloat")}
          style={{ animationDelay: `${-near * 2.3}s`, rotate: `${over}deg` }}
        >
          <span
            className={tw(
              "absolute inset-0 [transform-style:preserve-3d] transition-transform duration-300 ease-out motion-reduce:transition-none",
              "group-hover:[transform:translate3d(0,-3%,30px)_rotateY(calc(var(--turned)*-0.55deg))_rotateX(6deg)] group-focus-visible:[transform:translate3d(0,-3%,30px)_rotateY(calc(var(--turned)*-0.55deg))_rotateX(6deg)]",
              (up || pointed) && raised
            )}
          >
            <span className={tw(edge, "inset-x-0 top-0 h-[11px] origin-top [transform:rotateX(-90deg)]")} />
            <span className={tw(edge, "inset-y-0 w-[11px] bg-[#141414]!", turned < 0 ? "right-0 origin-right [transform:rotateY(-90deg)]" : "left-0 origin-left [transform:rotateY(90deg)]")} />
            <span className="absolute inset-0 [transform:translateZ(0.5px)]">
              <canvas ref={face} width={W} height={H} className="block h-full w-full" />
              {["top-0 left-0", "top-0 left-full", "top-full left-0"].map((at, n) => (
                <span
                  key={at}
                  ref={(corner) => {
                    if (corner) corners.current[n] = corner;
                  }}
                  className={tw("absolute", at)}
                />
              ))}
            </span>
          </span>
        </span>
      </span>
    </button>
  );
}

export default Tarot;
