# The Webtan Discord server: full plan

*(Owner 2026-12-05: "a full md on the plan for the discord server, to ensure getting it right ... like a proper game
dev type server, where people can go to report bugs or whatever they may need to do, play in the server or such";
"whatever follows current Australian and Discord rules".)*

This is the one place for the server: what it's for, every channel and role, how people join, how bugs and ideas
flow, how we moderate, which rules apply (Australia and Discord), and a step-by-step build checklist. Everything
here is free. BETA.md keeps the beta itself (testers, rewards, the bug pipeline); this file is the server.

---

## 1. What the server is for

A small game studio's home, not a chat room with a game attached. A visitor should be able to do any of these
within a minute of joining:

1. **Play** – launch Webtan in a voice channel, or find people for a table.
2. **Report a bug** – with a clear form, see that it was received, and later that it was fixed.
3. **Suggest an idea** – and see what others asked for and what we decided.
4. **Know what's going on** – patch notes, known issues, what's coming.
5. **Get help** – how to play, account and sign-in problems.

Principles (from Discord's own community guidance: keep the channel list lean, rules up front, verify members):

- **Few channels, clearly named.** A new member sees about 12 channels, not 40. Add channels only when one gets busy.
- **One place per job.** Bugs only in the bug forum, ideas only in the ideas forum, so nothing gets lost.
- **Everything we decide is written down** where players can see it (known issues, roadmap, patch notes).
- **Safe by default:** set phrases in the game, AutoMod on in the server, clear rules, quick moderation.

---

## 2. Channels

Categories are in **bold caps**; "locked" = only that role sees it. Forum channels are Discord's built-in "forum" type:
each post is its own thread with tags, which is exactly what bugs and ideas need.

### START HERE
| Channel | Type | Who posts | Purpose |
|---|---|---|---|
| #welcome | text, read-only | owner | What Webtan is (two lines), a picture, the three buttons in words: Play, Report a bug, Suggest. Links to the site. |
| #rules | text, read-only | owner | The server rules (section 6) and a link to the in-game Fair play, Terms and Privacy. Discord's onboarding asks new members to agree. |
| #how-to-play | text, read-only | owner | The tester guide (docs/TESTER_GUIDE.md) in short: launching the Activity, the browser link, iPhone home screen, guided first game. |
| #faq | text, read-only | owner | Sign-in (passkeys, Discord sign-in), "my save is gone", "the board is blank" (WebGL), how ranked works. Grows from repeated questions. |

### NEWS
| Channel | Type | Who posts | Purpose |
| --- | --- | --- | --- |
| #announcements | announcement, read-only | owner | Releases and big news. Members can "Follow" it into their own servers. |
| #patch-notes | text, read-only | owner (later the bot) | The same notes as Settings > News, one post per release. |
| #known-issues | text, read-only | owner | One pinned message, kept current: what's broken and whether it's being fixed. In-game Settings > Help links here. |
| #roadmap | text, read-only | owner | What's next, in plain words (from RELEASE_PLAN), updated monthly. |

### PLAY
| Channel | Type | Who posts | Purpose |
| --- | --- | --- | --- |
| #looking-for-game | text | everyone | "Table ABCDE, 2 seats, casual". Slow mode 30 s. |
| #general | text | everyone | Chat about the game. |
| #clips-and-screenshots | media | everyone | Great games, funny moments. Doubles as marketing. |
| Table 1, Table 2, Table 3 | voice | everyone | Start the Webtan Activity here (Activities button). Three is plenty to start; add more when they're full. |
| Ranked lounge | voice | everyone | For ranked players to hang out between games. |

### FEEDBACK
| Channel | Type | Who posts | Purpose |
| --- | --- | --- | --- |
| #bug-reports | **forum** | everyone (after beta); testers only during beta | One post per bug. The in-game report also arrives here by webhook. Template and tags in section 4. |
| #ideas | **forum** | everyone | One post per idea; people react with a thumbs-up to vote. Tags: *under review*, *planned*, *done*, *not planned*. |
| #feedback | text | everyone | Opinions that aren't bugs or ideas ("trading felt slow"). |
| #help | **forum** | everyone | Account, sign-in, "it won't load". Mark the post *solved*. |

### BETA (locked: Beta tester role; archived after release)
| Channel | Type | Who posts | Purpose |
| --- | --- | --- | --- |
| #beta-info | text, read-only | owner | What to test this week, the build to look at. |
| #beta-chat | text | testers | Testers talking. |

### STUDIO (locked: Team role only)
| Channel | Type | Who posts | Purpose |
| --- | --- | --- | --- |
| #team | text | team | Planning, decisions. |
| #mod-log | text | bots | Discord's AutoMod alerts and the audit trail. |
| #webhook-test | text | team | For testing the bug webhook before pointing it at #bug-reports. |

The **Rules screening / onboarding** (Server Settings > Onboarding) shows #welcome, #rules and #how-to-play first,
asks one question ("What brings you here?" Play / Test the beta / Just looking) that hands out the matching role,
and asks members to agree to the rules.

---

## 3. Roles

| Role | Colour | Given | Can |
|---|---|---|---|
| **Owner** | gold | – | everything. Two-factor sign-in turned on (Discord requires it for moderation actions when the server needs 2FA). |
| **Team** | teal | owner | the STUDIO category, moderation (timeout, delete messages, manage threads). Ri and tdQau. |
| **Moderator** | blue | owner, later | moderation only, no settings. Add when the server is too big for the team. |
| **Bug Hunter** | red | owner, when a report leads to a fix (matches the in-game Bug Hunter card) | nothing extra: an honour. |
| **Founding Tester** | purple | everyone who played in the closed beta (matches the in-game Founding Tester card) | nothing extra: never given again after the beta. |
| **Beta tester** | green | onboarding answer or owner, during the beta | the BETA category and the beta bug forum. |
| **Player** | none | onboarding (everyone who agrees to the rules) | the normal channels. |
| **Webtan bot** | – | when the bot exists (BETA.md 4b) | post in #bug-reports, #patch-notes, give roles. Never Administrator. |

Rules for roles: nobody but the owner has Administrator; bots get only the permissions they need; Team and
Moderator can't change roles above their own.

---

## 4. Bugs, ideas and help: how they flow

### Bug reports (#bug-reports forum)

**Post template** (pinned in the forum's guidelines):
```
What happened:
What you expected:
How to make it happen again (if you know):
Device and where (PC / phone; browser / Discord):
Screenshot:
```
**Tags:** `new`, `confirmed`, `fixed`, `can't reproduce`, `duplicate`, `not a bug`, plus `PC` / `phone` / `Discord`.

**The flow:**
1. A player posts, or sends Report a bug in the game (Settings > Help, or the in-game menu). The in-game report
   carries the game's record and arrives in #bug-reports by webhook (`BUG_WEBHOOK_URL`, BETA.md section 4).
2. The team tags it `confirmed` (or `can't reproduce` with a question) within a few days. `pnpm reports` pulls the
   in-game ones to the PC; Claude reproduces each from its game record.
3. When fixed: tag `fixed`, reply with the release it's in, and the reporter gets **Bug Hunter** (role here, card in
   the game: Profile > Account > Tester rewards, by friend code). Later the Webtan bot does this automatically.
4. Bugs that will take a while go in #known-issues so nobody reports them again.

**Security problems and cheats** are not posted publicly: #rules says to message a Team member directly. They
count for Bug Hunter too.

### Ideas (#ideas forum)
Members post; others vote with a thumbs-up. Once a month the team reads the top ones and tags them `planned`,
`not planned` (with one line why) or `under review`. Planned ones appear in #roadmap.

### Help (#help forum)
Questions about accounts, sign-in or loading. The Team answers and marks `solved`. Repeated questions go into #faq.

### Known issues and patch notes
- **#known-issues**: one pinned message the owner edits (date at the top). Each line: what, who it affects, status.
- **#patch-notes**: after each release, paste the newest entry from Settings > News (patchNotes.ts) and add a
  "Still known" line from #known-issues.

---

## 5. Playing in the server

- **Activities in voice channels.** Anyone in Table 1-3 presses the Activities (rocket) button and picks Webtan;
  everyone in that channel joins the same table with "Play with this channel".
- While the app is unverified, only the developer and **App Testers** can launch it (Discord Developer Portal >
  your app > App Testers). For the closed beta, add each tester there. Before public release the app must be
  **verified** by Discord (section 8); then anyone in the server can launch it, and it can be listed for Discovery
  (listing is never guaranteed).
- **Browser players** use the site link from #how-to-play and share a table code in #looking-for-game.
- **Events** (Discord's Events feature, free): a weekly "Friday night tables" in Table 1, a monthly tournament
  later. Announce in #announcements.

---

## 6. Server rules (paste into #rules)

> **Welcome to Webtan.** Be good company: it's a game for friends.
>
> 1. **Follow Discord's rules.** Discord's Terms of Service and Community Guidelines apply here. You must be 13 or
>    older to use Discord (and this server).
> 2. **Be kind.** No harassment, hate, slurs, threats, or bullying. Disagree about ideas, not people.
> 3. **Keep it clean.** No sexual, violent or shocking content. No spam, scams or self-promotion.
> 4. **Keep it private.** Don't share anyone's personal details, including your own address or phone number.
> 5. **Play fair.** No cheating, no exploiting bugs, no teaming in ranked. Found a cheat or a security problem?
>    Message a Team member privately instead of posting it. It earns Bug Hunter.
> 6. **Right place, right post.** Bugs in #bug-reports, ideas in #ideas, help in #help.
> 7. **English in public channels** so the team can moderate (change if the community grows elsewhere).
> 8. **The Team's call is final.** Breaking the rules means a warning, then a timeout, then a ban. Serious
>    breaches (threats, sexual content involving minors, doxxing) mean an immediate ban and a report to Discord.
>
> Something wrong? Use Discord's Report button, or message a Team member.
> The game's own Fair play, Terms and Privacy are in Settings > Help > About.

---

## 7. Moderation

**Turn on (all free, Server Settings):**
- **Community** (needed for forums, onboarding, announcement channels and AutoMod).
- **Verification level: Medium** (verified email, on Discord for 5+ minutes). Raise to High if spam starts.
- **Explicit image filter:** all members.
- **AutoMod:** block mention spam; block suspected spam content; the commonly flagged words preset (insults and
  slurs, sexual content, severe profanity); a custom list for scam phrases ("free nitro", "steam gift"); alerts to
  #mod-log. (Owner and Administrator are exempt, as are bots and webhooks.)
- **Require two-factor for moderation** (Server Settings > Safety Setup).
- **Slow mode** 30 s in #looking-for-game; 5 s in #general if it gets busy.

**Ladder:** a friendly reminder → a warning (written, logged in #mod-log) → a timeout (1 hour, then 1 day) → a
ban. Skip straight to a ban for rule 8's serious breaches, and use Discord's Report button so Discord's Trust &
Safety team sees it.

**Serious harm.** Anything involving a child's safety, threats of violence or self-harm: remove it, ban, report to
Discord (Report button / Trust & Safety), and in Australia report to **eSafety** (esafety.gov.au/report) or police
(000 in an emergency). Keep a note in #mod-log of what was removed and when (not the content itself).

**The game side** already has: set phrases only in chat (nothing typed), name filtering, player reports
(Profile > reports panel for the owner, D163), ranked bans. Discord moderation and game moderation are separate:
a server ban doesn't remove a game account, and the reverse; for serious cases, do both.

---

## 8. What we stay within (checked 2026-12-05; re-check before public release)

Kept to plain actions, no legal text in the server or the game (owner: "just be sure to abide by it").

- **Ages:** 13+ for Discord and for a game account; younger players only without an account. Discord isn't one of
  the platforms Australia's under-16 ban covers, and neither is Webtan; re-check the eSafety list before release.
- **Safety:** chat stays set phrases only; players can report people in the game and in the server; harmful
  content is removed quickly and serious cases are reported to Discord and eSafety (section 7).
- **Privacy:** collect as little as possible, say what we keep (Settings > Help > Privacy), delete accounts on
  request, reports gone after 14 days, play counts anonymous.
- **Nothing sold.** If that ever changes, revisit refunds and pricing first.
- **No messages sent** to players outside the game and the server they chose to join.
- **Discord app verification** before public release: privacy page (https://webtan.tail1d0aed.ts.net/privacy), terms
  (https://webtan.tail1d0aed.ts.net/terms), support contact (this server), honest
  description of the data the app uses.

## 9. Build it (owner: about ten minutes; the bot does the rest, D237)

The whole server above (roles, categories, channels, permissions, forum tags, emoji, stickers, AutoMod, onboarding,
the posts in the read-only channels, server settings and icon, an invite link) is written down as data in
`apps/server/src/discordBot/plan.ts` and `posts.ts`, and built by one command. Change the server there, not by hand,
and run the command again: it updates what exists and makes what's missing, never deletes.

1. Discord > **+** (add a server) > **Create My Own** > **For a club or community**. Name: **Webtan**. (No icon: the
   bot sets it.)
2. On this PC:
   ```
   pnpm discord-setup
   ```
   The first time it asks, on the server, for the bot's token and public key (Developer Portal > your app > Bot >
   Reset Token; General Information > Public Key), so they never pass through the chat. Then it walks you through:
   - **inviting the bot**: it prints a link; open it, pick Webtan, Authorize. The bot asks for what it needs to build
     and run the server, never Administrator;
   - **Community**: Server Settings > Enable Community (Discord allows only people to do this). Let it create the
     rules and updates channels; the bot moves them into place as #rules and #mod-log.
   Then it builds everything and prints the server's invite link.
3. By hand, as it says at the end (Discord doesn't let bots do these):
   - Developer Portal > General Information > **Interactions Endpoint URL**:
     `https://webtan.tail1d0aed.ts.net/api/discord/interactions` (turns on /bug, /status, /profile, /mark);
   - Server Settings > Safety Setup > **Require 2FA for moderator actions**;
   - Server Settings > Onboarding: check it, press Enable if it isn't on;
   - Developer Portal > **App Testers**: add each beta tester.
   - Onboarding's **Server Guide** (the bot can't fill it; suggested text): welcome sign "Welcome to Webtan! Find
     a table, report bugs, and show off your best games."; to-dos: *Read the rules* (#rules), *Say hi* (#general),
     *Find players* (#looking-for-game), *Play now* (Table 1, then Activities); resource pages: #how-to-play,
     #faq, #known-issues. Safety Setup > **Rules screening** (members accept the rules before they can talk):
     paste the eight rule headings from section 6.
4. Tell Claude the invite link so the game can show it, and post the first #announcements (launch-kit/promo).

Not automated on purpose: the bug webhook is no longer needed once the bot runs (it posts each report itself);
`BUG_WEBHOOK_URL` still works as a fallback while the server isn't set up.

**After launch, monthly:** update #roadmap and #known-issues (edit posts.ts and run `pnpm discord-setup`, or edit
in Discord), tag ideas, thank Bug Hunters, prune dead channels.

---

## 10. Later (not needed for the beta)

- **The Webtan bot**: built (D237, BETA.md 4b). Still to add: `/link` for passkey accounts.
- **Tournaments** with a bracket channel; **seasonal events** with the in-game seasons.
- **Server Subscriptions / Shop:** not planned (the game is free, nothing sold).
- **Other languages:** channels per language only when there are enough players.

## Sources
- Discord: [Developing server rules](https://discord.com/community/developing-server-rules),
  [Auto Moderation](https://discord.com/safety/auto-moderation-in-discord),
  [Moderator guidelines](https://discord.com/moderation/1500000178021-302:-Developing-Moderator-Guidelines)
- eSafety: [Which platforms are age-restricted](https://www.esafety.gov.au/about-us/industry-regulation/social-media-age-restrictions/which-platforms-are-age-restricted),
  [Industry codes](https://esafety.gov.au/industry/codes),
  [Overview of the Phase 2 codes](https://www.esafety.gov.au/sites/default/files/2025-09/Overview-of-the-Phase-2-Industry-Codes.pdf),
  [Roblox under the codes](https://www.esafety.gov.au/newsroom/media-releases/roblox-commits-to-lift-game-to-protect-kids-from-online-grooming-under-australias-world-leading-online-safety-codes-and-standards)
- Discord not age-restricted (secondary): [Kookabytes guide](https://kookabytes.com.au/guides/discord-safety-for-kids-australia/)
