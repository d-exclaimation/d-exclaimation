//
//  card.ts
//  d-exclaimation
//
//  The chip-card each thing waits behind: a ceramic IC package with perimeter pins, sparse 45° traces on bare paper, a recessed octagonal die cavity, and a silkscreen nameplate
//

/** What a card is drawn in, however big it ends up (5:6 microchip proportion). */
export const WIDE = 350;
export const TALL = 420;

const INK = "#141414";
const PAPER = "#f4f3ef";
const TAU = Math.PI * 2;

/** Recessed central die cavity bounds. */
const DIE = { x: 56, y: 60, w: 238, h: 280, cut: 18 } as const;
const DIE_CX = DIE.x + DIE.w / 2;
const DIE_CY = DIE.y + DIE.h / 2;

type Pen = CanvasRenderingContext2D;

/** Ruled pen strokes over whatever's clipped. */
function hatch(g: Pen, x: number, y: number, w: number, h: number, gap: number) {
  g.beginPath();
  for (let i = -h; i < w + h; i += gap) {
    g.moveTo(x + i, y + h);
    g.lineTo(x + i + h, y);
  }
  g.stroke();
}

function within(g: Pen, shape: () => void, draw: () => void) {
  g.save();
  g.beginPath();
  shape();
  g.clip();
  draw();
  g.restore();
}

/** An 8-vertex rectangle with 45° chamfered corners (deeper at top-left for Pin-1). */
function chamferPath(g: Pen, x: number, y: number, w: number, h: number, c: number, tl = c) {
  g.beginPath();
  g.moveTo(x + tl, y);
  g.lineTo(x + w - c, y);
  g.lineTo(x + w, y + c);
  g.lineTo(x + w, y + h - c);
  g.lineTo(x + w - c, y + h);
  g.lineTo(x + c, y + h);
  g.lineTo(x, y + h - c);
  g.lineTo(x, y + tl);
  g.closePath();
}

/** A clean PCB via: paper center inside an ink ring. */
function via(g: Pen, x: number, y: number, r = 3) {
  g.fillStyle = PAPER;
  g.beginPath();
  g.arc(x, y, r + 1.2, 0, TAU);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
}

/** Crisp polyline trace with miter joins. */
function trace(g: Pen, points: [number, number][], width = 1.35) {
  g.strokeStyle = INK;
  g.lineWidth = width;
  g.lineJoin = "miter";
  g.lineCap = "square";
  g.beginPath();
  points.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
  g.stroke();
}

/** Bold, widely spaced IC contact pads along all four edges (6 per side, 4 top/bottom). */
const SIDE_PINS = [80, 132, 184, 236, 288, 340];
const EDGE_PINS = [88, 132, 218, 262];

function drawPins(g: Pen) {
  g.fillStyle = INK;
  for (const py of SIDE_PINS) {
    g.fillRect(2, py - 6.5, 15, 13);
    g.fillRect(WIDE - 17, py - 6.5, 15, 13);
  }
  for (const px of EDGE_PINS) {
    g.fillRect(px - 6, 2, 12, 15);
    g.fillRect(px - 6, TALL - 17, 12, 15);
  }
}

/** Single crisp chamfered ceramic package outline with Pin-1 bevel + dot and small top DIP notch. */
function drawPackage(g: Pen) {
  const [x, y, w, h] = [17, 17, WIDE - 34, TALL - 34];

  g.strokeStyle = INK;
  g.lineWidth = 1.8;
  chamferPath(g, x, y, w, h, 14, 28);
  g.stroke();

  // Small authentic semicircular DIP orientation notch at top center
  const notchR = 11;
  g.fillStyle = PAPER;
  g.beginPath();
  g.arc(WIDE / 2, y, notchR, 0, Math.PI);
  g.closePath();
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(WIDE / 2, y, notchR, 0, Math.PI);
  g.stroke();

  // Pin-1 index dot tucked inside the top-left chamfer
  g.fillStyle = INK;
  g.beginPath();
  g.arc(x + 20, y + 20, 4.4, 0, TAU);
  g.fill();
}

/** Sparse, symmetrical 45°/90° traces from the left side pins into the die cavity (mirrored on right). */
function drawSideTraces(g: Pen) {
  const edge = 17;
  const dieX = DIE.x;

  // Top pin (y=80) -> clean 45° jog into upper die side
  trace(g, [[edge, 80], [32, 80], [42, 90], [dieX, 90]]);
  via(g, 32, 80);

  // Pin 2 (y=132) -> straight feed with a single via
  trace(g, [[edge, 132], [dieX, 132]]);

  // Center pair (y=184, 236) -> symmetrical 45° chevron meeting toward center
  trace(g, [[edge, 184], [33, 184], [45, 196], [dieX, 196]]);
  trace(g, [[edge, 236], [33, 236], [45, 224], [dieX, 224]]);
  via(g, 33, 184);
  via(g, 33, 236);

  // Pin 5 (y=288) -> straight feed into lower die side
  trace(g, [[edge, 288], [dieX, 288]]);

  // Bottom pin (y=340) -> 45° drop straight into the bottom nameplate side
  trace(g, [[edge, 340], [32, 340], [44, 352], [44, 369], [56, 369]]);
  via(g, 32, 340);
}

/** Sparse top/bottom pin feeds and bare silkscreen Roman numeral under the notch. */
function drawTopAndBottom(g: Pen, numeral: string, name: string, mono: string) {
  // Top pins -> straight into the die cavity top wall
  for (const px of EDGE_PINS) {
    trace(g, [[px, 17], [px, DIE.y]]);
  }

  // Bare silkscreen numeral centered under the orientation notch
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 15px ${mono}`;
  g.fillText(numeral, WIDE / 2, 43);

  // Bottom pins -> straight into the nameplate bottom
  const [x, y, w, h, cut] = [56, 353, WIDE - 112, 32, 7];
  for (const px of EDGE_PINS) {
    trace(g, [[px, y + h], [px, TALL - 17]]);
  }

  // Plain solid ink chamfered nameplate
  g.fillStyle = INK;
  chamferPath(g, x, y, w, h, cut);
  g.fill();

  g.fillStyle = PAPER;
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 19;
  do g.font = `700 ${size}px ${mono}`;
  while (g.measureText(name).width > w - 28 && size-- > 8);
  g.fillText(name, WIDE / 2, y + h / 2 + 0.6);
}

/** Clean recessed octagonal silicon die cavity with simple top-left hatched bevel and bare paper inside. */
function drawDieCavity(g: Pen) {
  const { x, y, w, h, cut } = DIE;
  const d = 7;
  const [ix, iy, iw, ih, ic] = [x + d, y + d, w - d * 2, h - d * 2, cut - 3];

  g.fillStyle = PAPER;
  chamferPath(g, x, y, w, h, cut);
  g.fill();

  const outer: [number, number][] = [
    [x + cut, y],
    [x + w - cut, y],
    [x + w, y + cut],
    [x + w, y + h - cut],
    [x + w - cut, y + h],
    [x + cut, y + h],
    [x, y + h - cut],
    [x, y + cut],
  ];
  const inner: [number, number][] = [
    [ix + ic, iy],
    [ix + iw - ic, iy],
    [ix + iw, iy + ic],
    [ix + iw, iy + ih - ic],
    [ix + iw - ic, iy + ih],
    [ix + ic, iy + ih],
    [ix, iy + ih - ic],
    [ix, iy + ic],
  ];

  // Ruled hatching only on the top, top-left, and left recessed walls
  for (const idx of [0, 6, 7]) {
    const next = (idx + 1) % 8;
    const quad = [outer[idx], outer[next], inner[next], inner[idx]];
    within(
      g,
      () => {
        quad.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
        g.closePath();
      },
      () => {
        g.strokeStyle = INK;
        g.lineWidth = 0.75;
        hatch(g, x, y, w, h, 3.2);
      }
    );
  }

  g.strokeStyle = INK;
  g.lineWidth = 0.9;
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.moveTo(outer[i][0], outer[i][1]);
    g.lineTo(inner[i][0], inner[i][1]);
    g.stroke();
  }

  g.lineWidth = 1.8;
  chamferPath(g, x, y, w, h, cut);
  g.stroke();

  g.lineWidth = 1.1;
  chamferPath(g, ix, iy, iw, ih, ic);
  g.stroke();
}

export type Face = {
  numeral: string;
  name: string;
  /** The project illustration source image. */
  figure: CanvasImageSource;
  /** Non-transparent bounds [sx, sy, sw, sh] inside `figure` in pixels, so it centers cleanly in the die cavity without stretching. */
  crop?: [number, number, number, number];
  /** Native scale of `figure` relative to drawing units (defaults to 2.2). */
  density?: number;
  /** Unused on bare-paper die cavity; kept for caller compatibility. */
  sun?: boolean;
  /** The typeface everything's set in. */
  mono: string;
};

/** Draws the whole chip-card, at whatever scale the pen's already at. */
export function drawCard(g: Pen, { numeral, name, figure, crop, density = 2.2, mono }: Face) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, WIDE, TALL);

  // Outer slab edge
  g.strokeStyle = INK;
  g.lineWidth = 1.8;
  g.strokeRect(1.5, 1.5, WIDE - 3, TALL - 3);

  drawPins(g);
  drawPackage(g);

  drawSideTraces(g);
  g.save();
  g.translate(WIDE, 0);
  g.scale(-1, 1);
  drawSideTraces(g);
  g.restore();

  drawTopAndBottom(g, numeral, name, mono);
  drawDieCavity(g);

  // Fit the figure cleanly into the central die window with true 1:1 aspect ratio
  if (crop) {
    const [sx, sy, sw, sh] = crop;
    const natW = sw / density;
    const natH = sh / density;
    const maxW = DIE.w - 48; // 190
    const maxH = DIE.h - 48; // 232
    const scale = Math.min(1.02, maxW / natW, maxH / natH);
    const dw = natW * scale;
    const dh = natH * scale;
    g.drawImage(figure, sx, sy, sw, sh, DIE_CX - dw / 2, DIE_CY - dh / 2, dw, dh);
  } else {
    g.drawImage(figure, DIE.x + 14, DIE.y + 14, DIE.w - 28, DIE.h - 28);
  }
}
