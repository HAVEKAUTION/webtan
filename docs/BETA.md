# Closed beta and community plan (owner 2026-12-03)

The owner's plan: a Webtan Discord server as the home for players and testers, a closed beta before any public
launch, and a bug pipeline that turns player reports straight into fixes. Companion docs: RELEASE_PLAN.md (what
blocks launch), HOSTING_SECURITY.md (is home hosting safe), DECISIONS.md D178.

## 1. Why a closed beta first

The game has more features than most indie launches (ranked, friends, cosmetics, achievements), but almost every
check so far ran on simulated phones and bots. Each round of the owner's own screenshots found real problems
(camera, stuck card, cut-off tips). Strangers will find more. A closed beta keeps those first bugs among people who
signed up to find them, and keeps the first public impression good.

- **Size:** 10-30 people to start, mostly playing in Discord, ideally half on phones.
- **Length:** 2-3 weeks, or until a week passes with no serious bug.
- **Exit:** the launch checklist in RELEASE_PLAN.md is done and the beta's bug list is empty of anything that
  breaks a game.

## 2. The Webtan Discord server

**The full plan (channels, roles, rules, moderation, build checklist) is docs/DISCORD_SERVER.md.** The table
below is the early sketch.

Owner creates it (free). Suggested channels:

| Channel | Who sees it | For |
|---|---|---|
| #welcome, #rules | everyone | what Webtan is, how to play (link the site and the Discord activity), fair-play rules |
| #announcements | everyone (only owner posts) | updates, patch notes ("what's new / what to look for") |
| #general | everyone | chat about the game (the server is kept minimal, D260) |
| #suggestions | everyone | ideas |
| #beta-info | Beta tester role | what to test this week, known issues |
| #bug-reports | Beta tester role (public after launch) | the in-game bug report posts here automatically (section 4) |
| #beta-chat | Beta tester role | testers talking |

Roles: Owner, Beta tester, Bug hunter (found a real bug), Player. Turn on Discord's built-in AutoMod (free) for
links and slurs. Two-factor for the owner account. Never give admin to bots you don't control.

The Webtan app (our Discord Activity) can be launched from any voice channel in this server, so testers play
right there.

## 3. Finding testers

People are hard to find; communities that like board games and indie games are the best bet. Always read each
community's self-promotion rules first; many allow it only on set days or in set threads.

- Reddit: communities for indie games, web games, board games played online, playtesting, and Discord activities.
  Post as "looking for playtesters", with a short clip or screenshots, not as an advert.
- Discord servers for indie developers and playtesting (many have a #playtest-requests channel).
- itch.io: a free page for the web version, with "closed beta, join the Discord" (itch has a playtesting
  community).
- Friends of friends: one tester who enjoys it often brings their group (it's a 3-4 player game).

What to post: one-line pitch, 3-4 screenshots (docs/showcase), "free, in your browser or in Discord, no
download", a link to the Discord server. Never the owner's real name or anything personal.

## 4. The bug pipeline (to build: RELEASE_PLAN 2c)

Goal: a tester presses one button; the bug arrives where Claude can reproduce and fix it, with no copy-pasting.

1. **"Report a bug" in the game menu** (and on the crash screen). The player types what happened (optional
   screenshot from their device). The game attaches automatically: the game log (every action, so `pnpm replay`
   reproduces it exactly), device and browser family, screen size, app version, platform (web/Discord,
   phone/computer). Nothing personal: no address, no email; the account's friend code only if signed in and the
   player ticks "you may contact me".
2. **The server stores it** in `data/bugs/` (size- and rate-limited like the error reports, D168) and, if the
   owner has set a Discord webhook (a secret in `data/webtan.env`, never in chat or git), posts a short summary to
   #bug-reports so testers see it was received.
3. **`pnpm reports`** (to build) fetches new reports from the server over SSH into `bug-reports/`, one file each,
   named by date and a short title. Then the normal bug loop in CLAUDE.md: replay, failing test, fix, `pnpm check`,
   deploy.
4. **Status back to the tester:** the owner marks a report fixed (or Claude does via the same command); the
   #bug-reports post gets a reply "fixed in the update of <date>, please retest". Testers see their bug mattered.
5. The crash reports from D168 (`logs/client-errors-*.log`) are pulled by the same command, so crashes nobody
   reported still get fixed.

Triage: once a day during the beta. Order: anything that stops or breaks a game, then wrong rules, then phone
layout, then looks and sound.

## 4b. A Webtan bot (owner 2026-12-03: "a bot that knows a user submitted a bug, it was verified and fixed, and
gives them a calling card")

A webhook can only post messages; it can't know who someone is or act for them. A bot can. We add a bot user to
our existing Discord application (the one that runs the activity), $0.

- **Who gets the reward is decided by the game server, not the bot.** Rewards belong to the Webtan account (some
  players use passkeys, not Discord). A bug report from a signed-in player carries their account; when the owner
  marks it fixed and verified, the server grants Bug Hunter on that account. The bot only mirrors it in Discord.
- **What the bot does** (via Discord's "interactions over HTTP", so our existing server answers it; no extra
  always-on process):
  - posts each new report in #bug-reports and updates it: received, confirmed, fixed in update X, verified;
  - gives the matching Discord **role** (Beta tester, Bug Hunter) to people whose Webtan account is linked to
    Discord (anyone who signed in with Discord, D160);
  - sends the reporter a **DM** when their bug is fixed ("please retest; your Bug Hunter card is unlocked");
  - slash commands: `/bug` (report from Discord, with a link to attach the game log), `/status <report>`,
    `/profile` (your player card), `/link` (connect a passkey account to Discord), and owner-only
    `/fixed <report>`, `/verify <report>`.
- **Order:** first the in-game report and webhook (section 4) and server-side grants (section 5), which already
  give rewards without a bot; then the bot for roles, DMs and slash commands.
- **Built (D237)**, in `apps/server/src/discordBot/`: forum post per report with status tags and replies, a DM to
  the reporter when fixed, roles (Founding Tester, Bug Hunter, Team, Owner) mirrored from the game every ten
  minutes, new patch notes posted to #patch-notes, and `/bug`, `/status`, `/profile`, `/mark` (team). It also
  builds the whole server (`pnpm discord-setup`, DISCORD_SERVER.md section 9). `/link` for passkey accounts: D243.
- Owner steps (now done by `pnpm discord-setup`, which asks for them on the server): Developer Portal > our app > Bot (create, keep the token secret: it goes in
  `data/webtan.env` on the server only), set the Interactions Endpoint URL to our server, invite the bot to the
  Webtan server with only the permissions it needs (Manage Roles, Send Messages).

## 5. Rewards for testers (owner's idea)

Cosmetics only, never gameplay (STRATEGY.md values). Granted by the server, so they can't be faked:

- **Founding Tester** calling card and emblem: everyone who played in the closed beta (owner adds their friend
  codes, or they enter a beta code once).
- **Bug Hunter** calling card: anyone whose report led to a fix (owner grants from the reports panel; the
  #bug-reports post can say who earned it).
- Maybe a **Beta island theme** (a board look) for testers who stayed the whole beta.
- These are never sold or given again after the beta: that's what makes them worth having.

Built (D185): the server's `grants` table; the owner gives Founding Tester (or Bug Hunter by hand) in Profile >
Account > Gifts, by friend code (since D265 also any single emote, calling card, emblem, title or board theme, and "Move an old account"; owners are set on the server by friend code, OWNER_FRIEND_CODES, or Discord account, OWNER_DISCORD_IDS); Bug Hunter is given automatically when a signed-in player's report is
marked fixed (`pnpm reports status <id> fixed`). The beta island theme is still an idea; the **Gilded** profile
theme (Legendary, D204) goes with Founding Tester. Both makers (Ri, tdQau) also hold `maker`: every emote and
theme, set on the server by hand and never offered in the panel (D202).

## 6. Owner's to-do for the beta

1. Create the Discord server, following the step-by-step checklist in docs/DISCORD_SERVER.md section 9.
2. Make a webhook in #bug-reports (Server Settings > Integrations > Webhooks), and put its URL in
   `~/webtan/data/webtan.env` on the server as `BUG_WEBHOOK_URL=...` (never paste it in chat).
   (Owner friend codes are done: both makers' accounts see Player reports and Tester rewards, 2026-12-05.)
3. Write a short welcome post (Claude drafts it; owner edits it to sound like them).
4. Post in 2-3 communities (section 3).
