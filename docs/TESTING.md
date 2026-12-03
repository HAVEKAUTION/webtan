# Testing strategy

Goal: rule bugs are found by machines before the owner ever sees them, and anything the owner finds becomes a
permanent test.

## 1. Unit tests (`packages/engine/test/unit`)
One describe block per RULES section. Use small hand-built scenarios via a test helper:

```ts
const g = scenario()                // classic map, fixed seed, 4 players
  .setupDone()                      // auto-place a known setup
  .give('p0', { ore: 3, grain: 2 })
  .build();
expectError(apply(g, upgradeCity('p0', v12)), 'NOT_YOUR_SETTLEMENT');
```

Must-have tricky cases:
- Distance rule at board edges and corners
- Road through opponent settlement disallowed; longest road broken by settlement; holder ties after break
- Longest road with loops, forks and figure-eights
- Bank shortage with one vs several players owed
- Discard exactly floor(n/2), with 8 and 9 cards; multiple discarders
- Robber can't stay; steal with zero/one/many candidates; candidate with 0 cards excluded
- Dev card bought this turn can't be played; one per turn; Knight before roll; VP card wins immediately on own turn
- Road Building with 1 road left / no legal spots; Year of Plenty with depleted bank; Monopoly with nobody holding it
- Port access via either vertex of the port edge; best rate chosen
- Player trade: no gifts, no same-resource, cards gone by confirm time, offer cancelled on build
- Win only on own turn; off-turn 10 VP wins at start of own turn

## 2. Invariants (checked after **every** action in fuzz and in dev builds)
- For each resource: `bank + Σ hands == 19` (24 with 5–6 players, RULES §1.8)
- Dev cards: `deck + Σ hands + Σ played == 25` (34 with 5–6 players) and per-type counts conserved
- Pieces: placed + supply == 15/5/4 per player; city count never exceeds 4
- No settlement/city violates the distance rule; every road is connected to its owner's network (except mid-setup
  rules, which are checked separately)
- Robber is on a land hex (or null before first move on a desertless map)
- VP computed from scratch == VP shown; awards satisfy §10 thresholds
- Phase is consistent (e.g. `discard.pending` only contains players with > discardLimit cards at the 7)
- `viewFor(p)` never contains another player's exact hand or dev card types
- `replay(log)` of the game so far deep-equals current state (determinism)

## 3. Property tests (fast-check)
- Random seeds + random legal action sequences never throw, always return either a new state or a RuleError.
- Random *illegal* actions (wrong player, wrong phase, unaffordable) always return a RuleError and leave state unchanged.
- Longest road monotonicity properties (BOARD_GEOMETRY.md).
- Map generator constraints hold for 1,000 random seeds.

## 4. Fuzz (`pnpm fuzz`)
Runs thousands of full bot games (random, normal and hard bots; every map kind and biome; 2–6 players; every
variant switch), checking invariants after each action.
On failure, writes `bug-reports/fuzz-<seed>.json` with the log and the failing invariant, and exits non-zero.
Also reports: games/sec, average game length, % games ending in a win (should be 100% with a turn cap safety net;
a cap hit is a failure to investigate).

## 5. Regression tests from real games
`packages/engine/test/regressions/*.test.ts` load a log from `bug-reports/`, replay it, and assert the corrected
behaviour. Never delete these.

## 6. Web tests
- Unit tests for pure UI logic next to it (`apps/web/src/**/*.test.ts`): tips, explain mode, spoken board spots,
  harbour rates, progress/XP, colour-blind palette, the game story.
- `pnpm e2e` (Playwright, installed Chrome, built app): a 4-bot and a 6-bot game finish with no page errors; the rule
  book opens; the pass-and-play curtain; a damaged save is set aside with a message; the first settlement and road
  placed with the keyboard alone; also invites, quick chat and the emote deck, profile and themes, the Privacy and
  Terms pages, phone layouts. `REVIEW=<dir> pnpm e2e review` screenshots every screen; `ICONS=1 pnpm e2e icons`
  remakes the app icons and link preview (both skipped in a normal run).
- Manual owner playtests at the end of each milestone.

## 7. Online tests
- `apps/server/src/*.test.ts`: rooms and codes, message validation, seat secrecy, provable fairness, one clock per turn and
  idle stand-in, reconnect race, per-table and per-address limits, duel and large-island tables.
- `pnpm lan-smoke` (against a running `pnpm host`): two clients play a whole game, one drops out mid-game, and both
  verify the fair-dice proof at the end. `SMOKE_ROOM=new` joins by table code instead of the LAN table.
- `pnpm cheat-smoke`: a hostile client tries 19 cheats (acting for other seats, forged ids, peeking at hands or the
  seed, malformed and flood messages); every one must be refused.

## The owner's bug-report template
When something goes wrong, the owner pastes:

```
What happened:
What I expected:
Debug log: (Menu → Copy debug log, paste here, or attach the downloaded file)
Console errors (if any): (F12 → Console → copy red lines)
```
