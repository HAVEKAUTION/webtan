# Webtan

A free, browser-based hex-island trading and building game in the tradition of the classic
"settle the island" board game. Same traditional mechanics, our own name, art and wording.

**Status (2026-12-01):** fully playable in the browser: a 3D island (and a flat 2D board), 2–6 players (duel and large
island included), bots in three levels, pass-and-play, and online tables with join codes (LAN or internet server).
Rule book, beginner tips, XP and achievements, replay theatre, provably fair dice, time-bank turn timer. Not yet:
public hosting, Discord, expansions. See `docs/ROADMAP.md` and `docs/NEXT_SESSION.md`.

## Goals (short version)

1. **Correct.** The rules engine is pure, deterministic and heavily tested. Rule bugs are treated as top priority.
2. **Responsive.** Every click is applied instantly; animations never block the game.
3. **Beautiful.** A tilted 3D "tabletop diorama" board built from procedural low-poly geometry, so there are no bought or copied assets.
4. **Debuggable by playing.** Any game can be exported as a small JSON log and replayed exactly. A bug you hit becomes a test.

## Docs

| File | What it is |
|---|---|
| `CLAUDE.md` | Working instructions for Claude Code (read first) |
| `docs/VISION.md` | What we're building, principles, scope, naming |
| `docs/RULES.md` | The game rules as an engine spec. **Source of truth.** |
| `docs/ARCHITECTURE.md` | Packages, state model, actions, RNG, renderer, future networking |
| `docs/BOARD_GEOMETRY.md` | Hex coordinates, vertex/edge topology, map format, generators |
| `docs/ART_DIRECTION.md` | Procedural low-poly look, palette, pieces, camera, themes |
| `docs/UX.md` | Turn flow, interactions, trading, beginner mode, settings |
| `docs/ROADMAP.md` | Milestones with acceptance criteria |
| `docs/TESTING.md` | Unit, property/fuzz, replay tests, and the bug-report loop |
| `docs/DECISIONS.md` | Defaults chosen so far, and open questions |
| `docs/SETUP.md` | Installing, running, and hosting a table for friends |
| `docs/STRATEGY.md` | Product strategy: online-first, friends, money rules |
| `docs/DUO_MODE.md` | Two people sharing a seat, and 2v2 teams (planned) |
| `docs/DISCORD.md` | Plan for running inside Discord (planned) |
| `docs/NEXT_SESSION.md` | Where work stopped and what comes next |
| `docs/KICKOFF_PROMPT.md` | The first message pasted into Claude Code (history) |

## Quick start

```bash
pnpm install
pnpm dev        # play in the browser at http://localhost:5173
pnpm host       # run a table server so friends on your network (or the internet) can join
pnpm check      # typecheck + lint + all unit tests
pnpm fuzz       # thousands of bot-vs-bot games checking invariants
pnpm e2e        # browser smoke tests (uses the installed Chrome)
pnpm replay bug-reports/<file>.json   # reproduce a reported game exactly
```

With `pnpm host` running: `pnpm lan-smoke` plays a full online game with two clients, and `pnpm cheat-smoke` tries 19
cheats against the server.

## Legal note

Game mechanics aren't protectable, but the original game's name, logo, artwork, rulebook text and
any app's assets are. Webtan uses none of them: original name, procedural art, rules written in our
own words. Keep it that way (see `CLAUDE.md`).
