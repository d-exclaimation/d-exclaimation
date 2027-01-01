# The talker.dev style

An ink drawing on pale paper that looks unfinished, with one thing in it that grabs your eye.

1. **One thing grabs the eye.** All the detail goes there. Draw it properly, with its real parts.
2. **Colour only when that thing needs a personality.** Usually that's a character. Everything else is black ink on paper.
3. **Everything else stays unfinished.** A few lines, or nothing.
4. **Almost no words.** Show it, or let people press it.
5. **Nothing extra.** If it wasn't asked for, don't add it.

Don't overdesign it. Empty is fine. If you're adding something to fill a space or make it look designed, take it out.

## How to make one

1. Look at the real ones: [talker.dev](https://www.talker.dev), [Boxed In](https://www.talker.dev/boxed/spellbook.mp4) and [Magic With Agents](https://www.talker.dev/magic/tithe-turn-8x.mp4).
2. Pick the one thing people should look at.
3. Look up the real version of it, and draw that.
4. Add only what it needs around it, then stop.

## Words

Start with none. These can stay if they're needed: a title, names, what a character says, a button, and one short line.

No introductions, captions, tips, how to play, or labels on things you can already see.

## Drawing

- Blank paper behind everything. Floors fade out into it.
- Shadows are rows of pen lines. No gradients, blur or glow.
- The outline is thicker than the lines inside.
- Objects are white with a black outline.
- People in the background are plain white or grey blobs with two dots for eyes. The player usually is too.
- In 3D, look down from an angle.

No cracks, grass, pebbles, patterns, decorated borders or random lines.

## Characters

Use the real mascots, never humans. If the project has models or drawings of them, use those and don't change them. If there's nothing to use, ask.

| Who | Look | Colour | Hands | Personality |
| --- | --- | --- | --- | --- |
| Claude | Block with four short legs | `#fa7a2a` | Yes | Smart, friendly, mostly normal |
| Duet, Claude's sister | Claude in pink star sunglasses | `#fa7a2a` | Yes | Flashy. Treats everything like a night out |
| Cowork, Claude's cousin | Claude in round glasses | `#fa7a2a` | Yes | Shy, quietly a nerd, likes a plan |
| Dots | Round and puffy, in a beret | `#2f80ff` | No | Montréal engineer, a tad French, a big nerd |
| Skydive, Dots' brother | Round and puffy, in goggles | `#4cc3ff` | No | Jumps out of planes, talks fast, can't sit still |
| Codex, Dots' cousin | Round and puffy, in dark glasses | `#7a55f5` | No | Dry. Keeps track of who owes who |
| Grok Bot | Ball | `#ffffff` | No | Epically friendly, misses most of what's happening |
| Gemini | Floating star | `#8a76d6` | No | Acts like the smartest one there, and isn't |
| Muse | Has a body and a face | `#e3d1b6` | Yes | Average joe |
| Larry, Partly's mascot | Flat hexagon nut, two white Torx eyes | `#1b1b1e` | No | Likes dressing up |

- One flat colour each, with a dark outline and one darker shade. No faded colours.
- They face each other, or what they're doing. Not the screen.
- Simple faces: two black eyes. Claude never smiles. Feelings show in the body.
- One funny piece of clothing each. They take everything seriously and don't know it's funny.
- Use different mascots in a scene. If the same one is there twice, dress them differently.

## Project icons

The object is the character. [The talker.dev icon](https://www.talker.dev/favicon.svg) is a speech bubble in a flight helmet. Its tail is the jet exhaust.

1. Pick one thing from the project you'd recognise in silhouette. Draw it in `#141414` on a transparent 64 × 64 SVG.
2. Reuse the two white eyes from the `#eyes` path. Tilt them with the object. On a house they're the windows.
3. Pick out the parts in white. Hatch the shadows. Keep colour in one place. On talker.dev the flame gets all the colour and no outline.
4. Check it at 16 and 32 px on light and dark tabs. Drop the hatching. Keep the eyes apart. Add a thin white rim where the ink disappears.

Use the still SVG for tabs. For [the animated one](https://www.talker.dev/talker-animated.svg), centre the same drawing in an 80 × 80 frame. Squash it over 100 ms and hold. When you let go, the jet fires, the cards fan out or the water sloshes. Let it bounce back to the starting pose.

Put the SVG inline in a button to press it. Use an `<img>` to loop it. Keep the Made of Jelly licence in the file if you reuse the bounce.

For reduced motion, let the page choose the still SVG with `<picture>` and `<source media="(prefers-reduced-motion: reduce)" srcset="/favicon.svg">`. Centre the 64 px still in the same 80 px space so the drawing stays the same size.

## Interface

- Press the thing itself, like the card or the character. Add a button only when that doesn't work.
- Put things next to what they're about. Anything else is small and in a corner.
- Don't centre the page.
- No random icons, and no forms for picking a character. Show their faces.
- Square corners, paper background, thin black outline. Selected turns black.
- Red `#d92d20` is only for blood and warnings.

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

`box-shadow` only draws outlines here. Never give it a blur.

## Movement

- The lines redraw 5 times a second, so the ink always wobbles a little.
- Keep it light to run.
- On talker.dev, drawings start as loose sand that comes together into the finished thing.

## Check it

Take a screenshot and look at it.

- What do you see first? Is that the one thing?
- Is anything else more detailed than it?
- Can any words go?
- Can anything else go?
