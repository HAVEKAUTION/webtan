# Moving the game server to Cloudflare (D245)

Owner, 2026-12-05: move off the home PC and Tailscale before going public ("Cloudflare, but whatever is best!").
This file is the plan and the record. Tick items as they land; keep the home server working at every step.

## Why Cloudflare (and not Vercel or Supabase)

- **Vercel** runs short functions. A game table is a long-lived WebSocket; Vercel closes those when the function's
  time limit runs out (minutes). Wrong shape for us.
- **Supabase** is a database only, and free projects pause after a week of low activity. It would not run the game
  server, so it adds a second moving part without removing the home PC.
- **Cloudflare Workers + Durable Objects** (free plan, $0): a Durable Object is a small long-lived server with its
  own SQLite database that accepts WebSockets, which is exactly what our server is. Static files (the web app) are
  served free and unlimited. Address: `webtan.<account>.workers.dev`, free, no domain needed.
- Rejected for now: Oracle's free VM (runs the server unchanged, but needs a card at sign-up and reclaims idle
  machines).

## Free plan limits that shape the design (checked 2026-12-05 on Cloudflare's docs)

| Limit (per day, reset 00:00 UTC) | Free | What uses it |
|---|---|---|
| Worker requests | 100,000 | every `/api` call and every socket opened; static files are free |
| Durable Object requests | 100,000 (incoming socket messages billed 20:1) | the same calls, plus player moves |
| Durable Object duration | 13,000 GB-s | one object at 128 MB awake all day is 10,800 GB-s: one hub fits |
| SQLite rows written | 100,000 | account changes, table saves, game logs, bug reports |
| SQLite rows read | 5,000,000 | plenty |
| Storage | 5 GB per account (1 GB per object on Free per the FAQ) | accounts are tiny; logs pruned at 14 days |
| CPU per Worker request | 10 ms | the Worker only forwards to the hub |

Consequences:
- **One hub object** runs the whole server (tables, accounts, queues, bot), exactly as the Node process does today.
  Splitting tables into their own objects is possible later if one hub is ever too busy; the duration limit is why
  we start with one (each extra always-awake object costs another 10,800 GB-s).
- **Writes are budgeted:** the table save and the game log are written at most every 30 seconds per table and at
  game end (home server: as today), so a 30-minute game costs about 120 rows.
- **Fewer polls:** signed-in players poll friends every 10 s and activity every 30 s (about 480 requests an hour
  each). Fine for the beta (about 200 player-hours a day); before launch, push friend invites down the game socket
  instead of polling (better for players too: instant invites).
- If Webtan outgrows the free plan, the $5/month plan lifts every limit above by 10-100 times; the owner decides
  then ($0 rule). The home server stays as a cold standby that can take over with a data import.

## How the code is split (one codebase, two homes)

Everything the server does lives in `apps/server/src` and talks only to small interfaces:

| Interface | Home server | Cloudflare |
|---|---|---|
| `Db` (db.ts): SQLite | Node's `DatabaseSync` | the Durable Object's `ctx.storage.sql`, through `durableDb` |
| `HttpReq` / `HttpRes` (http.ts) | `fromNode` around Node's request | a fetch `Request` in, a `Response` out |
| `Files` (files.ts): logs, bug reports, saved tables, bot state | files in data/ and logs/ | a `files` table in the same SQLite |
| `GameSocket` (app.ts): a player's connection | `ws` | Cloudflare's `WebSocketPair` |
| static web app | `serveFile` in main.ts | Workers Static Assets |

`apps/cloud` (to do) holds only the Worker entry, the hub Durable Object and `wrangler.toml`.

## Steps

1. [x] `Db` interface; every store takes it; a test runs the stores on an imitation of Cloudflare's SQLite rules
   (no BEGIN, no PRAGMA, positional parameters).
2. [x] `HttpReq`/`HttpRes`; every handler takes them.
3. [x] `Files` interface for logs, bug reports, saved tables, bot state and browser-error lines; write budget.
4. [x] Split `main.ts` into `app.ts` (builds everything from a platform: db, files, env, clock) and the Node entry
   (http server, ws, static files, backups, listen). The home server must behave exactly as before.
5. [x] `GameSocket` interface for the WebSocket handler (`app.connect`).
6. [x] `apps/cloud`: Worker + hub Durable Object + wrangler.jsonc. `pnpm cloud-dev` runs it on this PC in
   Cloudflare's own runtime (workerd, no account needed) at http://localhost:8790. Checked 2026-12-05: `pnpm e2e-cloud`
   (all 60 browser tests against it), `SMOKE_ROOM=new SMOKE_URL=ws://127.0.0.1:8790/ws pnpm lan-smoke` (a full game;
   the LAN table is refused when PUBLIC=1, as on the home server) and `pnpm cheat-smoke` (20/20).
7. [x] Owner-only admin API (admin.ts, `/api/admin/*` with the ADMIN_TOKEN secret; absent without it): list and
   read bug reports and browser-error logs, mark a report, play counts, and the one-time data import. `pnpm reports`
   uses it when data/cloud.env exists (CLOUD_URL, ADMIN_TOKEN), and the home server over ssh otherwise.
8. [ ] Owner: Cloudflare account (free), `pnpm exec wrangler login` (opens the browser), secrets with
   `pnpm cloud-secrets` (typed into the owner's own terminal, never into chat).
9. [ ] Data import: accounts database and bot files copied from the home server into the hub (one command).
10. [ ] Switch: Discord portal (interactions URL, OAuth redirect, Activity URL mapping, terms and privacy links),
    web app's server address, docs; home server kept as standby.
11. [ ] Then Discord verification with the new addresses (launch-kit/directory/verification.md).
