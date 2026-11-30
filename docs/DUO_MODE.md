# Duo Mode (concept, not built yet)

The owner wants two friends to be able to compete *together*. This page lays out the options so the owner can pick
by feel. Nothing here is implemented; the engine stays the source of truth once a version is chosen.

## Has anyone done this?

There is no widely recognised team rule set for this kind of game. What exists:

- An official "paired players" rule for 5–6 player games, where two players act in the same turn slot. It changes
  turn order, not teams.
- Scattered house rules and class projects where teammates share settlements/income or add their points together.

So we're free to design our own, and it can be a real reason to play Webtan.

## Three ways to play as a duo

### A. Shared seat ("one colour, two heads")
Two people control the same colour: one hand, one set of pieces, one score.
- **Decisions:** either partner can act, *or* a "captain proposes, partner approves" toggle for big moves
  (building, trading, robbing). Both see the hand; there's a private partner chat/ping.
- **Good:** simple to explain; perfect for a couple vs friends, or teaching a new player.
- **Cost:** small. The rules engine doesn't change; the server lets two people sit in one seat.

### B. Allied seats (true 2v2, recommended as "Duo Mode")
Each partner has their own colour, hand, turn and pieces. Two teams of two on the normal island (or three teams of
two on a larger island later).
- **Team score:** partners' points are added; first team to the target wins (suggested **16** in 2v2, tune by
  playtesting).
- **Partner perks**, each a switch so we can test them one at a time:
  1. Trade with your partner at any time during either partner's turn, at any ratio (even 1-for-0 gifts).
  2. See your partner's hand.
  3. Build roads off your partner's roads and settlements (shared network). Longest Road still counts only your own
     roads.
  4. The robber can't target your partner, and a 7 can't make you steal from them.
- **Anti-snowball:** opponents can still rob both partners; the partner trade limit (e.g. 3 cards per turn) can be
  turned on if gifting proves too strong.
- **Good:** everyone still plays their own turn (nobody waits passively); partners plan together.
- **Cost:** medium. The engine gets a `teams` config, partner trades, team scoring and connectivity rules, all
  testable with bots before anyone plays it.

### C. Pooled resources (experimental)
Allied seats, but partners **share one resource pool**, either always or only while their road networks are
connected.
- **Good:** very cooperative; the "connect our roads" goal creates a fun mid-game race.
- **Risk:** hard to balance, and the shared pool makes turns confusing. Worth a variant switch after B works.

## Bigger maps

Three teams of two needs a 6-player island (about 30 tiles, 11 harbours) and the paired-turn timing so turns don't
drag. That's a natural follow-up once B plays well. The biome presets (badlands, jungle and others) carry over to
larger islands.

## Suggested order
1. **A (shared seat)**: quick; useful for LAN nights right away.
2. **B (allied seats, 2v2)** behind a switch, tuned with bot games (the fuzz run tests that team games always finish
   and stay fair).
3. C and the 6-player island as variants.

## Questions only the owner can answer
1. For **A**: should either partner be able to act freely, or should big moves need the other's OK?
2. For **B**: which partner perks feel right? (Gifts at any time? Seeing each other's hands? Building off each
   other's roads?)
3. Team target: 16 points for 2v2, or something else?
4. Should teammates sit opposite each other in turn order (A1, B1, A2, B2)? Recommended: yes, so one team never
   takes two turns in a row.
