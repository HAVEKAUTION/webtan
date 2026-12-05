# Security and fair play

## Why reading the code doesn't help a cheater

Webtan is built so that the game's own code can be public without making cheating easier. Nothing below relies on
the code being secret.

- **The server decides everything.** Every action from a player is checked by the same rules engine on the server
  (`packages/engine`, `applyAction`). A changed client can only *ask*; the server refuses anything illegal.
  `pnpm cheat-smoke` tries 19 such cheats against a running server on every check-up. Moves are only ever
  accepted for the seat the connection sits in.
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
- **No secrets in the repository.** Keys (Discord, the admin token) live only as Cloudflare secrets and in the
  owner's ignored `data/` folder; the whole git history was checked for tokens and webhook links (D263).
- **Text from players is contained.** Names lose invisible and direction-changing characters and pass a word filter;
  table chat is a fixed list of phrases; bug reports posted to Discord are escaped so they can't ping anyone or
  disguise a link (D263).
- **Guessing is limited.** Sign-in and recovery tries, wrong table codes, new tables, reports and connections are
  rate limited per address (per account for players inside Discord, whose addresses Discord hides). Being counted
  as "inside Discord" takes the network address of Discord's proxy, which a sender can't fake (D263).

What open code can't prevent, closed code can't either: a player getting advice from a friend or a program while
they play. That is handled by fair-play rules, reports and ranked penalties, not by hiding code.

Known limits today: the cosmetics a player has equipped come from their own device, but other players' views
check them against what the server counted (level, achievements, rewards it granted), so locked items don't show.
The platform icon by a name (browser, Discord, phone) is what that player's game reports. The content security
policy is report-only until it has been tried inside Discord's frame.

## Reporting a security problem

Please don't post it publicly. Tell the owner privately (Discord or a GitHub private security advisory once the
repository is public), with steps to reproduce. Bugs that let someone see hidden information, act for another
player, change a rating or sign in as someone else are the most serious.
