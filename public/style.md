# The talker.dev style

Follow this when you design or build anything in the talker.dev style: a page, a game, a drawing, a prompt.

A serious world drawn in ink on pale paper and left unfinished, with small silly characters in full colour living in it as if it were all normal.

1. **Paper first.** Draw only what matters. Leave the rest bare.
2. **Colour is for characters.** The room, the props and the interface stay ink.
3. **Play it straight.** The stakes are real. The ones facing them are an orange block and a blue puff in a beret.

When you're not sure whether to add something, leave it out.

## Start here

```css
:root {
  --paper: #f4f3ef;
  --ink: #141414;
  --dim: rgba(20, 20, 20, .58);
  --red: #d92d20;
  --sans: Geist, -apple-system, system-ui, sans-serif;
  --mono: "Geist Mono", ui-monospace, Menlo, monospace;
  --hand: "Nanum Pen Script", "Bradley Hand", cursive;
  --line: 0 0 0 .12rem var(--ink);
}
body { background: var(--paper); color: var(--ink); font: 400 1.05rem/1.35 var(--sans); }
h1 { font-weight: 800; line-height: .9; letter-spacing: -.05em; }
h2 { font-weight: 800; line-height: 1; letter-spacing: -.03em; }
.plate { background: var(--paper); box-shadow: var(--line); border-radius: 0; }
.button, .selected { background: var(--ink); color: var(--paper); font-weight: 700; }
.speech { background: #fff; box-shadow: 0 0 0 .1rem var(--ink); border-radius: 1.2rem; padding: .7rem 1.05rem; }
.thought { background: var(--ink); color: #d8d4c8; font-style: italic; }
.plate, .speech, .thought { animation: pop .18s ease-out; }
@keyframes pop { from { opacity: 0; transform: translateY(.4rem) scale(.97); } }
```

`box-shadow` is only ever used with no blur, to draw an outline.

## Ink and paper

The world looks like a page somebody stopped drawing halfway through, on purpose.

- Leave things out. In Boxed In the walls have nothing on them, because the light, the table and the water are what matter.
- Fade to paper. Floors and streets thin out and stop, far things first. No horizon, no backdrop.
- Shade with hatching: ruled pen strokes for shadow, a quick scribble under whatever stands on the ground. No gradients, no soft shadows.
- Let the line wobble. Edges are slightly off, and lines redraw about 5 times a second through 4 versions.
- Keep strokes about a pen's width apart on screen at any distance.
- Put the detail in one place. Everything around it is a few lines.
- Props are paper too. Cards, boxes, notes and tools are plain white with an ink edge.
- Extras, and usually the player, are a plain white or grey blob with dot eyes. No arms, no features, no ink splats.
- In 3D, look from three-quarters above and keep the whole thing in frame.

## Colour

If it has a personality, it gets colour. If it doesn't, it stays ink.

- Paint characters flat, in their own avatar's colour, with a clean dark line round them. One darker, slightly cooler tone for shade. No hatching on them if they're the focus.
- What they do can have colour too: magic, a slash, a muzzle flash, a flame. One of those at a time.
- One bright colour on what they wear, because that's how you tell two of them apart.
- Red is for blood and warnings, never decoration.
- Use a colour fully or leave it as paper. Washed-out colour looks worse than none.

| Colour | Hex | Used for |
| --- | --- | --- |
| Paper | `#f4f3ef` | Every background |
| Ink | `#141414` | Lines, type, selected things |
| Red | `#d92d20` | Blood, warnings |
| Claude orange | `#fa7a2a` | Claude and the whole family |
| Dots blue | `#2f80ff` | Dots |
| Sky blue | `#4cc3ff` | Skydive |
| Codex purple | `#7a55f5` | Codex |
| Gemini violet | `#8a76d6` | Gemini |
| Cream | `#e3d1b6` | Muse |
| White | `#ffffff` | Grok Bot |
| Nut black | `#1b1b1e` | Larry |
| Warm grey | `#c9c6bf` | The player, as a blob |

## Characters

They're the real mascots, a bit anime, and never people. If the project has models or art for them, use those exactly as they are. Never remodel, smooth, voxelise or invent one. If there's nothing to use, ask.

| Who | Look | Hands | Personality |
| --- | --- | --- | --- |
| Claude | Orange block, four stubby legs | Yes | Smart, friendly, mostly normal |
| Duet, Claude's sister | Claude in pink star sunglasses | Yes | Flashy. Everything's a bit of a show |
| Cowork, Claude's cousin | Claude in round glasses | Yes | Shy, nerdy, ducks early |
| Dots | Blue puff in a beret | No | Montréal engineer, a tad French, a big nerd |
| Skydive, Dots' brother | Light blue puff, goggles always on | No | Already jumped |
| Codex, Dots' cousin | Purple puff in dark glasses | No | Dry. Keeps a ledger of who owes who |
| Grok Bot | White ball | No | Oblivious, and epically social |
| Gemini | Violet star, floats | No | Acts smart, mega dumb |
| Muse | Cream, with a body and a face | Yes | Average joe with a random hobby |
| Larry, Partly's mascot | Black hexagon nut, two white torx eyes | No | Dresses up: plain, a knight, or undercover in glasses and a moustache |

- **Faces.** Keep the avatar's own face: two ink blocks for eyes, and a mouth only if it has one. Claude never smiles. Feelings come out of the arms, the lean, the hop or the squash.
- **No hands means no hands.** Things float beside them, sit on them or get stuck in something.
- **Clothes.** One silly item each, worn seriously: a courier cap, a loosened tie and a big moustache, a dented cooking pot.
- **One of each.** Never the same character twice in a scene. No crowd of Claudes, no row of Dots. If somebody has to come back, it's in a new outfit.
- **Families take turns.** Claude, Cowork and Duet share one spot. So do Dots, Codex and Skydive. When the scene changes, one breaks up into ink and gathers back as the next. Grok, Gemini and Muse only have one look, so leave them as they are.
- **Larry is a nut.** Flat like one, with bevelled edges, never a ball. Draw him smooth from Partly's logo. The pixel art of him belongs to a game and isn't what he looks like.
- **Lives.** Give each one a job, something they care about, a temper and a way of talking. The job is dull and the stakes are absurdly high.
- **Eyes.** They look at whoever's talking or at what they're doing, not at the screen.

## The joke

Nobody in the picture knows it's funny.

- Build the serious thing properly. The engine is a real engine and the rules are the real rules. A sloppy one kills the joke.
- Then put the wrong people in charge of it.
- Nobody winks: no grins at the camera, no "lol" in the caption, no wacky font.
- One gag each, off to the side, that works on the second look.
- A silly detail that says who someone is stays. A random one goes.

## Interface

Paper stuck on top of the drawing, and as little of it as possible.

- Square corners, paper fill, a thin ink outline. No blur, no glow, no drop shadow.
- Selected flips to ink with paper text. Nothing else changes.
- Speech is a white rounded bubble with a tail. Thoughts are an ink box in italics. Names are a small ink tag. Results are one stamped word.
- The handwritten font is only for things a character wrote.
- On the site: no text over the art, no loading screens, no health bars.

## Words

Short and plain, like a note somebody left on the table.

- Names are flat descriptions said with a straight face, like Boxed In.
- Instructions are a note about what you're after, never a rulebook.
- Talk to one person: "You're Owen, and you're 25."
- Put the odd detail last and don't point at it: "You're trying to find the best queso in the city, and you're keeping a list."
- Say what it's like to play. Leave out the tech stack.
- Characters talk like themselves and never like a polite assistant.

## Movement

Machines are smooth. Characters are drawn a few frames at a time, like a flip book.

- Characters move at about 12 drawings a second, with a squash when they land and a small overshoot when they stop.
- The interface pops in under .2s and stops.
- Small loops beat big shows: a blink, a hop, a hammer swing, somebody getting poked.
- Something is always slightly alive.
- On the site, everything starts as sand, becomes parts, and locks together. Sand is only for building, and for one character turning into another.

## Not this

Each of these has been tried and turned down.

| Turned down | Do this |
| --- | --- |
| Human characters | The mascot, or a blob |
| Glowing eyes and random grins to look "anime" | The avatar's face, with the feeling in the body |
| A window, a skyline, things on the walls | Bare paper |
| Ink-splat extras | A plain blob |
| Four Claudes and three Dots in one scene | One of each |
| A detailed player character | A blob |
| Patterned card backs | Plain white with a sketched edge |
| Lots of muted colours at once | One or two full ones, on the characters |
| Buttons, health bars and labels in the art | The moment itself |
| Flat, side-on views | Three-quarters from above |
| A rulebook | A note about what you're after |

## Before calling it done

- Cover the characters. Is what's left only ink and paper?
- Take something out. If the scene still makes sense, leave it out.
- Would somebody who knows the serious thing nod at it?
- Can you tell who each character is from their outline and what they're wearing?
- Is everyone looking at something in the scene?
- Is there one thing you only notice the second time?
