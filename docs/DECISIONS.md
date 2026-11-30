# Decisions log

Defaults chosen so far. The owner can change any of these; record changes here with a date.

| # | Decision | Why |
|---|---|---|
| D1 | Working name **Webtan** | Owner's choice. Reconsider before public launch (close to the original's name). |
| D2 | Local-first: hot-seat + bots, no networking until engine and visuals are solid | Owner wants to play and break things locally first; the action-log design keeps online easy later |
| D3 | TypeScript monorepo, pure engine package, Vite + React HUD + plain Three.js board | One language everywhere; engine reusable on a future server; plain Three gives full control of render loop |
| D4 | Seeded RNG in state; random outcomes never sent in actions | Exact replays, tamper-evident logs, simple bug reproduction |
| D5 | Procedural low-poly diorama art, no external assets | No licensing issues, tiny download, tunable in code, "crafted" look |
| D6 | 2D SVG debug board built before 3D | Owner can play real games weeks earlier; permanent correctness reference |
| D7 | Default number placement = random with constraints (no adjacent 6/8, no adjacent identical numbers) | Fairer boards, common expectation of modern clients |
| D8 | Combined trade/build phase after rolling | Modern standard rule; simpler UX |
| D9 | Hidden hands OFF by default in hot-seat | Easier testing; toggle for "real" couch games |
| D10 | 3–4 players for now | Base game; 5–6 needs extension board (later) |
| D11 | (2026-11-30) TypeScript pinned to `~6.0` instead of 7.x | typescript-eslint (latest 8.74) only supports TS < 6.1. Revisit when it supports TS 7. |
| D12 | (2026-11-30) Workspace packages are consumed as TS source (`exports` → `src/index.ts`), no build step | Vite, Vitest and tsx all read TS directly; one less thing to break. |
| D13 | (2026-11-30) All dev tooling installed at the workspace root; `tools/` is its own workspace package | Engine keeps zero deps of its own; `pnpm -r typecheck` covers engine, web and tools. |
| D14 | (2026-11-30) Engine purity enforced by ESLint (`Math.random`, `Date`, `performance`, DOM, timers, `fetch`, `console` banned in `packages/engine/src`) | Catches CLAUDE.md violations mechanically. |
| D15 | (2026-11-30) `pnpm lint` = ESLint + `prettier --check`; Markdown is excluded from Prettier | Keeps code formatted; docs stay as authored. |
| D16 | (2026-11-30) Only `esbuild` is allowed to run install scripts (`allowBuilds` in `pnpm-workspace.yaml`) | pnpm blocks install scripts by default; tsx needs esbuild's. |
| D17 | (2026-11-30) `PlayerId` is a number (index into `state.players`); seat order is a separate `turnOrder` array | JSON-friendly, simple indexing; random seating (§3.1) just shuffles `turnOrder` |
| D18 | (2026-11-30) Static board data (map, topology, terrains, numbers, ports) lives in one `state.board` object shared by reference | Never changes during a game; never copied |
| D19 | (2026-11-30) `applyAction` copies the small mutable parts of state (~150 array slots) and lets handlers edit the copy | Simpler and safer than hand-written structural sharing; still ~µs per action. Errors just discard the copy, so failed actions can never half-apply |
| D20 | (2026-11-30) Map generation uses its own RNG stream seeded from `"<seed>#map"`; the game RNG is seeded from `"<seed>"` | Changing the map type never changes the dice for a given seed, and vice versa |
| D21 | (2026-11-30) Port positions on the standard island are computed: coastline edges 0,3,7,10,13,17,20,23,27 walking around the coast | Even spacing, no two ports share a corner; no hand-typed coordinates to get wrong |
| D22 | (2026-11-30) Random-board balance check: each resource's average pips per hex must be within 2.4–4.2; if 3,000 tries fail, relax balance, then "no identical neighbours", then "no adjacent 6/8" | Fair boards almost always (>99%); generation can never hang |
| D23 | (2026-11-30) After moving the robber with eligible victims, choosing a victim is required (no "skip steal") | Matches the traditional rule; RULES §6.3 says the choice action is required |
| D24 | (2026-11-30) Road Building can't be played if you have no road pieces or no legal spot; the road-building step ends automatically when you run out of pieces/spots or have placed 2 | Removes the need for a "stop early" action and can't waste the card |
| D25 | (2026-11-30) Year of Plenty: must name exactly 2 resources the bank can supply (or 1 if the bank has only 1 card in total) | Clear reading of RULES §9.4 |
| D26 | (2026-11-30) Longest Road holder keeps the award only while still ≥ 5 *and* tied for longest | §10.1 "nobody ≥ 5 → nobody holds it" applies to the holder too |
| D27 | (2026-11-30) Proposing a trade requires holding the offered cards; accepting requires holding the requested cards; confirm re-checks both | Avoids offers that can never complete |
| D28 | (2026-11-30) Victory Point cards bought this turn count immediately toward winning | RULES §11.2 "counting hidden VP cards"; VP cards are never "played" |
| D29 | (2026-11-30) Bots, the bot-game runner and `checkInvariants` live in the engine package | Pure code reused by fuzzing, tests and (M3) the web app's bot seats |
| D30 | (2026-11-30) When several players may act (discards, trade replies), the runner asks discarders first, then trade recipients, then the active player | Deterministic order for logs; the engine itself accepts discards in any order (§6.1) |
| D31 | (2026-11-30) Fuzz safety nets: 1,500 turns per game and 400 actions per turn; hitting either is a failure | Catches stalls and bot loops; real games are ~80–230 turns |
| D32 | (2026-11-30) `randomBot` makes its bank trades goal-directed 75% of the time | Fuzz found a purely random game that couldn't finish in 1,500 turns (bug-reports/fuzz-fuzz-1836.json) |
| D33 | (2026-11-30, owner) Randomness: dice/steals/shuffles stay on the seeded sfc32 RNG; the *seed* for each new game comes from the OS secure random source (crypto.getRandomValues). Online, the server commits to a secret seed before the game and reveals it after | sfc32 passes standard statistical tests and is unbiased (rejection sampling, tested). Mixing several generators adds no fairness. The secure seed makes games unpredictable; the seeded stream keeps exact replays for bug reports. Commit-reveal stops anyone, including the host, rigging rolls |
| D34 | (2026-11-30, owner) Robber victim can be random (variant switch, owner asked); the log names who was robbed either way | More personable; avoids targeted feuds |
| D35 | (2026-11-30, owner) Waiting turns should be watchable: activity toasts in M3, on-board animation of opponents' rolls/trades/builds in M4 | Owner finds waiting dull in other clients |
| D36 | (2026-11-30, owner) Look: warm, traditional tabletop feel; movable 3D camera. Functionality first, visuals after | Owner preference |
| D37 | (2026-11-30, owner) Platform: browser / itch.io first; Discord Activity later (the same web client, so it stays possible) | Discord adds auth/SDK work best done after online play exists |
| D38 | (2026-11-30, owner) Online priority: private rooms with friends and partners, not just vs bots | Owner priority |
| D39 | (2026-11-30, owner) A minimal local-network server is pulled forward from "Later — Online" into M3 (owner wants to play across two computers today) | One room per server, server-authoritative: the server applies every action with the engine and sends each player only `viewFor(their seat)`. Bots run on the server; the log is saved to `logs/` after every action. Internet hosting, invite codes and commit-reveal dice stay in "Later — Online" |
| D40 | (2026-11-30) The server serves the built web app itself (`pnpm host` = build, then start on port 8787); no Vite on the LAN | One port, one firewall prompt, and the same address works for every computer |
| D41 | (2026-11-30) Network identity = a random id per browser tab (sessionStorage); reconnecting with it takes your seat back. The first person to join is the host | No accounts needed on a home network; a second tab can test a second player |
| D42 | (2026-11-30) Hot-seat games show every hand (`viewFor(..., { revealHands: true })`) until the M5 pass-device curtain exists | Simple and honest for pass-and-play; online games never reveal hands |
| D43 | (2026-11-30) Engine 0.2.0 adds `config.robberSteal` (default `'choose'`) and `state.stats.rolls` | Variant and dice stats live in the engine so replays match exactly; old logs still replay because a missing option takes its default |
| D44 | (2026-11-30, owner) Biomes: named tile mixes for the random island (Temperate isle, Sunbaked badlands, Deep jungle, Iron highlands, Golden plains). Only the tile counts change; the bank, numbers and harbours stay standard. With extra deserts the number pool is cut short from the top | Gives games a different economy without new rules. The standard biome produces exactly the old maps, so old seeds still work. These are the seed for later scenario presets and ranked rotations |
| D45 | (2026-11-30, owner) Table layout inspired by the owner's favourite client, but drawn by us: player banners across the top (one cycled stat each), hand bottom-centre, dice and actions bottom-right, log and dice stats in a slide-out panel from a left icon rail, costs card always on the table, trade offers as a card on the right | Owner: too much information was on screen, "we should not be able to see absolutely everything". The reference screenshot is not committed (third-party art); only the layout idea is used |
| D46 | (2026-11-30, owner) No emoji anywhere in the UI; a hand-drawn SVG icon set (`ui/icons.tsx`) plus procedural terrain scenery | Owner: emoji "scream vibecoded". Our own vector art scales cleanly and keeps the IP rules |
| D47 | (2026-11-30, owner) Movable camera now, in CSS 3D over the SVG board (drag pans, wheel zooms, right-drag tilts/turns, compass resets); the Three.js board (M4) keeps the same controls | Owner wanted camera control immediately; CSS transforms keep SVG hit-testing exact on a tilted board, so no picking code is needed yet |
| D48 | (2026-11-30, owner) Supersedes D42: hot-seat games show only the hand of the human the game is waiting on; bots' hands and private events stay hidden. An all-bot game is watched as a spectator | "We should not be able to see absolutely everything." The pass-device curtain (M5) still comes later for hot-seat between two humans |
| D49 | (2026-11-30, owner) Duo Mode and a friends list are planned, not built: see docs/DUO_MODE.md (recommended: shared seat first, then allied 2v2 seats behind a switch). A friends list needs accounts, so it belongs with online play | Both need owner taste calls (questions listed in DUO_MODE.md) and an internet server; the LAN server has no identities to befriend |
| D50 | (2026-11-30, owner) Random robber is a choice made in-game, not a game setting: when you must move the robber, a "Random robber" button lets the engine pick the tile and the victim at random (action `randomRobber`). The new-game "robber steals from" setting is removed from the menus (the engine option stays for old logs) | Owner preferred deciding in the moment |
| D51 | (2026-11-30, owner) Bot skill (Easy / Normal) is set separately from bot speed, locally and in the LAN lobby. Easy mixes the random bot and the normal bot half and half | Owner request; a Hard bot is still M6 |
| D52 | (2026-11-30, owner) Trade blocking is the player's own choice, carried out by their client: blocked offers are hidden and declined automatically (per player, or all offers from the left rail), for the rest of that game. The engine still checks every decline | No rule change is needed; works the same locally and online |
| D53 | (2026-11-30, owner) Per-player dice stats: `stats.rollsBy[player]` in the engine; the dice panel has Whole game / per-player tabs. The game log panel starts closed | Owner request; logs aren't needed open all the time (a replay "theatre" is planned) |
| D54 | (2026-11-30, owner) The theatre: a read-only ReplaySession replays a GameLog through the engine, with play/pause, step, previous/next turn, a scrubber, speed and an optional "show every hand". Opened from the game-over card or the main menu (any saved log file) | Owner: logs aren't needed open during play; watching a game back is where they belong. Reuses the normal table, so the replay looks exactly like the game |
| D55 | (2026-11-30) Exported and server-saved logs carry an optional `names` list next to the GameLog fields; the LAN server writes one file per game (`logs/lan-<start>-game<N>.json`) | Before, a second game in the same server run overwrote the first game's log. Names let the theatre label players; replay tools ignore the extra field |
| D56 | (2026-11-30, owner) Tile art round 2: clay mounds and a kiln (hills), patchwork plots, sheaves and a turning windmill (fields), crags and a mine (mountains), dunes, ripples and rocks (desert); animated water (foam drift, wave crests, swell). All CSS animation, switched off for reduced-motion users | Owner found the non-forest/pasture tiles basic and wanted living water |

## Open questions for the owner (answer whenever; defaults apply until then)
1. Player colours: keep Red/Blue/Orange/White, or prefer others?
2. Should bots announce trades/offers to you in hot-seat games, or only trade with the bank at first?
3. Turn timer in local games: none (default), or optional?
4. Any must-have feel details from Catan Universe or colonist.io you love (e.g. a specific animation, the way trades pop up)?
