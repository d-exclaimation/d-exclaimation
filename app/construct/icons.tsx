//
//  icons.tsx
//  d-exclaimation
//
//  Project characters and small line icons, drawn with the same pen as the page arrows
//

const projects = {
  jet: ["/favicon.svg", "/talker-animated.svg"],
  commander: ["/icon/commander.svg", "/icon/commander-animated.svg"],
  boxed: ["/icon/boxed.svg", "/icon/boxed-animated.svg"],
} as const;

export type ProjectIconName = keyof typeof projects;

export function ProjectIcon({ name, small = false }: { name: ProjectIconName; small?: boolean }) {
  const [still, animated] = projects[name];
  if (small) return <img src={still} alt="" draggable={false} width={24} height={24} className="size-6 shrink-0" />;

  // The bouncing drawing has an 80-unit frame around the same 64 units of ink.
  return (
    <picture className="pointer-events-none flex size-[1em] shrink-0 items-center justify-center">
      <source media="(prefers-reduced-motion: no-preference)" srcSet={animated} />
      <img src={still} alt="" draggable={false} width={64} height={64} className="size-full max-w-none shrink-0 motion-safe:size-[125%]" />
    </picture>
  );
}

const paths = {
  dish: "M4 12a8 8 0 0 0 8.5 4.5L5.5 8A8 8 0 0 0 4 12ZM9 12l5-5M13 4l3 3",
  spotlight: "M3 7l6-4 2.5 3.5-6 4ZM11 5l6 4M9 9l5 8M7 11v6M4 17h6",
  photo: "M4 2h12v16H4ZM6 4h8v9H6Z",
  wing: "M3 17C4 10 9 4 17 3c0 3-1 5-3 6 1 1 0 3-2 3 0 2-2 3-4 3-1 0-3 1-5 2Z",
  rain: "M6 12a3.5 3.5 0 1 1 1-6.8A4.5 4.5 0 0 1 15.5 7a2.5 2.5 0 0 1-.5 5ZM7 15l-1 3M11 15l-1 3M15 15l-1 3",
  snake: "M3 16h9a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h9M17 4l-2 2M17 4l-2-2",
  cards: "M3 7h9v11H3ZM7 7V2h9v11h-4",
  film: "M3 6h10v9H3ZM13 9l4-3v9l-4-3M6 6V3M10 6V3",
  cabinet: "M5 2h10v16H5ZM7.5 4.5h5v4h-5ZM5 11h10M8 14h0M12 14h0",
  down: "M5 8l5 5 5-5",
  door: "M12 3H4v14h8M8 10h9M14 7l3 3-3 3",
  nut: "M10 2.5L16.5 6.25v7.5L10 17.5L3.5 13.75v-7.5ZM10 6.5L13 8.25v3.5L10 13.5L7 11.75v-3.5Z",
  camera: "M3 6h3l1.5-2h5L14 6h3v10H3ZM10 8.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5ZM6 8.5h0",
  car: "M4 10l1.5-5h9L16 10M3 10h14v5H3ZM5 15v2M15 15v2M6 12.5h.5M13.5 12.5h.5",
  tablet: "M4 3h12v14H4ZM7 6h6M7 9.5h4M10 14.5h0",
  code: "M7 6l-4 4 4 4M13 6l4 4-4 4",
  briefcase: "M3 7h14v9H3ZM7 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 11h14",
  x: "M3.5 3.5h3.5l9.5 13H13ZM16 3.5l-5.2 5.7M9.2 10.9L4 16.5",
  globe: "M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM3 10h14M10 3c2.5 2.2 2.5 11.8 0 14M10 3c-2.5 2.2-2.5 11.8 0 14",
  bolt: "M11 2.5L5 11h5l-1 6.5L15 9h-5Z",
  play: "M6 4.5l10 5.5-10 5.5Z",
} as const;

export type IconName = keyof typeof paths;

function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 shrink-0"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export default Icon;
