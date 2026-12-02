# Audit Phase 1: overview and baseline (2026-12-04)

Part of the owner's "pro upgrade" brief (closed-beta readiness). Phase 1 only: what the game is, what the docs say,
where code and docs disagree, and numbers to judge later changes by. Nothing here changes the game.

## 1. The game in one paragraph

**Webtan**: a 3-4 player island-settling and trading board game (own name, own art, rules in docs/RULES.md), played
in the browser and as a Discord Activity. Solo against bots, hot-seat, online tables with friends, ranked queue.
Core loop: roll, collect resources from your settlements, trade with players and the bank, build roads,
settlements and cities, buy development cards, first to 10 points wins. Around it: profiles with levels, shells
(soft currency), achievements, calling cards, titles and emblems; friends; replays; a guided first game; How to
play book. Team: one owner (plays, tests, decides taste) and Claude (all code). Target: closed beta via the owner's
Discord server, then public release. Budget: $0.

## 2. Architecture and data flow

| Part | Lines (no tests) | What it is |
|---|---|---|
| `packages/engine` | 4,489 | Pure rules engine: `applyAction(state, action)` returns new state + events or a typed error; seeded RNG; bots; map generator and biomes; replay. No dependencies. |
| `packages/protocol` | 1,132 | Shared between web and server: messages, progress/XP/achievement maths (so the server can count online games, D162), name cleaning. |
| `apps/server` | 4,548 | Node + `ws` + `node:sqlite`. Tables (rooms) run the engine authoritatively; accounts (Discord sign-in), friends, ranked queue and ratings, server-side dice, bug-report intake, saved tables, grants. |
| `apps/web` | 20,043 | Vite + React for menus/HUD, plain Three.js for the 3D board, Web Audio synthesis for sound effects and ambience, two-deck music player. |

Data flow, solo: UI → one store → `LocalSession` → engine → new state + events → renderer and animations; saved to
localStorage. Online: UI → WebSocket → server room → engine → each player's *view* (hidden cards stripped) → client.
The client never decides legality; the server holds the only real game state online.

Build and deploy: `pnpm check` (typecheck + lint + 441 unit/property tests), `pnpm e2e` (41 Playwright browser
tests incl. layout at 6 screen sizes), `pnpm fuzz` (bot games + invariants). `pnpm server` deploys a Docker image to
the owner's home server, reached through Tailscale Funnel at https://webtan.tail1d0aed.ts.net. Versioning: engine
version shown in Settings; git history; no release tags. **No CI**: checks run on Claude's machine before each push.

## 3. Baselines (to judge every later change)

Measured 2026-12-04 with `pnpm e2e perf` (e2e/perf/baseline.spec.ts), production build, headless Chrome.

| Measure | Desktop 1440x900 | Phone-sized, CPU slowed 4x |
|---|---|---|
| Main menu ready | 525 ms | 452 ms |
| Board ready (Continue a mid-game save) | 2.5 s | 2.75 s |
| Frame rate (5 s mid-game, idle board) | 60 fps, p95 17 ms, worst 17 ms | 60 fps, p95 17 ms, worst 17 ms |
| JS memory | 48 MB | 36 MB |
| First download (code, fonts, no music) | 0.6 MB | 0.6 MB |

| Build size | Raw | Compressed |
|---|---|---|
| 3D scene code | 934 KB | 255 KB |
| App code | 598 KB | 184 KB |
| Shared code | 147 KB | 44 KB |
| Styles | 85 KB | 19 KB |
| Music (2 tracks, loaded after the first tap) | 9.3 MB | - |
| Whole site | 12 MB | - |

Server (from the load test, D186): 300 tables of bots on one process, saves skipped when unchanged, 4 slow moves
of 5,284 (most likely the single-process test client).

**Caveats (honest):** headless Chrome draws with a software GPU path and an idle board, so 60 fps here does not
prove 60 fps on a cheap phone in a busy turn. A real-device check is in Phase 3 (owner's phone; Discord's iOS
client). Online bandwidth per move is not measured yet (Phase 3, performance).

## 4. Docs inventory

Current and trusted: RULES, DECISIONS (D1-D191), RELEASE_PLAN (priority order, section 0), NEXT_SESSION, BETA,
HOSTING_SECURITY, ASSETS, MUSIC, ROADMAP (mostly), README.

| Doc | State | Fix |
|---|---|---|
| ARCHITECTURE.md (2026-12-01) | **Outdated**: no mention of the server's accounts, friends, ranked, sqlite, progress, protocol package, music deck. | Rewrite in Phase 3 (code health). |
| ROADMAP.md | 49 open boxes; the header still says "Current milestone: O2 Discord is LIVE ... owner feedback round". Several open items are duplicated in 2-3 places (map editor, expansions, Cloudflare). | Collapse into RELEASE_PLAN's priority order; one place per item. |
| UX.md, VISION.md, ART_DIRECTION.md (2026-12-01/02) | Predate fonts (D187), CC0 (D188), interface size (D190). | Update with the visual review. |
| docs/upgrade/ASSESSMENT.md (2026-12-01) | An earlier assessment; superseded by this audit. | Fold into docs/audit, keep as history. |
| KICKOFF_PROMPT.md | History (the first brief). | Keep, marked as history. |
| Missing | Known-issues list (will live on Discord). Done 2026-12-04: tester guide (docs/TESTER_GUIDE.md), patch notes (Settings > What's new). | Phase 4 roadmap (beta P1). |

## 5. Where code and docs disagree (flagged, not silently fixed)

1. **CLAUDE.md: "The renderer reads everything visual from a Theme object. No magic colours."** The 3D renderer
   (`apps/web/src/render/`) has 198 colour literals; ROADMAP line 102 already admits "Theme object for the 3D
   colours (currently in render/ modules)". Matters now: the visual review will recolour things. Fix during the art
   pass (one Theme, then restyle).
2. **CLAUDE.md: "Engine files should stay under ~300 lines."** (Fixed 2026-12-04: split into heuristic.ts + plan.ts.) Was one over: `packages/engine/src/bots/heuristic.ts`
   (373). Small split, safe.
3. **CLAUDE.md: "Prefer small, well-named modules."** Web files are large: `ui/Game.tsx` 1,368 lines,
   `render/scene.ts` 1,031, `ui/icons.tsx` 892, `ProfileScreen.tsx` 811, `Menus.tsx` 787. Not a bug; a refactor,
   so it needs the owner's OK (rule 2 of the brief) and is best done screen by screen during the restyle.
4. **CLAUDE.md commands list:** all exist and run. `pnpm e2e perf` is new (this audit).
5. **ROADMAP vs reality:** stale boxes were ticked 2026-12-04; the header milestone line is out of date (see 4).

## 6. What we skipped or left half-done (the owner asked)

From ROADMAP, RELEASE_PLAN and NEXT_SESSION, things started or promised and not finished:

- **Multiplayer navigation** (owner 2026-12-04: "semi jank ... trying to find what you need"): the Multiplayer panel
  is one flat list of up to 7 buttons (channel game, create table, open tables, join by code, ranked, leaderboard),
  while friends and invites live in the Profile. No grouping into Play with friends / Find a game / Ranked. A
  redesign proposal goes in the roadmap (needs the owner's OK: it changes how the game feels to navigate).
- **One style**: fonts done; every panel in the trade-desk style still to do.
- **Animation queue** driven by events, skippable, speed setting (M4, open since the 3D board).
- **Graphics quality setting / render on demand** (M4, partly: phones get fewer pixels).
- **Loudness pass** for sound and music (by ear).
- **Player cards on the loading screen** for online matches; profile comments.
- **"Soul" pass**: living island, off-turn fun (poke sheep, harbour bell), quick-chat on passing ships.
- **Trade panel 2.0** remaining bits (see ROADMAP line 148).
- **Phone layout pass** from the owner's screenshots; **check PIP, phones and a friend joining** in Discord.
- **Owner-side**: Discord server and testers, bug webhook, owner friend code, read and edit Terms, uptime alert,
  network separation on the home server, fresh-start account wipe.
- **Release-side**: name and look check, Discord listing and verification, Cloudflare (or keep home), load test on
  the final host.
- **Later, by choice**: Duo Mode, map editor and generator, expansions, seasons, unique-title collection (owner
  2026-12-04: wait for the campaign), opt-in log collection for human-like bots.

## 7. Questions only the owner can answer (asked in chat, not blocking Phase 2)

1. Platforms for beta: browser + Discord Activity only, or also "add to home screen" on phones? (Affects store
   policies in Phase 2; no app stores planned.)
2. Beta date you have in mind, even rough (weeks? a month?).
3. OK to redesign the Multiplayer screen (grouped: Friends / Find a game / Ranked, with friends' invites right
   there)? I'll show a sketch before building.
