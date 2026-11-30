# Strategy: platforms, money, and what players want

Written 2026-11-30 for the owner's questions: can Webtan get onto Discord, should it ever charge, is iOS worth it, and
how do we cater to everyone. Sources: our own research report (`reports/Online Catan clients best practices.md`),
Discord's developer docs, Apple's App Store Review Guidelines and Google Play's help pages (read 2026-11-30). Where a
page could not be read, it says so.

## 1. Discord: what are the odds?

**Short answer: good for playing with your own friends, realistic for a public listing, provided we stay original.**

Three stages, with very different bars:

| Stage | Who can play | What Discord requires | Odds |
|---|---|---|---|
| A. Development | You and people you add to your developer **team** | A developer account (you have one) and an application with Activities enabled | Certain: no review at all |
| B. Your own servers | Same as A until verified (verify the exact rule in the portal) | — | Certain for the team |
| C. Public (App Directory / App Launcher, anyone can start it) | Everyone | Team owner **identity verification** and **app verification**, then opt in to Discovery; listing can take up to 24 h | Good, see below |

What we found about stage C:
- The docs say verification requires the team owner to verify their identity and the app to be verified; the exact
  checklist is shown inside the Developer Portal ("App Verification"), not on the public page. Expect the usual: a
  privacy policy URL, terms of service URL, a description and images. **(Check the portal checklist when we get there.)**
- Discord's "production readiness" page is technical only (cache busting, rate limits, backwards compatibility).
  There is no published load-time or quality bar, and no separate game review was documented.
- Discord's Developer Policy page could not be fetched (blocked to automated readers). You should read it yourself in
  a browser before we apply. It is where rules on intellectual property and payments would be.

**The real risk is not code quality, it's resemblance.** Webtan plays by the same rules as a famous trademarked board
game. Rules themselves aren't protected, but names, logos, art and rulebook text are. We have kept all of those
original from day one (CLAUDE.md IP rules), which is exactly what keeps the door open: own name, own art, own
wording, never "the original's name" in the store text or keywords. Apple's guideline 4.1 ("Copycats") and 5.2
(intellectual property) say the same thing in their words. Colonist.io has existed unlicensed for years on that
basis; that's evidence, not a guarantee.

**Code quality:** Discord doesn't review code. What matters is that it works: loads fast, runs on phones, survives
people dropping in and out. Our engine is fully tested (180+ tests, 2,000-game fuzz runs) and the server already
replaces disconnected players with bots, which is better than most.

## 2. Money: the "never paywall the game" line

**What players say** (from our research report): players accept **ads, cosmetics, and "host pays, friends play
free"**. They resent anything touching **access or outcome**: paying per expansion, confusing currencies, paywalled
fun modes, ad-gated ranked play, all called "pay-to-win". One competitor's whole pitch is "all expansions free".
Catan Universe sits around 46% positive on Steam with complaints dominated by disconnects, stuck games and
"rigged" dice, plus paywalled content; Colonist grew huge on speed and a free core but draws complaints about
paywalled modes.

**Our line (proposed, D70):**
- Everything that affects play is free forever: all rules, map sizes, map creation and editor, bots, private rooms,
  replays, stats, Duo Mode, ranked.
- Optional support: a "Support Webtan" page (donations), and later **cosmetics only** (piece styles, board themes,
  what sails around your island). Never sold: anything that changes odds, information, or access.
- If hosting costs grow, the fallback is "a supporter can host bigger/persistent rooms", never "pay to play".

**Hosting cost is small.** A game room is one small process sending a few messages per turn. A single modest server
can carry many hundreds of simultaneous games. Donations should be able to cover it.

## 3. iOS and Android

| | Web (now) | Discord Activity | iOS App Store | Google Play |
|---|---|---|---|---|
| Cost to publish | Hosting only | Free | **US$99 per year** (Apple Developer Program) | **US$25 once** |
| Review | None | Verification for public listing | App Review, every update | Play review |
| Donations | Anything | Check Discord policy | "Tips" are allowed through Apple's in-app purchase (3.1.1). In the **US storefront** apps may link to outside payment pages; elsewhere links need Apple's special entitlement | Similar in-app billing rules |
| Risk | — | Resemblance (see 1) | 4.1 copycats, 5.2 IP, and **4.2 minimum functionality**: an app must be more than "a repackaged website" | Similar |

**Recommendation:** iOS is worth it **later**, because the paid competitors leave room for a free, fair one, and up to
65% of one competitor's games are already on phones. But: the web version already runs on phones (add-to-home-screen
works today), so the store is a *discoverability* step, not a *reach* step. Do it after online play and Discord, as a
proper native wrapper with offline bots, notifications ("your turn"), and haptics, so it clearly passes 4.2. Budget:
the US$99/year is the main fixed cost; donations through Apple's tip mechanism or a US-only external link.

(The Apple and Google quotes above came through a summary of their pages; check the exact wording before submitting.)

## 4. What players complain about, and our answer

| Top complaint elsewhere | Webtan's answer | Status |
|---|---|---|
| Disconnects, stuck games, losing your seat | Server-authoritative rooms; a bot keeps your seat warm and you take it back on reconnect | LAN done (D57); online in O1 |
| "The dice are rigged" | Per-player and whole-game dice stats; later provable fairness (seed reveal) and an optional balanced-dice mode | Stats done; fairness planned |
| Invisible resource moves (bank trades, steals) | Every transfer shown; key moments toasted (trades, steals including "it was random", points) | Partly; M4 animation queue |
| Slow, flashy animations that feel like lag | Animations never delay input and can be skipped; speed setting | Rule since M0; setting in M4 |
| Paywalls, currencies, ad-gated ranked | See section 2 | Policy |
| Trade spam | Block all / block a player / ignore; open-offer cap planned | Partly done |
| AFK and stalling | Turn clock with time bank, strikes, bot takeover; heavy penalties in ranked only | O1 / Later |
| Hard to learn | Explain mode (click anything), help book, beginner hints | Explain done; book in M5 |

## 5. Catering to everyone

Different players want different things; give each a lane without splitting the game:
- **New players:** explain mode, beginner hints, friendly bots, a "random robber / leave it to chance" option.
- **Friends and couples:** private rooms by link/code, Discord, bots fill seats, Duo Mode, no accounts needed.
- **Competitive players:** ranked with turn clocks and AFK penalties, full stats, replays, provable dice.
- **Tinkerers:** custom map sizes, biome presets, map editor, all free.
- **People who want to support us:** donations and cosmetics that never touch the game.
- **Accessibility:** colour-blind palette with shapes as well as colours, readable numbers, keyboard play, 2D view.

## 6. Ideas parked for later (owner, 2026-11-30)

Good ideas the owner flagged as "consider, but after the important things". Kept here so they aren't lost:
- **Off-turn fun:** small things to do while waiting that create fun between players: poke a sheep, ring a harbour
  bell, throw a cheering/booing emote at a banner, ships carrying a quick message. Must never block or slow the turn.
- **Cosmetics on profiles:** choose what sails around your island (fishing boats, galleons, a sea serpent), alternate
  piece models, tile model sets (e.g. pine vs. oak forests). Only visual; the "Support" tier could unlock some.
- **Chat bubbles from the ships:** quick-chat lines appear as flags or sails on the passing ships. Cute, low priority.
- **Islets with more story:** we just added a lighthouse, a fishing hut, a shipwreck; later: seasonal ones.
