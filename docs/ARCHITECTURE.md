# Architecture

## Layout

```
webtan/
  packages/
    engine/            # pure TS rules engine, zero runtime deps
      src/
        geometry/      # hex coords, topology builder (see BOARD_GEOMETRY.md)
        maps/          # map format, classic layout, generators, validation
        rng.ts         # seeded PRNG (state lives in GameState)
        state.ts       # types: GameState, PlayerState, Phase...
        actions.ts     # Action union + payload types
        apply.ts       # applyAction(state, action) -> Result
        rules/         # one file per area: setup, roll, robber, build, trade, devcards, awards, scoring
        legal.ts       # legalActions(state, playerId) + helpers used by beginner mode
        view.ts        # viewFor(state, playerId): redaction
        log.ts         # GameLog type, replay(log)
        bots/          # randomBot, heuristicBot (pure functions: view -> action)
      test/
        unit/ property/ regressions/
    protocol/          # shared by web and server: messages (incl. quick chat phrases and EMOTES, append only), turn
                       # clock (D124), SHA-256 and the fair-dice proof, progress/XP/achievement maths (D162),
                       # name cleaning (moderation.ts), bot pacing
  apps/
    web/
      src/
        session/       # one Session interface: local.ts (this device + bots, saved to localStorage), net.ts
                       # (WebSocket to a server table), replay.ts; localChat.ts (quick chat with bot answers)
        render/        # Three.js board: scene, tiles, pieces, picking, camera (HUD-aware), see-through markers
        ui/            # React: main menu (MainMenu.tsx), game screen (Game.tsx, Hud.tsx), trade desk, quick chat
                       # (QuickChat.tsx shows your emote deck; emotes.tsx draws them, parts tagged e-* animate in
                       # CSS), profile/ (EmotesTab.tsx: deck + collection), How to play, Settings, About pages
                       # (also served alone at /privacy /terms /fair-play /credits: AboutPage, main.tsx)
        audio/         # sound.ts (one SoundSystem), synth.ts (synthesised effects + ambience), musicDeck.ts
                       # (two-deck seamless music); tracks in public/audio as Opus + AAC, originals in audio-src/
        progress/      # profile progress on this device: store.ts, cosmetics.ts (cards/emblems/titles/voyage,
                       # profile THEMES, rewardRarity), emotes.ts (which emotes you own, EMOTE_FAMILIES, the emote
                       # deck, emote rarity); the Showcase (incl. deck and theme) syncs with the account
        account/       # sign-in (Discord OAuth), friends.ts (list, invites), presence.ts (one place at a time)
        online/        # watch.ts: one socket per page brings friends, invites, presence, counts (D271)
        discord/       # Discord Activity glue (embedded SDK, presence)
        online/        # lobby / table views for online play
        uiScale.ts     # interface size: auto per screen + the user's slider (CSS zoom on HUD layers)
        patchNotes.ts  # Settings > What's new
        playCounts.ts errorReports.ts  # anonymous play counts (event names only) and crash reports
      public/          # icon.svg, icons/ (PNGs, Discord app icon, link preview: `ICONS=1 pnpm e2e icons`),
                       # manifest.webmanifest, audio/
    server/            # Node + ws + node:sqlite, one process (src/main.ts)
      src/
        room.ts rooms.ts   # a table: runs the engine authoritatively, seats, stand-in bots, turn clock, chat,
                           # pause vote; rooms saved in the background when changed (D186)
        validate.ts        # every client message checked before it reaches a room
        accounts/          # store.ts (sqlite: accounts, profiles, friends, grants), api.ts (HTTP API, public
                           # player cards), discord.ts (OAuth), friends.ts, reports.ts (player reports)
        ranked/            # queue.ts (matchmaking), rating.ts, store.ts
        bugReports.ts clientErrors.ts  # in-game bug reports and crash logs (pulled with `pnpm reports`)
        playCounts.ts      # anonymous daily totals: visits, visits with an error, games started/finished (D200)
        compress.ts        # Brotli/gzip copies of the built site's text files, made once and kept in memory (D209)
        rateLimit.ts hosting.ts activity.ts  # hosting.ts: config, headers, siteFile (safe path into the built site)
  deploy/              # Docker image + compose (non-root, no capabilities), setup.sh; `pnpm server` deploys
  tools/
    replay.ts  fuzz.ts
  bug-reports/
```

## Core idea: an action log + a pure reducer

```
GameLog = { engineVersion, config, mapDef, seed, actions: Action[] }
state   = actions.reduce(applyAction, createGame(config, mapDef, seed))
```

Everything follows from this:
- **Save/resume** = store the log.
- **Bug reports** = copy the log. `pnpm replay` reproduces the exact game, dice included.
- **Undo** (local, optional dev setting) = drop the last action and recompute. Only allowed for actions with no
  hidden-random outcome, or in debug mode.
- **Networking later** = the server owns the log; clients receive appended actions + public results.
  Reconnect = "give me actions after index N". This is what kills handshake/desync bugs: there's no session
  state to get out of sync, only an append-only list.

## Engine API

```ts
createGame(config: GameConfig, map: MapDef, seed: string): GameState
applyAction(state: GameState, action: Action): Result<{ state: GameState; events: GameEvent[] }, RuleError>
legalActions(state: GameState, playerId: PlayerId): LegalSummary   // fast enough to call every frame
viewFor(state: GameState, playerId: PlayerId | 'spectator'): PlayerView
replay(log: GameLog): { state; events; error?: { index; error } }
```

- `RuleError` is a typed code (`'NOT_YOUR_TURN' | 'CANT_AFFORD' | 'DISTANCE_RULE' | ...`) plus a human message.
- `GameEvent`s describe what happened (`DiceRolled`, `ResourcesProduced`, `RobberMoved`, `CardStolen`, `RoadBuilt`,
  `AwardChanged`, `GameWon`...). The renderer animates from these; the HUD log prints them.
- Actions that involve randomness (roll, steal, buy dev card) **don't carry the outcome**: the engine draws from
  the RNG in state. This makes logs tamper-evident and replays exact.

## State sketch

```ts
type Resource = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore';
type ResourceCounts = Record<Resource, number>;

interface GameState {
  config: GameConfig;
  topology: Topology;                 // precomputed, immutable (shared by reference)
  hexes: HexState[];                  // terrain, number
  robberHex: HexId | null;
  vertices: (Building | null)[];      // indexed by VertexId
  edges: (PlayerId | null)[];         // roads, indexed by EdgeId
  players: PlayerState[];
  bank: ResourceCounts;
  devDeck: DevCard[];                 // order hidden from views
  phase: Phase;                       // discriminated union, see below
  turn: { number: number; active: PlayerId; rolled: boolean; devCardPlayed: boolean };
  awards: { longestRoad: PlayerId | null; largestArmy: PlayerId | null };
  tradeOffer: TradeOffer | null;
  rng: RngState;                      // e.g. xoshiro128** / sfc32 state words
  winner: PlayerId | null;
}

type Phase =
  | { kind: 'setup'; round: 1 | 2; step: 'settlement' | 'road'; lastSettlement?: VertexId }
  | { kind: 'preRoll' }
  | { kind: 'discard'; pending: Partial<Record<PlayerId, number>> }
  | { kind: 'moveRobber'; source: 'seven' | 'knight' }
  | { kind: 'steal'; candidates: PlayerId[] }
  | { kind: 'main' }
  | { kind: 'roadBuilding'; remaining: 1 | 2 }
  | { kind: 'gameOver' };
```

Phases are an explicit state machine. Each action handler first checks `phase.kind` and returns `WRONG_PHASE`
otherwise. Write a transition table in a comment at the top of `apply.ts` and keep it accurate.

## Immutability and performance

- Use plain objects/arrays with structural sharing (copy only what changes). Topology is never copied.
- Optionally `Object.freeze` states in dev/test builds to catch accidental mutation.
- Target: `applyAction` < 0.1 ms typical, `legalActions` < 1 ms, a full bot game < 50 ms (fuzz needs this).

## Web app

### Store
One store (Zustand or a tiny custom store) holds `log`, `state`, `events`, `uiState` (selection, hovered vertex,
open panels). `dispatch(action)` → engine → on success append to log, push events to the animation queue, persist
to localStorage. On error → show the error message as a toast (and in dev, a console warning). Never throw.

### Renderer
- Three.js, one `WebGLRenderer`, an orthographic-feeling perspective camera (low FOV, tilted ~50°).
- Scene graph: `BoardRoot` → `Ocean`, `HexTiles` (instanced per terrain), `Props` (instanced trees/rocks/sheep),
  `NumberTokens`, `Ports`, `Pieces` (instanced per type per player), `Highlights`, `Robber`.
- **Picking** uses invisible hit-targets: small discs at vertices, thin boxes on edges, hex tops. Raycast only
  against the target layer relevant to the current mode (placing road → edges only). This makes clicks feel precise.
- **Animation queue**: events → tweens (piece drops in, dice tumble, resource cards fly to hand). State is already
  updated; the queue only plays visuals. Each item has a max duration; a new user action fast-forwards the queue.
- Render on demand (only when something changes or animates) to keep laptops cool; continuous only for the ocean
  shader if enabled.

### HUD (React)
DOM overlay on top of the canvas: player panels, hand, build bar, dice button, trade panel, dev cards, event log,
settings. DOM is used for text, which stays crisp and accessible.

### Debug view
A 2D SVG board rendered from the same state. It's the first UI built (M3), then kept as a toggle (`D` key).
It also has a state inspector and "export/import log". The 2D board will always be correct even when the 3D view is
mid-refactor.

### Crash safety
A React error boundary and `window.onerror` show a "Something broke. Copy debug log" overlay with the log + error +
stack in one click.

## Bots
`bot(view: PlayerView, legal: LegalSummary, rng) -> Action`. They see only their redacted view, like a real
player.
- `randomBot`: uniformly random legal action with sensible weights (prefers ending turn eventually). Used for fuzzing.
- `heuristicBot`: scores settlement spots by pips/diversity/ports, builds when it can, trades toward needed builds,
  robs the leader. "Fun to play against", not "strong". Bot randomness uses its own seeded RNG, not the game's.

## Accounts, progress and trust (updated 2026-12-05)
- **Who decides what:** the engine decides every game rule; online, only the server's copy of the game counts. The
  server counts XP, ratings and achievements from online games itself (D162); a public player card shows the
  server's numbers, plus only the device-only achievements listed in `DEVICE_ACHIEVEMENTS` (the offline guided
  game, D191). Cosmetics are earned, never bought; tester rewards are server grants (D185): founder, bugHunter (the
  owner's panel can give these), and maker (every emote and theme; set by hand, D202). Rarity is display only.
- **Data:** accounts, profiles, friends, grants, ratings and anonymous play counts (`play_counts`: day, event,
  client kind, count; nothing else) in sqlite under `DATA_DIR` on the server; game logs as files; bug reports and
  crash logs kept 14 days. Secrets only in the server's data folder.
- **Quick chat:** fixed phrases and emotes by number, no typing, so nothing to moderate; 2-second limit shared by
  chat and emotes (D169, D192, D193).

## Networking (built: O1, D86–D102; ranked D161, friends D166)
What exists: `apps/server` runs the same engine and holds the log; every client gets its own redacted view and
events after each accepted action (no optimistic UI yet). Clients join a table by code (or the LAN table) with a
secret token; others only see its fingerprint. Seeds are committed before the game and mixed with each player's
randomness (provable fairness). The turn clock and stand-in bots run on the server.
Besides tables, each open page keeps one `watch` socket (D271, server watch.ts): the server pushes the friends list,
invites, one place at a time and player counts as they change, instead of the page polling.

The original plan, kept for the parts not done yet (optimistic UI, hosting):
- Server-authoritative: the server runs the same engine, holds the log, and broadcasts each accepted action +
  its public events. Each client receives private events (e.g. what card *they* stole) separately.
- Client sends `{ seq, action }`; the server replies ack/reject. Clients may optimistically show deterministic
  actions (build a road) instantly, and roll back on reject. Random actions wait for the server (~1 round trip).
- Reconnect: `resume(gameId, lastSeq)` → missing actions. No other session state.
- Hosting: any small Node host with WebSockets. A static build of the client can also live on itch.io or any
  static host; the server lives elsewhere.
