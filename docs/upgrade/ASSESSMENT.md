# Webtan: whole-game assessment (2026-12-01)

The owner asked for a full assessment of the UI/HUD, the engine and rules, and everything a player touches,
measured against a professional standard. This is that assessment, written from playing the game, reading the
code and measuring it. It is the "upgrade docs" pass: the useful parts of the private upgrade prompt pack, done
as our own audit. That pack stays uncommitted (D98).

Scores run from 1 to 5, where 5 means as good as a released commercial game. Each item names the fix and where it
stands.

## 1. Product map: what a player can do today

| Area | What exists |
| --- | --- |
| Start | Main menu over a living island: Solo, Online, Settings, How to play, Profile. Works offline. |
| Solo | 2–6 seats (human, Easy/Normal/Hard bots, or pass-and-play with a curtain); duel preset; map kind, biome, island size; variants (friendly robber, random steal on a 7, discard limit 7 or 9, points to win). |
| Online | Tables with 6-letter codes, lobby with seat colours, time bank turn clock, stand-in bot for drops, an "I'm back" card, provably fair dice. LAN works; internet hosting is not live yet. |
| In game | 3D board with a 2D fallback, explain mode, beginner tips, trade panel with counter-offers, harbour rates on cards, log and stats panels, sound panel, keyboard play. |
| After | Game-over story, rematch, XP and levels, achievements, the last 5 games kept to watch again in the Theatre. |
| Profile | Name, colour, player card with title and play style, record, finishes, recent form, per-game averages. |

## 2. Engine and rules: 5/5

- Pure and deterministic: seeded RNG, no clock, inputs never mutated. Every action is validated by the engine;
  the UI only highlights.
- 285 unit and property tests, plus invariants checked after every action in fuzz (2,000 games a run, every map,
  biome, player count and variant, plus duels). Replays deep-equal live state.
- Every engine file is under the 300-line limit (largest: the two bot files, about 280 lines each).
- Knight vs 7 robber rule settled (D106): with a Knight you always choose; chance only ever applies to a 7.
- Watch: replays of logs older than engine 0.3.0 that used a random robber after a Knight will stop at that step.
  That is by design and noted in D106.

## 3. Online and security: 4/5

- Done: secret reconnect tokens, a hidden seed, message validation, per-address and per-table limits, a fix for the
  reconnect race, commit-reveal dice, idle stand-in. `pnpm cheat-smoke`: all 19 cheats refused.
- Missing for 5/5:
  - Not hosted on the internet yet. This is the biggest product gap, because friends cannot play without the
    owner's LAN or Tailscale.
  - No accounts or friends list yet.
  - `apps/server/src/room.ts` is 545 lines: split clock, idle and seat handling into their own modules.

## 4. UI and HUD: 4/5 (was 3 before this pass)

Fixed in this pass:
- Every panel now closes with a button or Esc (D107). Before, you had to click another menu item to escape.
- The in-game sound button opens real sliders (D107).
- Music volume works on iPhones (D107).
- Closer, finer zoom (wheel, pinch, + and − keys) (D109).

Still to do, in order of what a player notices:
1. **Phone HUD crowding.** On a 390px-wide phone, opponents' names truncate to "Wh…", and the log toasts under the
   banners overlap the Building costs tab. Fix: compact banners (initial plus colour) and toasts hidden under
   560px (the log panel still has them).
2. **Opponents' turns are hard to follow.** Builds appear, but dice, trades and steals by others need the event
   animation queue (roadmap M4).
3. **`ui/Game.tsx` is 1,238 lines.** Split it into the rail, panels, the dialog host and the turn controls.
   Nothing visible changes, but future fixes get safer.
4. **3D colours are not yet in the Theme object**, which CLAUDE.md requires (roadmap item). This matters before
   any extra board themes.

## 5. Phones: 3.5/5 (was 2)

- Fixed: menu panels, the profile button, the seat setup and beginner tips all fit an iPhone 13 (D108).
- Fixed: the sea, boats and animations froze on phones with Reduce Motion on, with no explanation. There is now a
  Motion setting, and Settings explains when the device is asking for calm (D110). Verified in emulation; the
  owner should confirm on the real phone.
- Still to do:
  - the phone HUD crowding above;
  - render-on-demand to save battery;
  - a graphics-quality setting.

## 6. Accessibility: 3.5/5

- Done:
  - a colour-blind palette;
  - a focus ring;
  - keyboard and screen-reader placement on the flat board;
  - labelled targets;
  - contrast fixes;
  - Motion setting.
- Missing: keyboard placement on the 3D board (it falls back to the flat board today), and screen-reader
  announcements of other players' turns (this also needs the event queue).

## 7. Performance (desktop, measured 2026-12-01)

| Measure | Value |
| --- | --- |
| Main menu ready | 116 ms |
| New game to first frame | 1.4 s |
| Frame rate (desktop) | 60 fps |
| JS heap in a game | 33 MB |
| Bundles (gzipped) | 138 KB app, 225 KB 3D |

These are good for a 3D web game. On phones the renderer already uses fewer pixels and a smaller shadow map.
Next: render-on-demand when nothing moves, so phones stay cool.

Update 2026-12-05 (D209, docs/audit/03-security-and-speed.md): bundles have grown (195 KB app, 254 KB 3D gzipped);
the server now sends them Brotli-compressed (about 0.45 MB on a first visit instead of 1.7 MB as before);
new game to first frame 0.63 s, heap 51 MB.

## 8. Testing: 4.5/5

- 285 unit and property tests, fuzz, 8 browser tests (including phone emulation and close/Esc behaviour), a LAN
  smoke test and a cheat smoke test.
- One rare browser-test flake that 21 repeat runs could not reproduce (see NEXT_SESSION).

## 9. Release checklist (before inviting friends over the internet)

- [x] Deploy: one HTTPS host serving the client and the WebSocket server, with a health check and logs per room (home server + Tailscale Funnel, D133)
- [ ] `pnpm check`, `pnpm e2e`, `pnpm fuzz`, `pnpm lan-smoke`, `pnpm cheat-smoke` green on the release commit
- [ ] Phone pass on a real iPhone and Android: menus, a full game, sound sliders, Motion setting
- [x] Phone HUD crowding fixed (section 4, item 1; menus D205, island clear of the rail D206)
- [ ] Rate limits checked against a real public address (proxies can make many players share one address)
- [x] Credits and licences file up to date (sounds, music, fonts): docs/ASSETS.md and About > Credits
- [ ] No third-party reference images or the private prompt pack in the repository
- [ ] Owner plays one online game end to end with a friend

## 10. Overall: 4/5

The rules, fairness and testing are already at a professional level. The gap to 5/5 is mostly about reach and
feel:
- the game is not hosted yet;
- phones need a less crowded HUD;
- opponents' turns need to read clearly (event animations).

The order is:
1. Phone HUD.
2. Hosting.
3. Opponent-turn animations.
4. Split Game.tsx.
5. Theme for the 3D colours.
