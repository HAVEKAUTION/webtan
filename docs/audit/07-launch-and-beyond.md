# Launch and beyond: the last check, the update plan, and getting noticed (2026-12-05, D272)

Owner: "before we verify and publish ... do another full analysis, taking into account the next future updates and
patches, what they should be and how we should go about it. Consider user comfort, retention and longevity ...
then a plan to gain traction on and off Discord. I want minimal conversation with users; I will update when I can,
otherwise maintain it and do better graphics, assets, music and cosmetics."

Read with: 06-pre-verification-check.md (field by field readiness, all Ready since D271), RELEASE_PLAN.md (the long
list), DISCORD_SERVER.md (the community side).

---

## 1. Where Webtan stands, honestly

**Strong already:** a complete, tested rules engine (official FAQ checked, 5-6 player rules), bots at four levels, a
3D island that runs on phones and in Discord, accounts without passwords, friends and instant invites, ranked with a
queue, a weekly cup, featured maps, a map workshop, 49 cosmetics, emotes, achievements and Voyage levels, anonymous
play counts and crash reports, and hosting that costs $0 and needs no one at home.

**The real risk is not quality, it is emptiness.** A new player who clicks Online and finds no one leaves and does not
come back. With a small audience, the online side will be quiet most hours. Three things follow:

1. **Solo against bots is the product** for most visits. It must be the smoothest path in the game.
2. **Discord voice channels are the natural home for online play.** People already in a call start an Activity
   together; they bring their own opponents. That is the one place where "nobody's online" does not apply.
3. **We cannot see whether people come back.** Play counts show visits and games, not returning players. Every
   decision after launch is a guess until that is measured (anonymously).

On the owner's doubt that anyone will play: a free, polished game in Discord's Activity list, with no ads and no
pressure, has a fair chance of finding a few regular groups. That is a good outcome for a game like this, and
everything below is built to work for 5 players or 5,000 without the owner having to talk to anyone.

---

## 2. Before clicking Verify (in this order)

### Claude (small, about one session together)

| # | Item | Why |
|---|---|---|
| 1 | **Done (D273).** **Coming-back counts:** anonymous "returned after 1 day / 7 days / 30 days" and a first-game funnel (opened, started a game, finished it, played a second), shown by `pnpm reports` | The only way to know if updates work. Same privacy as today's counts: an event name and a day total, no ids (the "first seen" day stays in the player's own browser) |
| 2 | **Done (D273).** **Quick play (casual):** one button that seats you at an open public table, or opens one; empty seats become bots after about 45 seconds, and a person arriving later can take over a bot's seat in the lobby | Fixes "nobody's online" for strangers. Today a stranger has to find an open table or host one and wait |
| 3 | **Dropped for launch (D274): no meter, no donations; revisit if the allowance is ever hit** (with ideas to get solo players to bring friends; no paid tiers). **Free-plan meter:** the hub counts its own requests and messages per day; `pnpm reports` shows them, and the bot posts in the private studio channel at 70% of the free allowance | So a sudden rush is seen before the site stops for the day |
| 4 | **Done (D273).** **One-command rollback:** `pnpm cloud-move rollback` (Cloudflare keeps earlier versions) | If an update goes wrong at night, going back is one line |
| 5 | **Done (D273).** **Short games easy to find:** Points to win already exists in the table settings; add a one-click "Quick game" choice in Solo (8 points, about 20 minutes) | Comfort: many visits are short; a 45-minute commitment loses them |

### Owner

1. **Done (2026-12-05).** Uptime alert on `https://webtan.webtan-game.workers.dev/healthz` (docs/UPTIME.md).
2. **Done (D274).** Fresh start: test accounts wiped, riannaj and tdQau kept.
3. Name: kept as Webtan (D157, risk accepted). Last chance to change it cheaply is before the
   listing. No change needed if you are happy with it.
4. **Verify submitted (2026-12-05); listing filled in (launch-kit/directory/listing.md).** Switch on Discovery once
   Discord approves.

---

## 3. Player comfort (the first ten minutes and every visit after)

What a new player meets, and what to keep or fix:

- **Opening:** the menu shows at once, even inside Discord (D247). Keep it under 3 seconds on a phone.
- **First game:** the guided first game and tips exist. Check with the funnel (item 1) how many finish it; if fewer
  than half, shorten it before anything else.
- **Length:** offer short games (item 5); show "about 20 / 40 minutes" next to game choices.
- **Waiting:** bots fill seats (item 2), turn timers keep online games moving, AFK players get a stand-in bot (exists).
- **Phones:** layout tests cover 6 screen sizes; keep adding a phone check to every visual change.
- **Calm by design (keep it this way):** no daily login pressure, no energy or timers that punish a break, no loot
  boxes, nothing sold for advantage, chat as fixed phrases only. These are what make a game pleasant to return to,
  and they mean no moderation work for the owner.

---

## 4. Coming back (retention) without pestering anyone

Reasons to return that run by themselves:

| Already running | Add (in order) |
|---|---|
| Weekly cup, fortnightly ranked map, featured players' maps | **Weekly island:** the same island and dice for everyone against bots; a small board of best scores (fewest turns to win). Self-running, no moderation, gives solo players a shared goal |
| Voyage levels, achievements, 49 cosmetics, emotes | **Seasons** (about every 8 weeks): ranked soft reset, a badge for last season's rank, and a free season track of cosmetics. Each season is the natural home for the owner's new art and music |
| Friends, instant invites; Rematch in Solo; the "Rematch?" phrase online | **Rematch button** on the end screen for online tables (same people, new island) |
| Recent matches and replays follow the account | **Public games to watch** (casual only, already planned in RELEASE_PLAN 3) |

Not doing, on purpose: streaks, push messages or bot DMs (except opt-in cup reminders), anything that needs a person
to judge players' words.

---

## 5. Updates and patches: what and how

### The rhythm

- **Patch (every 2 weeks, or when you feel like it):** bug reports and crash logs first, then one small improvement.
  About one session with Claude.
- **Season update (about every 8 weeks):** the bigger visible things: new cosmetics, a new island or biome, music,
  ranked reset. The owner's art and music work lands here.
- **Weekly content runs itself:** cup, featured maps, (weekly island once built).

Skipping a patch is fine. Nothing breaks if the owner is away for a month (see section 7).

### How a patch goes (what to paste to Claude)

> "Patch time: pull reports, fix what's broken, then do the next item from docs/audit/07 section 5."

Claude then: `pnpm reports` -> regression tests and fixes -> the next item -> `pnpm check`, both browser test runs ->
patch notes (shown in Settings and posted by the bot to #patch-notes automatically) -> deploy both homes -> live
game and cheat test -> a short note to the owner with what to try. `pnpm reports status <id> fixed` closes reports.

### What the next updates should be (in order; owner can reorder)

**Patch 1 (right after launch):** whatever the first real players break; the coming-back numbers after a week.

**Season 1 ("Sound of the islands"):**
- The owner's new music and the music player with unlockable tracks (MUSIC.md, RELEASE_PLAN 0b); loudness pass.
- Ranked Season 1 starts (soft reset, badge), a free season track of 10 cosmetics.
- Weekly island.

**Season 2 ("Looks"):**
- The next style pass (title screen and launch look, docs/audit/02), new board theme and piece sets.
- Rematch button; public games to watch.
- Refresh launch screenshots and the listing from the new look.

**Season 3 and later (pick by the numbers):**
- **Other languages** (Spanish, Portuguese, German, French first): Discord is worldwide; this is the biggest single
  reach increase after launch. Text moves into one file per language; bots and rules are untouched.
- Campaign and lore with the owner (Jimbob stays a mystery).
- Our own expansion-style modes (sea, scenarios) under our own names, never the original expansions' names.
- Island size slider, map editor upgrades, custom-game screen (RELEASE_PLAN 7).
- Accessibility review; enforce the Content-Security-Policy; lighter menu 3D code.

**Rule for choosing:** if the coming-back numbers are low, comfort first (first game, short games, phones); if they
are fine but visits are few, reach first (languages, listings, clips).

---

## 6. Getting noticed, on and off Discord (minimal talking)

Everything here is a one-time setup or a copy-paste per season update. Nothing needs replies to people.

### On Discord

1. **App Directory and Discovery** (after Verify): the listing text and pictures are in launch-kit/directory/. A good
   icon, a clear first picture and a one-line pitch matter most; Discord's own lists do the rest.
2. **The Webtan server stays quiet and self-running** (D260): the bot posts patch notes, cup results and featured
   maps; bug reports come from inside the game; #known-issues is updated with each patch. The owner reads, never has
   to answer.
3. **Free listing sites for Discord apps** (top.gg, discordbotlist.com, discords.com): one page each, made once
   with the launch-kit text; check each accepts an Activity app before filling it in.
4. **Board-game and game-night Discord servers:** one polite post per server when an admin allows it, at launch and
   maybe once per season. No ongoing chat.

### Off Discord (the browser game)

1. **itch.io page** (free): the game in a frame or a link, screenshots, and each season's patch notes pasted as a
   devlog. itch.io has a steady audience for free browser games.
2. **Newgrounds and Game Jolt:** same text and pictures, one page each.
3. **Reddit, once per season, not more:** r/WebGames, r/playmygame, r/IndieGaming, r/boardgames (read each
   subreddit's self-promotion rules first). A short clip and one sentence. Comments can be left alone.
4. **Short clips:** a 20-second clip per season (the living sea, a winning turn, a new island). Claude can record
   them from a bot game in the browser; the owner posts them (YouTube Shorts, TikTok) with comments off if wanted.
5. **Portals that need ads (CrazyGames, Poki):** skip for now: they expect their ad SDK, which goes against
   no-ads. Revisit only if that ever changes.
6. **Search:** the site has a description, preview image, robots.txt and sitemap. A short "About Webtan" page with
   how to play and screenshots would help search a little; low priority.

### Two rules for all promotion

- **Never use the original board game's name**, not in posts, tags, keywords or titles ("free online hex island
  trading game" is fine). It invites the one kind of trouble that could end the project (RELEASE_PLAN 4).
- **Post when there is something new to show** (launch, each season). Steady small updates beat one big push.

---

## 7. Longevity: keeping it alive with little effort

**What runs by itself:** hosting (Cloudflare free plan), weekly cup and featured maps, the bot's posts, crash and bug
collection, backups (Cloudflare keeps 30 days of the database's history; the home server keeps 14 daily copies).

**What can break if untouched, and how often to look:**

| When | What | Who |
|---|---|---|
| Weekly (5 minutes) | `pnpm reports`: new bug reports, crashes, play counts, coming-back numbers, free-plan meter | Owner runs it, or asks Claude |
| Every 3 months | Package updates (Discord's SDK, Three.js, Vite), Cloudflare compatibility date; full tests and a live check | Claude |
| Every 6 months | Read Discord's developer changelog for Activity changes; renew anything that expires (Tailscale key on the standby) | Claude, owner for logins |
| If the free plan is outgrown | Most likely sign of success. Options then: trim more requests, or the $5 plan (owner's call, $0 rule) | Both |

**If the owner steps away:** the game keeps running as is. Nothing costs money, no data is lost, and the next
session starts from docs/NEXT_SESSION.md.
