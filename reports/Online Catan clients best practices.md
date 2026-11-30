# Reliability and trust beat spectacle in hex-trading games

The best online settlers-style game is not the prettiest one. It is the one where a game with friends starts in seconds, never freezes, never loses a seat to a dropped connection, and gives players proof that the dice are fair. The evidence for this is the gap between the two market leaders. Catan Universe has the official licence, a polished 3D table and every expansion, yet sits at **46% positive on Steam (42% recently)** and **2.8/5 on Google Play**, with complaints dominated by disconnects, stuck games, slow lobbies and "rigged" dice ([Steam](https://store.steampowered.com/app/544730/Catan_Universe/); [App Store](https://apps.apple.com/au/app/catan-universe/id1220346113)). Colonist.io is unlicensed, plain-looking and "refreshingly utilitarian", yet reached **3.6M yearly players and 60M games in 2025** on speed, clarity and a free core ([Colonist 2025 Summary](https://blog.colonist.io/colonist-io-2025-summary); [TapSmart](https://www.tapsmart.com/games/colonist-review)). For Webtan this is good news. Its architecture (a pure seeded engine, a server-authoritative LAN server, event-driven skippable animation) already avoids the failure modes that sink Catan Universe. The highest-value next steps are mostly about the online layer and trust rather than visuals: invite-code private rooms with token reconnect, a clock-plus-strikes AFK ladder with bot takeover, a trade panel built on Colonist's 2023 redesign with finer blocking, live per-player dice stats with a commit-reveal fairness proof, and a step-through replay theatre that is better than anything competitors ship. Webtan's hand-drawn warmth then becomes a differentiator on top of a reliable base, rather than a substitute for one.

## Catan Universe's polish could not offset instability

Catan Universe is the cautionary tale. Its "virtual tabletop" layout has opponent frames along the top, your own icon-and-count resource bar and build buttons along the bottom, and a freely tilting 3D board in the centre, and reviewers loved it ([Board Game Family, 2018](https://www.theboardgamefamily.com/?p=29644)). But its 2.0 update drew complaints about "a lot more flashy and useless animations" while useful ones disappeared, 1 to 2 second dice animations that felt like lag, invisible resource transfers (bank trades, mining), and an opponent picker that listed players in a different order from the top bar. **Opening the trade window during a placement animation froze multiplayer games**, and some animations made pieces vanish ([Steam v2.0 thread](https://steamcommunity.com/app/544730/discussions/0/2570942216293831480)). The reconnect and replacement-AI story is worse. The AI-takeover logic was patched in 2.3.9 (then rolled back the same day), 2.5.0 and 2.6.2. In 2.6.3 (Sep 2025) "kicked but still in match" states were still being reduced, and **2.7.2 (Mar 2026) shipped a rejoin-loop workaround: an "X" on the connecting pop-up that removes you from the match** ([Steam News feed](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=544730&count=40&maxlength=1500); [2.7.2 notes](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1825727806717344)). Friends lists and custom lobbies with multiple invites needed repeated stability fixes from 2023 to 2025.

Colonist won with the opposite priorities. It has a flat 2D layout, games under 30 minutes, an opponent found in seconds, and 52 weekly releases in 2025 focused on faster room creation, faster starts with friends and mobile ([TapSmart](https://www.tapsmart.com/games/colonist-review); [Colonist 2025 Summary](https://blog.colonist.io/colonist-io-2025-summary)). One user calls it "the best experience hands down" for playing online with friends ([Product Hunt](https://www.producthunt.com/products/gamaddy/alternatives)), though that is a single anecdote. The play mix matters for Webtan: **36% ranked, 30% vs bots, 24% private rooms, 10% casual** ([Colonist 2025 Summary](https://blog.colonist.io/colonist-io-2025-summary)). Bot play is almost as big as ranked, so Webtan's Easy/Normal bots are a core product, not filler.

Webtan's existing hard rules map directly onto these failure modes. "Animations driven by events, skippable, never delay state or input" prevents the trade-window freeze. "The engine validates every action" prevents Catan Universe's AI trade bugs, where the AI accepted a 2-for-1 and never delivered both cards or traded resources it didn't hold ([Steam thread](https://steamcommunity.com/app/544730/discussions/0/2997669078639061884)). The seeded engine plus action log is the "action verification reload" that Catan Universe bolted on in 2.1.0 ([SteamDB 2.1.0](https://steamdb.info/patchnotes/5838333)), built in from the start. What is missing is the online plumbing that turns this into a reliable experience between friends.

## Show every transfer and make trading non-blocking

### HUD and information visibility

Both leaders converge on the same HUD logic. Opponents get compact frames with expandable detail: hand count, VP, knights played and longest road ([Board Game Family](https://www.theboardgamefamily.com/?p=29644)). Your own hand shows a number on every stack, which Colonist players explicitly asked for because counting card fans was hard ([featureupvote #64271](https://colonist.featureupvote.com/suggestions/64271/add-numbers-to-stock-cards)). Colonist made the build-cost card available in every mode in 2023 and merged the trade and build phases so you can trade after building ([patch notes](https://colonist.io/patch-notes); [victoryconditions](https://victoryconditions.com/settlers-of-catan-online-for-free-https-colonist-io/)). Catan Universe added a "Visuals" tab with simple player frames and an option to turn off AI emoji messages, which tells you the default felt cluttered ([SteamDB 2.1.0](https://steamdb.info/patchnotes/5838333)). Webtan's top banners with a click-to-cycle stat already match the expandable-frame pattern. The lessons to adopt are: keep player order identical in every list, show every resource movement (including bank trades and steals) as a visible event, keep a fixed-position build button as well as board clicks, and provide a "simple HUD / reduce motion" option.

Information visibility needs a deliberate policy, because **hidden hands are already effectively public on Colonist**. Extensions such as Colonist-tracker, Colonist Buddy and Explorer rebuild every opponent's hand from the public log, and the community rules permit tools that read the public log ([colonist-tracker](https://github.com/OwenChen07/colonist-tracker); [Explorer](https://github.com/tom-huntington/explorer); [catantrainer](https://catantrainer.com/blog/colonist-io-rating-system)). Steals create unknowns that compound, so exact counting by hand is impractical, which means the tracker user simply beats the honest player. An accessibility teardown grades Catan's memory load "D" ([Meeple Like Us](https://www.meeplelikeus.co.uk/catan-1995-accessibility-teardown/)). The fair answer is to make it a lobby setting. Always show public counts (hand size, dev-card count, VP, longest road and largest army). Offer a built-in "card tracker" toggle that shows known and unknown cards derived from public events. Offer "hide bank cards", which Colonist uses in all ranked modes ([FAQ](https://colonist.io/faq)). Because the server redacts state per viewer, Webtan can compute the tracker on the server from exactly what that viewer was allowed to see. That makes the tracker provably fair rather than a third-party add-on.

### Trade flow and blocking

Colonist's August 2023 trade redesign is the best-documented trade UX work. It tried more than 20 layouts and over 50 bank-rate designs across about 10 tested iterations ([Colonist blog](https://blog.colonist.io/improving-the-colonist-trade-system)). It found that players couldn't tell giving from receiving, didn't understand bank ratios, triggered the embargo by accident, and couldn't see other players' reactions. The fixes became the genre standard:

- a three-section layout where giving moves "up and away" from your hand and receiving moves "down toward" it;
- per-opponent accept, reject and pending status icons, with the proposer choosing among those who accept;
- counter-offers on every trade, even when the counter-offerer lacks the cards, and other players can "jump in" on a counter;
- wildcard "1 Wool for anything" offers;
- bank and port rates printed on your own hand cards;
- the embargo moved into the player profile so it is hard to trigger by accident.

Catan Universe went the other way. It repeatedly declined to add counter-offers, its trade screen covered the board, and its only anti-spam tool is a global "auto-deny all trades" switch ([Steam discussion](https://steamcommunity.com/app/544730/discussions/0/1698294337784307336); [Board Game Family](https://www.theboardgamefamily.com/?p=29644)). Its one good idea was the 2.1.0 asynchronous "Tradeboard": you post an offer, keep playing, and an indicator on the player frame lets you accept later ([SteamDB 2.1.0](https://steamdb.info/patchnotes/5838333)).

The requests players still make show where Webtan's trade blocking can beat both: a "decline all" button ("clicking X a million times is so annoying"), "Auto-No instead of Embargo", auto-decline when you lack the requested cards (Colonist marked this done), and a bank-trade shortcut ([trade tag](https://colonist.featureupvote.com/?tag=trade); [Auto-No](https://colonist.featureupvote.com/suggestions/86522/autono-to-trade-instead-of-embargo)). Bot trade policy also needs explicit design. Colonist players farm favourable trades from bots and asked for a way to stop bots trading with the leader. Declined bot offers also linger for 3 to 5 seconds ([featureupvote #71575](https://colonist.featureupvote.com/suggestions/71575/bots-add-a-option-to-disable-bot-trading-so-players-cant-abuse-bots-in-case-a-pl); [bot trading](https://colonist.featureupvote.com/suggestions/94247/bot-trading-onoff)). Webtan's blocking should be graduated:

1. Per-offer decline.
2. Decline all.
3. Auto-decline from this player for this game.
4. A persistent block (no trades, invites or friend requests).

On top of that: automatic rejection of offers you can't fulfil, a cap on open offers per player per turn, bots that answer instantly, and bots that refuse to feed the VP leader.

## Dice trust is the number-one reputational risk

Every platform gets accused of rigged dice: Catan Universe, Colonist, Board Game Arena and the Console Edition alike ([Steam](https://steamcommunity.com/app/544730/discussions/0/1627412171704143951); [BGA #175429](https://en.boardgamearena.com/bug?id=175429); [Digital Chumps](https://digitalchumps.com/catan-console-edition-review)). Colonist's Trustpilot page sits at **1.5/5, dominated by "scripted dice" claims** such as "After 1083 games i must say that dices are scripted" ([Trustpilot](https://www.trustpilot.com/review/colonist.io?page=2)). That sample is small and self-selected, but the theme is consistent. The underlying cause is real variance, not bias. Colonist's simulations found that in a 50-turn game **some number rolls three times in a row 57% of the time, 61% of games have a poor fit to the expected distribution, and an even spread takes about 200 turns, roughly four games** ([Designing Balanced Dice](https://blog.colonist.io/designing-balanced-dice)).

There are two cures, and Webtan should ship both. The first is transparency. A developer answered a 2019 rigging accusation by pointing at Catan Universe's live dice statistics, and reviewers praised the end-of-game distribution as defusing suspicion ([Steam](https://steamcommunity.com/app/544730/discussions/0/1627412171704143951); [Board Game Family](https://www.theboardgamefamily.com/2018/06/catans-digital-rebirth-catan-universe/)). Colonist players still ask for live stats in-game and for the histogram to be drawn against the expected curve ([#80186](https://colonist.featureupvote.com/suggestions/80186/dice-stats-live-data); [#51646](https://colonist.featureupvote.com/suggestions/51646/include-a-dice-roll-distribution-in-the-final-screen)). Webtan's planned per-player dice stats go further than either competitor. Who rolled what matters because "bots get better rolls" and "the leader gets rubber-banded" are specific accusations ([featureupvote](https://colonist.featureupvote.com/suggestions/290538/dice-and-bots-unfair)).

The second cure is optional smoothing. Colonist's Balanced Dice draws from a 36-card deck of every two-dice combination, reshuffles at 12 cards remaining so the end of the deck can't be counted, and cuts immediate repeats by 30%. That raised goodness of fit from 0.25 to 0.8 and cut doubles from 5.43 to 3.75 per game ([Designing Balanced Dice](https://blog.colonist.io/designing-balanced-dice)). In 1v1 it also lowers the chance of a 7 for whoever is on a 7-streak ([search snippet](https://blog.colonist.io/balancing-7s-1v1)). Catan Universe retuned its own Balanced Dice Mode in February 2026 "to reduce dice sequences the community found overly extreme" ([2.7.0](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1823825466493989)). Smoothing has a cost, though. Players pushed back on Balanced being the default in ranked 1v1 because league rules require true random dice ([#306837](https://colonist.featureupvote.com/suggestions/306837/dont-make-balanced-dice-default-in-ranked-1v1-games)). Any non-independent system invites "rubber-banding" theories. The official Event Cards variant offers a third model: a 36-card deck with a reshuffle card hidden among the last five ([Rulespal](https://rulespal.com/catan-traders-barbarians/rulebook)).

Webtan's seeded engine makes a fairness proof cheap, which neither leader offers. At game start the server publishes a hash of its seed, each client contributes a random seed of its own, and the game seed is a hash of all of them. After the game the server reveals its seed so anyone can re-run `pnpm replay` and get identical rolls. Mixing in client seeds matters because **commit-reveal on its own only proves the seed wasn't swapped mid-game; it doesn't stop the operator picking a favourable seed** ([DEV](https://dev.to/rishiw/commit-reveal-isnt-enough-designing-provably-fair-systems-that-actually-survive-verification-40nl); [DEV](https://dev.to/r4ke/hmac-sha256-in-practice-how-crypto-casinos-generate-provably-fair-game-outcomes-3hgn)). In a LAN game where the host's machine is the server, the proof also protects the host from suspicion by their friends. The dice mode (Random, Balanced or Deck) should be shown in the HUD all game, not buried in lobby settings.

## Pacing needs a clock, a strike ladder and token reconnect

### Timers and AFK

The genre baseline is a timeout that triggers an automatic action, then replacement by a bot after repeated strikes. Catan Universe has bots auto-play an expired turn and kicks a player after three timeouts. The Console Edition uses the same three strikes plus a 6-minute idle kick, and has no timer offline ([SteamDB 2.1.0](https://steamdb.info/patchnotes/5838333); [Dovetail](https://profile.dovetailgames.com/live/catan-console-edition/articles/article/catan-console-edition-patch-notes4-web)). Colonist ranked uses flat **60-second turns in 4-player and 30 seconds in 1v1**, with separate Game Speed and Bot Speed settings, and gives a leaver about two minutes to reconnect before a bot takes over ([FAQ](https://colonist.io/faq); [catantrainer](https://catantrainer.com/blog/colonist-io-rating-system)). Flat timers cause pain: players complained when "very fast" cut the discard and robber timers too far ([#112654](https://colonist.featureupvote.com/suggestions/112654/timers-too-fast-during-a-roll-of-7-game-speed-very-fast)).

BGA's chess-clock model handles a long trading turn better. Each player has a time bank with a per-turn increment and a cap. BGA also offers an async mode, and its "fast turn-based" speed keeps async games to 2 to 3 days ([BGA Game clock](https://be.doc.boardgamearena.com/Game_clock); [BGA news #405](https://en.boardgamearena.com/news?id=405)). BGA users also ask that only the active player's clock runs ([#67124](https://fa.boardgamearena.com/bug?id=67124)).

For Webtan the right design has four parts:

- **A per-player bank** with initial time, increment and cap, offered as Relaxed, Normal and Fast presets. Friends rooms default to Relaxed or no timer.
- **Separate short off-turn timers** for discards and trade responses, with safe defaults: a bot-heuristic discard and an automatic decline.
- **Timeouts recorded as engine actions**, so they appear in replays and are covered by fuzz tests.
- **A strike ladder.** After two or three consecutive timeouts a bot takes over, and the player can reclaim the seat on reconnect. Colonist users also asked for a human friend to be able to take over a bot's seat ([#72749](https://colonist.featureupvote.com/suggestions/72749/if-a-player-leaves-allow-a-human-to-replace-their-bot-after-3-rounds)).

### Reconnect

The server must own all deadlines. Colonist once showed a 3-hour countdown after a reconnect during a bot's turn, and the game stalled for more than 30 minutes ([#92808](https://colonist.featureupvote.com/suggestions/92808/bug-with-reconnect-on-a-bots-turn)). Catan Universe admitted to problems when a turn timer expires while a player is reconnecting ([Developer Update IX](https://support.catanuniverse.com/hc/en-us/articles/7552915744284-Developer-Update-IX)). The fix is a seat token stored by the client and a monotonic event sequence number: on reconnect the client sends its last sequence number and receives either the missed events or a full redacted snapshot. Saving the seed, config and action log on every accepted action gives crash recovery and the replay file at the same time.

Reliability penalties need the same care. Colonist players were penalised for crashes and for quitting private games, and a Catan Universe player lost karma when a freeze forced them to quit the app ([#107828](https://colonist.featureupvote.com/suggestions/107828/quitting-private-games-should-not-result-in-a-loss-of-karma); [#113267](https://colonist.featureupvote.com/suggestions/113267/ability-to-reset-the-game-if-a-player-leaves); [Steam](https://steamcommunity.com/app/544730/discussions/0/3821922393602224425)). If Webtan ever adds karma, it should never apply in private rooms or to server-side failures.

## Friends-first rooms, replays and fair money matter more than ranked

### Rooms, friends and safety

Colonist's room flow is the reference for private games: the host configures player count, speed and options, players tick "I'm Ready", and the host presses Start ([Colonist 101](https://blog.colonist.io/colonist-101-how-to-play)). Private rooms pair well with Discord voice, and Colonist has run as a Discord Activity since 2023 ([Settlersboard](https://settlersboard.com/blog/catan-online-platforms-compared); [blog](https://blog.colonist.io/tag/catan-online/)). Catan Universe's guilds and whisper chat sit on top of an invite system that kept breaking. Its App Store reviewers report **lobbies taking up to 20 minutes to create** ([JustUseApp](https://justuseapp.com/en/app/1220346113/catan-universe/reviews)).

The order for Webtan is clear:

1. Room code or invite link, guest name, ready checks, and a mix of humans and bots.
2. Seat-token reconnect.
3. Optional magic-link sign-in to claim a guest identity across devices.
4. A friends list with friend codes, presence, and "invite to room" through a deep link.

Guest-to-account upgrades have known pitfalls: some systems create a duplicate account instead of linking, or fail outright when the email is already registered ([Appwrite](https://appwrite.io/threads/1347398545598316637); [Privy](https://docs.privy.io/guide/react/authentication/guests)). Hosting is cheap because a room is one stateful actor. Durable Objects or PartyServer with WebSocket hibernation keep idle rooms near zero cost, and the same room code can run as Webtan's existing Node LAN server ([Cloudflare docs](https://developers.cloudflare.com/durable-objects/best-practices/websockets)).

The minimum safety kit is small: per-player mute, block (which also auto-declines that player's trades and invites), host kick, a global chat-off switch, quick-chat emotes, and spectators read-only by default. BGA users have long asked for personal mute options, and Colonist spectators who join by link can't chat ([BGA #83507](https://ca.boardgamearena.com/bug?id=83507); [Colonist](https://colonist.featureupvote.com/suggestions/85421/spectators-with-link-to-the-game-should-be-allowed-access-to-the-chat-window)).

### Replays and post-game stats

Replays are an open gap. I found no evidence that Catan Universe has replays or spectating. Colonist sells replays as a membership perk, "basic" or "full" by tier, after a fan tool filled the gap ([Hearthsea](https://hearthsea.com/blog/colonist-vs-catan-universe-vs-board-game-arena/); [ColonyHistorian](https://github.com/lemeryfertitta/ColonyHistorian)). BGA replays every recorded notification, but users say it plays back "at such a grizzly pace one can't digest what's happening" ([BGA #5684](https://ca.boardgamearena.com/bug?id=5684)). Webtan's replay theatre can win outright, because a replay is just seed, config and action list folded through `applyAction`. It should have a scrubber, step forward and back, jump to a turn, per-viewer redaction during live play, and the full reveal only after the game ends.

The post-game screen should include:

- a dice histogram drawn against the expected curve, overall and per player;
- resources gained and lost, split by production, trade, robber and steals;
- cards discarded on 7s;
- a VP timeline.

Keep the raw events so new stats can be computed on old games. TwoSheep shows the side benefit: it mines its own game history for strategy content, finding for example that Longest Road wins 57.9% of 1v1 games versus 48.7% for Largest Army ([TwoSheep blog](https://blog.twosheep.io/2024/02/data-reveals-secrets-of-1v1-masters.html)).

### Ranked, anti-cheat and team play

Ranked play can wait. Colonist's model is per-mode MMR with 10 placement games, and in 4-player only the winner gains rating while 2nd to 4th all lose the same amount ([FAQ](https://colonist.io/faq); [catantrainer](https://catantrainer.com/blog/colonist-io-rating-system)). BGA's pairwise Elo is more transparent: you beat everyone below you and lose to everyone above, with K multiplied by N/2. Its 0 to 100 Karma score starts at 75, gives +1 per finished game, and costs 10 per leave ([BGA Rating](https://en.doc.boardgamearena.com/Rating); [BGA news #304](https://en.boardgamearena.com/news?id=304)). If Webtan adds ranked play, pairwise Elo as a pure function over final placements is easy to test and explain.

Anti-cheat on Colonist is mostly policy: no multi-accounting, collusion or tools that reveal hidden information. In November 2026 it announced bans for cheat bots and the start of proactive detection ([catantrainer](https://catantrainer.com/blog/colonist-io-rating-system); [colonist.io on X](https://x.com/colonistio/status/2123778446174060831)). Server authority with per-viewer redaction is the real defence. Collusion detection (lopsided trades between the same pair of accounts) only matters in public games.

Team play is genuinely open space. I found **no official 2v2 rules and no online implementation** with balance data. The nearest official pieces are the 5-6 player paired-turn rule and "Catan for Two", which uses neutral players and trade tokens that cost 1 if you are behind and 2 if you are ahead ([catan.com](https://www.catan.com/sites/default/files/2021-08/CATAN_Neue%20Regel%20f%C3%BCr%205-6%20Spieler%20Erg%C3%A4nzung.pdf); [Rulespal](https://rulespal.com/catan-traders-barbarians/rulebook)). Webtan's Duo Mode is therefore original design. Its balance should be settled by bot fuzzing, and every rule (team VP target, partner trades, hand limits, whether the robber can target a partner, turn order) should be a toggle recorded in DECISIONS.md. For 2-player games, Colonist's tuned 1v1 recipe is a ready reference preset: 15 VP, 9-card discard limit, Friendly Robber, and 7-balanced dice ([FAQ](https://colonist.io/faq)).

### Maps, modes and money

The same "variety without friction" principle covers maps and modes. Colonist's Shuffle rotates modes and maps weekly. Its Rush mode, a real-time game with no turns where dice roll on a timer and games last under 10 minutes, shows there is appetite for short formats ([2025 Summary](https://blog.colonist.io/colonist-io-2025-summary); [Rush FAQ](https://blog.colonist.io/colonist-rush-faq/)). Webtan's biome presets and scenario goals fit this as a "map of the week" rotation.

Monetization lines are firm. Players accept ads, cosmetics and "host pays, friends play free". BGA's version of that is praised as the best option for private sessions ([Tom's Guide](https://www.tomsguide.com/gaming/this-app-let-me-play-board-games-with-friends-even-when-i-was-stuck-at-home-and-its-completely-free)). They resent anything touching competitive access or content: Catan Universe's per-expansion purchases and confusing currencies, Colonist's paywalled fun modes, and ad-gated ranked play were called "pay-to-win" ([Tabletop Gaming](https://tabletopgaming.co.uk/news/catan-settles-on-pc-with-free-to-play-universe-app-immediately-upsets); [Trustpilot](https://www.trustpilot.com/review/colonist.io?page=2); [featureupvote #311806](https://colonist.featureupvote.com/suggestions/311806/make-ranked-games-free-to-play)). TwoSheep competes purely on "all expansions free" ([TwoSheep](https://new.twosheep.io/)). Webtan's roadmap line (visual themes only, never pay-to-win) is the right one.

## Visual feel should serve readability and turn speed

Well-reviewed digital adaptations win on subtle, constant motion and gains you can watch, not on long cinematics. Wingspan is praised for "lovely subtle card animations" and an ambient soundscape, but criticised when its UI crowds ([TouchArcade](https://toucharcade.com/2021/08/16/wingspan-review-iphone-ipad-ios-board-game-adaptation-monster-couch/); [PC Gamer](https://www.pcgamer.com/wingspan-review/)). Reviewers "adored" the Console Edition's dice rolling across the 3D map ([PSU](https://psu.com/reviews/catan-console-edition-review-ps5)). Workinman's 2025 guidance distils the craft ([Workinman](https://workinman.com/digital-board-games/)):

- show gains flying to their destination rather than a number ticking;
- highlight valid spots only when a piece is selected;
- give placements a tactile confirm;
- give milestones distinct sounds;
- add idle motion to the world;
- make skipping graceful, because blunt "skip all" toggles leave visuals half-finished.

Readability is the constraint. A 3D-edition reviewer noted pieces sitting haphazardly on the terrain, and the main colour-blind problem is red, orange and brown player pieces. The recommended fix is to pair every colour with a shape or glyph, distinguish terrain by texture as well as hue, and keep pips and red 6/8 tokens ([Vaping Underground](https://vapingunderground.com/threads/catan-3d-review.740348); [Meeple Like Us](https://www.meeplelikeus.co.uk/catan-1995-accessibility-teardown/); [Nerdist](https://nerdist.com/article/increasing-accessibility-how-publishers-are-making-games-more-colorblind-friendly/)). Mobile matters too: up to 65% of Colonist games in 2025 were on mobile, in a portrait layout ([2025 Summary](https://blog.colonist.io/colonist-io-2025-summary)).

For Webtan this means:

- short tumbling dice under one second;
- batched resource cards flying from the producing hex to the hand;
- drop-and-settle placements;
- an animated ocean ring and gentle tile life;
- opponents' turns made watchable, as the M4 roadmap already plans;
- a top-down readability camera that is always available;
- a "reduce motion / simple HUD" setting.

## Prioritized recommendations for Webtan

The table orders work by the evidence for player impact, weighted toward Webtan's friends-first goal and existing roadmap.

| Priority | Feature / design decision | Why (evidence above) |
|---|---|---|
| P0 | Multi-room server with invite link or short code, guest names, ready check, humans plus bots | Friend-play friction is where Catan Universe fails and Colonist wins; owner's top priority |
| P0 | Seat-token reconnect with sequence-number catch-up or full redacted snapshot; server-owned deadlines; action log saved on every action | Reconnect is Catan Universe's longest-running failure; Colonist's 3-hour countdown bug |
| P0 | Clock (bank + increment + cap) presets, off-turn timers for discard and trades, timeout as an engine action, strike ladder to bot with seat reclaim | Industry baseline; avoids flat-timer complaints; timeouts replay correctly |
| P0 | Every resource transfer animated or logged (bank, port, steal, monopoly); consistent player order everywhere | Catan Universe 2.0 complaints about invisible transfers and mismatched order |
| P1 | Trade panel: give-up/receive-down layout, per-player status chips, one-click counter, jump-in, wildcard offers, rates on hand cards, one-click bank trade, never covers the board | Colonist 2023 redesign; Catan Universe trade criticism |
| P1 | Graduated trade blocking: decline all, auto-decline from a player this game, persistent block, auto-reject impossible offers, open-offer cap; bots answer instantly and won't feed the leader | Most-requested trade fixes; bot-farming complaints |
| P1 | Live per-player dice histogram vs expected, in the HUD and on the end screen; dice mode badge always visible | "Rigged dice" is the top reputational risk on every platform |
| P1 | Commit-reveal seed mixed with client seeds; post-game reveal verifiable with `pnpm replay` | Turns the seeded engine into a trust story no competitor offers |
| P1 | Replay theatre: scrubber, step, jump-to-turn, hidden info revealed only after the game; exportable file | Catan Universe has none, Colonist paywalls them, BGA's are too slow |
| P2 | Dice modes: Random (default), Balanced (36-deck, reshuffle at 12, repeat damping), Deck with a hidden reshuffle point; host picks | Proven smoothing; contested as a default, so it stays a choice |
| P2 | Lobby visibility options: public counts always shown, optional built-in card tracker, hide bank cards | Third-party trackers already make hidden info public; owner's "hide info" preference |
| P2 | Post-game stats: resources by source, cards discarded on 7s, VP timeline, rematch button | Expected by players; cheap from raw events |
| P2 | Safety kit: mute, block, host kick, chat off, quick emotes, read-only spectators | Low cost; BGA and Colonist moderation complaints |
| P2 | Accounts via magic link that claims the guest identity; friends list with friend codes, presence and deep-link invites | Needed for cross-device friends; known linking pitfalls |
| P3 | Duo Mode presets: a Colonist-style 1v1 preset (15 VP, 9-card limit, friendly robber) and 2v2 rules as engine toggles, balanced by fuzzing | No official or online 2v2 exists; original design space |
| P3 | Visual feel: sub-second dice, flying cards, drop-and-settle, ocean and idle life, sound, colour-blind glyphs, reduce-motion option | Feel helps, but never at the cost of speed or readability |
| P3 | Biome "map of the week" rotation, short-format scenario goals, Discord Activity | Colonist's Shuffle and Rush demand; Discord fits friends play |
| Later | Ranked with pairwise Elo, karma that never applies to private rooms or server faults, collusion flags for public games only | Players value it but it is low priority for friends-first; avoid Colonist's karma complaints |
| Never | Selling rules content, dice modes, ranked access, or anything that affects outcomes | Strongest monetization backlash across all platforms |

## Conclusion

The research changes where Webtan's effort should go. The genre's leading reputational problem, rigged-seeming dice, is not about randomness quality at all. It is about verifiability, and a pure seeded engine with an action log is exactly what makes verification cheap. Catan Universe could only answer accusations by pointing at a statistics screen. Webtan can hand players a seed and a replay command that reproduces every roll. In the same way, the replay theatre, per-viewer redaction, a fair built-in card tracker and timeouts recorded in the log all come from the same event-sourced core. Webtan's real competitive moat is that architecture made visible to players, not its art.

The uncertainties are real. Reddit and recent Steam review text were unreachable, Trustpilot samples are tiny and skewed negative, and there is no balance data anywhere for 2v2. Duo Mode and Balanced Dice therefore need owner playtests and fuzz statistics rather than borrowed numbers. The order of work should still hold regardless: make friend rooms impossible to break, make fairness provable, make trading fast and blockable, and then let the hand-drawn biomes and watchable animations add the warmth Colonist lacks.
