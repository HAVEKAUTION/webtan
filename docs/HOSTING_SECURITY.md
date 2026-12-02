# Is hosting at home safe? (owner 2026-12-03)

The owner is worried about security and privacy when the game is served from their home network and shown
through Discord. This is an honest account of the risk today, what reduces it, and when to rent instead. Not a
professional security audit (PRO_UPGRADE_PROMPTS Phase 4 is the next deeper look).

## 1. How it's set up today

- The game runs on a separate Ubuntu machine at home (not the owner's PC), inside Docker.
- It reaches the internet through **Tailscale Funnel**: the public address `webtan.tail1d0aed.ts.net` points at
  Tailscale's servers, which pass the traffic through an encrypted tunnel to the home server. No port is opened on
  the home router.
- Discord players reach the same server through Discord's own proxy.

## 2. What the public can and can't see

- **Your home IP address is not published.** Visitors connect to Tailscale's servers (and Discord players to
  Discord's), not to your house. Someone can't find your address from the game.
- **Only the game is reachable.** Funnel exposes one service (the game's web server); not your router, not other
  machines, not the server's SSH. Everything else on your network stays private.
- **Player privacy:** the server stores accounts (name, friend code, passkey public key or Discord id), friends,
  ratings, game logs. No emails, passwords, payment data or real names. Discord sign-in asks only for "identify"
  (id and display name). Crash reports carry no personal data (D168). This is all on the About > Privacy page.

## 3. The real risk

The one real risk is **a bug in our server code (or a library it uses) that lets an attacker run their own code
on the home server**. Then they'd be on a machine inside your home network, and could try to reach other devices
there. That's unlikely: the server is small, validates every message strictly (19 cheat attempts tested by `pnpm cheat-smoke`),
has rate limits, and runs no shell commands from player input. But "unlikely" isn't "impossible", so we limit the
damage if it ever happens:

| Measure | Status | What it does |
|---|---|---|
| Separate machine, not your PC | done | your personal files aren't on it |
| Runs in Docker | done | a break-in lands in a container, not the whole machine |
| Container runs as a non-root user, read-only files except `data/` | **to check / do** | much harder to escape the container |
| Home server on its own network (guest Wi-Fi / separate VLAN, if the router supports it) | **owner, optional** | even a full break-in can't reach your other devices |
| Automatic security updates on Ubuntu (`unattended-upgrades`) | **to check** | known holes get patched without you doing anything |
| Dependencies kept current; `pnpm audit` in the release checklist | **to do** | known library holes don't stay |
| Daily database backups, kept 14 days | done (D138) | a wipe or ransom can be undone |
| Secrets only in `~/webtan/data` on the server | done | the code repo holds nothing an attacker could use |
| Security audit (PRO_UPGRADE Phase 4) before opening the repo or a public launch | **to do** | fresh eyes on every input |

With the "to do" rows done, my honest view: **home hosting is a reasonable risk for a closed beta and a small
launch.** The cost of being wrong is limited to that one machine (and backups restore the game).

## 4. When to stop hosting at home

- When the game has many more players than the home connection handles (the load test, D175, says one machine
  copes with 300 tables; home upload speed is the likelier limit).
- If the owner simply doesn't want the risk on their network: that's a fair reason on its own.
- **Free option (keeps the $0 rule):** Cloudflare Workers + Durable Objects, free plan (ROADMAP "Scaling"). Nothing
  at home; global; but needs the server ported (rooms become Durable Objects, accounts move to D1). A real chunk of
  work, worth doing before a big public launch.
- **Paid option (only if the owner decides to spend):** a small rented server (VPS) runs our Docker container as
  is, a few dollars a month. Note: the owner's standing rule is $0 (memory), so this is the owner's call.

## 5. A second server with a friend (redundancy)

Two servers can't both be "the" server for the same accounts without extra work, because accounts, friends and
ratings live in one database. Options, simplest first:

1. **Cold standby (recommended to start):** the friend's machine runs the same container but stays off, and
   receives the nightly database backup. If the home server dies, the owner switches the address over (Tailscale
   Funnel on the friend's machine, plus the Discord URL mapping). Games in progress at the time are lost; accounts
   are as of the last backup. Simple and safe.
2. **Live failover:** both run, the database is copied continuously (e.g. Litestream to a free storage bucket),
   and a switch happens automatically. More moving parts; worth it only with many players.
3. **Cloudflare (section 4)** makes this question go away: no single machine to fail.

The friend's machine would face the same questions as section 3 (their network, their consent).

## 6. Owner's checklist

1. Decide: home server for the beta (my recommendation, after the "to do" rows) or rent/port first.
2. If the router allows it, put the home server on a separate network from your own devices.
3. Let Claude check the container settings and Ubuntu updates over SSH (no secrets shown in chat).
