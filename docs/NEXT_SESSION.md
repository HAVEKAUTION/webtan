# Next session: start here (written 2026-11-30)

Read this first, then docs/ROADMAP.md ("Where we are" + "Next up"), docs/DECISIONS.md (D61–D75),
docs/STRATEGY.md and docs/DISCORD.md.

## Owner's latest requests (not done yet)

1. **Fisherman comes alive** (D75, memorial, permanent). His rod should really fish: the line twitches, now and
   then he casts (rod swings back, line arcs out, bobber lands with a ring), and rarely he catches a fish
   (rod bends, a fish lifts out of the water into his bucket). Keep it subtle and rare enough to be a nice
   surprise. Every 5th click still says "egg". (Done this session: double-clicking him no longer recentres the
   camera.)
2. **Proper main menu**, online-first, like the big web clients: Play online / Create a table / Join with a
   code / Play against bots, your name + colour remembered, settings in one place, the island slowly turning in
   the background. Local options fold into it. Must still work fully offline.
3. **Explain mode glow**: while it is on, everything clickable pulses: tiles, ports, roads, settlements,
   cities, number tokens, banners, buttons.
4. **Ships that sail**: sails fill and flap with the wind, the hull heels and leaves a wake, speed varies with
   the gusts. Split the sail from the merged hull mesh so it can animate.
5. **"Soul" pass after the main menu** (owner: "it feels like it is missing something... some form of soul").
   See below.

## The "soul" pass: what's missing and the plan

The game is correct, readable and good-looking, but it doesn't yet feel *alive* or *personal*. The gap is
mostly sound, life on the island, and moments. Suggested pieces, in order of impact:

- **Sound**: the biggest gap by far. Soft ambient sea and birds; wooden clacks for placing pieces; dice rattle
  and tumble; a coin/rustle for cards; warm chimes for points; a short fanfare for the win. Volume and mute in
  settings. Our own or CC0-licensed sounds only.
- **Music**: one or two calm acoustic loops (folk/guitar) that duck under game sounds.
- **The island lives**: sheep wander and graze, windmills turn with the wind, smoke from kilns and cities,
  birds over the sea, the fisherman fishing. A gentle day/evening light shift over a long game.
- **Moments**: rolling a 7 darkens the sky for a second; Longest Road / Largest Army get a banner sweep; the
  winner's pieces glow and fireworks over the island; the final screen tells the game's story (biggest trade,
  unluckiest number, who robbed whom most).
- **Personality**: bots with names and small quips (in the log/emotes), a friendly tone in all text, tiny
  surprises (the fisherman, a whale breaching rarely, a seagull stealing a fish).
- **Tactile UI**: cards slide from the tile to your hand when produced, buttons press like wood, sounds on hover.

## Then, as agreed

Watchable opponent turns (M4), O1 online tables + hosting, O2 Discord, M5 polish (game-over screen, help book,
colour-blind palette, settings memory, browser test). Money rule: never paywall play (D70).

## Housekeeping

- Never commit `TradeOfferPLUSOtherUIREFIMAGE.png` or `catan-tile-ref.jpg` (third-party images, reference only).
- The owner often has `pnpm dev` running already; use their server on :5173 rather than starting another.
- Testing a new local game overwrites the owner's save: back up `webtan.save.v1` in localStorage first and restore it.
