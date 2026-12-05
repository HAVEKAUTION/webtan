# Ready for Discord verification? Field by field (2026-12-05, D269)

Owner: "are they all ready for discord verifying and publishing? ... check all of these acting as expert in their
dedicated fields". Every verdict below comes from a check run on 2026-12-05 against the live Cloudflare address
(https://webtan.webtan-game.workers.dev) or the code, not from memory.

**Verdict:** ready to click Verify once the owner has done the four portal and phone checks in "Before Verify". One
real risk must be handled before the game is switched to *public* (Discovery / App Directory): the free hosting
plan's daily request allowance.

## Field by field

| Field | Checked | Verdict |
|---|---|---|
| Rules and game logic | 657 unit and property tests; the official FAQ answer by answer (25 tests, D264); the 5-6 player special building phase (D267); 300-game fuzz, every invariant clean | Ready |
| Maths (dice, odds, fairness) | Seeded RNG only in the engine; balanced-dice variant tested; provably fair dice verified by both players in a live game today | Ready |
| Networking | Full 2-player online game on the live server (424 moves, finished); WebSocket compression negotiated on Cloudflare (about 117 KB per game instead of 7 MB); reconnect, one-place-at-a-time and Discord start covered by browser tests | Ready |
| Security | Cheat test on the live server 20/20 refused; security check D263; HTTPS only, HSTS, nosniff, Permissions-Policy; sign-in by passkey or Discord (`identify` only), no passwords stored. One package advisory (zod inside Discord's own SDK, runs only in the player's browser on Discord's messages; Discord's newest SDK still needs it) | Ready |
| Content-Security-Policy | Report-only on purpose. 8 reports in 2 days, all "inline script", from inside Discord's frame and from Firefox (browser add-ons or Discord's own script, not ours: our page has no inline script) | Ready as is; enforce later |
| Speed | First byte 34 ms; main code 232 KB + 3D code 242 KB over the wire (Brotli), cached for a year; phones draw fewer frames when idle | Ready |
| Backend capacity (free plan) | Free plan: 100,000 requests a day, then errors until 00:00 UTC. A signed-in player with the menu open used about 660 requests an hour (friends every 10 s, presence every 20 s, activity every 30 s, open tables every 4 s). Fixed today: friends, activity and open tables pause while the page is hidden, open tables every 6 s. Still about 150-250 player-hours a day before the limit | Fine for verification and the closed beta. **Must fix before going public** (below) |
| Monitoring | Crash reports and anonymous play counts work (100% crash-free on 3, 4 and 5 Dec); no uptime alert yet | Before going public (owner) |
| Frontend and design | Style overhaul pass 1 done (D232-D234); layout tests at 6 screen sizes, nothing overlaps; phone sheets | Ready. More polish is a patch item, Discord does not review art |
| Sound | Two original tracks, credited ("made with Suno"); sea, wind and effects made in code; loudness pass by ear still to do | Ready for verification. Suno free-plan tracks are fine while Webtan earns nothing |
| Code quality and formatting | Strict TypeScript, ESLint and Prettier clean, 1 TODO, no stray console logging. Big files split before publishing (D270): Game.tsx 819 lines, Menus.tsx 469, ProfileScreen.tsx 211; room.ts (1,043) and scene.ts (922) are one live class each and stay whole for now | Ready |
| SEO and link previews | Description, Open Graph title, description and 1200x630 picture, icons, manifest. robots.txt and sitemap.xml were missing (the address returned the game page): added today | Ready |
| Accessibility | Reduced motion, Explain mode, keyboard shortcuts, interface size slider. Pinch zoom is off in the page settings (normal for games, the board has its own zoom) | Ready; review later |
| Privacy, terms, Discord policy | /privacy and /terms live and match what is stored (now naming Cloudflare as host, D268); in-app account delete; 13+; chat is set phrases only; no privileged intents; nothing sold, no ads or trackers | Ready |
| Name and look | Our own art, names and words; the name "Webtan" is the one open question (RELEASE_PLAN section 4) | Owner's call before public release |

## Before Verify (owner, about 30 minutes)

1. **Developer Portal addresses point at Cloudflare** (CLOUDFLARE_MOVE step 10): Terms of Service URL, Privacy
   Policy URL, Interactions Endpoint URL, OAuth2 redirect, and Activities > URL Mappings. All must use
   `webtan.webtan-game.workers.dev`, none the old `tail1d0aed.ts.net` address.
2. **One real test on a phone in Discord**: start the Activity in a voice channel, sign in, play a few turns solo,
   then have a friend (added as an App Tester) join you online.
3. **Team, two-factor sign-in, identity check**: done if the Verify button is showing.
4. **The form**: paste the answers from `launch-kit/directory/verification.md`.

## Before switching to public (Discovery / App Directory)

1. **Request allowance (Claude):** send friend invites and presence down one socket instead of polling, so an idle
   player costs almost nothing. Alternative: the $5 plan lifts the limit 10-100 times (owner's call, $0 rule).
2. **Uptime alert (owner):** a free uptime monitor on `/healthz` that emails you when the site is down.
3. **Fresh start (owner decides when):** wipe the test accounts, keep Ri and tdQau.
4. **Home server on standby** (CLOUDFLARE_MOVE step 10).
5. **Name check** (RELEASE_PLAN section 4).

## Patches and updates after release

- Music: the new tracks, the music player with unlockable tracks, loudness pass.
- Looks: next style passes (title and launch look), launch kit refreshed from them.
- Enforce the Content-Security-Policy once the Discord reports are understood.
- Load less 3D code for the menu island; split room.ts and scene.ts further when they next need real changes.
- A page title per page (/privacy, /terms...); a domain of our own if ever wanted (not free).
- Release-plan section 7: seasons, campaign, expansions, map editor and size slider.
