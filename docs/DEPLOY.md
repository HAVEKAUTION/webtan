# Putting Webtan on the internet

One small server does everything: it serves the game's web pages and runs the tables. Friends open one web address,
press Online, create a table, and share its five-letter code.

## What you need to choose (owner)

1. **A host that runs containers.** Fly.io, Railway, Render, a small VPS with Docker or similar all work. It must:
   - support WebSockets (most do; check the plan you pick);
   - keep **one** copy of the server running all the time. Tables live in the server's memory, so the server must
     not be scaled to several copies, and must not "sleep" when idle (some free plans do; avoid those);
   - give HTTPS (nearly all do automatically).
   A game table is tiny. The smallest paid machine on any of these is plenty for hundreds of games at once; expect a
   few dollars a month. Check the host's current prices before signing up.
2. **A name and a web address**, after the naming check in docs/RELEASE_PLAN.md section 4. You can start on the
   host's free address (for example `something.fly.dev`) and add your own domain later.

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

## Steps (the same idea on every host)

1. Create an app on the host from this repository. It finds the `Dockerfile` and builds it.
2. Set `TRUST_PROXY=1`.
3. Point the host's health check at `/healthz` (it answers `{"ok":true,...}`).
4. Deploy. Open the address, press Online, create a table, and join it from your phone using the code.
5. Before telling anyone: run through docs/RELEASE_PLAN.md section 1 ("before friends").

## Known limits (fine for friends, fixed before strangers)

- **Redeploying ends the games in progress.** Players' screens reconnect, but their table is gone. Deploy when nobody
  is playing. (Later: save tables to disk and restore them on start.)
- **One server only** (see above). A second region or copy needs shared table storage first.

## Checking it from your computer first

```
pnpm build
pnpm --filter @webtan/server start
```

Then open http://localhost:8787. To try internet mode, set `PUBLIC=1` before the second command.
