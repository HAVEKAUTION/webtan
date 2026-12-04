# Security and speed check before the public release (2026-12-05, D209)

RELEASE_PLAN 0.6: "security audit and performance pass". What was checked, what was found, what changed.

## Security

| Checked | Result |
| --- | --- |
| Known weaknesses in our packages (`pnpm audit`) | One: `zod` 3.25 inside Discord's own SDK (memory use when validating huge lists). It only runs in the player's browser on Discord's own messages, and Discord's newest SDK (2.5.0) still needs zod 3, so forcing zod 4 could break the Activity. **Accepted**; re-check when Discord updates the SDK. |
| Cheats against the game server (`pnpm cheat-smoke`) | 20/20 refused. |
| A full online game (`pnpm lan-smoke`) | Finished; fair dice verified for both players. |
| Reaching files outside the built site | One gap fixed: the check was "starts with the site folder", so a sibling folder with a longer name ("dist-old") would have passed. Now `siteFile` checks with a trailing separator and refuses broken escapes and NUL. Tested with `..`, encoded `..`, encoded slashes. |
| Sign-in cookie | HttpOnly, SameSite=Lax, Secure on HTTPS. Fine. |
| Message sizes | WebSocket 64 KB cap; HTTP bodies capped (`readJson`). Fine. |
| Rate limits | Connections and new tables per address; bug reports, crash reports and play counts per address. Fine. |
| Browser hardening headers | Added: `Permissions-Policy` (no camera, microphone, location, payments, USB) and `Strict-Transport-Security`. Kept `nosniff` and the referrer policy. |
| Not done, on purpose | A Content-Security-Policy and frame blocking: the game runs inside Discord's frame and proxy, and a wrong policy would break the Activity in a way we can't test from here. Revisit with a Discord test session. **Update D244:** the policy now ships in report-only mode (blocks nothing, browsers report what it would block into the browser-error logs, `pnpm reports`); a browser run of a full game reported nothing. Enforce once real Discord play reports nothing either. |

## Speed

| Measure | Before | After |
| --- | --- | --- |
| Game code sent on a first visit | ~1.73 MB (sent as it is) | ~0.45 MB (Brotli) |
| 3D engine file | 940 KB | 213 KB |
| Main menu ready (local server) | 486 ms | 536 ms (same within noise) |
| New game to first frame | 838 ms | 632 ms |
| JS heap in a game | 51 MB | unchanged |

The server compresses each text file (code, styles, the page) once, the first time it is asked for, keeps it in
memory, and sends Brotli or gzip as the browser accepts (`compress.ts`). Pictures and music are already compressed.
The biggest gain is for phones and Discord over a slow connection: about a quarter of the download.

Done after this check (D210): phones draw 30 frames a second instead of 60 while nothing of the game moves and
nobody touches the screen; Motion: Still draws 10. Next, when needed: split the 3D code so the menu island loads
less.
