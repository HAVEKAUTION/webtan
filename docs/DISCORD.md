# Webtan on Discord (Activity) — constraints and plan

## Status (2026-12-05): live, preparing for Discord's review
Webtan runs as an Activity from the owner's home server (docs/DEPLOY.md, "Home server"; D133–D136). Code:
apps/web/src/discord/ (detection, SDK sign-in, join screen), apps/server/src/accounts/discord.ts (code swap,
Discord-linked accounts), `rooms.forInstance` (one table per instance). Portal settings that must stay: Activities
on, URL mapping `/` → `webtan.tail1d0aed.ts.net`, OAuth2 redirect `https://127.0.0.1`, App Testers for friends
until Discord's review; OAuth2 redirect `https://webtan.tail1d0aed.ts.net/api/discord/callback` for Sign in with
Discord on the website (D160). Review material is ready (see "Things only the owner can do", step 5). The community
server plan is docs/DISCORD_SERVER.md.


*(The rest of this page is the original 2026-11-30 plan, kept for its constraints; O1 and O2 are built.)* Facts below come from Discord's developer docs (docs.discord.com, Activities section: How Activities Work,
Building an Activity, Networking, Local Development, Multiplayer Experience, Mobile, Layout, Production Readiness,
Enabling Discovery), read 2026-11-30. Anything marked **(verify)** was not stated outright in those pages.

## What an Activity is

The game runs as a web page inside an iframe in the Discord client (desktop, web, iOS, Android). People in a voice
channel (or a DM / text channel) launch it together. The page talks to Discord through the **Embedded App SDK**
(`@discord/embedded-app-sdk`), e.g. to learn who is playing.

## Hard constraints and what they mean for Webtan

| Constraint (Discord) | Impact on Webtan | Already OK? |
|---|---|---|
| All traffic goes through Discord's proxy at `<client id>.discordsays.com`. External hosts are blocked by CSP unless added as a **URL mapping** in the Developer Portal. | Client, assets and the game server must be reachable via mappings. We need no third-party hosts. | Yes: no external fonts, CDNs or images; everything is bundled. |
| Only WebSockets for realtime (no WebRTC, no WebTransport). Mappings accept `wss` targets. | Our protocol is one WebSocket at `/ws`: fine. | Yes. The client already connects to `/ws` on its own origin (`apps/web/src/session/net.ts`), which is what the proxy needs. **(verify)** that `/` → our host also proxies the `/ws` upgrade; otherwise add a `/ws` mapping. |
| HTTPS required on desktop/web. | Needs a real public host with TLS (or a tunnel during development). | No: today the server is LAN-only over HTTP. |
| Instances: everyone who launches the Activity together gets the same `instanceId`; a new one is made when everyone leaves. Docs recommend keying shared state by `instanceId`. | The server must host **many rooms**, one per `instanceId`, created on first join and dropped when empty. | No: the server has exactly one room today. This is the same work as "private rooms with friends". |
| Auth: SDK `authorize` → code → **our server** swaps it for a token with the client secret → SDK `authenticate`. Scope `identify` gives id, name, avatar. | Server needs one small HTTPS endpoint (`/api/token`) and the client secret kept server-side only. We use the Discord user id as the player id, their display name, optionally their avatar (from `cdn.discordapp.com`, which is allowed without a mapping). | No. |
| Don't trust client data (names etc.). | Server re-checks: player identity comes from the token, not from the client; names are sanitised. | Partly: the engine validates every action; identity checks are new. |
| Participants list + updates event (no scopes). | Lobby can show "people in this Activity" and auto-seat them. | No. |
| Layout modes: focused, picture-in-picture (small corner window), grid. Mobile safe-area CSS variables `--discord-safe-area-inset-*`. Orientation lock on mobile. | We need a tiny PIP view (whose turn, your points) and to respect safe areas. Landscape lock is probably best on phones. | Partly: phone layouts exist (D58), no PIP view. |
| `localStorage` restrictions in the iframe are not documented; cookies must be `SameSite=None; Partitioned`. | Our saves/settings use `localStorage`: wrap in try/catch and keep working without it. **(verify on a real client)** | No guard yet. |
| Hardware acceleration may be off (desktop): `encourageHardwareAcceleration()` shows a prompt. Mobile thermal-state events exist. | Fall back to the 2D board when WebGL is missing or slow; offer the prompt; lower 3D quality when the phone runs hot. | Partly: 2D fallback exists when WebGL is missing. |
| Proxy strips cache headers for `text/html`; use hashed asset names. | Vite already hashes asset names. | Yes. |
| Development: only the app's developer **team** can launch a not-yet-public Activity. Going public (Discovery, App Directory) needs the team owner's **identity and app verification**. Monetisation (premium apps/IAP) also needs verification. | Friends can only test if they're added to the team, until we verify and go public. | Owner action. |
| Policy text (Discord Developer Policy) could not be fetched. | Read before going public, especially naming, content and any monetisation. | Owner action. |

## Things only the owner can do (when we get there)

1. Create a Discord application in the Developer Portal (ideally under a **team**, so testers can be added).
2. Enable Activities, tick the platforms (Web, iOS, Android), set a placeholder redirect `https://127.0.0.1`.
3. Copy the **client id** (public) and **client secret** (keep private: it goes into the server's environment, never
   into the code or a chat).
4. Set URL mappings (`/` → our host) once we have one.
5. Later, if going public: identity and app verification. Ready for it (2026-12-05): Privacy Policy URL
   https://webtan.tail1d0aed.ts.net/privacy, Terms of Service URL https://webtan.tail1d0aed.ts.net/terms (D207),
   app icon `apps/web/public/icons/discord-app-icon.png` (1024x1024, D208), support: the Webtan Discord server
   (plan in docs/DISCORD_SERVER.md). Change the URLs if the hosting address moves.

I will give exact click-by-click steps at that point. None of this is needed until the online milestone below is done.

## Plan (in order)

**O1 — Rooms and hosting (needed for Discord *and* for friends anywhere):**
- Server hosts many rooms keyed by an id (invite code today, `instanceId` later); rooms expire when empty.
- One deployable bundle (server serves the built client, as it already does on LAN) on a host with HTTPS.
- Reconnect by player identity rather than browser id; stand-in bot already handles drops (D57).
- `localStorage` guarded; settings survive without it.

**O2 — Discord Activity:**
- Add the SDK behind a "discord" mode that only switches on when the page is opened inside Discord
  (`frame_id`/`instance_id` query parameters are present), so the normal web version is unchanged.
- Auth flow + `/api/token` endpoint; player identity = Discord user id; room = `instanceId`.
- Lobby auto-fills from the participants list; host = first in; bots fill empty seats as today.
- PIP layout, safe areas, landscape lock on phones, 2D fallback and `encourageHardwareAcceleration`.
- Rich presence ("Playing Webtan — 7 points, turn 12") via `setActivity` (optional).
- Dev loop: `cloudflared tunnel --url http://localhost:<port>` + a dev application, per Discord's local-development guide.

**O3 — After it works:** invite dialog (`openInviteDialog`), share a finished game's replay, ranked/AFK rules
(roadmap), then consider Discovery.

## Risks

- WebGL in some Discord clients may be slow or off: keep 2D first-class.
- Small screens and PIP: the HUD must degrade gracefully (we already have phone layouts).
- Our name and art are original (CLAUDE.md IP rules), which matters for a public listing.
