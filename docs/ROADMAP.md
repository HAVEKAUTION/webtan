# Roadmap

Each milestone ends with something the owner can run and try. Tick boxes as items land.
**Current milestone: M3**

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
- [ ] Store + dispatch + localStorage autosave/continue
- [ ] 2D SVG board (debug view) with all pieces, numbers, ports, robber
- [ ] Minimal HUD: players, hand, roll/end, build bar, robber/steal/discard flows, dev cards, bank/port trade,
      player trade (hot-seat), event log
- [ ] New-game screen (seats human/bot, map type, seed)
- [ ] Bots take turns with a short readable delay (setting)
- [ ] Copy/download debug log; crash overlay; import log → replay viewer (step forward/back)
- [ ] Playwright smoke test: start game with 4 bots, it finishes

**Owner test:** play a full game vs 3 bots and a hot-seat game; report anything odd with the debug log.

## M4 — 3D diorama board
- [ ] Three.js scene, camera, lighting, Theme object
- [ ] Tiles + procedural props per terrain, number tokens, ocean, ports
- [ ] Pieces with drop-in animation; robber
- [ ] Picking layers (vertex/edge/hex), hover + legal highlights
- [ ] Animation queue driven by events (dice, production pulses, cards to hand), skippable, speed setting
- [ ] Graphics quality setting; render-on-demand
- [ ] 2D view remains available via `D`

**Owner test:** does it look and feel good? Collect feedback on colours, camera, readability.

## M5 — Polish + beginner mode
- [ ] Beginner mode (UX.md list)
- [ ] "Why can't I?" tooltips from engine error codes
- [ ] HUD visual pass (parchment/wood style), SVG resource icons
- [ ] Hidden-hands pass-device curtain
- [ ] Game-over screen with stats, rematch
- [ ] Colour-blind palette, keyboard shortcuts, settings persistence

## M6 — Stretch (local)
- [ ] Map editor (paint terrains/numbers/ports, export JSON)
- [ ] Sound effects
- [ ] Balanced dice + friendly robber variants
- [ ] Better bot ("Normal" difficulty)

## Later — Online
- [ ] `apps/server`: rooms, server-authoritative log, WebSocket protocol, reconnect by sequence number
- [ ] Optimistic UI for deterministic actions
- [ ] Hosting + static client (itch.io or similar for the client)
