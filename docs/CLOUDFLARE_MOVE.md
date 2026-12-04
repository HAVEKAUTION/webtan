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
8. [x] (done 2026-12-05) **Owner:** a free Cloudflare account (https://dash.cloudflare.com/sign-up), then `pnpm cloud-login` once on
   this PC (opens the browser: sign in, Allow). Tooling ready.
9. [x] (done 2026-12-05: **https://webtan.webtan-game.workers.dev**; 3 accounts, 6 rewards, 2 Discord links, bot files
   and bug reports imported; three full games played on it with `SMOKE_ROOM=new SMOKE_URL=wss://webtan.webtan-game.workers.dev/ws pnpm lan-smoke`)
   **Owner:** `pnpm cloud-move` (tools/cloud-move.ts). It builds and deploys, prints the workers.dev address,
   copies the secrets from the home server's env files straight to Cloudflare (never printed, never on this PC's
   disk; PUBLIC_ORIGIN becomes the new address; a fresh ADMIN_TOKEN is kept in data/cloud.env for `pnpm reports`),
   reads the accounts database and the bot's and bug reports' files inside the home container (tools/cloud-dump.ts,
   read-only) and imports them (refused if the cloud already has accounts). Later code updates: `pnpm cloud-move
   deploy`. Rehearsed 2026-12-05 against Cloudflare's runtime on this PC with the real home data: import 200, a second
   import refused, bug reports and play counts readable; the rehearsal copy was deleted.
   - Do it when nobody is mid-game: running tables are not moved (they stay on the home server).
   - **Passkeys belong to a web address.** A passkey made on webtan.tail1d0aed.ts.net does not work on the new
     address: those players sign in once with their recovery code (or Discord), then add a passkey there. Today that
     is the two makers (both linked to Discord) and one more account.
10. [ ] Switch: Discord portal (interactions URL, OAuth redirect, Activity URL mapping, terms and privacy links),
    web app's server address, docs; home server kept as standby.
11. [ ] Then Discord verification with the new addresses (launch-kit/directory/verification.md).

## Notes found on the way

- The bot repeated its start-up work on each start (patch-notes check, slash-command registration). On Cloudflare
  the hub sleeps and wakes, so the bot now remembers when it last checked and which commands it registered
  (discord-bot.json) and skips both until they are due or changed.
- The security policy's reports so far (D244) are "inline script" from Discord's own client and a Firefox add-on,
  not from the game: nothing to change.
- Timers (the 2-second queue tick) may keep the hub awake; one always-awake hub still fits the free duration limit.
- A brand-new workers.dev name needs a few minutes for its HTTPS certificate: the first `pnpm cloud-move` deployed and
  stored the secrets, then the import could not connect. The tool now waits for the address (up to 20 minutes).
- `wrangler deploy` only asks for the workers.dev name in a real terminal: the first deploy of a new account is run by
  hand (`pnpm --filter @webtan/cloud exec wrangler deploy`).
- lan-smoke over the internet: a move can land just after the other player withdrew an offer; the server rightly
  refuses it. The smoke test now fails only on 20 errors with no progress in between.
- After `pnpm cloud-move deploy`, a running hub keeps the old code for up to 5 minutes (Cloudflare's code-update
  delay): check `/healthz` (`since` is the hub's start time) before testing a fix.
- Cloudflare refuses the global `fetch` called as a method of another object ("Illegal invocation"): always call it
  plainly or through a wrapper (D248). It broke Discord sign-in on the first live try.
- The hub's own console lines do not reach `wrangler tail`; its errors go to logs/server-errors-DAY.log instead,
  which `pnpm reports` fetches.
- Top-to-bottom check (D249): Discord players all arrive from Discord's few addresses, so per-address limits count
  them per account; files over 400,000 characters are split across rows (Cloudflare's 2 MB row limit); the web
  app's headers come from apps/web/public/_headers (regenerate with `pnpm exec tsx apps/server/src/cloudHeaders.ts`
  after changing hosting.ts); tables save every 10 s; idle game connections are not dropped.
- When the address changes: apps/server/src/site.ts (PUBLIC_SITE), apps/web/index.html (og:image), the Discord
  portal (four places), `pnpm cloud-move` again for PUBLIC_ORIGIN, and `pnpm discord-setup` to rewrite the
  Discord server's posts.

