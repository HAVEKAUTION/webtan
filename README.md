# Webtan

A free, browser-based hex-island trading and building game in the tradition of the classic
"settle the island" board game. Same traditional mechanics, our own name, art and wording.

**Status:** rules engine complete (M0–M2): full base-game rules, bots, and a 10,000-game fuzz run passing. Next: a playable 2D board (M3).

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
| `docs/KICKOFF_PROMPT.md` | The first message to paste into Claude Code |

## Quick start (once M0 is done)

```bash
pnpm install
pnpm dev        # play in the browser at http://localhost:5173
pnpm test       # run all tests
pnpm fuzz       # run thousands of bot-vs-bot games checking invariants
pnpm replay bug-reports/<file>.json   # reproduce a reported game exactly
```

## Legal note

Game mechanics aren't protectable, but the original game's name, logo, artwork, rulebook text and
any app's assets are. Webtan uses none of them: original name, procedural art, rules written in our
own words. Keep it that way (see `CLAUDE.md`).
