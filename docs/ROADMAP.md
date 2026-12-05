# Roadmap

Each milestone ends with something the owner can run and try. Tick boxes as items land.
**Current stage (2026-12-04): closed-beta preparation. Order: docs/RELEASE_PLAN.md section 0; handover: docs/NEXT_SESSION.md.**

### Where we are and what comes next (reassessed 2026-11-30; update 2026-12-01 below)

**Update 2026-12-01:** online tables with join codes, security pass and provable fairness are done (O1 except
hosting). M5 items done: rule book, colour-blind palette, sound, turn clock (one per turn, D124), game-over screen and
rematch. Also done: 5–6 players, duel preset, island size, Hard bots, XP/achievements, keyboard play. Next: one
HTTPS deployment, then Discord. The plan below is kept for history.
Later 2026-12-01 (owner playtest): close buttons and Esc everywhere, in-game sound sliders, phone layout, finer zoom,
Motion setting, richer profile, Knight always your choice (D106–D111). Tips switch, Game menu, blocked corners, no overlaps, profile screen and Voyage track (D112–D115).


Done: the full rules engine (M0–M2), the playable 2D game and LAN multiplayer (M3), and most of the 3D board (M4),
plus a large part of M5's polish (HUD, icons, explain mode, colour choice). The owner's priorities are playing with
friends (LAN works; internet and Discord don't yet), the look and feel, and helping new players.

Recommended order:
1. **Finish M4**: opponents' turns animate visibly (dice, trades, steals, builds); an event-driven animation queue
   with a speed setting; a graphics-quality setting (and render-on-demand to save phone batteries).
2. **O1 — Online rooms + hosting** (below): many rooms with invite codes, one HTTPS deployment, reconnect by
   identity. This is the gate for both "friends over the internet" and Discord.
3. **O2 — Discord Activity** (docs/DISCORD.md): SDK, Discord sign-in, one room per Activity instance, PIP/mobile.
4. **M5 polish** in parallel where it's small: game-over screen + rematch, help book, colour-blind palette,
   sound, turn clock for online games.
5. **Later**: accounts/friends list, ranked with AFK penalties, custom map sizes, Duo Mode, map editor.
6. **After Discord**: native iOS/Android wrapper (docs/STRATEGY.md §3); donations page; cosmetics only, never
   paywalled play (D70).

---

## M0 — Scaffold
- [x] pnpm workspace: `packages/engine`, `apps/web`, `tools/`
- [x] TypeScript strict, ESLint, Prettier, Vitest, fast-check
- [x] Scripts: `dev`, `test`, `fuzz`, `replay`, `typecheck`, `lint`, `check`
- [x] Web app shows a placeholder page and the engine version string (proves the packages are wired)
- [x] `docs/SETUP.md` for the owner: install Node LTS + pnpm, clone/open, run commands (Windows/macOS/Linux)

**Done when:** `pnpm check` passes and `pnpm dev` opens a page.

## M1 — Board and setup (engine)
- [x] Hex geometry + topology builder (BOARD_GEOMETRY.md) + tests (54/72/30 counts, symmetry)
- [x] Map format, validation, `classic`, `randomConstrained`, `classicSpiral` generators
- [x] Seeded RNG with serialisable state
- [x] GameState, Action, events, Result/RuleError types
- [x] Setup phase (§3) including starting resources
- [x] Rolling + production + bank shortage (§4–5)
- [x] Building roads/settlements/cities (§2, §8), piece limits
- [x] Bank trade + port trade (§7.1–7.2, §7.4)
- [x] `viewFor` redaction, `legalActions`
- [x] `replay(log)`

**Done when:** unit tests cover every RULES section listed above.

## M2 — Full rules + bots + fuzzing (engine)
- [x] Robber: discard, move, steal (§6)
- [x] Dev cards: buy, timing, all five types (§9)
- [x] Longest Road + Largest Army incl. break/tie cases (§10)
- [x] Player trading offer/accept/confirm (§7.3)
- [x] Scoring + win (§11)
- [x] `randomBot`, `heuristicBot`
- [x] `pnpm fuzz`: N bot games, all invariants (TESTING.md) checked after every action; failing games saved to
      `bug-reports/fuzz-*.json` automatically
- [x] 10,000 fuzz games pass (2026-11-30: 10,000/10,000 with a winner, ~59 games/s; plus 3,000 on a second seed)

**Done when:** fuzz is clean at 10k games and bot games finish (no stalls) 100% of the time.

## M3 — Playable 2D (first time the owner plays!)
- [x] Store + dispatch + localStorage autosave/continue
- [x] 2D SVG board (debug view) with all pieces, numbers, ports, robber
- [x] Minimal HUD: players, hand, roll/end, build bar, robber/steal/discard flows, dev cards, bank/port trade,
      player trade (hot-seat), event log
- [x] New-game screen (seats human/bot, map type, seed)
- [x] Bots take turns with a short readable delay (setting)
- [x] Game seed drawn from the OS secure random source (`crypto.getRandomValues`) when not typed in (owner 2026-11-30)
- [x] Variant: robber steals from a **random** eligible player instead of the thief choosing (config switch); log says "Red robbed Blue" / "Red robbed randomly: Blue" (owner 2026-11-30)
- [x] Activity feed: short toasts for what others just did (rolled 8, traded 4 Wool to the bank, built a road, robbed Blue), plus the full event log (owner 2026-11-30)
- [x] Building-costs card, always on the table (click to tuck away), not a button (owner 2026-11-30, D45)
- [x] Dice stats panel: this game's roll histogram next to the expected odds (owner 2026-11-30)
- [x] Copy/download debug log; crash overlay
- [x] Import log → replay viewer (step forward/back): the "theatre" to watch a finished game back, with its log (owner 2026-11-30, D54)
- [x] Playwright smoke test: start game with 4 bots, it finishes (`pnpm e2e`, uses the installed Chrome)
- [x] **Pulled forward (owner, D39):** local-network play: `pnpm host` serves the game; seats, host controls, server-side bots, reconnect, per-player hidden hands, logs saved in `logs/`; `pnpm lan-smoke` plays a full 2-client game over the network

**Owner test:** play a full game vs 3 bots and a hot-seat game; report anything odd with the debug log.

## M4 — 3D diorama board
- [x] Richer tile art for hills, fields, mountains, desert; animated water (owner 2026-11-30, D56)
- [x] Three.js scene, camera, lighting (D59, D60); Theme object for the 3D colours still to do
- [x] Raised tiles + procedural props per terrain, number tokens, wave-shader ocean with foam on the walls, ports (D59)
- [x] Pieces with drop-in animation; hopping robber; producing tiles glow (D59)
- [x] Picking (vertex/edge/hex/victim), hover cursor, pulsing legal highlights, ghost + confirm (D58)
- [x] Pan/zoom/tilt/turn camera, already working on the 2D board (CSS 3D, D47); carry the same controls into Three.js
- [x] Visible opponent turns: their dice tumble, bank trades and builds animate on the board, so waiting is watchable (owner 2026-11-30)
- [x] ~~Animation queue, skippable, speed setting~~ dropped (owner 2026-12-04: no longer wanted)
- [ ] Graphics quality setting; render-on-demand (phones already get fewer pixels and smaller shadows; Motion setting Follow device / Full / Still done, D110; fewer frames while idle on phones and under Still, D210)
- [x] Round 2 from owner feedback: lower relief, waves washing over beach and piers, tight tile joins, bigger pieces, ships and islets, fewer on-screen buttons (D63)
- [x] Brick and Ore art redone in 2D and 3D (D64)
- [x] Painted edge-to-edge tile landscapes on both boards (D71)
- [ ] Theme object for the 3D colours (currently in render/ modules)
- [x] Round 3: raised, zoom-scaled number tokens; signs readable; scenery kept off roads; bigger ships and story islets (D68, D69)
- [x] 2D view remains available via `D` or the 2D/3D button

**Owner test:** does it look and feel good? Collect feedback on colours, camera, readability.

## M5 — Polish + beginner mode
- [x] Beginner mode (UX.md list): tips bubble, why-not messages, explain mode, highlights (production heat overlay still to do)
- [x] "Why can't I?": explain mode, click anything to learn what it is and why it is or isn't available (D65)
- [x] HUD visual pass (parchment/wood style), own SVG icon set, no emoji (D45, D46)
- [x] Player banners across the top: VP plus one stat at a time, cycled with a click (owner 2026-11-30)
- [x] Hide what you shouldn't see: bots' hands and private events hidden in local games (D48)
- [x] Hidden-hands pass-device curtain
- [x] Game-over screen with stats, rematch
- [x] Pick your own player colour (D61)
- [x] Rob a player from a window with public stats, or leave it to chance (D67)
- [x] Hand cards spotlight on hover (D69)
- [x] Counter-offers in player trades (D72)
- [x] Fix: banner +/- chips flashing (D74)
- [x] Jimbob, the memorial fisherman, in every game (D75; the full description lives in ART_DIRECTION.md, "Jimbob")
- [x] Turn timer with ring, safe timeout step, host setting (D73)
- [x] Action area and hand redesign: round tokens, Trade menu, free-floating fanned cards (D62)
- [x] Colour-blind palette, keyboard shortcuts, settings persistence
- [x] Help book: rules in our own words, costs, odds, glossary (owner 2026-11-30)
- [x] Visual direction: warm and traditional (tabletop), never harsh/brutalist (owner 2026-11-30); plank frames, one style (D197-D206)

## M6 — Stretch (local)
- [x] Biome presets: Temperate isle, Sunbaked badlands, Deep jungle, Iron highlands, Golden plains (D44)
- [ ] Scenario presets built on biomes (goals such as "first to 3 cities"), possibly a ranked rotation
- [ ] Duo Mode A: two people share one seat (docs/DUO_MODE.md)
- [ ] Duo Mode B: allied 2v2 seats with team score and partner perks, behind a switch (needs owner answers in DUO_MODE.md)
- [ ] Map editor (paint terrains/numbers/ports, export JSON)
- [ ] Map/seed generator (`pnpm maps` + in-app custom-game screen): choose tile counts per terrain, board size/shape, number rules, port count; batch-generate boards (owner 2026-11-30). The engine already accepts any custom map JSON.
- [ ] Extra visual themes for boards and pieces (earned by playing; no donations or paid tiers, D274)
- [x] Sound effects
- [x] Balanced dice + friendly robber variants
- [x] Bot skill setting separate from speed: Easy / Normal (D51)
- [x] Four bot levels (gentler Easy, Expert on top) and each bot its own level, solo and online (D195)
- [x] Hard bot

## Research backlog (from docs/research/online-clients-best-practices.md, 2026-11-30)
Ordered by the report's priorities. Done items are ticked.
- [x] Stand-in bot when a player drops out (45 s grace, reclaim on return) (D57)
- [x] Replay theatre with scrubber (D54); live per-player dice stats (D53); dice chart at game end (D57)
- [x] Trade blocking per player / all (D52); Accept disabled for offers you can't pay (D57)
- [x] Turn clock: one budget per turn, never refilled (D124; replaced D101's time bank); short timers for discards and robbing; after 3 missed turns in a row a bot stands in online until "I'm back" (D102). Off by default (timer setting "none")
- [x] Every resource transfer visible: bank/harbour trades and steals animate cards between banner and bank (D141)
- [ ] Trade panel 2.0: counter-offers (done), harbour rates printed on your cards (done, D105); "N for anything" offers (done, D142); still to do: others joining a counter (one offer at a time already caps open offers)
- [x] Dice modes for the host: Random (default) / Balanced (36-card deck, reshuffle at 12, fewer repeats) — engine variant with tests
- [x] Provable fairness: every client adds a seed; server reveals its seed after the game; the win screen re-checks it
- [x] Lobby info settings: optional card tracker, bank cards left shown or hidden (D140)
- [x] Bots: answer trades instantly, never feed the leader (D134); Hard level improvements are in the Later list
- [x] 1v1 preset (15 VP, 9-card discard limit, friendly robber) as a starting point for Duo Mode tuning: RULES §1.9, "2 (duel)" in local and online setup (D103)

## O1 — Online rooms + hosting (next after M4)
- [x] Server hosts many rooms keyed by id (invite code now, Discord instance id later); empty rooms expire
- [x] Invite link/code flow in the menu ("Create table" / "Join with code"); host settings as in the LAN lobby
- [x] Deploy: one HTTPS host serving client + WebSocket; health check; logs per room (home server, D135) (ready: Dockerfile, /healthz, internet mode, D116; waiting on the owner picking a host, docs/DEPLOY.md)
- [x] Reconnect by player identity (not just browser id); stand-in bot already covers drops (D57); signed-in players are their account at the table (D132)
- [x] Guard every localStorage use (iframes may block it)
- [x] Turn clock for online rooms (research backlog item) and server action rate limits (D87 flood guard, D98 per-address limits, D101-D102, D124 turn clock and idle stand-in)

**Owner test:** play a game with a friend on another network using an invite link.

## O2 — Discord Activity (docs/DISCORD.md)
- [x] Discord mode switches on only inside Discord; normal web version unchanged (D133)
- [x] Discord sign-in (authorize → server token swap → authenticate); identity = Discord user (D133)
- [x] One room per Activity instance; lobby fills itself (everyone auto-sits) (D133)
- [x] Picture-in-picture view, safe areas, phone orientation, 2D fallback / hardware-acceleration prompt (D133; PIP and phone still to check in a real client)
- [x] Always-on hosting on the owner's home server, `pnpm server` to set up/update (D135)
- [x] Tested live by the owner: launch from a voice channel, Discord sign-in, shared table, play (D136)
- [x] Discord opens the normal main menu; "Play with this channel" first under Online (D137)
- [x] Profile and progress inside Discord (Bearer session header) (D137)
- [x] Check PIP, phones and a friend joining (App Testers) in a real client (owner 2026-12-05: works in Discord and the browser, on phone too)
- [x] Owner: create the Discord application, URL mappings, client secret in the server environment (D135/D136)

**Owner test:** launch Webtan from a voice channel with a friend on the team and play.

## Owner playtest notes, 2026-12-01 (round 3, not started; work in this order)

**A. Rules and engine (do first, each with a regression test):**
- [x] **Turn clock bug (vital):** after the clock runs out the next screen says "x is about to roll / bank" and the player seems to get extra time; in one game a player got 3 attempts at their roll past the clock. Audit the whole clock + time-bank + auto-roll path (client and server), make expiry final and server-decided, add tests (D124: no bank, one budget per turn)
- [x] **Rolling a 7:** a bot reached 24+ cards and was never made to discard. Check RULES discard (more than 7 cards → discard half, rounded down) across local, online and bots; add a fuzz invariant (rule was right, regression test added; D125)
- [x] Bot hand sizes: bots hoard cards; make them spend/trade more sensibly (D125)

**B. Turn feel and clarity:**
- [x] Bots too fast, even on Normal: human-like pacing per action; a clear "your turn" alert (sound + banner)
- [x] Dice animation a little slower
- [x] Dice-roll chart is hard to read: redesign so it's clear what happened
- [x] Resource cards fly from the producing tile to the player's banner
- [x] Bank trades and player trades need a confirm step (offer → confirm), like the big digital versions
- [x] Trade sound when a trade happens (already played on trades; added a knock-and-bell for offers to you)
- [x] Status text uses the card's name: "x is playing Road Building", not "x is placing free roads"
- [x] Never reset the camera after placing a building/road (keeps the player's view)
- [x] The appear/disappear flashing is back: only flash on a new building or road, never on cards or trades
- [x] Move the dev card button: two players clicked it by accident
- [x] VP number and star misaligned: raise the number slightly

**C. Screens:**
- [x] Victory screen (ui/Victory.tsx): proper layout, the winner's profile banner with calling card, game progress, and a clear way out (back to menu / rematch / replay)
- [x] Voyage track: game-like (arrows each side, glowing progress line under it), less web-page
- [x] Featured stats: show the choosable stats so players know what they can pick
- [x] Statistics page: calmer, plain words, easier to read
- [x] How to Play: pages feel empty; better layout with pictures
- [x] Achievements per isle/biome for a completionist goal (D131)
- [x] XP too easy (D127): reduce XP for games with bots; settle the XP system before friends use it

**D. World and models:**
- [x] Redo all 3D models that don't read well (the little water shacks first; D128)
- [x] Water: higher-detail water and waves breaking on the shore (D130)
- [x] Ships: stop endless circling; idea: on a port trade a ship sails in and picks up/delivers the goods (D129)

**E. Accounts and branding:**
- [x] Passkeys from another device fail on plain http: works once behind https (`pnpm share`); say so in the UI
- [x] Sign in with Discord, with presence (D133)
- [x] Browser icon: a "W" in the style of IconReference.png (owner likes the current colour)

Owner liked: replays, the matches tab, unlocks.

## Owner wishlist, 2026-12-01 (sorted into milestones; see docs/NEXT_SESSION.md)

**Now (polish round):**
- [x] Main menu: Solo / Online / Settings + profile icon; calm animated island background (random isles, ships, Jimbob fishing)
- [x] Loading screen: "Webtan." wordmark with a letter or the full stop built from hexagons
- [x] Music (owner's "Seaside Hymn" for the isles) + generated ambience (waves, wind gusts, distant seagull) + effects (building, dice, cards)
- [x] Build feedback: clicking a spot you can't build on says why ("too close to another settlement", "needs one of your roads"...)

**Profiles and progression (needs accounts, after O1):**
- [x] Profile with customisation (name, colour, avatar/banner, cosmetic island extras); stats; last 3-5 games playable in the Theatre (done on this device, D111/D114/D115: full-screen profile with tabs, showcase with calling card, emblem, title, featured achievements and stats, the free Voyage rewards track, statistics, matches; visible to others online as a player card (D144) with its theme (D204); profile comments with moderation moved to after release, see docs/RELEASE_PLAN.md)
- [ ] Player cards shown while loading into an online match (name, level, stats)
- [x] Achievements (inspiration: Game Center / board-game apps): first win, Longest Road, Largest Army, win without trading, 3 cities, win on every biome, robbed 10 times, comeback win...
- [x] XP + a cosmetic-only currency from wins and achievements: 1st most XP + currency, 2nd some, 3rd only rating change + a little XP. Never buys gameplay (D70)
- [x] Encyclopedia: the full rules in our own words with pictures of how roads, settlements and cities may be placed

**Game variants (engine work, each behind a setting, tested like the base rules):**
- [x] Owner's house robber: whoever places the robber also collects that tile's resource on its rolls until someone moves it
- [ ] Split tiles: one tile, three resources, by which corner you build on (2 corners each)
- [x] 5-6 players (bigger island): RULES §1.8, local and online; the special building phase between turns (RULES §4.4) added in D267
- [ ] Expansion-style modes in our own words and art: sea exploration and ships, city improvements and knights, barbarians/traders, pirates/explorers, all mixable into a hybrid
- [ ] Less luck, more control options (balanced dice is already planned); smarter negotiation tools

**Considered, not doing (keeps the code clean):** a smoke-based "handshake" between clients to stop cheating. The server already
decides everything (clients can't cheat the rules); a cosmetic version (Jimbob's smoke thickening as the game goes on, the same on every
screen because it comes from the game state) is fine and may be added in the soul pass.

**Last of all:** run docs/upgrade/PRO_UPGRADE_PROMPTS.md (owner's file, not part of the project) once everything above is done, possibly several passes.

## Next up (owner 2026-11-30, not started)
- [x] Proper main menu (online-first like the big web clients: Play online / Create table / Join code / Play vs bots, profile name + colour, settings), local options folded into it
- [x] Explain mode: while on, everything clickable (tiles, ports, roads, settlements, cities, buttons) glows/pulses
- [x] Ships: sails that fill and flap with the wind, heel and wake, so they move like sailing boats
- [x] Ships rebuilt in full detail and sailing bow first in arcs; Jimbob's buzz cut; invites pop up on the main screen (D196)
- [x] Visual review: plank frames on every panel, New game as a table setup over the island (D197)
- [x] Twelve player colours; the robber as a hooded bandit (D198)
- [x] Sound: Web Audio-generated effects + CC0 packs; music playlists per biome (owner may bring AI-made tracks), see docs/NEXT_SESSION.md
- [ ] (later, owner 2026-12-04: "can definitely wait") "Soul" pass after the main menu: sound + music, living island, big moments, personality (docs/NEXT_SESSION.md)

## Parked ideas (owner 2026-11-30, see docs/STRATEGY.md §6)
- [ ] (later) Off-turn fun: poke sheep, harbour bell, emotes thrown at banners; never slows a turn
- [ ] Profile cosmetics: what sails around your island, piece and tile model sets
- [ ] Quick-chat lines shown on passing ships

## Later — Online
- [x] **Custom matches** (owner-approved plan 2026-12-05, docs/audit/04-custom-matches.md): board codes (done D212), fairness meter (D213), rule badges (D214), map shelf (D215), map workshop (D216), rule sets (D217), featured ranked map (D218), weekly cup (D219), rule extras (D220, D221), players' maps (D222)
- [ ] **Custom maps**: pick island size with a slider, merged with the biome/world generator (owner 2026-11-30). Done so far: Island setting (automatic, standard 19, large 30) with every biome and map kind, local and online (D104); a free-size slider needs more shapes
- [x] **Ranked AFK penalties**: leaving or idling in ranked games places you last (rating drop) and escalating ranked cooldowns, 15 min doubling, max a day (D148)
- [x] Anti-stall and anti-dupe hardening before public play: turn clock, server-side action rate limits; resources are already checked by engine invariants and fuzzing (owner 2026-11-30); `pnpm cheat-smoke` tries 19 cheats
- [x] `apps/server`: multiple rooms, invite codes (done, D86), internet hosting (done, D135; the LAN single-room server exists since M3, D39)
- [ ] Optimistic UI for deterministic actions
- [x] Hosting + static client (the server serves both, D135)
- [x] **Private rooms with friends** (top online priority for the owner): invite link/code, mix of humans and bots
- [x] Accounts and a **friends list**: add by code, see who is online, invite to a room (D120, D139)
- [ ] Larger 5–6 player island so three Duo teams can play
- [x] Chat + quick emotes in online games (quick chat with set phrases and mute, D169)
- [x] Server-side dice: commit-reveal seed so no client (or the host) can rig rolls (provable fairness, D96)
- [x] Anti-collusion basics for public games (ranked flags in the owner's panel, D170)
- [ ] Opt-in, anonymous game-log collection to train more human-like bots (not stronger ones) — only with clear consent

## Later (owner list, 2026-12-01)
- [x] Hard bot level improvements: 28% → 34% against three Normal bots (D143); more to come
- [x] Every card movement animated (D141)
- [x] Trade panel extras: "N for anything" offers (D142)
- [ ] Expansion-style modes
- [ ] Map editor, seed generator, size slider
- [x] Ranked mode, AFK penalties: ranked tables rated by the server (D148); leaderboard (D149); still to do: matchmaking queue, seasons
- [x] Profiles visible online: player cards from the lobby and Friends (D144); still to do: comments, cards on the loading screen
- [x] Friends list: add by code, online, join, invite, block (D139)
- [ ] Server-side dice (provably fair, done), anti-collusion (done D170), log collection (opt-in, not started)
- [ ] Extra board themes

## Before full release (owner 2026-12-02: "browser PC/mobile and Discord PC/mobile"; details in RELEASE_PLAN.md)

Platforms: website (computer and phone) and Discord (computer and phone). The local-network table is for our own
testing only (`pnpm host`); it is no longer offered in the menu (D156).

Must have:
- [x] **One account everywhere** (D160; owner adds the redirect in the Discord portal): "Sign in with Discord" on the website too, so the same Discord identity works in a
      browser and inside Discord (needs an OAuth redirect in the Discord portal; owner sets it, D153)
- [ ] **Fresh start:** wipe every test account and rating once the account work is final (owner); keep the accounts Ri and tdQau (Bug Hunter, Founding Tester and the makers' grant, D200, D202)
- [x] **Games survive a server restart / deploy** (D159): running tables saved to disk and restored (today a deploy ends
      every game in progress)
- [x] **Ranked matchmaking queue** (D161): join a queue, the server seats 3-4 players of similar rating (no host needed)
- [x] **Server-counted XP and achievements** (D162), so levels on player cards can't be faked (ratings already are, D148)
- [x] **Report a player** (D163) (name, behaviour) and a way for the owner to act on reports
- [x] **Phone layout pass** from the owner's screenshots (safe areas done, D152; menu sheets D205; island clear of the rail D206)
- [ ] **Discord listing:** activity set public in the portal, App Directory details (drafted in launch-kit/directory/,
      D236, D242); privacy page mentions Discord sign-in data and the bot (done D242)
- [ ] **Hosting at launch:** move to Cloudflare's free tier (decided D245, in progress: docs/CLOUDFLARE_MOVE.md); load-test many
      tables at once first

Also before launch (2026-12-02 review):
- [ ] **Name and look check** (RELEASE_PLAN §4: the name "Webtan" is the one real question): "Webtan" and our art stay clearly our own (rules aren't protected, names and look
      are); no wording or layouts lifted from the original game or its apps
- [x] **Age and privacy:** 13+ (Discord's own minimum), privacy page and a short terms page; both at their own addresses for Discord's review (/privacy, /terms, D207)
- [ ] **Know when it breaks** (browser error reports done D168; crash-free rate from anonymous counts D200; uptime alert waits for the owner): uptime alert if the server goes down; game errors from players' browsers logged on
      the server (no personal data)
- [x] **Talking without Discord:** browser players have no voice: quick chat (set phrases/emotes only, nothing to
      moderate)
- [x] **Anti-collusion in ranked:** flag pairs who trade one-sidedly with each other game after game
- [x] **First game for a stranger:** a short guided first turn for someone who has never played
- [x] (security and speed check done 2026-12-05, D209, docs/audit/03-security-and-speed.md) **Run docs/upgrade/PRO_UPGRADE_PROMPTS.md selectively after the must-haves:** Phase 4 (technical audit), 9 (performance),
      10 (release readiness), 11 (fresh-eyes review); phases 1-3 and 7 are mostly covered by our docs already

Closed beta and polish (owner 2026-12-03, RELEASE_PLAN 2c, docs/BETA.md):
- [ ] Webtan Discord server (built D237-D241, https://discord.gg/PT4KTwfZhQ) and tester recruiting (owner)
- [x] In-game "Report a bug" with the game log attached; server stores it, webhook posts to #bug-reports
- [x] `pnpm reports`: pull bug reports and crash logs from the server into bug-reports/
- [x] One style: bundled OFL fonts (done D187: Fraunces + Nunito), every panel in the trade desk's style (plank frames D197; New game D197; lobby D206; phone sheets and big screens D205); owner sign-off per screen as they play
- [ ] Style overhaul before Discord verification (owner 2026-12-05): first pass done (D232: one style for tabs, sliders, switches, dropdowns, buttons); next passes in docs/audit/02-visual-review.md round 4
- [x] Quick chat like a mobile card battler (D193): a badge on your own banner, lines and emotes come out of the sender's banner, 12 sheep-mascot emotes (5 earned), answers and banter phrases. Before that (D192): 8 drawn emotes that pop over your banner, a Chat button on the toolbar, and in solo games the bots sometimes answer (D192)
- [ ] (not needed for the beta, owner 2026-12-05 "low power mode really needed?") **Low power mode** (owner 2026-12-04, for the notes): one switch that stops motion (Motion: Still), drops the ambience, lowers the frame rate and pixel count, and renders only on change; offered automatically when the device says it is on battery saver
- [x] Profile themes, Steam-style: backgrounds, tints, frames, gentle animations; earned, never sold for advantage (RELEASE_PLAN 0b): seven themes with rarity (D204)
- [x] Emotes by island (owner 2026-12-05): six islanders, animated emotes, an emote deck and collection with rarity in Profile > Emotes (D201-D203)
- [x] Anonymous play counts and the crash-free rate (D200); app icons, manifest and link preview (D208)
- [ ] Music player with unlockable tracks, like old-school online RPGs: Music tab in the Profile, Auto or Manual (RELEASE_PLAN 0b, after new tracks)
- [x] Settings in tabs (Sound, Display, Game, Help, What's new) with patch notes and a "new" marker (D193)
- [x] Lighter in-game toolbar: 9 buttons to 5 (D193)
- [x] Music about 70% smaller: Opus 48 kbps, AAC 64 kbps for Apple (D193)
- [x] Known issues list: kept on the Webtan Discord (owner 2026-12-04), linked from Settings > Help (D244)
- [ ] Audio polish: loops seamless (done D182, D189: sea, wind, music cross-fade), softer wind (D189); loudness pass by ear still to do
- [x] Build-spot markers always visible over trees, mountains and buildings
- [x] Founding Tester / Bug Hunter calling cards, granted by the server (D185)
- [x] Webtan Discord bot (same app, HTTP interactions): bug status posts, roles, DMs on fixes, slash commands, and it builds the server (BETA.md 4b, D237, `/link` D243)
- [ ] Terms page (draft done D184, owner to read and edit) and privacy page additions (done D179)
- [ ] Hosting hardening (docs/HOSTING_SECURITY.md; container done D183, network separation is the owner's) and a cold standby server

Nice to have (can follow launch):
- [x] **Open-table list:** a list of tables *waiting to start* that the host marks Public, to find a game with
      strangers. Spectating only in casual games with the public view (hands are already hidden from watchers),
      never ranked, or ranked only on a delay, so nobody can feed live information to a player (D155)
- [ ] Seasons for ranked; rating shown by lobby names
- [ ] Map editor, seed generator and size slider; extra board themes; expansion-style modes
- [ ] Profile comments; player cards on the loading screen; others joining a counter-offer

## Scaling (owner 2026-12-02: "not strictly for me and my friends, I would like to scale this")
- [x] Back up the code off the PC (private GitHub repo) and the server's accounts database (daily copy) (D138)
- [ ] At release time (owner 2026-12-02), before inviting strangers or asking Discord to list the app publicly: move the server to Cloudflare Workers +
      Durable Objects (free tier; one Durable Object per table, global, no home internet or Funnel limits), keep
      the home server as a test copy. Needs apps/server ported (rooms → Durable Objects, accounts → D1/SQLite)
- [ ] Discord app review (verification) so anyone can launch it, not only App Testers. Needs first (owner 2026-12-05): the app owned by a Discord developer **team**, terms of service and privacy policy URLs (pages exist at /terms and /privacy, D207: reread before submitting), and the launch kit (RELEASE_PLAN 0c; first cut in launch-kit/, D236)
- [ ] Load test: many tables at once against the new host
