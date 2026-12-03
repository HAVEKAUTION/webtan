# Art direction: "Procedural tabletop diorama"

## The look in one sentence
A warm, softly lit island diorama seen from a slight tilt, like a lovingly painted wooden board on a table, built
entirely from **procedural low-poly geometry** in code. No downloaded models, no copied art.

Why procedural: zero asset pipeline, zero licensing worries, tiny download, infinite variety from the seed, and
every piece can be tuned with numbers by Claude Code. Low-poly with good lighting reads as "crafted", not "cheap".

## Reference feelings (for mood, not copying)
- Physical board game on a wooden table, under a warm lamp
- Low-poly diorama illustration style (soft gradients, chunky shapes, flat shading with gentle AO)
- Readability of a good strategy-game UI

## Camera
- Perspective camera, FOV ~30° (feels near-orthographic), tilted ~50° from vertical, board centred.
- Controls: limited orbit (±25° yaw), zoom between "whole board" and "close-up", double-click to reset.
  No full free-cam; the board always stays readable.
- Mobile/touch: pinch zoom, two-finger rotate (later).

## Lighting
- One warm directional "sun/lamp" with soft shadows (PCF soft shadow map, shadow camera tight to board).
- Hemisphere light: sky-blue top, warm-brown ground for fill.
- Optional (quality setting "High"): SSAO or baked-ish AO via vertex colours, slight bloom on highlights.
- Tone mapping Neutral (not ACES: ACES washed out the painted wheat and forest, D199), sRGB output.

## Tiles
Each land hex = a slightly beveled hex prism (height ~0.25 of radius), top face coloured by terrain, side faces
darker earth tone. Tiles sit on a sand-coloured island base that slopes into the ocean. Small random height jitter
(±2%) per tile for a hand-made feel.

Props are generated per hex from `hash(seed, hexId)` and drawn with `InstancedMesh`:

| Terrain | Top colour | Props |
|---|---|---|
| Forest | deep green | 6–9 cone/stacked-cone pines, varied height and tint, a few stumps |
| Pasture | bright spring green | gentle bumps, 2–4 sheep (white rounded box body + dark head), a fence segment |
| Fields | golden wheat | parallel ridged rows (stretched prisms) with slight colour noise, a tiny haystack |
| Hills | terracotta clay | terraced clay mounds, a small stack of bricks, a kiln |
| Mountains | slate grey | 2–3 jagged low-poly peaks with white snowcaps, scattered rocks |
| Desert | pale sand | dune ripples, 1–2 cacti, a bleached rock arch |

Props stay **away from the centre** (number token) and **away from corners** (where settlements go). Place them in a
ring between radius 0.35 and 0.8 of the hex, avoiding the 6 corner zones.

## Number tokens
Cream discs, slightly raised, with a dark numeral and pip dots beneath. 6 and 8 in red. Numeral size scales slightly
with pip count (a classic readability trick). Rendered as canvas-texture sprites facing the camera's tilt (not
billboarded, so they lie on the board but stay legible). Font: an OFL serif/slab with clear numerals.

## Ocean and ports
- Ocean: a large plane with a gentle animated vertex/normal wave shader, deep teal gradient, lighter near the island.
  Static fallback for "Low" quality.
- Ports: a small wooden pier extending from the coastal edge into the sea, with a flag/sign showing `3:1` or the
  resource icon + `2:1`. Two short planks lead to the two eligible vertices so access is obvious.

## Pieces (player colours: Red, Blue, Orange, White by default; colour-blind-safe alternatives in settings)
- **Road:** beveled plank along the edge, slightly shorter than the edge so vertices stay clear.
- **Settlement:** small house: cube + prism roof. A chimney distinguishes it at small sizes.
- **City:** larger hall + tower with a pointed roof. Clearly bigger than a settlement from any angle.
- **Robber:** dark hooded pawn/cone with a subtle rim light so it reads on every terrain.
- Pieces have a thin darker outline (inverted-hull) for readability at a distance.
- Drop-in animation: falls ~0.5 units with a small squash-bounce (150–250 ms).

## Highlights (beginner mode and placement mode)
- Legal vertices: soft pulsing ring in the active player's colour.
- Legal edges: glowing translucent strip.
- Robber targets: hex outline glow, and opponents' buildings on hovered hex get a small "steal" marker.
- Producing hexes on a roll: brief bright pulse + resource icon rising from the hex to the receiving pieces.

## Dice
Two ivory cubes with ink pips (the one in red) tossed onto the board from the camera's side, toward the middle of
the view (`render/dice3d.ts`, colours in `THEME.dice`). The *result is decided by the engine first*; the toss is a
real physics simulation (cannon-es), and the face that lands up is relabelled to the roll before it is drawn; they
rest a moment and fade. They grow with zoom-out like the
number tokens. Nothing waits for them. Still motion or the 2D board: the flat dice in the corner and the roll banner
instead. (Owner 2026-12-02: the flat spinning dice were bland.)

## Palette (starting values; tune in `theme.ts`)
| Token | Hex |
|---|---|
| forest | `#2F6B3A` |
| pasture | `#8CC152` |
| fields | `#E8C14A` |
| hills | `#C4683F` |
| mountains | `#8A8F98` |
| desert | `#E3D3A3` |
| ocean deep / shallow | `#1E5F74` / `#3E9AA8` |
| sand | `#E9D9A6` |
| table | `#5A3E2B` |
| token cream / red | `#F4EBD0` / `#C0392B` |
| players | 12 colours (D198), in `THEME.players`: Red, Blue, Orange, White, Purple, Pink, Black, Yellow, Green, Teal, Brown, Lime; a colour-blind set of 12 too |

## Themes
The renderer reads a `Theme` (colours, prop generators, materials). This lets us add fun styles later without
touching game code:
- `diorama` (default)
- `blueprint`: wireframe/edges-only on dark blue paper, chalk-white lines (a fun niche style)
- `paper`: flat 2D-ish cut-paper look, good for low-end devices
- `ascii`: a novelty mode via an ASCII post-process shader

## Performance budget
- 60 fps on an integrated-GPU laptop at 1080p on "High"; "Low" disables shadows/ocean shader/AO.
- Under ~150 draw calls (instancing everything repeated). Total JS bundle under ~1.5 MB gzipped.

## UI (HUD) style
Warm parchment cards, rounded corners, subtle drop shadows, wood-grain accents (CSS gradients, no images needed).
Every panel and dialog has the same plank frame (D197): an SVG nine-slice of 18px planks with grain, butt joints,
nails and brass hex bolts in the corners (`--plank-frame` in index.css); titles on a plank plate. A card inside a
framed card is a plain inset, never a second frame. Phones open menu panels as a full framed sheet with Back (D205).
Resource icons drawn as simple SVGs we make (log, brick, wool tuft, wheat sheaf, ore chunk). Clear type
(OFL fonts, e.g. a rounded sans for UI plus a slab for numbers).

## The robber
A hooded bandit, not a pawn (D198): plinth, cloak, belt with a brass buckle, a dagger, a sack, a red mask and two
glowing yellow eyes under the hood. Colours in `THEME.pieces.bandit`; the same figure in 3D (`robberMesh`) and in
2D (`BanditArt`, ui/icons.tsx).

## Emotes and collectables
- **Style:** thick ink outline, flat warm colours, never emoji. Families: the island's sheep (moods), the islanders
  (one person per kind of island, same face and build, told apart by hat, clothes and tool: Farmer, Shepherd,
  Lumberjack, Miner, Brickmaker, desert Nomad), and signs (GG, dice, trophy, the hooded figure).
- **Motion:** small CSS loops on parts tagged `e-*` (chop, sway, hop, float, tumble, blink); played when an emote
  pops over a banner and on hover; off under Calm motion and reduced motion.
- **Rarity colours** (one scale for emotes, calling cards, emblems, titles, themes; display only): Common blue
  `#8fb8dc`, Rare orange `#f0952a`, Epic purple `#a858d4`, Legendary a slow rainbow shimmer (teal, pink, gold).
- **Profile themes:** dark backgrounds with a soft glow (Harbour, Midnight sea, Deep forest, Ember, Royal court,
  Aurora with drifting light, Gilded); the profile name sits on a dark plank plate over the calling card (D204).

## Jimbob (memorial, permanent: D75)

The one place that describes him; change it here when the owner asks for a change.

- **Where:** his own fishing islet in every game and on the main menu, sitting at the end of a jetty.
- **Him:** short black buzz cut, three-day stubble, brown t-shirt, black shorts with three white side stripes
  (no logo).
- **On the jetty:** a plain cigarette pack (no brand), a six-pack of red cans with a white band (his West End;
  no lettering or logo), his bucket and a tackle box.
- **Fishing:** one continuous cast loop (nothing teleports); now and then he lands a real fish (body, darker back,
  forked tail, fins) and swings it into the bucket.
- **Nearby:** the fisher's hut on stilts with a moored boat.
- **The note:** a small card on a post by his jetty: "For Jimbob, gone fishing. Always with the boys." with a red
  heart. Kept small on purpose: readable only at the closest zoom. The same words are in Credits.
- **Click:** every fifth click on him shows a bubble saying "egg".
- **Code:** `apps/web/src/render/jimbob.ts`; check models close up with `apps/web/model-preview.html` (dev only).

