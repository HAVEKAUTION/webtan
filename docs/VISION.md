# Vision

## One line

The classic island-settling game, free in the browser, with the visual warmth of a physical tabletop and
the snappiness of the best web clients. Plus a beginner mode that gently shows you what's possible.

## Why it should be better than what exists

| Existing pain | Webtan's answer |
|---|---|
| Polished 3D clients feel delayed: input waits on animations or the server | Engine applies actions in under 1 ms locally. Animations play *after*, can be skipped, never block. |
| Disconnect / "handshake" bugs | Local-first now. Later, networking is just "sync an action log", with reconnect = "send me actions after #N". No fragile session state. |
| Snappy web clients look flat | Procedural low-poly 3D diorama, tilted camera, soft light and shadows |
| Hard to report bugs | Every game is a seed + action list. "Copy debug log" reproduces the exact game. |
| Beginners are lost | Optional beginner mode: legal spots glow, affordability lights up, odds shown. Hints, not autopilot. |

## Design principles

1. **Traditional first.** Base-game rules, 3–4 players, faithful turn structure. Wacky modes come later and are
   built as *rule variants* on the same engine (config flags), never forks.
2. **The engine is the product.** UI, bots, tests, replays, and future networking all sit on one pure reducer.
3. **Instant feedback.** Every interaction gets a visual response within one frame.
4. **Clarity over decoration.** The board must read at a glance: numbers, ports, robber, whose piece is whose.
   Decoration never hurts legibility.
5. **Playable at every step.** Each milestone ends with something you can sit down and play.

## Scope

### In (now)
- Base game rules for 3–4 players
- Classic fixed layout, random layout with fairness constraints, and custom map JSON (engine support; editor later)
- Local hot-seat play, plus simple bots to fill seats
- 3D board, HUD, trading (bank, ports, players), dev cards, beginner mode
- Save/resume (local storage), export/import debug log, replay viewer

### Later
- Online multiplayer (private rooms first, matchmaking much later)
- 5–6 player board, sea/island variants, custom map editor
- Fun modes (balanced dice, chaos events, etc.)
- Sound and music, achievements, stats

### Out
- Anything using the original trademark, art or rulebook text
- Payments of any kind (accounts are in since D119: passkeys only)

## Naming

Working title **Webtan**. It's fine as a codename. Before a public launch, sanity-check it, since it is
deliberately close to the original's name. Alternatives to keep in mind: *Isleward*, *Hexstead*, *Tradewinds*.
