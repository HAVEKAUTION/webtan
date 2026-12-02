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

Owner creates it (free). Suggested channels:

| Channel | Who sees it | For |
|---|---|---|
| #welcome, #rules | everyone | what Webtan is, how to play (link the site and the Discord activity), fair-play rules |
| #announcements | everyone (only owner posts) | updates, patch notes ("what's new / what to look for") |
| #general, #looking-for-game | everyone | chat, finding players for a table (share table codes) |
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
3. **`pnpm bugs`** (to build) fetches new reports from the server over SSH into `bug-reports/`, one file each,
   named by date and a short title. Then the normal bug loop in CLAUDE.md: replay, failing test, fix, `pnpm check`,
   deploy.
4. **Status back to the tester:** the owner marks a report fixed (or Claude does via the same command); the
   #bug-reports post gets a reply "fixed in the update of <date>, please retest". Testers see their bug mattered.
5. The crash reports from D168 (`logs/client-errors-*.log`) are pulled by the same command, so crashes nobody
   reported still get fixed.

Triage: once a day during the beta. Order: anything that stops or breaks a game, then wrong rules, then phone
layout, then looks and sound.

## 5. Rewards for testers (owner's idea)

Cosmetics only, never gameplay (STRATEGY.md values). Granted by the server, so they can't be faked:

- **Founding Tester** calling card and emblem: everyone who played in the closed beta (owner adds their friend
  codes, or they enter a beta code once).
- **Bug Hunter** calling card: anyone whose report led to a fix (owner grants from the reports panel; the
  #bug-reports post can say who earned it).
- Maybe a **Beta island theme** (a board look) for testers who stayed the whole beta.
- These are never sold or given again after the beta: that's what makes them worth having.

Needs: server-side "granted" cosmetics (today cosmetics unlock from progress, D162 counts progress on the server;
add a small `grants` table and an owner action).

## 6. Owner's to-do for the beta

1. Create the Discord server and channels above; set up roles and AutoMod.
2. Make a webhook in #bug-reports (Server Settings > Integrations > Webhooks), and put its URL in
   `~/webtan/data/webtan.env` on the server as `BUG_WEBHOOK_URL=...` (never paste it in chat).
3. Write a short welcome post (Claude drafts it; owner edits it to sound like them).
4. Post in 2-3 communities (section 3).
