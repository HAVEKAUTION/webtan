# Webtan

A free hex-island trading and building game for 2–6 players, in the tradition of the classic "settle the island"
board games. The traditional rules, with our own name, art, music and wording. It runs in the browser on computers
and phones, and inside Discord as an Activity.

**Play:** https://webtan.webtan-game.workers.dev (or start it from a Discord voice channel)

**Show someone:** [`docs/showcase/`](docs/showcase/README.md) is a simple page of screenshots and a plain
explanation of the game (screenshots retaken with `SHOWCASE=1 npx playwright test e2e/showcase.spec.ts`).

## What's in it

- **The full base game**, rules engine tested against [`docs/RULES.md`](docs/RULES.md): trading with players and
  harbours, the robber, development cards, Longest Road and Largest Army, 2–6 players.
- **A living 3D island** (and a flat 2D board): procedural low-poly art, a sea with ships, island biomes, real
  dice that roll on the board.
- **Play anywhere:** solo against three bot levels, pass-and-play, online tables with a code, cross-play between
  the website and Discord, on computer or phone.
- **Accounts without passwords:** passkeys on the website, your Discord account inside Discord. Friends, invites,
  player cards.
- **Competitive:** ranked tables rated by the server, penalties for leaving, a leaderboard, provably fair dice,
  a turn timer.
- **Your history:** XP, achievements, a calling-card showcase, game stories, and replays of any game.
- **Things to collect, never sold:** calling cards, emblems, titles, profile themes and animated emotes (an emote
  deck of 8, islanders for each kind of island), each with a rarity from Common to Legendary.

## Where things are

```
packages/engine     the rules: pure TypeScript, no randomness except a seeded RNG, every action validated
packages/protocol   messages between the game and the server, shared limits, provable-fairness helpers
apps/server         the online server: tables, accounts, friends, ranked (Node, WebSocket, SQLite)
apps/web            the game: React menus and HUD, Three.js board, sound, Discord integration
e2e                 browser tests (Playwright)
tools               fuzzing, replays, benchmarks, deploy scripts
deploy              the home server setup (Docker Compose + Tailscale Funnel)
docs                everything below
```

## Docs

**Start here**
| | |
|---|---|
| [`docs/RELEASE_PLAN.md`](docs/RELEASE_PLAN.md) | What stands between today and a public launch, in order |
| [`docs/NEXT_SESSION.md`](docs/NEXT_SESSION.md) | Where work stopped and what comes next |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Every milestone and wish, ticked as done |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Every non-obvious choice, numbered (D1…), with the reason |

**The game**
| | |
|---|---|
| [`docs/RULES.md`](docs/RULES.md) | The rules as an engine spec. **Source of truth** |
| [`docs/VISION.md`](docs/VISION.md) | What we're building and why |
| [`docs/STRATEGY.md`](docs/STRATEGY.md) | Product strategy: online-first, friends, $0 hosting |
| [`docs/UX.md`](docs/UX.md) | Turn flow, interactions, trading, beginner help |
| [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) | The look: palette, pieces, dice, camera, Jimbob |
| [`docs/DUO_MODE.md`](docs/DUO_MODE.md) | Two people sharing a seat, 2v2 teams (planned) |

**How it's built**
| | |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Packages, state, actions, RNG, renderer, networking |
| [`docs/BOARD_GEOMETRY.md`](docs/BOARD_GEOMETRY.md) | Hex coordinates, corners and edges, map generators |
| [`docs/TESTING.md`](docs/TESTING.md) | Unit, property, fuzz and replay tests; the bug-report loop |
| [`SECURITY.md`](SECURITY.md) | Why the game can't be cheated by changing the client, and how to report a hole |

**Running it**
| | |
|---|---|
| [`docs/SETUP.md`](docs/SETUP.md) | Install and run locally |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | The home server, deploying with `pnpm server` |
| [`docs/DISCORD.md`](docs/DISCORD.md) | The Discord Activity: portal settings, sign-in, proxy, review material |
| [`docs/HOSTING_SECURITY.md`](docs/HOSTING_SECURITY.md) | Is hosting at home safe; what the public can reach |

**The beta and the community**
| | |
|---|---|
| [`docs/BETA.md`](docs/BETA.md) | Closed beta: testers, the bug pipeline, tester rewards |
| [`docs/DISCORD_SERVER.md`](docs/DISCORD_SERVER.md) | The Webtan Discord server: channels, roles, rules, moderation, build checklist |
| [`docs/TESTER_GUIDE.md`](docs/TESTER_GUIDE.md) | For testers: how to play, what to try, how to report |
| [`docs/audit/`](docs/audit/) | Beta readiness, visual review, security and speed check |

**Background:** [`docs/research/`](docs/research/) (research on online clients),
[`docs/upgrade/`](docs/upgrade/) (audit prompts and assessment), [`docs/KICKOFF_PROMPT.md`](docs/KICKOFF_PROMPT.md)
(the very first brief), [`CLAUDE.md`](CLAUDE.md) (working rules for Claude Code, the developer).

## Commands

```bash
pnpm install
pnpm dev            # the game at http://localhost:5173 (offline: solo and pass-and-play)
pnpm host           # a local game server, for online tables while developing
pnpm check          # typecheck + lint + all unit tests (run before every commit)
pnpm e2e            # browser tests (builds the app, uses the installed Chrome)
pnpm fuzz           # thousands of bot games checking invariants (FUZZ_GAMES to change)
pnpm replay bug-reports/<file>.json   # replay a game log exactly, print the end or the first error
pnpm server         # deploy to the home server
```

With `pnpm host` running: `pnpm lan-smoke` plays a full online game with two clients, `pnpm cheat-smoke` tries 19
cheats against the server.

## Originality

Game rules aren't protectable; names, logos, artwork, rulebook text and apps' assets are. Webtan uses none of the
original game's: our own name, procedural art, rules in our own words, our own music. See
[`docs/RELEASE_PLAN.md` §4](docs/RELEASE_PLAN.md) and the hard rules in [`CLAUDE.md`](CLAUDE.md).

## Licence

All rights reserved. The code is public so people can read and review it (see [`SECURITY.md`](SECURITY.md)); it
is not licensed for reuse. A licence for a later open release is still to be chosen (`docs/RELEASE_PLAN.md`).
