# Audit Phase 2: are we beta-ready? (2026-12-04, first pass)

Platforms (owner): browser and Discord Activity, on PC and mobile (iOS home-screen app works). No date: ship when
nothing would drive players away. Sources at the end; the beta-practice sources are mostly vendor blogs (they sell
bug tools), so treat them as common practice, not rules.

## What a closed beta needs, and where Webtan stands

| Need | Common practice | Webtan today | Gap / action | Pri |
|---|---|---|---|---|
| Crash capture without asking testers | Automatic crash reports; testers rarely report crashes they shrug off [1][2] | Browser errors sent automatically (D168); in-game Report a bug carries the game log (D176); `pnpm reports` pulls both | Done 2026-12-05 (D200): anonymous counts; `pnpm reports` prints the crash-free rate | done |
| Version on every report | Tag every report with the build version [2] | Engine version shown in Settings > Help; reports carry it? (verify) | Done 2026-12-04: build id (commit + date) on Settings > Help, in every bug report and crash log (vite.config.ts) | done |
| Structured feedback, not open email | In-game reporting + dedicated Discord channels + short surveys; separate bugs from opinions [1][3] | In-game report (done); Discord channels planned (BETA.md section 2) | Owner creates #bug-reports, #feedback, #known-issues (step by step: docs/DISCORD_SERVER.md, 2026-12-05); a 5-question survey after a tester's 3rd game (later) | P1 (owner) |
| Known-issues list | Public list; every changelog lists what's still known [1][3] | Patch notes in Settings > What's new (D193); known issues will live on Discord (owner) | Pin #known-issues; link it from Settings > Help once the server exists; add a "Still known" line to patch notes | P1 |
| Beta size and length | Roughly 20-200 testers, 1-2 weeks, then fix the criticals before widening [1][4] | BETA.md: 10-30 friends first | Fine as a first wave; plan a second, larger wave after the fixes | P2 |
| Who can play in Discord | Unverified Activities are limited to the developer and App Testers; verified ones can be played anywhere and may enable Discovery [5][6] | Testers join as App Testers (BETA.md) | Closed beta works as is. Verification + Discovery before release; listing is never guaranteed [6]. Ready: /privacy, /terms, app icon (D207, D208) | P3 (release) |
| Rollback | A way back to the last good build | `pnpm server` rebuilds from the working tree; no tagged releases | Done 2026-12-04: each deploy is tagged; DEPLOY.md "Going back" | done |
| Save reliability | Saves never lost, versioned | Local saves versioned (`webtan.save.v1`), server rooms saved in the background (D186), replay-based regression tests | Done 2026-12-04: session/local.test.ts (old, damaged, unreadable saves) | done |
| Onboarding | Clear first 15 minutes | Guided first game, tips, How to play book, explain mode | First-15-minutes walkthrough in Phase 3 (UX), on a phone | P1 |
| Settings and accessibility basics | Sound, text size, reduced motion, colour-blind | Sound, interface size, motion (Full/Still/auto), colour-blind; tips | Low power mode not needed for the beta (owner 2026-12-05); keyboard-only play check in Phase 3 | P2 |
| Privacy and age | Clear privacy page; COPPA / Discord 13+ | Privacy page (14-day report retention, account deletion), Terms draft (D184) | Settled 2026-12-05: 13+ for accounts (Discord's minimum), younger only without an account; Discord and Webtan are outside Australia's under-16 social media list (DISCORD_SERVER.md section 8); pages at /privacy and /terms (D207) | done |
| Analytics | Some measure of play | Online counts only (privacy-first) | Done 2026-12-05: owner said yes; anonymous daily totals only (D200) | done |

## Comparable games (to fill in Phase 3)

Browser/Discord board games with trading and profiles are the closest comparison; Phase 3 adds 2-3 with what
players praised and complained about at their betas.

## Sources

1. [Bugnet: How to run a closed beta](https://bugnet.io/blog/how-to-run-a-closed-beta)
2. [Bugnet: How to get your game crash-ready for a closed beta](https://bugnet.io/blog/how-to-get-your-game-crash-ready-for-a-closed-beta)
3. [Bugnet: Game beta testing feedback collection](https://bugnet.io/blog/game-beta-testing-feedback-collection)
4. [BetaHub: How to run a closed beta test on Discord](https://betahub.io/resources/how-to-run-closed-beta-test-discord/)
5. [Discord Developer Support: How can my friends play my Activity?](https://support-dev.discord.com/hc/articles/21204493235991-How-Can-My-Friends-Play-My-Activity)
6. [Discord Developer Docs: Enabling Discovery](https://docs.discord.com/developers/discovery/enabling-discovery)
