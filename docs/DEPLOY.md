# Putting Webtan on the internet

One small server does everything: it serves the game's web pages and runs the tables. Friends open one web address,
press Online, create a table, and share its five-letter code.

## The budget is $0 (owner, 2026-12-01)

Every option below is free. Free tiers were checked on 2026-12-01; they change, so check again before relying on one.

### Free, now: from your own computer (`pnpm share`)

Tailscale Funnel gives this computer a public https address (`https://<computer>.<tailnet>.ts.net`). Passkey
accounts work on it. The game is online only while the computer is on and `pnpm share` is running.

One-time setup, in the Tailscale admin page (login.tailscale.com/admin):
1. **DNS**: MagicDNS on, and **HTTPS Certificates** on.
2. **Access controls**: allow Funnel for this computer. The admin page offers a button for it the first time Funnel
   is tried; it adds a `"nodeAttrs": [{ "target": ["autogroup:member"], "attr": ["funnel"] }]` entry.

Then, in the project folder:

```
pnpm share
```

It prints the address to send to friends. Ctrl+C closes it; nothing stays open. Accounts are kept in `data/` in
the project folder: back that folder up now and then.

### Free, always on (later): Cloudflare Workers

Cloudflare's free plan includes Durable Objects with SQLite and WebSockets, which is everything the server needs.
It means rewriting the server part (`apps/server`) for Cloudflare; the game rules and the app are unchanged. Free
limits (100,000 requests a day at the time of writing) are far above what a game among friends uses.

### Not used

| Option | Why not |
|---|---|
| Fly.io | No free tier for new accounts any more (about $5 a month). `fly.toml` is kept in case that changes. |
| Render (free) | Its disk is wiped on every restart: every account would be lost. It also sleeps after 15 quiet minutes. |
| Oracle Cloud "Always Free" | Needs a credit card to sign up, and the free size was cut in 2026. |
| Peer-to-peer | The hosting player could cheat, home routers often block it, and friends and accounts still need a server. |

## The container (any host that runs containers)

The `Dockerfile` runs the same server anywhere. A host must keep **one** copy running all the time (tables live
in memory), support WebSockets, give HTTPS, and keep a small disk at `/data` (accounts live there).

## Settings

The container sets sensible defaults; you normally change nothing.

| Setting | Default in the container | What it does |
|---|---|---|
| `PORT` | 8080 | The port the server listens on. Some hosts set this for you. |
| `PUBLIC` | 1 | Internet mode: no shared "LAN" table, only tables with codes. |
| `TRUST_PROXY` | (off) | Turn on (`1`) when the host puts a proxy in front (almost all do). Without it, every player looks like the same visitor and the per-visitor limits trip far too early. |
| `LOG_DIR` | /data/logs | Where game logs are kept, so a bug in an online game can be replayed. Put a small disk here if the host offers one; otherwise logs vanish on redeploy (harmless). |
| `LOG_KEEP_DAYS` | 14 | Game logs older than this are deleted. |
| `MAX_ROOMS` | 500 | Most tables at once. |
| `DATA_DIR` | /data | Where the accounts database is kept. Must be a disk that survives restarts. |
| `PUBLIC_ORIGIN` | (from each request) | The site's https address, for passkeys. `pnpm share` sets it for you. |

## Steps (the same idea on every host)

1. Create an app on the host from this repository. It finds the `Dockerfile` and builds it.
2. Set `TRUST_PROXY=1`.
3. Point the host's health check at `/healthz` (it answers `{"ok":true,...}`).
4. Deploy. Open the address, press Online, create a table, and join it from your phone using the code.
5. Before telling anyone: run through docs/RELEASE_PLAN.md section 1 ("before friends").

## Known limits (fine for friends, fixed before strangers)

- **Redeploying keeps the games in progress** (D159): running tables are saved to disk and restored on start;
  players' screens reconnect to the same table.
- **The site's code is sent compressed** (Brotli or gzip, made once per file in memory on first request, D209):
  nothing to set up; the first visitor after a deploy pays a moment of compression.
- **One server only** (see above). A second region or copy needs shared table storage first.

## Checking it from your computer first

```
pnpm build
pnpm --filter @webtan/server start
```

Then open http://localhost:8787. To try internet mode, set `PUBLIC=1` before the second command.

## Home server (the owner's Ubuntu box, always on)

`pnpm server` on the PC: asks once for the SSH login (saved in `data/server.txt`), adds an SSH key, sends the
committed code (`git archive`) to `~/webtan`, and runs `deploy/setup.sh` there. That script asks on the server for
the Tailscale auth key and the Discord Application ID and Client Secret (kept in `~/webtan/data`, never in chat or
git). It then starts `compose.yml` and runs `tailscale funnel --bg 8080` in the Tailscale container, which serves the game publicly at
`https://webtan.<tailnet>.ts.net`, and the game container. Both restart by themselves. To update, run
`pnpm server` again.

If the first run prints "Funnel is not enabled on your tailnet" with a link, open it, allow Funnel, and run
`pnpm server` again. In the Tailscale admin Machines page, turn off key expiry for `webtan` once. Troubleshooting on
the server: `cd ~/webtan && sudo docker compose logs --tail 50` (add `webtan` or `tailscale`).

## Going back to the previous version (rollback)

**Cloudflare (the live site, D273):** one line puts the previous version back (game files and server code
together; players' data stays as it is):

```
pnpm cloud-move rollback
```

Give it up to 5 minutes, then fix forward on `main` and `pnpm cloud-move deploy` again.

**Home server (standby):**
Every successful `pnpm server` tags the commit it sent (`deploy-YYYYMMDD-HHMM`, on Claude's machine). If an update
breaks something for players:

```
git tag --list "deploy-*" --sort=-creatordate
git checkout deploy-YYYYMMDD-HHMM
pnpm server
git checkout main
```

That sends the older code and rebuilds; accounts, tables and logs live in the server's data folder and are not
touched. Then fix forward on `main` and deploy again. (A save-format change is the one case to think about first:
check DECISIONS.md for the release before going back across it.)
