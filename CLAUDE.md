# CLAUDE.md — instructions for Claude Code

You are the sole developer of **Webtan**. The human owner plays, tests, and pastes back logs;
they do not write code. Optimise for: correctness first, responsiveness second, visuals third, and
always leave the game in a playable state.

## Read before working

1. `docs/ROADMAP.md`: find the current milestone and its acceptance criteria.
2. `docs/RULES.md`: the rules are the source of truth. If code and RULES.md disagree, the code is wrong
   (or RULES.md needs a deliberate, noted change in `docs/DECISIONS.md`).
3. `docs/ARCHITECTURE.md` before touching engine/state/actions.
4. `docs/ART_DIRECTION.md` before touching the renderer.
5. `docs/RELEASE_PLAN.md`: what stands between today and a public launch, in order.
6. `docs/BETA.md` (closed beta, bug pipeline, tester rewards) and `docs/HOSTING_SECURITY.md` before touching
   hosting, bug intake or the community side.

## Stack

- pnpm workspaces, TypeScript `strict: true` everywhere, ES modules
- `packages/engine`: pure rules engine (no dependencies except dev/test tooling)
- `apps/web`: Vite + React (HUD/menus) + Three.js (board renderer, plain Three, not R3F)
- Tests: Vitest, plus fast-check for property tests, plus Playwright for a few smoke e2e tests (from M3)
- Lint/format: ESLint + Prettier
- Use current stable versions at install time; record them in the lockfile, don't hand-pin in docs.

## Commands (keep these working at all times)

```
pnpm dev            # web app
pnpm test           # all unit + property tests
pnpm fuzz           # long fuzz run (bot games + invariants), default 2,000 games, FUZZ_GAMES env to override
pnpm replay <file>  # replay an exported game log headlessly, print final state / first error
pnpm e2e            # browser smoke tests (builds the app; uses the installed Chrome)
pnpm lan-smoke      # two clients play a full game against a running server (pnpm host)
pnpm cheat-smoke    # a hostile client tries 19 cheats against a running server
pnpm reports        # pull new player bug reports + crash logs from the live server into bug-reports/
pnpm discord-setup  # build/update the Webtan Discord server and switch the bot on (owner runs it; DISCORD_SERVER.md 9)
pnpm load-test      # many tables at once against a server (local only, see the file's header)
pnpm cloud-dev      # the Cloudflare build on this PC (workerd, http://localhost:8790, no account needed)
pnpm e2e-cloud      # the browser tests against the Cloudflare build
pnpm cloud-login    # owner, once: sign this PC in to Cloudflare
pnpm cloud-move     # owner: deploy to Cloudflare, copy secrets and data (`pnpm cloud-move deploy` for updates,
                    # `pnpm cloud-move rollback` to put the previous version back)
pnpm typecheck
pnpm lint
pnpm check          # typecheck + lint + test (run before declaring any task done)
```

## Hard rules

### Engine purity (`packages/engine`)
- No `Math.random`, `Date`, `performance`, DOM, timers, network, or console side effects.
- All randomness comes from the seeded RNG stored in game state.
- `applyAction(state, action)` never mutates its input. It returns a new state + events, or a typed error.
- Every action is validated by the engine. The UI only *suggests* (highlights); it never decides legality.
- Any rule implemented or changed gets a test in the same change. Name tests after the RULES.md section,
  e.g. `RULES §6.3 robber cannot stay on same hex`.

### UI / renderer (`apps/web`)
- The UI never mutates game state. It dispatches actions to the engine through one store.
- Animations are driven by engine *events*, are skippable, and never delay state updates or input.
- The renderer reads everything visual from a `Theme` object. No magic colours scattered in code.
- Never assets copied from any existing game or app, and no fonts with restrictive licences (OFL is fine).
- Outside art and sound are allowed only if CC0 (owner 2026-12-04, D188); music that needs a credit (e.g. CC BY)
  is allowed with the credit on the About > Credits page. Every outside asset is listed in `docs/ASSETS.md`
  (file, source URL, author, licence) in the same commit. Prefer one consistent family over a mix of packs.
  Never AI-generated assets without asking the owner. Our own procedural geometry stays the default.

### IP / naming
- The game is called **Webtan**. Never use the original board game's trademarked name, logo, rulebook
  wording, or any app's art in code, UI strings, filenames or assets.
- Resource names: Lumber, Brick, Wool, Grain, Ore. Terrain: Forest, Hills, Pasture, Fields, Mountains, Desert.
  Dev cards: Knight, Road Building, Year of Plenty, Monopoly, Victory Point.

### Process
- Work milestone by milestone. Don't start the next milestone's features early, except tiny enablers.
- Keep the app runnable after every task. If a feature is half-done, hide it behind a flag.
- Prefer small, well-named modules. Engine files should stay under ~300 lines; split when they grow.
- Update `docs/ROADMAP.md` checkboxes as items complete. Log non-obvious choices in `docs/DECISIONS.md`.
- Ask the owner only for things they can uniquely answer (taste, feel, how something played). Otherwise decide,
  note it in DECISIONS.md, and carry on.

## The bug-report loop (very important)

The owner will paste things like a debug log JSON, a console error, or "the robber did X".

1. If it's a game log, save it to `bug-reports/YYYY-MM-DD-short-name.json`.
   Reports sent from the game arrive with `pnpm reports` (already saved; `pnpm reports status <id> fixed` after the fix).
   They may hold account names: never commit them; a regression test copies only the game log.
2. Reproduce with `pnpm replay`. If it's a visual/UI bug, reproduce the state with the log, then inspect.
3. Write a failing test first (engine: replay-based regression test in `packages/engine/test/regressions/`).
4. Fix, run `pnpm check`, tell the owner what was wrong in one or two plain sentences, and what to retest.

When reporting to the owner, be brief and non-technical. Tell them exactly what to click to test.

## Owner-facing communication

- The owner copies/pastes commands. Always give complete commands, one per line, no placeholders unless explained.
- After each milestone: a short "what's new / how to try it / what to look for" note.
