# Discord app verification: draft answers

Drafted 2026-12-05 from what the game and the bot actually do (checked against the code; D242). Discord's form wording
changes, so match each answer to the question it fits. Keep them true: if the game changes what it stores, change
these and the Privacy page together.

## Before the form (owner)

1. **Team:** Developer Portal, left side, **Teams** (https://discord.com/developers/teams) > **New Team**, name it
   Webtan. Then open the Webtan app > **General Information**, scroll to the bottom > **Transfer App to Team**.
2. **Two-factor sign-in** on your Discord account (User Settings > My Account > Enable Authenticator App).
3. **Identity check:** the team owner verifies who they are with Discord's identity partner when the form asks
   (photo ID and a selfie). Only you can do this.
4. The form itself: the app > **App Verification** (it lists what is still missing).

## The app

**What does your app do?**
Webtan is a free island board game for 2 to 6 players. It runs as an Activity in voice channels (and as a website).
Players roll dice, gather resources, trade and build; first to 10 points wins. Bots can fill empty seats. The
Webtan bot in our own community server files bug reports (/bug), shows a report's progress (/status), shows a
player's game card (/profile), lets our team update reports (/mark), posts our patch notes and gives server roles
that match in-game rewards.

**Who is it for?** Anyone 13 or older (Discord's minimum). Chat in the game is set phrases and emotes only, so
players cannot type messages to each other.

**Is anything sold?** No. No purchases, no ads, no trackers.

## Data

**Which Discord data do you use?**
- OAuth2 scope `identify` only: the user's Discord id and display name, to sign them in to a Webtan account so their
  progress follows them between Discord and the website.
- In our server, the bot receives slash commands (user id, the command and what they typed into /bug) and adds
  roles to members whose Webtan account is linked.
- No privileged intents: no Message Content, no Server Members, no Presence. The bot reads no messages.

**Why?** Sign-in and saving progress; bug reports and telling the reporter when their bug is fixed; giving the
Founding Tester and Bug Hunter roles that match rewards earned in the game.

**What do you store, and for how long?**
- Account: Discord id, display name, game profile (progress, stats, cosmetics), friends list, ranked rating, cup
  results, reliability mark (share of online games finished), maps they publish, and player reports (for
  moderation). Kept until the player
  deletes the account (Profile > Account > Delete account), which removes all of it at once (copies in the daily backups are gone within 14 days).
- Online game records (names and moves): 14 days, for fixing bugs, then deleted automatically.
- Bug reports (what the player wrote, device type, the game record if they chose to attach it, and the Discord id
  for /bug reports): deleted from the server 14 days after their last change.
- Which roles the bot has given (Discord id and role), so it gives each only once.
- Anonymous daily play counts (no ids). IP addresses are used only while connected, to stop abuse, and never stored.

**Do you share or sell data?** No. Nothing is shared with anyone or used for advertising.

**How can a user delete their data?** In the game: Profile > Account > Delete account. Or ask in our Discord server
(#help) or message a Team member, and we delete it by hand.

**Where is it stored and how is it protected?** On our own server: an encrypted (HTTPS) connection only; the game runs
in a container with no special rights; the bot token and client secret are kept only on the server, never in the
code or in chats; sign-in uses passkeys or Discord, so we never store passwords; daily backups of accounts, the last
14 kept.

## Links

- Terms of Service: https://webtan.tail1d0aed.ts.net/terms
- Privacy Policy: https://webtan.tail1d0aed.ts.net/privacy
- Support server: https://discord.gg/PT4KTwfZhQ
- Interactions endpoint: https://webtan.tail1d0aed.ts.net/api/discord/interactions

## Things Discord may still ask for

- **A stable address.** Our site address is a Tailscale one (`webtan.tail1d0aed.ts.net`). If they ask for a domain
  of our own, that is the hosting decision in RELEASE_PLAN section 0 (Cloudflare, free) and a domain (not free;
  ask the owner).
- **A support email.** We have none yet; the support server is the contact. A free mailbox for Webtan would do.
