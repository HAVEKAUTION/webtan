# Release plan (owner 2026-12-02: "add everything mentioned so we know what to do going ahead")



The single list of what stands between today's game and a public launch. ROADMAP.md "Before full release" has

the same items as checkboxes; tick them there and keep this file's notes in step. Decisions go in DECISIONS.md.



**Platforms at launch:** the website (computer and phone) and Discord (computer and phone). The local-network

table is for our own testing only (D156).



**Status 2026-12-05: verification submitted, App Directory listing filled in, waiting on Discord (NEXT_SESSION.md).**
**Launch and after (2026-12-05): docs/audit/07-launch-and-beyond.md holds the current order** (before Verify,
updates and seasons, getting noticed, upkeep). The sections below are the history and the long list.

## 0. Priority order for the closed beta, then release (owner 2026-12-04: "note these with what maintains priority")

The owner's view, which Claude shares: the game is feature-complete enough; **looks and sound** are what stand
between it and a product people judge as good. Work in this order; anything not listed waits.

**Status 2026-12-05:** steps 2 and most of 6 are done on Claude's side; what is left is mostly the owner's
(retest, Discord server, music, testers). Done marks below; details in DECISIONS D195-D209.

1. **Owner retests the latest fixes on a real phone and in Discord**: now also the new emotes, profile themes,
   lobby, phone menu sheets, and that the Discord Activity still loads with compressed code (D209). Bugs found
   here go first.
2. **Done (D196-D206): visual review and one style, then profile themes.** Plank frames on every panel, New game
   as a table setup, the lobby in the same style, menus as full sheets on phones and bigger on big screens, the
   profile name plate, seven profile themes, a 12-colour palette, the bandit robber (3D and 2D), Neutral tone
   mapping for the tiles. Islander emotes, emote deck and rarity (D201-D203). The sheep emotes were redrawn too (D211).
3. **Music and sound:** owner makes new tracks from docs/MUSIC.md (one theme, island variations, tension, victory), then the **music player with unlockable tracks** (0b);
   Claude wires them per island and does the loudness pass; recorded CC0 ambience (gulls, harbour) where synthesis
   falls short. Confirm the Suno plan allows the use (MUSIC.md licence note).
4. **Beta plumbing (owner):** Webtan Discord server, now built by the bot: create an empty server and run
   `pnpm discord-setup` (DISCORD_SERVER.md section 9; the bot was brought forward from after release, D237); owner friend codes **done** (both makers' accounts, D201); then the fresh-start account wipe right before
   testers arrive (keep Ri and tdQau).
5. **Closed beta:** 10-30 testers (BETA.md); daily bug triage with `pnpm reports` (also prints anonymous play counts
   and the crash-free rate, D200); Founding Tester grants.
6. **Before public release:** name and look check (section 4); Discord listing and app verification (privacy and
   terms pages **done** at /privacy and /terms, D207; app icon **done**, `apps/web/public/icons/discord-app-icon.png`,
   D208); hosting decision (keep home server with network separation, or Cloudflare); uptime alert; security
   audit and performance pass **done** (D209, docs/audit/03-security-and-speed.md); read-only container; a
   Content-Security-Policy once it can be tested inside Discord.
7. **After release:** seasons, campaign and lore (with the owner), expansions, map editor,
   custom-game screen and island size slider (owner asked 2026-12-05 where these went: they are here, by choice,
   and can be brought forward).

### 0b. Owner ideas placed in the plan (2026-12-04)

**Music player with unlockable tracks** (owner: "like old school RuneScape"). Placed: *release*, step 3 above
(after the owner's new Suno tracks exist; there is nothing to unlock with two tracks). Design:
- A **Music** tab in the Profile (and a small "now playing" line in the Sound pop-up): every track as a row, locked
  ones greyed with how to unlock them, a play button, and **Auto** (the game picks by screen and island, as now)
  versus **Manual** (your pick plays everywhere, or loop one track).
- Unlocks come from playing, never from paying: menu and table themes from the start; each island's track the first
  time you play that island; the tension track on your first close finish; victory variations from wins; the
  credits track ("Gone fishing") from finishing the guided game. A "new track" note joins the things-to-collect
  alerts (D187).
- Stored with the profile like cosmetics (device first, account when signed in); counts toward a completionist
  achievement ("Every tune on the island").

**Profile themes** (done 2026-12-05, D204: seven themes with rarity, shown on the player card too) (owner: "almost like Steam ... darker, different coloured, maybe animated glowing things").
Placed: *with the visual review*, step 2 above, because the profile is restyled then anyway and themes are built on
the same one-style panels. Design:
- A **theme** is a full look for your profile page and the player card others see: background (parchment, night
  sea, ember, moss, frost...), panel tint, accent colour, frame, and optionally a gentle animation (drifting
  lanterns, glowing runes along the frame, slow waves, fireflies). Calling cards stay the banner on top.
- Built from the Theme object (CLAUDE.md), so a theme is data, not new code per theme; animations respect Reduced
  motion and stop when the page is hidden.
- Earned like other cosmetics: a few free, some from levels and achievements, special ones from tester grants
  (Founder) and later from seasons. Never sold for advantage; optional donation themes stay a "maybe" (zero-cost
  rule, ROADMAP M6).
- Server: a public card already carries the showcase; it gains a theme id, checked against what that account has
  unlocked like other cosmetics.

**Dice cosmetics** (owner 2026-12-05: "dice cosmetics maybe?"). Placed: *with the style overhaul before verification*
(0c). Dice skins for the HUD dice and the 3D thrown dice (wood, bone, glass, gold, the island types), earned like
other cosmetics and kept in the profile collection with rarity; both dice drawings already read their colours from
THEME.dice (D231), so a skin is a set of colours and a pip style. Owner 2026-12-05: the dice keep today's
colours until then (the D231 redraw changed their shape, not their colour).

**Unique titles and tags** (owner: like Call of Duty and Stardew): a collection of earned titles shown by your name.
A start exists (titles from achievements, "Learned the ropes", D191); the big collection waits for the campaign, per
the owner.

### 0c. Launch kit and app verification (owner 2026-12-05)

Owner: "consider producing everything to fill out discord server, the dev portal and such! everything needed to
start promoting it, presenting it as a proper app." Also: "I still need to have the app belong to a team, terms of
service and privacy policy before getting it verified." And the whole app gets a style overhaul when we reach the
point of making the Discord server and verifying the app, so the kit is made from the overhauled look.
**Style overhaul started 2026-12-05 (owner: "start the style overhaul now"): first pass done, D232; status in
docs/audit/02-visual-review.md round 4.**

**Before Discord verification (owner's steps, Claude prepares what it can):**
- [x] (done by the owner before Verify, 2026-12-05) Move the app into a Discord developer **team** (Developer Portal > Teams > New team, then the app's
      Transfer to team). The owner does this; it needs their account.
- [x] Terms of service and privacy policy: reread 2026-12-05 (D242; privacy now covers the bot, ratings, maps,
      reports, backups, and bug reports really are deleted after 14 days). Claude rereads them against
      what the game now stores (accounts, reliability, players' maps, reports) before the owner pastes the links
      into the Developer Portal.
- [x] Drafted (launch-kit/directory/verification.md, D242); owner fills the form. The rest of the verification form (owner fills, Claude drafts the answers): what data is used and why,
      support link (the Discord server), age rating answers.

**Launch kit (Claude makes, all in one folder, `launch-kit/`, made from the overhauled look):** first cut done
2026-12-05 (D236): remake with `KIT=1 pnpm e2e launchKit`; launch-kit/README.md says where each file goes.
- [x] **Emotes folder** (D236; remake after the emotes are refined): every emote, once refined, exported as PNG (and animated GIF or APNG for the moving
      ones) at Discord's emoji size, named for upload as server emoji and stickers.
- [x] **Discord server** (D236; rules and channels stay in DISCORD_SERVER.md): server icon, banner, invite splash, channel headers, role icons (Founding Tester, Bug
      Hunter, rank tiers), welcome and rules message text (plan in docs/DISCORD_SERVER.md).
- [x] **Developer Portal / App Directory** (D236; a gameplay clip still to record, promo/trailer-plan.md): app icon (done, D208), cover image, short and long description, tags,
      screenshots on computer and phone, a short gameplay clip or GIF.
- [x] **Promotion** (D236: press kit, posts, trailer shot list; the trailer itself is to record): a trailer cut (screen recording plan), screenshots, a one-page press kit (what it is, who it
      is for, links), a tagline, and posts for launch day.

## 1. Must have, in this order



1. **One account everywhere.** Add "Sign in with Discord" on the website (Discord OAuth in the browser), so one

   Discord identity works in a browser and inside Discord, on PC and phone. Passkey accounts stay for people

   without Discord.

   - Owner: add the redirect URL `https://<site>/api/discord/callback` in the Discord portal (OAuth2 > Redirects).

   - Done when: signing in with Discord on the website and opening the activity in Discord show the same friend

     code, friends, profile and rating.

2. **Fresh start.** When the account work is final, wipe every test account, rating, friend and match (owner's

   call, D153). Take a backup first (`backups/` already keeps 14 days).

3. **Games survive a server restart or deploy.** Today every deploy ends all running games. Save each running

   table (its log, seats, options, clock) to disk on every action and restore it at start-up; clients reconnect

   to the same table automatically.

   - Done when: deploying in the middle of a 4-player online game resumes it for everyone within seconds.

4. **Ranked matchmaking queue.** "Play ranked" joins a queue; the server seats 3-4 signed-in players of similar

   rating (the range widens the longer you wait) on standard rules, no host. Leaving the queue is free; leaving the

   game is the existing AFK penalty (D148).

5. **Server-counted XP and achievements.** The server counts XP, stats and achievements from the games it runs, so

   levels and showcases on player cards can't be faked (ratings already are, D148). Solo games keep counting on

   the device, marked as solo.

6. **Report a player.** From a player card or the end-of-game screen: reason (name, cheating, abuse, other) and

   optional note. Stored on the server; a simple owner-only page lists reports, with "hide name" and "ban from

   ranked" actions.

7. **Phone layout pass** from the owner's screenshots (safe areas done, D152): cards, trade desk, offer card and

   menus at phone sizes, portrait and landscape.

8. **Discord listing.** Set the activity public in the portal, fill in the App Directory details (description,

   images, tags), and make sure Supported Platforms includes iOS and Android.

9. **Launch hosting.** (Load test done on the dev PC, D175: 300 tables fine; repeat on the home server.) Load-test many tables at once on the home server; if it copes, keep it; otherwise move to

   Cloudflare's free tier ($0 always, see memory). Uptime alert either way (see 2.3).



## 2. Also before launch



1. **Name and look check.** See section 4. Decide on the name before anything public.

2. **Age and privacy.** 13+ (Discord's own minimum). Privacy page lists exactly what is stored (already in About >

   Privacy; add Discord sign-in: Discord id and display name only). A short terms page (fair play, no cheating,

   we can remove abusive names, the game is free and provided as is).

3. **Know when it breaks.** (Browser error reports done, D168; uptime alert waits for the owner.) An uptime check that alerts the owner if the site is down (a free service or a cron on

   the server). Browser errors sent to the server log, with no personal data, so we see crashes before players

   report them.

4. **Quick chat for browser players.** (Done, D169.) They have no Discord voice. Set phrases and emotes only ("Nice!", "Anyone

   have ore?", "Good game"), so there is nothing to moderate. Mute per player.

5. **Anti-collusion in ranked.** (Done, D170.) Flag pairs of accounts who trade one-sidedly with each other across several ranked

   games; flags go to the report page for the owner to judge. Never automatic bans.

6. **A stranger's first game.** (Done, D172.) A short guided first turn (place a settlement, a road, roll, build) for someone who

   has never played this kind of game; skippable, offered once.

7. **docs/upgrade/PRO_UPGRADE_PROMPTS.md, selectively,** after the must-haves, in its own session (it is token-heavy):

   Phase 4 (full technical audit), Phase 9 (performance), Phase 10 (release readiness), Phase 11 (fresh-eyes

   review). Phases 1-3 and 7 are mostly covered by our docs (STRATEGY, ART_DIRECTION, ROADMAP).



## 2a. Owner's list, 2026-12-03



Before launch:

- **Counter-offers in trading are broken** (owner): analyse the whole offer / counter / accept flow online and

  offline, fix it, and make it robust against disconnects (fixed first, see DECISIONS).

- **Stalemate rule** (D167, found by the million-game run): done, RULES §11.3.

- **Vote to pause**, in casual and ranked: any player asks, everyone else votes; the turn clock stops while

  paused; a pause has a time limit (e.g. 5 min) and a per-player limit so it can't be used to stall ranked.

- **Build alerts:** a distinct sound when anyone builds a road, settlement or city, plus a stronger "warning"

  sting (like a real-time strategy game's alert) when someone reaches 8 or more points, so you know a player

  is close to winning.

- **Wind:** the sea already moves; the same wind should sway tree leaves, wheat and turn the windmills, gently,

  in step with the sea's wind direction. Cheap to do in the shaders; off with still motion.

- **Mass simulation:** run hundreds of thousands to millions of bot games against the engine in parallel

  (`pnpm fuzz` scaled out over every CPU core, overnight), checking every invariant; plus online simulation:

  many bot clients over real WebSockets against a test server (browser and Discord paths share the same

  protocol; the Discord path adds only the proxy prefix and token sign-in, which the e2e tests cover).

- **Menu shape:** Solo → Campaign / Bots; Multiplayer → Open tables / Table code / Ranked. (Done D171, Campaign button waits for the campaign.)

- **Final icons** for the website and Discord, made at the end when the look is settled.



After launch, carefully (owner: "so we don't produce straight-up AI slop"):

- **Campaign and lore:** a solo campaign of islands with named places, characters and a story that grows into

  the expansions; characters give emblems, banners and calling cards their meaning. Needs a proper writing pass

  with the owner (names, tone, characters) before any building: a short lore bible first, reviewed by the owner.

- **Expansions:** each with its own rules (written in our own words), board theme, achievements and calling

  cards.

- **Better models:** review every model (sheep, trees, ships, buildings, windmill, Jimbob) against 3-6 real

  reference photos of the same thing and rebuild the weak ones; or proper hand-made models later if the owner

  decides to.



## 2c. Owner's list, 2026-12-03 (later): beta, polish, community

The owner's review (D178): the game is feature rich; what it needs now is **polish into one consistent style**,
**real players**, and **a way to take in their bugs**. Plans: docs/BETA.md (community, testers, bug pipeline,
rewards) and docs/HOSTING_SECURITY.md (is home hosting safe). Order: the polish and the bug pipeline before the
beta starts; rewards during it.

**Closed beta (BETA.md)**
- Owner: a Webtan Discord server (channels, roles, AutoMod) and posts in a few communities to find 10-30 testers.
- **In-game "Report a bug"** (game menu and crash screen): description plus the game log, device and version
  attached automatically, no personal data; stored on the server, posted to #bug-reports by a webhook.
- **`pnpm reports`**: fetch new reports and crash logs from the server into `bug-reports/`, then the normal bug loop.
- **Tester rewards:** Founding Tester and Bug Hunter calling cards (and maybe a beta island theme), granted by the
  server, never sold or given again. Needs server-side cosmetic grants.

**One style (owner: "fonts thin, banners and panels differ; the trade system's style is neat")**
- **Fonts:** today none is bundled: every device falls back to its own serif (Georgia, Iowan, Palatino), so text
  looks thin and different per device. Bundle one open-licence (OFL) pair, self-hosted (no Google Fonts calls):
  a sturdy display face for titles and numbers, a clear readable face for body text, at fixed weights. Owner picks
  from 2-3 side-by-side samples.
- **Panels:** one panel style for every window and card, based on the **trade desk** (the owner's favourite):
  same border, background, corner radius, header, close button, buttons. Pull these into the Theme/CSS tokens and
  restyle every panel (game menu, log, stats, sound, profile, lobby, victory, dialogs, banners) to match.
- A screen-by-screen audit with screenshots (desktop, phone, Discord), owner signs off each.

**Audio polish (owner: "very rough")**
- Sea waves: fade in at the start and out at the end of each loop, and crossfade between loops, so there's no
  hard cut. Same check for music, wind and every ambience loop.
- Level out all sounds against each other (a loudness pass), with the phone boost (D174) in mind.

**Board readability**
- **Build spots hidden behind models** (owner): the markers for where you can place a settlement, city or road
  are sometimes behind trees, mountains or buildings. Draw them on top of the scenery (always visible, a soft
  outline when behind something), and lift them a little higher.

**Terms and privacy pages (guidance for the owner)**
- Not legal advice, and no lawyer needed for a free hobby game of this size. Claude drafts both in plain English;
  the owner reads every line and changes what doesn't sound right; both go in About next to Privacy.
- Terms covers: the game is free and provided as is; 13+; be fair (no cheating, no exploiting bugs, no
  teaming up in ranked); we may remove offensive names and ban from ranked; accounts can be deleted (already in
  Profile); the game can change or end; contact through the Discord server.
- Privacy (exists) gains: Discord sign-in stores only your Discord id and display name; bug reports and crash
  reports and what's in them; how long things are kept; how to get your data deleted.

**Hosting (HOSTING_SECURITY.md)**
- Harden the container (non-root, read-only except data), confirm automatic Ubuntu updates, `pnpm audit` in the
  release checklist; owner optionally isolates the server on its own network.
- Redundancy: start with a cold standby on a friend's machine fed by the nightly backup; Cloudflare port before a
  big public launch.

## 2b. Opening the code (owner: "open for transparency")



Opening the repository does not make cheating easier (see SECURITY.md: the server decides everything and never

sends hidden information). Before making it public:

- Run PRO_UPGRADE_PROMPTS Phase 4 (security audit) and fix what it finds.

- Check git history for anything that shouldn't be public (no secrets were ever committed; `data/` and `refs/` are

  ignored; owner reference screenshots are kept out on purpose).

- Choose a licence. Options: **all rights reserved, source visible** (transparency, nobody may reuse it), a

  **non-commercial licence** such as PolyForm Noncommercial (others may learn from and tinker with it, not sell it),

  or **MIT** (anyone may do anything, including clones). Recommendation: source visible or PolyForm Noncommercial.

- Turn on GitHub private security advisories so holes are reported privately.



## 3. After launch (nice to have)



- **Open-table list** (done, D171). Tables *waiting to start* that the host marks Public, to find a game with strangers.

  Spectating only in casual games, public view only (hands are already hidden from watchers), never in ranked, or

  ranked only on a delay of several minutes, so nobody can feed live information to a player (D155).

- Ranked seasons (soft reset each season, a badge for the last season's rank); rating shown by lobby names.

- Map editor, seed generator and island size slider.

- Extra board themes; expansion-style modes (owner's taste on which ones).

- Profile comments (friends only, with report); player cards on the loading screen; others joining a counter-offer.



## 4. Originality and take-down risk (not legal advice)



What the law protects, roughly (US and similar):

- **Game rules and mechanics are not protected by copyright.** Anyone may make a game where you build on a hex

  island, trade five resources and race to 10 points. Many such games exist.

- **Copyright protects expression:** artwork, illustrations, rulebook text, card designs, music, code. A DMCA

  take-down needs copied expression. We use none: the board, pieces and cards are procedural or our own drawings,

  the rules are written in our own words, the music and sounds are our own or openly licensed. **DMCA risk for the

  game as it stands is low.**

- **Trademarks protect names and logos.** We never use the original game's name or logo (CLAUDE.md hard rule).

- **"Look and feel" can matter.** In *Tetris Holding v. Xio* (2012) a clone lost because it copied Tetris's visual

  look closely, not its rules. So the game should look like *Webtan*, not like a copy of a particular product.



Where we stand and what to do:

- **Lowest risk already:** own art, own wording, generic resource names (Lumber, Brick, Wool, Grain, Ore are plain

  English), no reference images copied (owner screenshots are layout inspiration only, D147).

- **Owner's decision (2026-12-02): the name stays Webtan** (D157). Noted risk below, accepted.

- **The name is the one real question.** "Webtan" rhymes with the original's name, and a trademark owner could

  argue it trades on theirs. Before launch, consider a name that stands on its own (for example something about

  islands, harbours or voyages), and check it isn't already a game's trademark. Decide this before the Discord

  listing, since renaming later is harder.

- **Keep the look distinct:** our island biomes, our own themes, the living sea and Jimbob, our UI. Avoid copying

  any app's screen layout element for element.

- **If a take-down notice ever arrives:** don't panic and don't argue in public. Read exactly what it claims, remove

  or change that item quickly, and get advice from an IP lawyer before replying if it goes beyond a single item.

- Small free fan-made games mostly get a polite request first, but that is a pattern, not a promise. For anything

  with money involved (ads, paid features), get a short consultation with an IP lawyer first.

