# Security and fair play

## Why reading the code doesn't help a cheater

Webtan is built so that the game's own code can be public without making cheating easier. Nothing below relies on
the code being secret.

- **The server decides everything.** Every action from a player is checked by the same rules engine on the server
  (`packages/engine`, `applyAction`). A changed client can only *ask*; the server refuses anything illegal.
  `pnpm cheat-smoke` tries 19 such cheats against a running server on every check-up.
- **Hidden things never leave the server.** Each player is sent their own view only (`viewFor`): other players'
  hands, the development-card deck and who got which stolen card are left out before anything is sent. There is
  nothing hidden in the browser to dig out.
- **The dice can't be steered or predicted.** The server commits to a secret before each game and mixes in every
  player's own random string; after the game anyone can check the seed (provable fairness, D96). The seed of a
  running game is never sent.
- **Ratings are counted on the server** from games the server ran (D148). Leaving or going AFK in a ranked game
  costs you, so dodging a loss doesn't pay.
- **Accounts have no passwords.** Passkeys (website) or Discord sign-in. The server keeps only fingerprints of
  sign-in tokens, never the tokens themselves.
- **No secrets in the repository.** Keys (Tailscale, Discord) live only on the server, in `~/webtan/data`, which
  is ignored by git.

What open code can't prevent, closed code can't either: a player getting advice from a friend or a program while
they play. That is handled by fair-play rules, reports and ranked penalties, not by hiding code.

Known limits today: XP, achievements and the showcase are counted on each player's device (cosmetic; moving to
the server is on the release plan), and the platform icon by a name is what that player's game reports.

## Reporting a security problem

Please don't post it publicly. Tell the owner privately (Discord or a GitHub private security advisory once the
repository is public), with steps to reproduce. Bugs that let someone see hidden information, act for another
player, change a rating or sign in as someone else are the most serious.
