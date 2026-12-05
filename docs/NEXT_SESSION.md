# Next session: start here (updated 2026-12-05)

**Priority order lives in docs/RELEASE_PLAN.md section 0 (and 0b for owner ideas).**

## Where Webtan stands (2026-12-05, end of the launch push; owner: "We will keep it at this for now")

- **Live:** https://webtan.webtan-game.workers.dev (Cloudflare, free plan). Home server updated too, on standby
  (it still holds old test accounts: wipe them first if it ever goes live again, D274).
- **Discord:** verification submitted by the owner, **waiting on Discord's review**. App Directory listing filled
  in (summary, long description, tags, English, support server = the Webtan server, now a Community server;
  media served from /media/; install link = Discord Provided Link, applications.commands only). When Discord
  approves: the owner switches Discovery on and may post the launch message (launch-kit/promo/launch-posts.md).
- **Accounts:** fresh start done; only riannaj (QDXJGEK5) and tdQau (YSCTFAN6) remain (D274).
- **Watching:** uptime alert set up (UptimeRobot on /healthz, docs/UPTIME.md); `pnpm reports` for bug reports,
  crashes, play counts and coming-back numbers (none yet).
- **Decided:** no free-plan meter, no donations, no paid tiers ever; launch with the art drawn in code and the
  credited Suno music, replaced over time with the owner's own work. Minimal promotion (owner's choice).
- **Parked (ask after launch numbers):** ideas to get solo players to bring friends (end-screen nudge, extra
  progress with people, a cosmetic for bringing a friend; never limiting solo).

**Steam (owner idea, 2026-12-05):** the layout is in docs/STEAM.md; nothing built. Waiting on the owner's three
decisions there ($100 fee, take-down risk and name, music licence). Phase 1 (a desktop build, also for itch.io) is
free and safe to start whatever is decided.

**What to do next session, depending on what the owner brings:**
1. Discord's verification answer: fix what they ask, draft replies.
2. "Patch time": `pnpm reports`, fix bugs (regression test first), then the next item in docs/audit/07 section 5
   (Season 1: music player and the owner's tracks, ranked season, weekly island).
3. An uptime alert: check /healthz and the Cloudflare dashboard; `pnpm cloud-move rollback` if an update broke it.

**History of this push, newest first:** D274 fresh start and uptime guide; D273 Quick play, Quick game,
coming-back counts, rollback; D272 the launch-and-beyond plan (docs/audit/07); D271 instant invites over one socket.

**D273:** Quick play (Multiplayer), Quick game (Solo), anonymous coming-back counts in `pnpm reports`,
`pnpm cloud-move rollback`. The free-plan meter (audit 07 item 3) waits: the owner wants to talk it through first,
together with ideas to get solo players to invite friends (never paid tiers; keep it minimal). Start the next
session by asking about that. Owner items before Verify: uptime alert, fresh start, then Verify and Discovery.

**D272:** launch and beyond plan: docs/audit/07-launch-and-beyond.md. Next for Claude, before the owner clicks
Verify (section 2): coming-back counts and first-game funnel, casual Quick play with bot fill, free-plan meter,
`pnpm cloud-move rollback`, one-click short game. Then the update rhythm in section 5.

**D270:** big files split (pure moves, all tests and browser tests pass); the owner's email
rewritten out of all commits (GitHub private address, force-pushed; backup bundle in data/). Owner: in GitHub
Settings > Emails, tick Keep my email addresses private and Block command line pushes that expose my email.

**D269:** readiness check for Discord verification: docs/audit/06-pre-verification-check.md
(what the owner does before Verify, what must happen before going public, what waits for patches). Next for Claude:
invites and presence down one socket instead of polling (free plan request allowance) before the public listing.

**D268:** verification paperwork (launch-kit/directory/) now points at the Cloudflare address;
Privacy names Cloudflare as host. Owner next: Teams > New Team, move the app, 2FA, then open App Verification and
report the checklist.

**D267:** the 5-6 player special building phase (RULES §4.4, owner: "do whatever is best"
after asking for the official rules to be followed closely). New 5-6 player games (solo and online) have it; old
logs and saves replay unchanged. Owner to try: a 5-player solo game, end a turn, watch the bots build, and press
Done on your own chance to build.

**Earlier (2026-12-05, D265):** owner gift desk in Profile > Account (owner only: by friend code or OWNER_DISCORD_IDS),
including "Move an old account"; D266 fixed the panels saying Not allowed on Cloudflare and moved Ri's passkey
account's rewards onto her Discord account (done 2026-12-05); help
book reorganised; Jimbob's sign removed.

**Earlier (2026-12-05, D263-D264):** security check done and live (docs/audit/ write-up pending: see D263 for the list);
rules check against the official FAQ done (D264, test/unit/rulesFaq.test.ts). The special building phase was done in D267 and the email rewrite in D270. Owner to retest: Discord sign-in inside Discord (proxy detection changed in D263). e2e: one test fails
per full run on a busy PC (friends, firstGame); each passes alone.

**In progress: the move to Cloudflare (D245-D248).** Live at https://webtan.webtan-game.workers.dev with the home
data imported (CLOUDFLARE_MOVE.md steps 1-9 done). The owner has made the four Discord portal changes; their first
tries failed with "Couldn't reach Discord" (D248: Cloudflare refuses `fetch` called as a method; fixed and live).
Next: the owner retests (website sign-in, Activity, /status), then step 10 (switch, home server as standby), then
Discord verification. Updates go out with `pnpm cloud-move deploy`; give Cloudflare up to 5 minutes before checking
(running hubs keep the old code until then; `/healthz` shows `since`, the hub's start time).

**Owner report, 2026-12-05 (second batch; in this order):**
1. (done D253) **Matches from earlier sessions are missing** after signing in (website, Discord). Cause: the Matches list
   (`webtan.recent.v1`) lives only in the browser, with full game logs, and a new address (or Discord's frame) has
   its own empty storage; the 16 KB account profile can't carry logs. Plan: a server match history per account
   (a row per finished online game for each signed-in player: date, players, placement, points, log name; the
   log itself is already kept 14 days), plus solo results pushed by the client as summaries; the Matches tab reads
   the account's list when signed in and offers the replay while the log is kept.
2. (done D250 + D257 + D261: My islands and saved rule sets follow the account too) **"New rewards" note every sign-in**: fixed in D250 (seen rewards travel with the account). Owner: check every
   such "seen/claimed" state is per account, not per browser (patch notes seen, first-game guide, tips).
3. (done D252) **One place at a time**: don't allow the same account in the browser and a Discord voice channel at once (risk
   of double seats and odd states). Design: the server keeps one game connection per account; a second one asks
   "Playing somewhere else. Play here instead?" and the first gets "You opened Webtan somewhere else".
4. (done D256) **Map workshop hub**: rename and rebuild "Map shelf" into one place holding the map builder, players' maps,
   the featured maps (owner: "3 weekly made maps") and the shelf. The builder is hard to find today.
5. (done D255) **Custom turn timer**: any time in seconds or minutes, not only the list.
6. (done D255) **Game-styled dropdowns**: replace the browser's own dropdown lists with the game's look everywhere.
7. (done D254: the roll glow, cut short by the next roll, stayed on) **Off-coloured hexes again** (in Discord: a Hills and a Forest hex looked different from the others). Find the
   root cause this time; owner wonders whether separate colour definitions are to blame. Check the theme's tile
   colours, the per-tile tint/variation and textures, and the Discord WebView's colour handling.
8. Owner wants Discord app verification only once the game feels stable.
Owner confirmed: launching in a voice channel goes to the menu ("very nice! this is what I was wanting!").

**Owner ideas, 2026-12-05 (not started; do after the move):**
1. (done D260, owner runs `pnpm discord-setup` to apply) **Keep the Discord server minimal**: playing and bug reporting only. Remove the looking-for-game side (channels,
   pings). If there are server events at all, the only one is the weekly cup that is running. Owner: an overcrowded
   server is something "no one likes". Touches discordBot/plan.ts (channels and roles) and `pnpm discord-setup`.
2. (done D259) **Pieces left**: show how many roads, settlements and cities a player still has (RULES: 15 / 5 / 4), so nobody
   saves up for a piece they cannot place. Near the build buttons or the building-costs card; greyed build button
   when none left, with the reason.
3. (done D262) **Discord Rich Presence in depth** (Developer Portal > Rich Presence art assets + the SDK's setActivity): what
   shows on a player's profile while they play (menu, solo vs bots, online table, ranked, the cup; turn and score;
   party size and a join button). Research Discord's current Activity presence rules first.
4. **A nicer web address** than webtan.webtan-game.workers.dev. Free options only ($0 rule): rename the worker
   (address is <worker>.<account-name>.workers.dev; the account name can be changed once in the dashboard), so for
   example play.webtan-game.workers.dev. A real domain (webtan.gg or similar) costs about $10-30 a year: owner's
   call. Any change means the Discord portal URLs and PUBLIC_ORIGIN change again, and passkeys are tied to the
   address, so settle the address before launch and before Discord verification.

### Handover at the end of the 2026-12-05 session (D195-D209, all deployed)
Done:
- **Looks:** ships rebuilt and sailing bow first, Jimbob's buzz cut (D196); plank frames on every panel and New
  game as a table setup over the island (D197); 12 player colours and the robber as a hooded bandit, in 3D and 2D
  (D198, D200); Neutral tone mapping so wheat and forest keep their paint (D199); the lobby in the same style and
  the island clear of the phone's tool rail (D206); menu panels as full sheets on phones, a bigger menu on big
  screens (D205); profile name plate and seven profile themes with rarity (D204).
- **Emotes:** six islanders, one per kind of island (Farmer, Shepherd, Lumberjack, Miner, Brickmaker, desert
  Nomad), CSS-animated emotes, an emote deck of 8 and a collection with rarity in Profile > Emotes; the in-game
  picker shows the deck (D201-D203). Rarity (Common, Rare, Epic, Legendary) also on calling cards, emblems,
  titles and themes.
- **Invites** pop up on the main screen (D196).
- **Release steps:** anonymous play counts and the crash-free rate in `pnpm reports` (D200); Discord server plan
  (docs/DISCORD_SERVER.md); /privacy, /terms, /fair-play, /credits pages (D207); app icons, manifest, link
  preview, Discord app icon (D208, `ICONS=1 pnpm e2e icons` remakes them); security and speed check: path check
  fixed, hardening headers, Brotli code (about a quarter of the download) (D209, docs/audit/03-security-and-speed.md).
- **Server state:** OWNER_FRIEND_CODES holds both makers' codes; Ri and tdQau hold Bug Hunter, Founding Tester
  and `maker` (every emote and theme). Keep both accounts in the fresh-start wipe.

**Start next session with, in order:**
1. The owner's retest (phone, Discord): especially that the Discord Activity still loads with compressed code.
2. **Done this run (2026-12-05):** custom matches, all ten (docs/audit/04-custom-matches.md: D212-D222); D223
   centred, tabbed New game / table setup with a picture island picker (`ui/SetupShell.tsx`, `ui/MapPicker.tsx`);
   D224 Cup tab tidied; D225 roll history (`stats.recent`) and the end-of-game Stats tab (`ui/gameStats.ts`).
   D226 ranked opens after 3 games + the returning-fans page. D227-D228 reliability mark on player cards, and as a dot
   in lobbies and open tables. D229 quicker turns (Roll for me, End turn glows, Again for bank trades).
   **The audience queue is done (items 1-7). D230-D231: board visual pass, round 3 A-G all built (phone Tools
   fold, bigger cards, new dice, disabled buttons, desert and hills, pale-colour outlines, costs card).**
   **Owner notes 2026-12-05 (RELEASE_PLAN 0b and 0c):** dice cosmetics; an emotes folder; a launch kit for the
   Discord server, developer portal and promotion (`launch-kit/`); verification needs a developer team (owner)
   and a reread of /terms and /privacy. The whole app gets a style overhaul when we reach the Discord server and
   verification, and the kit is made from that look.
   **Style overhaul started (owner "go ham"): first pass D232, `apps/web/src/system.css` (tabs, sliders, switches,
   dropdowns, buttons in one style). Next passes listed in 02-visual-review.md round 4. Owner then reviews what
   else is needed.** D233: the finish screen's XP bar climbs from before to after; boxes inside panels in one
   style. Dice colours wait for dice cosmetics (owner). D234: empty profile tabs with
   a picture and Play a game; main menu buttons with pictures. D235: the game menu folds
   Settings and the bug tools away, Leave always in view. D237: the Discord bot (apps/server/src/discordBot/) and `pnpm discord-setup`. D236: launch-kit/ (emotes folder,
   Discord art, directory covers, screenshots, listing and promo texts), `KIT=1 pnpm e2e launchKit` remakes it. Known flaky e2e: firstGame sometimes fails under
   the full suite's load and passes alone.
   **Audience-research queue, owner said "go ahead" 2026-12-05, work down it in order** (status in
   docs/audit/05-audience-queue.md): (a) ranked opens after 3 finished games; (b) "Coming from the board game?"
   page for returning fans; (c) reliability mark (share of online games finished, shown on player cards and in
   lobbies); (d) quicker turns (fewer clicks for the commonest actions); then (e) the visual pass on the board
   (memory: visuals are what holds Webtan back most).
3. **The Discord bot is built (D237)** and builds the server: owner makes an empty server and runs
   `pnpm discord-setup` (DISCORD_SERVER.md section 9). Built on the real server 2026-12-05 (D239-D241), invite https://discord.gg/PT4KTwfZhQ;
   onboarding on, slash commands confirmed working by the owner. D242: verification answers drafted
   (launch-kit/directory/verification.md); owner: team, 2FA, identity check, then the form. D243: `/link` and the
   server invite in Settings > Help.
4. Small leftovers: ~160 per-model 3D colours (props.ts, seascape.ts, jimbob.ts) move into THEME as models are
   kept; online emote ownership isn't checked by the server (harmless); a CSP (report-only since D244: read `pnpm reports` for "CSP would block" lines after some Discord play, then enforce); zod 3
   in Discord's SDK (accepted, D209).

Waiting on the owner: retest; Webtan Discord server and bug webhook; Discord portal (app icon, privacy and terms
links, App Testers); new music tracks (then the music player, RELEASE_PLAN 0b); network separation for the home
server; testers; the fresh-start wipe (keep Ri and tdQau).

Answered by the owner 2026-12-05: low power mode not needed for the beta; custom maps, map editor and size slider
stay after release (can be brought forward); music can wait; no legal wording shown in the game or docs for
players, just comply quietly.

### Handover at the end of the 2026-12-04 session (D187-D194, all deployed)
Done: fonts (Fraunces + Nunito), Settings in tabs with What's new (`apps/web/src/patchNotes.ts`: add an entry with
every release), CC0 assets allowed (docs/ASSETS.md), seamless music (two decks) now Opus 48k / AAC 64k (originals in
`apps/web/audio-src`, recipe in docs/MUSIC.md), quieter sea, interface size slider, readable About pages, trade desk
"Look at the board", tutorial reward (First chart), quick chat out of the banners with 12 sheep-mascot emotes (5
earned, `progress/emotes.ts`), toolbar 9 -> 5, Multiplayer tabs Casual / Ranked / Friends with invites on the
inviter's row, audit Phase 1 (docs/audit/00-overview.md, baselines via `pnpm e2e perf`).

**Start next session with, in order:**
1. Read the owner's retest feedback (phone and Discord screenshots) and fix what they found.
2. **Visual review** (RELEASE_PLAN 0, step 2): screenshot every screen on phone and computer, mark each item "fix in
   code" or "replace with CC0", owner ticks priorities. Use real reference images when redrawing (owner asked),
   starting with the sheep emotes. First enabler: move the ~200 3D colour literals into one Theme object
   (audit 00-overview section 5.1). Then panels in the trade-desk style, then profile themes (RELEASE_PLAN 0b).
3. **Audit Phase 2 first pass done (docs/audit/01-beta-readiness-gaps.md); done since: build id on page and reports, deploy tags + rollback (DEPLOY.md); still open: crash-free session rate. Then Phases 2-3** (docs/upgrade/PRO_UPGRADE_PROMPTS.md brief, pasted by the owner 2026-12-04): beta-readiness
   gaps with sources, then one doc per area in docs/audit/, then docs/audit/ROADMAP-to-beta.md, then STOP and review
   with the owner. Owner answers already given: browser + Discord, PC + mobile (iOS home-screen works), no date,
   release only when nothing would drive players away.
4. Small known leftovers: `bots/heuristic.ts` is 373 lines
   (done: heuristic.ts + plan.ts);
   3D colours: world light, sea and pieces are in THEME (ui/theme.ts); the ~160 left are per-model (boats, lighthouse, huts, wreck in props.ts, seascape.ts, jimbob.ts) and should move as each model is kept or replaced in the art pass; online emote ownership isn't checked by the server (harmless).
5. Waiting on the owner: new Suno tracks (then the music player, RELEASE_PLAN 0b), Webtan Discord server and bug
   webhook, owner friend code, reading the Terms page, the fresh-start account wipe before testers (keep the accounts Ri and tdQau: they hold Bug Hunter and Founding Tester, D200).

Dropped by the owner: animation speed setting. Deferred: living island / off-turn fun. Noted: low power mode.

## 2026-12-04: where things stand

Owner direction (D178): closed beta via a Webtan Discord server, bug pipeline, tester rewards, one UI style like
the trade desk, smoother audio, build spots visible, terms page, home-hosting safety. See docs/BETA.md and
docs/HOSTING_SECURITY.md.

Done (D179-D186): in-game Report a bug + `pnpm reports`; font samples at `/?fonts`; build spots show through
scenery; seamless sea/wind loops and music loop fades; container runs as uid 1000 with no capabilities (checked
live); Terms tab draft; Founding Tester / Bug Hunter rewards granted by the server (owner panel; Bug Hunter on a
fixed report); cheaper table saves; first `pnpm audit` (server clean).

Waiting on the owner:
1. **Pick a font** at https://webtan.tail1d0aed.ts.net/?fonts (A, B, C, or a mix). Then: bundle only that pair,
   make it Theme tokens, and restyle every panel like the trade desk, screen by screen with owner sign-off.
2. Read the Terms tab (About > Terms) and say what to change; decide the under-13 line.
3. Discord server + #bug-reports webhook (`BUG_WEBHOOK_URL` in `~/webtan/data/webtan.env`, never in chat).
4. Friend code for `OWNER_FRIEND_CODES` (turns on Player reports and Tester rewards panels).
5. Network separation for the home server (guest network or the OptiPlex router, HOSTING_SECURITY 3 and 5b).
6. Audio loudness by ear (the loops are smoother now; is the sea too loud or quiet next to the music?).

Next to build without the owner: Discord bot (BETA 4b) once the server exists; PRO_UPGRADE phases 4, 9-11.


## Start here: docs/RELEASE_PLAN.md (the launch list, in order)

## 2026-12-03: where things stand

Done (D158-D167): counter-offer desk fixed; games survive restarts/deploys; Sign in with Discord on the website;
ranked matchmaking queue; server-counted XP/achievements on player cards; report a player + owner reports panel;
`pnpm fuzz:all` (every core; a million games ~50 min); close-to-winning horn; vote to pause; wind on trees, wheat
and windmills; RULES §11.3 stalemate (found by the million-game run).
Later the same day (D168-D173): browser crash reports to the server log; `pnpm load-test`; quick chat (set phrases,
mute); anti-collusion flags in the owner's reports panel; Multiplayer menu with Open tables (Public table in the
lobby); guided first game for newcomers; distinct build sounds.

Owner actions waiting:
1. Discord portal > OAuth2 > Redirects: add `https://webtan.tail1d0aed.ts.net/api/discord/callback` (D160).
2. After the account wipe, send your friend code: it goes in `OWNER_FRIEND_CODES` in `~/webtan/data/webtan.env`
   on the server (then `pnpm server`), which turns on the Player reports panel for you (D163).
3. Phone screenshots for the layout pass (RELEASE_PLAN 1.7); Discord listing (1.8).

Next to build, in order: phone layout pass (needs screenshots), load test many tables (1.9), uptime alert + browser
error reports (2.3), quick chat (2.4), anti-collusion flags (2.5), guided first game (2.6), the menu shape
(Solo > Campaign/Bots, Multiplayer > Open tables/Code/Ranked) once those exist, then campaign/lore (with the
owner, carefully) and expansions.

## 2026-12-02 (late): where things stand

Done today: D142-D149 (N-for-anything trades, Hard bots 34%, player cards, tracker off by default, 3D dice,
boats apart, trade desk redesign, ranked tables + AFK penalties, leaderboard). Next for competitive play, in order:
1. Matchmaking queue for ranked (join a queue, the server seats 4 by rating) so ranked doesn't need a host.
2. Server-counted XP/achievements (today only ratings are server-side; XP is counted on each device).
3. Seasons (reset/decay), and a rating on lobby names.
4. Map editor, seed generator and size slider; extra board themes; expansion-style modes (owner's taste needed).
Before launch: wipe all accounts (owner), and add "Sign in with Discord" on the website so one identity works everywhere (D153).
Owner to retest: 3D dice, the trade desk (incl. a bot's offer to you), a ranked game with 3-4 signed-in friends.

## Latest state (2026-12-01, late): Webtan is LIVE on Discord, read this first
- **Working and tested by the owner in a real Discord client:** launching Webtan from a voice channel's Activities
  (rocket), Discord sign-in (Authorize), landing in the activity's shared table, playing.
- **Hosting:** the owner's Ubuntu home server, always on, $0: `https://webtan.tail1d0aed.ts.net` (Docker +
  Tailscale Funnel, D135). Update it from the PC with `pnpm server` (sends committed code over SSH, rebuilds,
  restarts; accounts kept). Login saved in data/server.txt; Claude can run `pnpm server` itself.
- **Discord app:** id 1577161528669642812. Portal settings done: Activities on, URL mapping `/` →
  `webtan.tail1d0aed.ts.net`, OAuth2 redirect `https://127.0.0.1` (required, or sign-in fails with
  "Missing redirect_uri"), installed to the owner's account/server. Keys are in ~/webtan/data/discord.env on the
  server only. Friends must be added under App Testers until Discord reviews the app.
- **Done 2026-12-02 (D137):** Discord opens the normal menu (Play with this channel), profile works in Discord,
  motion Full by default, calmer robber targets, Full screen button. **Superseded plan below:** a Discord home screen instead of the instant table (D136 plan):
  1. Big "Play with this channel" (the shared table, shows who is already there), Profile, Practice vs bots,
     How to play.
  2. Make profile/progress work inside Discord: cookies are blocked in Discord's frame, so send the Discord session
     token (already returned by /api/discord/token) as an `Authorization: Bearer` header on /api calls and accept
     it in accounts/api.ts; cloud-sync progress so Discord and web are the same account.
  3. Test in Discord with the owner (picture-in-picture, phone, a friend as App Tester).
- Then the owner's "Later" list in docs/ROADMAP.md ("Later (owner list, 2026-12-01)").

---

# Older notes (2026-12-01)

## Latest state (2026-12-01): read this part first
## Latest (2026-12-01, round 3): owner playtest notes are in docs/ROADMAP.md under "Owner playtest notes, round 3".
Start with A (turn clock extra-time bug, discard on 7), then B. The friends screen below comes after.


- **Budget is $0, always** (D123). Hosting: `pnpm host` (Tailscale network, http) or `pnpm share` (public https via
  Tailscale Funnel; owner must turn on HTTPS Certificates + allow Funnel once). Cloudflare free plan is the
  always-on path later (needs apps/server ported). Fly.io dropped.
- **Done:** passkey accounts (D120/D121, e2e/account.spec.ts), name filter (D122), host remove, About pages,
  main-menu "N online / in region / playing" (apps/web/src/online/activity.ts).
- **Next: the friends screen.** Server is done and tested: apps/server/src/accounts/friends.ts and the
  `/api/friends*` endpoints in accounts/api.ts (GET /api/friends; POST add|accept|remove|block|unblock|invite|
  dismiss with `{code}`; invite also `{table}`). Build a Profile "Friends" tab (signed-in only): your friend code,
  add by code, incoming/outgoing requests, list with online + "Join" when a friend has a table, invite from the
  online lobby, block list. Poll GET /api/friends every 30 s while open; show invites as a menu banner.
  Then: an e2e test with two browser contexts (pattern in e2e/account.spec.ts), DECISIONS row, ROADMAP tick.
- After that, toward 1.0: other players' showcases in lobby/end screen, opponent-turn animations, profile
  comments with moderation (RELEASE_PLAN), quick match by region.

---

# Next session: start here (written 2026-11-30)

Read this first, then docs/ROADMAP.md ("Where we are" + "Next up"), docs/DECISIONS.md (D61–D75),
docs/STRATEGY.md and docs/DISCORD.md.

## Polish and release prep, 2026-12-01 evening (latest; read this first)

Owner asked for a tips switch, crossed-out corners, no overlaps, a full-screen profile with a rewards track, a look at
every doc, a player's-eye pass, and the start of online release. Done (D112-D118), committed, check (302) and e2e (22)
green:
- Tips tick box (Settings and the in-game Game menu on Esc); crossed-out corners in setup and when building (D112).
- No overlaps: one bottom row, own bands for notes/status/tip; layout audit at 6 sizes, also while bots play (D113).
- Profile screen with tabs and the free Voyage track (D114, D115). Shells hidden.
- Hosting ready (D116): Dockerfile, PUBLIC/TRUST_PROXY/LOG_DIR, /healthz. docs/DEPLOY.md, docs/RELEASE_PLAN.md.
- Menu music "The Governor's Court" (D117). New game screen folded to basics + More options (D118).
- Waiting on the owner: pick a host; the public name; accounts in or out (RELEASE_PLAN section 7).
- Next for me: RELEASE_PLAN stage 1 list (host removes a player, credits page, privacy note), then opponent-turn
  animations.

## Owner playtest fixes 2026-12-01 (earlier)

Owner asked for exits everywhere, working volume, phone fixes, a living ocean on phones, finer zoom, a richer
profile and a whole-game assessment. Done (D106-D111), all committed, check/e2e green:
- Knight is always your choice; chance only on a 7 (D106, engine 0.3.0).
- Close button + Esc on every panel; in-game sound panel with sliders; music volume via Web Audio (D107).
- Phone layout: seat setup, profile button, one-line tips, compact banner moments (D108).
- Zoom: + and - keys, finer wheel, closer view, pan out to Jimbob's islet when zoomed in (D109).
- Motion setting (Follow device / Full / Still): Reduce Motion on phones was freezing the sea (D110).
- Richer profile: player card, title, play style, finishes, form, per-game averages (D111).
- docs/upgrade/ASSESSMENT.md: scores per area, what's left, release checklist. Next, in its order: hosting,
  opponent-turn animations, split ui/Game.tsx, 3D colours into the Theme.
- Ask the owner: does the sea move on their phone with Motion set to Full? (Only emulation-tested.)

## Overnight 2026-12-01

Done overnight (D86–D105), all committed; `pnpm check` (276 tests), `pnpm e2e` (6), `pnpm fuzz` (2,000 games),
`pnpm lan-smoke` and `pnpm cheat-smoke` (19/19) green:
- Online tables with join codes (D86), security pass (secret reconnect tokens, hidden seed, message validation, per-address
  limits, reconnect race fix: D87, D95, D98), provably fair dice (D96).
- Rule book (D88), friendly robber (D89), XP/levels/achievements/recent games (D90), Hard bots (D91), colour-blind palette
  (D92), pass-and-play curtain (D93), beginner tips (D94).
- 5–6 players on a large island (D97), duel preset for 2 players (D103), island size setting (D104), harbour rates on
  your cards (D105). Docs (README, TESTING, SETUP, ARCHITECTURE, UX, roadmap header) brought up to date.
- Watch: one `pnpm e2e` run had a single failure that 21 repeat runs could not reproduce (timing flake in one of the
  six tests). If it recurs, run with `--repeat-each=5` and read test-results/ for which one.
- Turn timer time bank (D101) and idle stand-in with "I'm back" (D102).
- Upgrade-pack audit items: damaged saves set aside with a message (D99), reduce-motion calms the 3D board (D99), keyboard and
  screen-reader placement on the flat board, focus ring, contrast fixes (D100), clean console (favicon, Three deprecations).

Next, in order: remaining roadmap items worth doing before hosting (player cards while loading, trade panel 2.0, map
editor / custom map sizes, split tiles), then deploy (one HTTPS host), then Discord, then expansions.
docs/upgrade/PRO_UPGRADE_PROMPTS.md stays uncommitted; its useful parts are being applied as ordinary audit work (D98–D100).

## Update 2026-12-01 (earlier)

Done: sound + music (D76), Jimbob modelled and fishing (D77), build feedback (D78), main menu + profile + wordmark/loading screen (D79).
Next, in order: explain-mode glow on everything clickable; sailing ships; the soul pass (living island, big moments);
watchable opponent turns; online tables (then profiles/stats/achievements/XP/match history, see ROADMAP wishlist); the game
variants (owner's house robber, split tiles, 5-6 players, expansion-style modes). docs/upgrade/PRO_UPGRADE_PROMPTS.md is last of all.

## Owner's requests from 2026-11-30 (items 1-2 done)

1. Jimbob: done; see ART_DIRECTION.md, "Jimbob".
2. **Proper main menu**, online-first, like the big web clients: Play online / Create a table / Join with a
   code / Play against bots, your name + colour remembered, settings in one place, the island slowly turning in
   the background. Local options fold into it. Must still work fully offline.
3. **Explain mode glow**: while it is on, everything clickable pulses: tiles, ports, roads, settlements,
   cities, number tokens, banners, buttons.
4. **Ships that sail**: sails fill and flap with the wind, the hull heels and leaves a wake, speed varies with
   the gusts. Split the sail from the merged hull mesh so it can animate.
5. **"Soul" pass after the main menu** (owner: "it feels like it is missing something... some form of soul").
   See below.

## The "soul" pass: what's missing and the plan

The game is correct, readable and good-looking, but it doesn't yet feel *alive* or *personal*. The gap is
mostly sound, life on the island, and moments. Suggested pieces, in order of impact:

- **Sound**: the biggest gap by far. Soft ambient sea and birds; wooden clacks for placing pieces; dice rattle
  and tumble; a coin/rustle for cards; warm chimes for points; a short fanfare for the win. Volume and mute in
  settings. Our own or CC0-licensed sounds only.
- **Music**: one or two calm acoustic loops (folk/guitar) that duck under game sounds.
- **The island lives**: sheep wander and graze, windmills turn with the wind, smoke from kilns and cities,
  birds over the sea, the fisherman fishing. A gentle day/evening light shift over a long game.
- **Moments**: rolling a 7 darkens the sky for a second; Longest Road / Largest Army get a banner sweep; the
  winner's pieces glow and fireworks over the island; the final screen tells the game's story (biggest trade,
  unluckiest number, who robbed whom most).
- **Personality**: bots with names and small quips (in the log/emotes), a friendly tone in all text, tiny
  surprises (the fisherman, a whale breaching rarely, a seagull stealing a fish).
- **Tactile UI**: cards slide from the tile to your hand when produced, buttons press like wood, sounds on hover.

## Then, as agreed

Watchable opponent turns (M4), O1 online tables + hosting, O2 Discord, M5 polish (game-over screen, help book,
colour-blind palette, settings memory, browser test). Money rule: never paywall play (D70).

## Housekeeping

- Never commit `TradeOfferPLUSOtherUIREFIMAGE.png` or `catan-tile-ref.jpg` (third-party images, reference only).
- The owner often has `pnpm dev` running already; use their server on :5173 rather than starting another.
- Testing a new local game overwrites the owner's save: back up `webtan.save.v1` in localStorage first and restore it.

## Sound and music plan (owner 2026-11-30: no money spent)

**Sound effects: free, two sources.**
- Made in code with the Web Audio API: waves and wind (filtered noise), wooden clacks, dice rattle, card
  rustle, chimes and the win fanfare. No files, no licences, tiny download, and every sound can be tuned.
- CC0 (public-domain) packs for anything code can't make well: Kenney.nl audio packs, Freesound (CC0 filter
  only), OpenGameArt (CC0 only). Record each file's source and licence in `docs/CREDITS.md`.

**Music: owner's idea, a mood per island type.**
- Each biome/map gets its own playlist (temperate isle, desert, jungle, frozen, and so on), chosen from the
  board's biome with a crossfade. The code is ready for any number of tracks per biome.
- The owner wants AI-made tracks (e.g. Suno) with a twist inspired by favourite bands. Rules for that:
  - Never use the original board game's name in titles, prompts or files (IP rule). Describe the mood and
    the genre ("90s grunge, heavy and slow"), not "a version of <band>": many tools block artist names, and
    copying a specific band's sound or songs is a legal grey area.
  - Check the tool's terms before shipping. Some free tiers only allow non-commercial use and keep ownership,
    and a public game with donations may not count as non-commercial. Keep a note of the plan and terms used
    for each track in docs/CREDITS.md.
- Settings: separate volumes for music and effects, mute, and "music off" by default on phones.
