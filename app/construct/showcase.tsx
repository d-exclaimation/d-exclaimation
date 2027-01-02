"use client";

//
//  showcase.tsx
//  d-exclaimation
//
//  A stop at a time, scrolled between: its cards standing on the page, whichever's picked gone to ink and built again in the main spot, and a title that says what's being looked at
//

import { tw } from "@/(common)/tailwind";
import Link from "@/(components)/link";
import Scrambled from "@/(components)/scrambled";
import { useReducedMotion } from "@react-spring/web";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ready } from "./drawings";
import type { Card } from "./engine";
import Icon from "./icons";
import { usePowerSaver } from "./power";
import { mountStage, type Stage } from "./stage";
import Tarot, { printed, type Handle, type Scroll, type Spot, type Turn } from "./tarot";
import { addressOf, firstAt, sectionOf, stops, whereIs } from "./things";

/** Milliseconds the title holds still between glitches, and between each letter of one. */
const REST = 6000;
const SPEED = 16;
/** The way each key goes. */
const KEYS: Record<string, number> = { arrowleft: -1, arrowup: -1, a: -1, arrowright: 1, arrowdown: 1, d: 1 };
/** How far the wheel has to travel to set the page going: a notch of a mouse wheel, or a nudge on a trackpad. */
const WHEEL_REACH = 90;
/** Milliseconds without the wheel that end a go, and how much harder than it was going it has to be pushed to be another one. */
const WHEEL_QUIET = 140;
const WHEEL_PUSH = 1.7;
/** Milliseconds the page takes to get somewhere, and how many of them can't be scrolled through. */
const TRAVEL = 900;
const WHEEL_BUSY = 500;
/** How far a finger has to slide to do the same. */
const SWIPE = 50;
/** Milliseconds a card's looked at before it picks itself when it was asked for directly. */
const ASKED = 1200;

/** Has the address say what's on the page. */
function address(at: number, picked: number | null, kept = false) {
  const url = location.pathname + location.search + addressOf(at, picked);
  if (kept) history.pushState(null, "", url);
  else history.replaceState(null, "", url);
}

/** What's on the page: a stop, which of its things has been picked, where each card stands, and which way the page came. */
type Hand = { at: number; picked: number | null; cards: { spot: Spot; turn: Turn }[]; scroll: Scroll };

/** Where a card stands. They're all alike until one's picked, and then each has its own place down the side to wait in. */
function place(count: number, n: number, picked: number | null): Spot {
  if (picked === null || picked === n) {
    if (count === 1) return { wide: [64, 37, 1.08], tall: [56, 34, 1.3] };
    // Deal the games in one row on a wide page and in pairs on a phone.
    if (count === 4) {
      const col = n % 2;
      return { wide: [19 + 21 * n, col ? 35 : 31, 0.78], tall: [26 + 47 * col, 18 + 30 * Math.floor(n / 2) + col, 0.82] };
    }
    const along = n / (count - 1);
    return { wide: [38 + 38 * along, n % 2 ? 36 : 33, 2.3 / Math.max(2.3, count)], tall: [30 + 38 * along, 24 + 21 * along, 2 / count] };
  }
  if (count === 4) {
    const slot = n < picked ? n : n - 1;
    return { wide: [11, 12 + slot * 20, 0.36], tall: [14 + slot * 22, 59, 0.38] };
  }
  const size = Math.min(0.46, 1 / count);
  return { wide: [11, 6 + (62 * (n + 0.5)) / count, size], tall: [14 + 22 * n, 59, 0.38] };
}

const deal = (at: number, way: number): Hand => ({
  at,
  picked: firstAt(at),
  cards: firstAt(at) !== null ? [] : stops[at].map((_, n, { length }) => ({ spot: place(length, n, null), turn: { there: true } })),
  scroll: { way, gone: false },
});

const inked = "group-hover:bg-[#141414] group-hover:text-[#f4f3ef] group-focus-visible:bg-[#141414] group-focus-visible:text-[#f4f3ef]";

function Showcase() {
  const reduced = !!useReducedMotion();
  const page = useRef<HTMLDivElement>(null);
  const canvases = useRef<HTMLCanvasElement[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage>(null);
  const handles = useRef(new Map<string, Handle>());

  const [hand, setHand] = useState<Hand>(() => deal(0, 0));
  const [old, setOld] = useState<Hand | null>(null);
  const held = useRef(hand);
  const timers = useRef<{ old?: ReturnType<typeof setTimeout>; pick?: ReturnType<typeof setTimeout> }>({});
  // Which part of what's been picked is picked itself, and which is being pointed at
  const [part, setPart] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const { at, picked } = hand;
  const saving = usePowerSaver(at, picked);
  const power = useRef(false);
  useEffect(() => {
    power.current = saving;
  }, [saving]);
  const shown = picked === null ? null : stops[at][picked];
  const game = shown?.key === "arcade";
  // The card that's being pointed at
  const [near, setNear] = useState<number | null>(null);

  const lay = useCallback((next: Hand) => {
    held.current = next;
    setHand(next);
    setPart(null);
    setPointed(null);
    setNear(null);
  }, []);

  /** Where a card is on the page, for the ink to come off or go back to. */
  const lies = useCallback((at: number, n: number): Card | undefined => {
    const card = handles.current.get(stops[at][n].key)?.lies();
    if (!card) return;
    const { left, top } = page.current!.getBoundingClientRect();
    return { ...card, corner: [card.corner[0] - left, card.corner[1] - top] };
  }, []);

  /** Picks a card where it's been touched, or none of them. Whatever was picked before goes back to being one. */
  const pick = useCallback(
    (n: number | null, touched: [number, number] = [0.5, 0.5]) => {
      clearTimeout(timers.current.pick);
      const { at, picked: was, cards } = held.current;
      if (n === was) return;
      const from = n === null ? undefined : lies(at, n);
      const quick = power.current;
      // The words and the other cards respond now. Keep the ink on this card until the scene is ready for it.
      let release: ((drawn: boolean) => void) | undefined;
      const prepared = from && new Promise<boolean>((resolve) => {
        release = resolve;
      });
      flushSync(() =>
        lay({
          ...held.current,
          picked: n,
          cards: cards.map(({ spot, turn }, i) => {
            if (i === n) return { spot, turn: { there: false, from: touched, quick, prepared } };
            return { spot: place(cards.length, i, n), turn: i === was ? { there: true, wait: 0.4, takes: 0.4, quick } : turn };
          }),
        })
      );
      const home = was === null ? undefined : lies(at, was);
      if (n === null) stage.current?.clear(home);
      else void stage.current?.show(stops[at][n].drawing, from && { ...from, picked: touched }, home).then(release);
    },
    [lay, lies]
  );

  /** Scrolls the page on to another stop. One of its things can be asked for, and a card on its own doesn't need to be. */
  const go = useCallback(
    (to: number, asked: number | null) => {
      const { at, cards } = held.current;
      const way = Math.sign(to - at);
      clearTimeout(timers.current.pick);
      if (way) {
        clearTimeout(timers.current.old);
        setOld({ at, picked: null, cards, scroll: { way, gone: true } });
        timers.current.old = setTimeout(() => setOld(null), TRAVEL);
        stage.current?.scroll(way);
      }
      const plain = firstAt(to) === null ? null : (asked ?? 0);
      lay({ ...deal(to, way), picked: plain });
      if (plain !== null) return void stage.current?.show(stops[to][plain].drawing);
      stage.current?.clear();
      if (asked !== null) timers.current.pick = setTimeout(() => pick(asked), ASKED);
    },
    [lay, pick]
  );

  /** On to the next stop or back to the last, with the address following. Something opened from among others goes back to them first. */
  const step = useCallback(
    (by: number) => {
      const { at, picked } = held.current;
      if (firstAt(at) !== null && picked) {
        if (by > 0) return;
        pick(0);
        address(at, 0);
      } else if (stops[at + by]) {
        go(at + by, null);
        address(at + by, firstAt(at + by));
      }
    },
    [go, pick]
  );

  /** Back to how the stop was when it was landed on. */
  const back = useCallback(() => {
    const { at, picked } = held.current;
    const was = firstAt(at);
    if (picked === was) return;
    pick(was);
    address(at, was);
  }, [pick]);

  useEffect(() => {
    const land = () => {
      const { at, picked } = whereIs(location.hash.slice(1));
      if (landed && at === held.current.at) pick(picked);
      else go(at, picked);
      landed = true;
    };
    let landed = false;
    const bounds = () => {
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = box.current!;
      return [offsetLeft, offsetTop, offsetWidth, offsetHeight];
    };
    stage.current = mountStage(canvases.current, bounds, () => power.current);
    land();
    window.addEventListener("popstate", land);
    const { current: waiting } = timers;
    return () => {
      window.removeEventListener("popstate", land);
      clearTimeout(waiting.old);
      clearTimeout(waiting.pick);
      stage.current?.destroy();
      stage.current = null;
    };
  }, [go, pick]);

  // The next stop's cards are drawn while this one's being looked at, or what's there is worked out if it has none
  useEffect(() => {
    if (saving) return;
    const soon = setTimeout(() => {
      const next = stops[at + 1] ?? [];
      if (!next.length) return;
      if (firstAt(at + 1) !== null) void ready(next[0].drawing).catch(() => null);
      else next.forEach((thing) => void printed(thing).catch(() => null));
    }, 1500);
    return () => clearTimeout(soon);
  }, [at, saving]);

  // Pointing at something on the shelf brings it out, but a game waits to be picked
  const brought = game ? part : pointed;
  useEffect(() => {
    stage.current?.pick(brought ?? -1);
  }, [shown, brought]);

  useEffect(() => {
    function onKeydown(e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        if (part !== null) setPart(null);
        else back();
        return;
      }
      const by = KEYS[e.key.toLowerCase()];
      if (!by) return;
      e.preventDefault();
      step(by);
    }
    window.addEventListener("keydown", onKeydown);
    return () => window.removeEventListener("keydown", onKeydown);
  }, [part, step, back]);

  // One go of the wheel is one step, however far it rolls on by itself, and a game isn't left by accident
  const wheel = useRef({ travel: 0, at: 0, size: 0, spent: false, busy: 0 });
  useEffect(() => {
    wheel.current.busy = performance.now() + WHEEL_BUSY;
  }, [at]);
  useEffect(() => {
    function onWheel(e: WheelEvent) {
      if (e.ctrlKey || part !== null) return;
      const turn = wheel.current;
      const by = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 33);
      const size = Math.abs(by);
      const busy = e.timeStamp < turn.busy;
      // (left alone it only ever slows down, so anything harder is a hand)
      if (e.timeStamp - turn.at > WHEEL_QUIET || (turn.spent && !busy && size > turn.size * WHEEL_PUSH + 4)) {
        turn.travel = 0;
        turn.spent = busy;
      }
      turn.at = e.timeStamp;
      turn.size = size;
      if (turn.spent) return;
      turn.travel = by * turn.travel < 0 ? by : turn.travel + by;
      if (Math.abs(turn.travel) < WHEEL_REACH) return;
      turn.spent = true;
      step(Math.sign(turn.travel));
    }
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [part, step]);

  // A touch on the cabinet's own buttons is only for them
  const finger = useRef<{ from: [number, number] | null; held: boolean }>({ from: null, held: false });
  useEffect(() => {
    const on = page.current!;
    const touch = (e: TouchEvent) => {
      if (finger.current.held) e.preventDefault();
    };
    on.addEventListener("touchstart", touch, { passive: false });
    return () => on.removeEventListener("touchstart", touch);
  }, []);

  const choose = (index: number) => {
    const { href, opens } = shown!.parts![index];
    if (opens) {
      const inside = stops[at].findIndex(({ key }) => key === opens);
      pick(inside);
      address(at, inside, true);
    } else if (href) window.open(href, "_blank", "noopener");
    else setPart(part === index ? null : index);
  };
  const onWords = (e: React.SyntheticEvent) => !!(e.target as Element).closest("a, button, p, h1, ul");
  const under = (e: React.MouseEvent) => {
    const found = shown?.parts && !game && !onWords(e) ? (stage.current?.find(e.clientX, e.clientY) ?? -1) : -1;
    return found < 0 ? null : found;
  };

  // What's being looked at: a thing on the shelf, whatever's picked, a hovered card, or the section's own name
  const aimed = pointed === null || game ? undefined : shown?.parts?.[pointed];
  const section = sectionOf(at);
  const names = aimed
    ? [aimed.title]
    : (shown?.titles ?? (near === null ? (section ? [section] : stops[at].flatMap(({ titles }) => titles)) : stops[at][near].titles));
  const title = "font-mono text-(length:--tall-title) leading-none font-bold tracking-tight wide:text-[clamp(var(--title-min,40px),min(6.2vw,10vh),112px)]";

  return (
    <div
      ref={page}
      data-cards={hand.cards.length}
      className={tw(
        "fixed inset-0 z-20 touch-pinch-zoom overflow-hidden bg-[#f4f3ef] text-[#141414] select-none [container-type:size]",
        section && (shown?.links?.length ?? 0) > 1 && "[--details:10rem]",
        pointed !== null && "cursor-pointer"
      )}
      onPointerDown={(e) => {
        const held = !onWords(e) && !!stage.current?.press(e.clientX, e.clientY);
        finger.current = { held, from: !held && part === null && e.pointerType === "touch" ? [e.clientX, e.clientY] : null };
      }}
      onPointerUp={(e) => {
        const { from } = finger.current;
        if (!from) return;
        const [x, y] = [e.clientX - from[0], e.clientY - from[1]];
        const by = Math.abs(x) > Math.abs(y) ? x : y;
        if (Math.abs(by) > SWIPE) step(-Math.sign(by));
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "touch" && !(e.target as Element).closest("li")) setPointed(under(e));
      }}
      onClick={(e) => {
        const found = under(e);
        if (found !== null) choose(found);
        else if (part === null && !finger.current.held && !onWords(e)) back();
      }}
    >
      {[old, hand].map(
        (dealt) =>
          dealt && (
            <Fragment key={dealt.at}>
              {dealt.cards.map(({ spot, turn }, n) => {
                const thing = stops[dealt.at][n];
                return (
                  <Tarot
                    key={thing.key}
                    ref={(handle) => {
                      if (handle) handles.current.set(thing.key, handle);
                      else handles.current.delete(thing.key);
                    }}
                    thing={thing}
                    spot={spot}
                    turn={turn}
                    scroll={dealt.scroll}
                    near={n}
                    pointed={dealt === hand && picked === null && near === n}
                    reduced={reduced}
                    saving={saving}
                    onPoint={() => {
                      setNear(n);
                      if (!saving) void ready(thing.drawing).catch(() => null);
                    }}
                    onLeave={() => setNear(null)}
                    onPick={(touched) => {
                      pick(n, touched);
                      address(dealt.at, n);
                    }}
                  />
                );
              })}
            </Fragment>
          )
      )}

      {[0, 1].map((n) => (
        <canvas
          key={n}
          ref={(canvas) => {
            if (canvas) canvases.current[n] = canvas;
          }}
          className="pointer-events-none absolute inset-0 block h-full w-full"
        />
      ))}
      <div ref={box} className="pointer-events-none absolute top-[5%] left-[4%] h-[calc(46*var(--tall-unit))] w-[92%] wide:top-[4%] wide:left-[24%] wide:h-[var(--stage-height,65%)] wide:w-[72%]" />

      <div className="absolute inset-x-5 bottom-5 wide:inset-x-[4.5%] wide:bottom-[4%]">
        <h1 className={title}>
          {reduced || saving ? (
            names[0]
          ) : (
            <Scrambled
              label={names[0]}
              className={title}
              color={{ normal: "text-neutral-900", dud: "data-[dud=true]:text-neutral-300" }}
              align="items-start"
              justify="justify-start"
              phrases={names}
              speed={SPEED}
              delay={REST}
            />
          )}
        </h1>
        {/* Keep the title below the cards on short phones. */}
        <div
          className={tw(
            "relative mt-3 pr-12 wide:mt-3.5 wide:h-[var(--caption-height,6.5rem)] wide:pr-14",
            section ? "h-(--tall-caption)" : "h-44"
          )}
        >
          {stops.map((stop, index) => {
            if (firstAt(index) !== null) return null;
            const open = index === at && picked === null;
            return (
              <div
                key={`section-${index}`}
                hidden={!open}
                className="absolute inset-0 flex flex-col items-start gap-y-2 transition-opacity delay-200 duration-300 starting:opacity-0"
              >
                <ul
                  className={tw(
                    "-mx-2 flex flex-wrap gap-x-1 font-mono text-[13px]",
                    stop.length === 4 && "max-[600px]:grid max-[600px]:grid-cols-[max-content_max-content] max-[340px]:text-xs"
                  )}
                  onMouseLeave={() => setNear(null)}
                >
                  {stop.map(({ key, titles, icon, drawing }, n) => (
                    <li
                      key={key}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "touch") return;
                        setNear(n);
                        if (!saving) void ready(drawing).catch(() => null);
                      }}
                    >
                      <button
                        type="button"
                        onFocus={(e) => {
                          if (!e.currentTarget.matches(":focus-visible")) return;
                          setNear(n);
                          if (!saving) void ready(drawing).catch(() => null);
                        }}
                        onBlur={() => setNear(null)}
                        onClick={() => {
                          pick(n, [0.5, 0.5]);
                          address(index, n);
                        }}
                        className="group cursor-pointer focus-visible:outline-hidden"
                      >
                        <span
                          data-selected={open && near === n}
                          className={tw("inline-flex items-center gap-1.5 px-2 py-1 data-[selected=true]:bg-[#141414] data-[selected=true]:text-[#f4f3ef]", inked)}
                        >
                          {icon && <Icon name={icon} />}
                          {titles[0]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {open && near !== null && (
                  <p className="max-w-[38rem] text-pretty text-[15px] leading-snug wide:text-[clamp(15px,1.2vw,19px)] wide:leading-normal">{stop[near].line}</p>
                )}
              </div>
            );
          })}
          {stops.flatMap((stop, index) =>
            stop.map(({ key, line, links, note, parts }, n) => {
              const on = index === at && n === picked;
              return (
                <div
                  key={key}
                  hidden={!on}
                  className="absolute inset-0 flex flex-col items-start gap-y-2 transition-opacity delay-200 duration-300 starting:opacity-0"
                >
                  <p
                    className={tw(
                      "max-w-[38rem] text-pretty text-[15px] leading-snug wide:text-[clamp(15px,1.2vw,19px)] wide:leading-normal",
                      parts?.some((item) => item.line) && "wide:min-h-[2.8em]"
                    )}
                  >
                    {(on && aimed?.line) || line}
                  </p>
                  {parts && (
                    <ul className="-ml-2 flex flex-wrap gap-x-1 font-mono text-[13px]" onMouseLeave={() => setPointed(null)}>
                      {parts.map(({ title, icon, href, opens }, p) => {
                        const face = (
                          <span
                            data-selected={on && (part === p || pointed === p)}
                            className={tw("inline-flex items-center gap-1.5 px-2 py-1 data-[selected=true]:bg-[#141414] data-[selected=true]:text-[#f4f3ef]", inked)}
                          >
                            <Icon name={icon} />
                            {title}
                            {href && <span aria-hidden>↗</span>}
                          </span>
                        );
                        return (
                          <li key={title} onMouseEnter={() => setPointed(p)}>
                            {href ? (
                              <Link className="group focus-visible:outline-hidden" href={href} external>
                                {face}
                              </Link>
                            ) : (
                              <button
                                type="button"
                                aria-pressed={opens ? undefined : part === p}
                                className="group cursor-pointer focus-visible:outline-hidden"
                                onClick={() => choose(p)}
                              >
                                {face}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {(links || note) && on && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px]">
                      {links && (
                        <ul className="-ml-2 flex flex-wrap gap-x-1">
                          {links.map(({ label, href, external, icon }) => (
                            <li key={href}>
                              <Link className="group focus-visible:outline-hidden" href={href} external={external}>
                                <span className={tw("inline-flex items-center gap-1.5 px-2 py-1", inked)}>
                                  {icon && <Icon name={icon} />}
                                  {label}
                                  {external && <span aria-hidden>↗</span>}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                      {note && <span className="text-neutral-500">{note}</span>}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Says there's more further down, for as long as there is */}
      {stops[at + 1] && (
        <button
          key={at}
          type="button"
          aria-label="Scroll down"
          onClick={() => step(1)}
          className="group absolute right-5 bottom-5 cursor-pointer transition-opacity delay-1000 duration-500 starting:opacity-0 focus-visible:outline-hidden wide:right-[4.5%] wide:bottom-[4%]"
        >
          <span className={tw("block border border-[#141414] p-1", inked)}>
            <Icon name="down" />
          </span>
        </button>
      )}
    </div>
  );
}

export default Showcase;
