# Visual review, round 1 (2026-12-05)

Every screen photographed on a computer (1440x900) and a phone (390x844): `REVIEW=<folder> pnpm e2e review`
(e2e/review.spec.ts, 27 screens each). This page lists what looked wrong and what to do about it.

## Fixed straight away (plain bugs, no taste involved)

| Where | What was wrong | Fix |
|---|---|---|
| Settings > Sound (main menu) | A stray style drew a separate box around each slider's label, track and number | One clean row per slider, like the in-game menu |
| Settings tabs | "What's new" fell onto a second row on its own (PC and phone), then got cut off | One row; the tab is now called **News** |
| Game menu, phone | "How to play" broke over three lines | The four buttons sit 2 x 2 |
| Banners, phone | Names cut to "Whi..." and "Ora..." | Smaller emblem and tighter lettering: full colour names |
| Your banner, phone | The chat button covered your card count and the turn line | The button sits under your banner; the turn line moved down |
| Profile > Showcase | Three identical "Earn achievements to show them here" boxes | One note until you have achievements to pick |
| New game, PC | The seven colour dots wrapped, leaving the black one alone on a second line | The colours stay on one line |

## Proposed restyle (needs the owner's taste: approve, change or drop each)

1. **(Done 2026-12-05, D197: plank frames)** **One style for every panel.** Menus, Settings, Multiplayer and Profile panels are plain cream cards with
   small text; the trade desk the owner liked has a wooden frame, a title plate and bigger, warmer buttons. Proposal:
   give every panel the trade-desk frame (wood border, title plate, the same button style), one at a time,
   starting with the main menu panels.
2. **(Done 2026-12-05, D197)** **New game screen.** Today a plain form on flat blue, no island behind it, small text. Proposal: a "table setup"
   card over the island backdrop: each seat as a small player card (colour, name, Human / Easy / Normal / Hard /
   Expert as chips), a little preview of the island type, and the rule options folded underneath.
3. **(Done 2026-12-05, D205)** **Main menu on big screens.** The buttons and panels are small next to the island (most text 11-13 px at
   1440x900). Proposal: bigger menu buttons and panels on large screens (or a larger default interface size there).
4. **(Done 2026-12-05, D205)** **Main menu on phones.** An opened panel slides over the menu buttons with their titles peeking out behind it
   (for example "How to play" behind Multiplayer). Proposal: on phones, open panels as a sheet that slides up over
   the whole menu, with its own Back button.
5. **(Done 2026-12-05, D204: name plate)** **Profile header.** Your name sits on top of the ship's mast in the calling-card art. Proposal: the name on a
   small plate, or the ship drawn further right in every calling card.
6. **(Done 2026-12-05, D211: redrawn after a black-faced breed)** **Emotes.** Redraw the sheep from real reference photos (already planned).
7. **(Done 2026-12-05, D204: seven themes with rarity)** **Profile themes.** Darker and coloured profile backgrounds, some with a soft glow (planned, RELEASE_PLAN 0b).

## Round 2 (2026-12-05, D206)

Lobby restyled like New game; win screen fine; guided game on phones: island moved clear of the tool rail.

## Still to photograph (before round 2)

The in-game side panels (log, cards) did not open in the script; to add next round, with online lobby screens,
the win screen and the guided first game.

## Round 3: the board itself (2026-12-05, D230)

Photographed a game in progress on a computer (1440x900) and a phone (390x844).

**Fixed straight away:** player pieces were too small to read from the normal view (a settlement was about a
tenth of a tile across, roads were thin lines). Settlements and cities are now drawn 1.85 times bigger and roads
almost twice as thick (`BUILDING_SCALE` in render/scene.ts, `roadMesh` in render/pieces.ts).

**Owner said "Proceed!" (2026-12-05): all of A-G built in this order, D231.** Status per item in the last column.

| # | Where | What looks weak | Proposal | Status |
|---|---|---|---|---|
| A | Phone board | The island fills only a third of the screen: it is round, the screen is tall, and the tool rail takes a strip on the left | Fold the phone tool rail into one button (or move it into the bottom bar) so the island grows about 15%; let pinch-zoom start a little closer | Done: Tools folds the rail, island about 20% bigger |
| B | Your cards | Two small cards at the bottom; the resource name runs under the count badge ("LUMBEF") | Bigger cards on computers, the count moved to a corner chip, the name on its own strip | Done: 88x122 cards, count inside bottom-left |
| C | Dice | Two plain white squares in the corner | Wooden or ivory dice in the game's colours, and the last roll's total beside them | Done: ivory dice with depth, total beside (computers) |
| D | Action buttons | Disabled buttons turn washed-out grey | Keep the wood colour and dim only the icon, so the bar never looks broken | Done |
| E | Terrain | Desert is a flat beige slab; Hills read as brown dirt | Desert: dunes, a cactus or bones; Hills: clay pits and a brick kiln (our own models, or one CC0 pack) | Done with our own models: dunes, cactus, bones; mounds, bigger kiln |
| F | White player | White pieces fade on grey Mountains | A warm off-white with a stronger outline | Done (also Yellow and Lime get the wider outline) |
| G | Building costs | Small text in the corner | Larger, or folded into a "?" next to the build buttons | Done: larger on computers |

## Round 4: style overhaul, first pass (2026-12-05, D232)

Every screen photographed on computer and phone before and after (`REVIEW=<folder> pnpm e2e review`).

| What looked off | Now |
|---|---|
| Eight different tab styles | One: a parchment tray, the open tab a raised gold chip (dark tray in quick chat, wooden folder tabs in the profile) |
| Browser-blue sliders and plain tick boxes | Brass-knob sliders in a carved groove; on/off switches |
| Plain browser dropdowns | Parchment dropdowns with our own arrow |
| Flat buttons | Chunky buttons with a dark lower edge that presses in |
| Locked achievements see-through grey on the sea | Darker parchment, faded icon |
| Phone end-of-game: five stacked buttons hid the results | Two-column grid, Back to menu full width; the tabs on one row |
| Section headings inside panels were plain bold text | Display font with a fading gold rule (Settings, Open tables, News, Privacy and Terms) |

| Boxes inside panels: a mix of see-through grey and brown tints | One card-on-parchment look; the ranked map with a gold edge (D233) |
| The finish screen's XP bar sat still | It climbs from where you were to where you are now, with a level-up pop (D233) |
| Profile tabs with nothing in them: one small card on the empty sea | A picture, a bold line and Play a game (D234) |
| Main menu buttons: text only | A picture in a brass medallion on each (D234) |

**Next passes (open):**
the main menu's title as part of the launch look; icons for the launch kit (RELEASE_PLAN 0c).
