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

## Open questions for the owner (answer whenever; defaults apply until then)
1. Player colours: keep Red/Blue/Orange/White, or prefer others?
2. Should bots announce trades/offers to you in hot-seat games, or only trade with the bank at first?
3. Turn timer in local games: none (default), or optional?
4. Any must-have feel details from Catan Universe or colonist.io you love (e.g. a specific animation, the way trades pop up)?
