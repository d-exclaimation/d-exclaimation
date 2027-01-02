//
//  things.ts
//  d-exclaimation
//
//  Everything there is, a stop at a time and in the order it matters. Nothing leads its stop: whatever gets picked there does
//

import { manifest, type Stories } from "@/(common)/manifest";
import type { Drawing } from "./drawings";
import type { IconName } from "./icons";

export type Destination = { label: string; href: string; external: boolean; icon?: IconName };

/** One of several things in the same drawing, in the order the drawing has them. Ones with somewhere to go lead there, and one that's a thing of its own brings that out. */
export type Part = { title: string; icon: IconName; href?: string; opens?: string; line?: string };

export type Thing = {
  /** What it goes by in the address. */
  key: string;
  /** The names its title cycles through. A lone one glitches in place. */
  titles: string[];
  drawing: Drawing;
  /** Small icon beside its name in a grouped section. */
  icon?: IconName;
  /** The one line about it. */
  line: string;
  links?: Destination[];
  /** A plain word beside the links, for what they don't say. */
  note?: string;
  parts?: Part[];
  /** Has no card, and builds itself from sand. */
  plain?: boolean;
  /** Puts a sun behind it on its card, for what's too dark to be seen without one. */
  sun?: boolean;
};

const story = (label: keyof Stories, icon: IconName): Destination => ({ label, icon, ...manifest.stories[label] });
const out = (label: string, icon: IconName, href = `https://${label}`): Destination => ({ label, icon, href, external: true });

const ARCADE = "Little games, for when you should be working.";

type Group = { section?: string; items: Thing[] };

const groups: Group[] = [
  {
    items: [
      {
        key: "jet",
        titles: ["vincent", "talker", "d-exclaimation"],
        drawing: "jet",
        plain: true,
        line: "There's always one person already in the air while everyone else is still arguing about the jump.",
        links: [story("github", "code"), story("linkedin", "briefcase"), story("twitter", "x")],
      },
    ],
  },
  {
    section: "partly",
    items: [
      {
        key: "partly",
        titles: ["partly repair"],
        drawing: "partly",
        icon: "nut",
        sun: true,
        line: "We became extraordinary at building things, but we haven't done that with repair.",
        links: [
          out("partly.com/us/repair", "globe", "https://www.partly.com/us/repair"),
          out("partly.com/nz/repair", "globe", "https://www.partly.com/nz/repair"),
          out("partly.com/uk/repair", "globe", "https://www.partly.com/uk/repair"),
        ],
      },
      {
        key: "capture",
        titles: ["partly capture"],
        drawing: "capture",
        icon: "camera",
        line: "Making repair extraordinary is a big job, so it starts right next to the damage.",
        links: [out("capture.partly.com", "camera")],
      },
    ],
  },
  {
    items: [
      {
        key: "drifter",
        titles: ["drifter"],
        drawing: "drifter",
        sun: true,
        line: "A magic storm stands over a dead city, and something at its heart keeps it growing.",
        links: [out("drifter.talker.dev", "bolt")],
        note: "work in progress (demo available)",
      },
    ],
  },
  {
    section: "games with agents",
    items: [
      {
        key: "nothing-personal",
        titles: ["nothing personal"],
        drawing: "commander",
        icon: "commander",
        line: "A table of AI agents playing Commander like they mean it.",
        links: [out("watch a turn", "play", "/magic/tithe-turn-8x.mp4")],
        note: "private, not public yet",
      },
      {
        key: "boxed",
        titles: ["boxed in"],
        drawing: "boxed",
        icon: "boxed",
        line: "One room filling with water, one revolver on the table, and only one of you gets to leave.",
        links: [out("watch a round", "play", "/boxed/spellbook.mp4")],
        note: "internal test only",
      },
      {
        key: "crosstalk",
        titles: ["crosstalk"],
        drawing: "crosstalk",
        icon: "crosstalk",
        line: "You give the orders over the radio. Four AI agents decide whether to listen.",
        links: [out("watch a match", "play", "/crosstalk/mercer-street.mp4")],
      },
      {
        key: "vibe-living",
        titles: ["vibe living"],
        drawing: "vibe-living",
        icon: "vibe-living",
        line: "You live in London or Austin. You have a job. You could even go to it.",
        links: [out("play a day", "play", "https://vibeliving.talker.dev")],
      },
    ],
  },
  {
    section: "game jams",
    items: [
      {
        key: "bodyshop",
        titles: ["vroomline"],
        drawing: "bodyshop",
        icon: "car",
        line: "Run a body shop for a day. Write the estimates, fight the insurers and try to stop the crew punching each other.",
        links: [out("bodyshop.talker.dev", "car")],
      },
      {
        key: "exploded",
        titles: ["exploded view"],
        drawing: "exploded",
        icon: "tablet",
        line: "Two idiots share one magic tablet that can build anything, so most of the game is throwing it at each other.",
        links: [out("epc.talker.dev", "tablet")],
      },
    ],
  },
  {
    items: [
      {
        key: "shelf",
        titles: ["more stuff"],
        drawing: "shelf",
        plain: true,
        line: "Smaller things, built for fun.",
        parts: [
          {
            title: "mirage ai",
            icon: "film",
            href: "https://mirageai.xyz",
            line: "Give it a sentence and it makes you a short video. We pointed some very serious AI at a very unserious problem: memes.",
          },
          { title: "arcade", icon: "cabinet", opens: "arcade", line: ARCADE },
          { title: "pioneer", icon: "dish", href: "https://github.com/d-exclaimation/pioneer" },
          { title: "spotlight", icon: "spotlight", href: "https://spotlight.d-exclaimation.me" },
          { title: "pixle", icon: "photo", href: "https://pixle.d-exclaimation.me" },
          { title: "seraph", icon: "wing", href: "https://github.com/d-exclaimation/seraph" },
          { title: "downpour", icon: "rain", href: "https://downpour.talker.dev" },
        ],
      },
      {
        key: "arcade",
        titles: ["arcade"],
        drawing: "arcade",
        plain: true,
        line: ARCADE,
        parts: [
          { title: "snake", icon: "snake" },
          { title: "memory", icon: "cards" },
          { title: "escape the 404", icon: "door", href: "https://spotlight.d-exclaimation.me/404" },
        ],
      },
    ],
  },
];

export const stops: Thing[][] = groups.map(({ items }) => items);

/** The heading a grouped stop goes by before any of its cards is picked. */
export const sectionOf = (at: number) => groups[at]?.section;

/** What some things used to go by. */
const MOVED: Record<string, string> = { repair: "partly", mirage: "shelf", commander: "nothing-personal" };

/** What's picked as soon as a stop's landed on: the first thing there if it's on its own or has no card to pick. */
export const firstAt = (at: number) => (stops[at].length === 1 || stops[at][0].plain ? 0 : null);

/** Where an address leads: which stop, and which thing there. A stop with nothing picked yet goes by all it has. */
export function whereIs(address: string): { at: number; picked: number | null } {
  const [first, ...rest] = address.split("+");
  const key = MOVED[first] ?? first;
  const at = stops.findIndex((stop) => stop.some((thing) => thing.key === key));
  if (at < 0) return { at: 0, picked: 0 };
  return { at, picked: rest.length ? null : stops[at].findIndex((thing) => thing.key === key) };
}

/** The other way round. The first stop's just the page. */
export function addressOf(at: number, picked: number | null) {
  if (!at) return "";
  return `#${picked === null ? stops[at].map(({ key }) => key).join("+") : stops[at][picked].key}`;
}

const carded = stops.flatMap((stop, at) => (firstAt(at) === null ? stop : []));

/** The number on something's card, counted across the ones that have one. */
export const numberOf = (key: string) => carded.findIndex((thing) => thing.key === key) + 1;

/** The same the way a card has it. */
export function numeralOf(key: string) {
  let n = numberOf(key);
  let roman = "";
  for (const [worth, letters] of [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]] as const) for (; n >= worth; n -= worth) roman += letters;
  return roman;
}
