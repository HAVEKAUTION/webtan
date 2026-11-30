# Release plan: from "works with friends" to "anyone can play" (2026-12-01)

Written after reading every doc (VISION, STRATEGY, UX, DUO_MODE, DISCORD, ROADMAP, the assessment, DECISIONS) against
what the game does today. The aim: decide what must be true at each stage, so nothing important is found late.

**Where we are.** The rules engine, fairness (provable dice), bots, saving, replays and the browser checks are at a
level a studio would ship. Solo play is polished. Online play works on a home network and is ready to host
(docs/DEPLOY.md). What is missing is everything that only matters once *strangers* arrive: identity, moderation,
legal pages, and things for people to do together beyond one game.

There are three stages. Each one is a real release with real players, not a milestone on paper.

| Stage | Who plays | Needs accounts? | Rough size |
|---|---|---|---|
| 1. Friends | People you send a table code to | No | Small: hosting plus a checklist |
| 2. Open beta | Anyone with the link; still private tables | No (optional sign-in) | Medium: moderation basics, legal pages, feedback |
| 3. Public | Strangers meet: profiles, friends list, comments, maybe matchmaking | Yes | Large: accounts, moderation tools, a moderator |

---

## 1. Stage 1: Friends (next)

Done already: server-checked moves, reconnect with a stand-in bot, rate limits, a hostile-client test with 19 cheat
attempts, provable dice, join codes, internet mode (`PUBLIC=1`: no shared LAN table), health check, log clean-up,
cache headers, container file.

To do, in order:
- [ ] **Owner: pick a host** (docs/DEPLOY.md) and deploy. I can do every step that doesn't need your card or account.
- [ ] `pnpm check`, `pnpm e2e`, `pnpm fuzz`, `pnpm lan-smoke`, `pnpm cheat-smoke` green on the release commit, plus
      `lan-smoke` and `cheat-smoke` run once against the real address.
- [ ] **Credits page** (sounds, music, fonts, with licences) reachable from Settings.
- [ ] **A short privacy note** (what is stored: your name and the game log, kept 14 days to fix bugs; your profile
      stays on your device; no ads, no tracking). One screen, plain words.
- [ ] **Host can remove someone from the table** (and stop them rejoining that table). Today the host can only
      change empty seats. Needed the first time a code leaks.
- [ ] **Owner: one full online game with a friend**, on phones as well as computers.
- [ ] Turn clock defaults checked in real games (does a stand-in bot after 45 s away feel right over the internet?).

## 2. Stage 2: Open beta

- [ ] **Naming decided** (section 4) before any public posting.
- [ ] **Name filter** for names shown to others: a word list with look-alike handling (`a`/`4`/`@`), applied on the
      server. Titles and showcase choices are picked from lists, so names (and later comments) are the only free text.
- [ ] **"Report a problem" button** in the Game menu: attaches the game log and a note. Reports go to a private
      inbox (an email address or a Discord channel the owner chooses), never to a public place.
- [ ] **Terms of use**: be kind, no cheating, we can remove tables and names.
- [ ] **Tables survive a redeploy** (save to disk, restore on start), so updates don't end games.
- [ ] Event animations for opponents' turns (ROADMAP M4): the biggest remaining "feel" gap for online play.
- [ ] Real-device pass on iPhone and Android.
- [ ] A "what's new" note in the menu after each update.

## 3. Stage 3: Public, with profiles others can see

This is where the owner's showcase and profile comments ("signing", like Steam) live. They need **accounts**, which
VISION lists as "Out". **Decision needed (owner):** change VISION from "Accounts: out" to "Light accounts: later",
meaning sign-in without passwords (an email link, a passkey, or Discord sign-in, which the Discord plan needs
anyway). No payment details, ever.

What accounts unlock, in order:
1. **Your profile and Voyage follow you** between devices (today they live in one browser).
2. **Friends list**: add by code, see who's online, invite to a table (ROADMAP, owner 2026-11-30).
3. **Other players' showcases**: shown while loading into a game, in the lobby, on the end screen. Everything on a
   showcase is chosen from lists except the name, so it is safe by design.
4. **Profile comments**, with the strict rules below.
5. Later: ranked play (needs identity for ratings and AFK penalties).

### Profile comments ("signing") and moderation

The owner expects inappropriate posts, so the design starts from "nothing bad is ever shown", and opens up from there.

**Who can sign**
- Only **friends**, or people you finished a game with in the last 7 days. No strangers, so no drive-by abuse.
- Accounts younger than 3 days, or with fewer than 3 finished games, cannot sign anyone.
- You can turn comments off completely (a choice in your profile). **Off by default** for new accounts.

**What can be written**
- 140 characters, plain text, no links, no images, no @mentions.
- Server-side filter: word list plus look-alike and spacing tricks (`b a d`, `b4d`), repeated characters, and
  invisible characters (already stripped for names). Anything flagged is never shown and the writer is told
  "That comment can't be posted".
- At most 1 comment per profile per day, and 10 a day in total.

**Approve first**
- New comments wait for the profile owner's approval ("Show it" / "Delete"). Nothing appears publicly until then.
  A later option: "friends' comments show straight away".

**Reporting and removal**
- Every visible comment and name has **Report** (reasons: rude, hateful, sexual, personal information, spam).
- 2 reports hide it at once until a moderator looks. A moderator's queue shows reports with context, and every
  action is logged.
- **Block**: a blocked player can't sign your profile, see it, invite you, or join your tables.
- Strikes: a removed comment is a strike; 3 strikes take away commenting for 30 days; serious cases end the account.
- You can delete any comment on your profile, and anything you wrote, at any time. Deleting your account deletes
  everything you wrote.

**People and law (owner to check where they live and where players are)**
- Comments make Webtan a service with user content. Rules differ by country: for example children's privacy in the
  US (COPPA), data rights in the EU and UK (GDPR), and online-safety rules in Australia and the UK. The simplest safe
  line: **accounts are for 13 and over** (16 in some countries), and comments need an account.
- Someone must be the moderator. At first that is the owner, with the queue on their phone; a small game rarely
  needs more than a few minutes a week, but only if the rules above keep the volume low.

## 4. Naming (owner decision, before stage 2)

VISION already says "Webtan" is deliberately close to the original game's name and must be sanity-checked before a
public launch. That matters most for app stores (Apple's rule on copycats and IP), Discord's public listing, and the
domain. Options:
- **Keep "Webtan"** for friends only, and launch publicly under a new name.
- Shortlist from VISION: *Isleward*, *Hexstead*, *Tradewinds*. Each needs a quick search for existing games, a
  trademark search in the main markets, and a free domain.
- Everything in the code already says "Webtan" in only a few places (title, wordmark, menu), so renaming is a small
  change.

## 5. Scenarios and expansions ("DLC"): yes, free, in this order

The docs already promise this (ROADMAP: biome scenarios, Duo Mode, bigger islands, expansion-style modes in our own
words; STRATEGY: never paywalled, D70). Recommendation: treat each one as a **free "Voyage" mode** of the game,
released one at a time, each with its own RULES section, engine switch, tests and fuzz run, so the base game never
gets worse.

| # | Mode | What it is | Size | Why this order |
|---|---|---|---|---|
| 1 | **Scenario goals** | Our biome islands with a twist: first to 3 cities, a desert crossing, a robber that starts on the richest tile | Small | Engine already supports maps; adds variety cheaply |
| 2 | **Duo Mode A** | Two people share one colour | Small | Great for couples and LAN nights; needs owner answers in DUO_MODE.md |
| 3 | **Big island** (5-6 players) | 30 tiles, an extra build step between turns | Medium | Asked for; enables 3 Duo teams |
| 4 | **Duo Mode B** | Allied 2v2 with team score | Medium | The standout feature few others have |
| 5 | **Open Sea** | Ships, islands found by exploring, fog over unexplored tiles | Large | The best-loved style of expansion; our own rules text and art |
| 6 | **Knights and cities** | City upgrades, a threat from the sea, defending the island | Very large | The deepest; only after Open Sea plays well |

Not recommended: selling any of these. Players punish paid expansions (STRATEGY section 2); support comes from
donations and cosmetics only.

## 6. Missed or half-finished things found in the docs

Sorted by when they matter.

**Before friends (stage 1):** host removing a player; credits page; privacy note (all in section 1).

**Before open beta (stage 2):**
- Every resource move visible: bank and harbour trades, steals animated between banners (ROADMAP M4).
- Lobby info settings: optional card tracker, hide bank card counts (ROADMAP).
- Bots answering trades instantly and never feeding the leader (ROADMAP).
- Reconnect by player identity, not just the browser (ROADMAP O1; partly needs accounts).
- Chat and quick emotes in online games (ROADMAP), with the same filter as comments. Quick emotes from a fixed list
  can come first, because they can't be abused.

**With accounts (stage 3):** friends list, shared profiles and comments, player cards while loading into a game,
ranked play with AFK penalties (owner 2026-11-30), anti-collusion basics for public games.

**Polish that can land any time:** a 3D colour Theme object (ROADMAP M4), splitting Game.tsx (over 1,000 lines),
graphics quality setting, off-turn fun (poke a sheep, harbour bell), cosmetics for what sails around your island
(fits the Voyage track), quick-chat on passing ships.

**Platforms after stage 2:** Discord Activity (docs/DISCORD.md: needs the owner to create the app); iOS and Android
wrappers later (STRATEGY section 3: worth it once there is something more than a website to submit).

## 7. Owner decisions, all in one place

1. Host (stage 1).
2. Accounts: change VISION's "Out" to "Light accounts, later"? (stage 3)
3. The public name (before stage 2).
4. Where reports go: an email inbox or a private Discord channel (stage 2).
5. Duo Mode answers (DUO_MODE.md "Questions only the owner can answer").
6. Minimum age for accounts (13 recommended; check local law).
