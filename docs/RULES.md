# Rules specification (source of truth)

Written in our own words as an engine spec. Section numbers are referenced by tests (`RULES §x.y`).
Variant switches are listed in §12; everything else is the traditional base game.

## 1. Components

### 1.1 Terrain and production
| Terrain | Count (classic) | Produces |
|---|---|---|
| Forest | 4 | Lumber |
| Pasture | 4 | Wool |
| Fields | 4 | Grain |
| Hills | 3 | Brick |
| Mountains | 3 | Ore |
| Desert | 1 | nothing |

### 1.2 Number tokens (18)
`2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12`. One per non-desert land hex.
"Pips" = number of dice combinations that roll it: 2/12→1, 3/11→2, 4/10→3, 5/9→4, 6/8→5.

### 1.3 Harbours (ports), 9 in the classic layout
- 4 × generic 3:1
- 5 × specific 2:1, one each for Lumber, Brick, Wool, Grain, Ore
A port sits on a coastal edge; both vertices of that edge grant access.

### 1.4 Bank
19 cards of each resource. Resources are finite (see §5.3).

### 1.5 Development deck (25 cards)
14 Knight, 5 Victory Point, 2 Road Building, 2 Year of Plenty, 2 Monopoly. Shuffled with the game RNG.
Variant (`devCardMix`, D220): a table may choose its own deck instead, 0 to 25 of each card and at most 50 cards.

### 1.6 Pieces per player
15 roads, 5 settlements, 4 cities. A city replaces a settlement, which returns to the player's supply.

### 1.7 Costs
| Build | Cost |
|---|---|
| Road | 1 Brick + 1 Lumber |
| Settlement | 1 Brick + 1 Lumber + 1 Wool + 1 Grain |
| City (upgrade) | 3 Ore + 2 Grain |
| Development card | 1 Ore + 1 Wool + 1 Grain |

### 1.8 Five or six players
With 5 or 6 players (`playerCount` up to 6) the game uses a larger island and bigger supplies, and has the special
building phase between turns (§4.4); every other rule is unchanged.
- Island: 30 tiles in rows of 3-4-5-6-5-4-3 (6 Forest, 6 Pasture, 6 Fields, 5 Hills, 5 Mountains, 2 Desert; a
  biome's mix is scaled up in the same proportions).
- Number tokens (28): 2 and 12 twice each; 3, 4, 5, 6, 8, 9, 10, 11 three times each.
- Harbours (11): five 3:1, and one 2:1 each for Lumber, Brick, Grain and Ore, plus two for Wool.
- Bank: 24 of each resource. Development deck (34): 20 Knight, 5 Victory Point, 3 Road Building, 3 Year of
  Plenty, 3 Monopoly.
- Pieces per player are the same (§1.6).

### 1.9 Two players (duel)
Two players use the standard island and every normal rule. The menus offer a duel preset that changes only
variant switches (§12): first to 15 points, discard on a 7 only above 9 cards, and the friendly robber (§6.8), so
the longer game stays close and nobody is robbed out of it early.

## 2. Board placement rules

### 2.1 Distance rule
A settlement may not be placed on a vertex adjacent to (one edge away from) any settlement or city, of any
player. Placement is only on vertices touching at least one land hex.
(So a new settlement is always at least two road pieces from your nearest building: one road touching the corner
is all §2.3 asks, the distance is what makes the road two long. Players misread "two roads apart" as "needs two
roads", D264; the game's wording now says "leave one empty corner between them".)

### 2.2 Road placement
A road goes on an empty edge touching at least one land hex. Outside setup it must connect to the player's own
road, settlement or city. A road may **not** connect *through* a vertex occupied by an opponent's building:
an opponent building at vertex V breaks your connectivity at V.

### 2.3 Settlement placement (outside setup)
Must satisfy §2.1 and touch at least one of the player's own roads.

### 2.4 City placement
Only on the player's own settlement.

## 3. Setup

### 3.1 Player order
Seat order is chosen by the game config (default: random via RNG). Player 0 starts.

### 3.2 Snake placement
Round 1 in order P0..Pn: each places 1 settlement (only §2.1 applies) then 1 road touching *that* settlement.
Round 2 in reverse Pn..P0: same again.

### 3.3 Starting resources
After placing the round-2 settlement, the player receives 1 resource for each adjacent land hex that produces
(desert gives nothing). Bank limits apply.
Variant (`startingResources: "both"`, D220): the round-1 settlement pays the same way, when it is placed.

### 3.4 Robber start
The robber starts on the desert. If a map has no desert, it starts off-board (no hex blocked) until the first 7.

### 3.5 Variant: duel seat bidding (off by default, D221)
With `seatBidding` on in a two-player game, setup is preceded by a bidding step. Each player secretly bids 0 to 5
points; neither sees the other's amount until both are in. The higher bid takes the first seat and needs that
many points more than `victoryPoints` to win (§11.2); the other player's target is unchanged. Equal bids: the
game RNG picks the first seat, which pays its bid. Then setup (§3.2) starts from the first seat. On any other
table the switch has no effect.

## 4. Turn structure

### 4.1 Phases
1. **Pre-roll:** the player may play one development card (typically a Knight) before rolling.
2. **Roll:** two six-sided dice from the RNG. Sum triggers production (§5) or the robber (§6).
3. **Main:** trade (§7) and build (§8) in any order, any number of times. May play one dev card if none played yet this turn.
4. **End turn:** passes to the next player in seat order.

### 4.2 Must roll
The turn cannot end, and no trading/building can happen, until the dice are rolled.

### 4.3 Variant: balanced dice (off by default)
With `dice: 'balanced'`, rolls are drawn without replacement from a deck holding each of the 36 ordered dice
pairs once. When 12 or fewer pairs remain (before a draw), the deck is refilled to all 36. Over a game every total
turns up close to its true odds, so long droughts and streaks are rarer, but nobody can count the last rolls exactly.

### 4.4 Special building phase (5-6 players, D267)
With 5 or 6 players, when a player ends their turn, every other player in turn, starting with the next seat, may
build: roads, settlements, cities and development cards, paid as usual and under the normal placement rules. In
this phase nobody may trade (not with players, not with the bank or a harbour) or play a development card. Each
builder ends their part with Done; after the last one, the next player's turn starts. A card bought in this phase
can be played from the buyer's next turn. Points reached in this phase win only at the start of that player's own
turn (§11.2). Games started before D267 (no `specialBuild` in the config) have no such phase.

## 5. Production

### 5.1 Basic
On a roll of R ≠ 7, every land hex with number R that does **not** hold the robber produces:
1 resource to each adjacent settlement's owner, 2 to each adjacent city's owner.

### 5.2 Order
Production is computed for all players simultaneously, per resource type.

### 5.3 Bank shortage
For each resource type: if the bank cannot pay the total owed of that type,
- if exactly one player is owed that type, they receive whatever the bank has left;
- if two or more players are owed that type, nobody receives that type this roll.

### 5.4 Variant: 2 and 12 pay together (off by default, D220)
With `pairedExtremes` on, a roll of 2 makes every 2 tile and every 12 tile produce, and so does a roll of 12
(each tile pays as in §5.1, the robber still blocks, §5.3 still applies). Other rolls are unchanged.

## 6. The robber (a roll of 7)

### 6.1 Discard
Every player holding more than 7 resource cards discards `floor(handSize / 2)` of their choice. All discards must
complete before the robber moves. (Order of resolving discards doesn't matter; the engine accepts them in any order.)

### 6.2 Move
The active player moves the robber to a different land hex (desert allowed, same hex not allowed).

### 6.3 Steal
The active player may steal 1 random resource from one opponent who has a building adjacent to the new robber hex
and at least 1 resource card. If there's exactly one eligible victim, the engine still requires the choice action
(the UI may auto-select). If none, stealing is skipped.
Variant (owner, 2026-11-30): instead of choosing, the thief may let the engine pick the victim uniformly at random
among the eligible players (`stealRandom`). The resulting CardStolen event is marked `random` so everyone is told
the victim was not chosen.

### 6.4 Blocking
While on a hex, the robber prevents that hex from producing.

### 6.5 Knight
Playing a Knight performs §6.2 and §6.3 (no discard step). With a Knight the player always chooses both the hex and
the victim (owner, 2026-12-01): "random robber", "leave it to chance" and the `robberSteal: "random"` table setting
apply only to a 7. If the turn timer runs out during a Knight's robber step, the game chooses for the player like a
bot would, never at random.

### 6.6 Robber's owner
The player who last moved the robber (by a 7 or a Knight) is its owner. Nobody owns it at the start.

### 6.7 Variant: the robber's toll (owner's house rule, off by default)
When enabled (`robberToll`), each time the robber's hex rolls, the hex still produces nothing for the buildings
on it, but the robber's owner receives 1 of that hex's resource from the bank. The toll is owed and paid together
with that roll's production, so the bank-shortage rule (§5.3) applies to it too. It lasts until someone moves the
robber, which makes them the owner. The desert pays nothing.

### 6.8 Variant: friendly robber (off by default)
When enabled (`friendlyRobber`), the robber may not be moved (by a 7 or a Knight) to a hex with a building of an
opponent who has 2 or fewer public points. Your own buildings never stop you. If that would leave no hex at all,
the protection lifts for that move.

## 7. Trading (only by the active player, only in Main phase)

### 7.1 Bank trade
4 identical resources → 1 resource of a different type from the bank.

### 7.2 Port trade
A player with a building on a port vertex may use that port's rate: 3:1 (any identical resource) or 2:1
(the specific resource). The engine always lets the player use their best available rate.

### 7.3 Player trade
The active player proposes an offer (give X, receive Y) to one, several, or all opponents. Opponents may accept or
decline; the active player then confirms with exactly one accepting opponent.
- Both sides must give at least one card (no gifts).
- A trade can't swap a resource for the same resource.
- Opponents cannot trade with each other.
- Counter-offers (owner, 2026-11-30): an addressee may answer with their own terms instead of accepting or declining
  (they must hold the cards they would give; same shape rules). The offerer may take any counter-offer as it
  stands while both still hold the cards; doing so completes the trade and closes the offer. Countering again
  replaces your previous counter.
- "N for anything" (owner list 2026-12-01, D142): the active player may offer cards and ask for 1 to 4 cards of
  anything instead of naming them. Addressees can't simply accept: they answer with a counter-offer that gives
  exactly that many cards (any kinds) for the offered cards, or decline; the offerer takes the counter they like.
- Offers are cancelled when the active player builds, plays a card, proposes a new offer, or ends the turn.
- Both sides must still hold the cards at confirmation time.

### 7.4 Bank availability
A bank or port trade fails if the bank lacks the requested resource.

## 8. Building

### 8.1 Requirements
Pay the cost (§1.7) to the bank, have the piece in supply, and satisfy placement (§2).

### 8.2 Development card purchase
Draw the top card of the dev deck. Fails if the deck is empty. The card is hidden from opponents.

## 9. Development cards

### 9.1 Timing
- At most one non-Victory-Point development card may be played per turn.
- A card can't be played on the turn it was bought (Victory Point cards are exempt since they're never "played").
- Cards may be played in Pre-roll or Main phase.

### 9.2 Knight
See §6.5. Played Knights stay face-up in front of the player (they count toward Largest Army).

### 9.3 Road Building
Place up to 2 roads for free, following normal road rules. If the player has fewer pieces or legal spots,
they place as many as possible. The player may choose to stop early only if no legal placement exists.

### 9.4 Year of Plenty
Take any 2 resources (same or different) from the bank. If the bank can supply only one, take one; if none, the
card can't be played.

### 9.5 Monopoly
Name a resource. Every opponent gives the player all cards of that type.

### 9.6 Victory Point cards
Worth 1 VP each. Hidden until the game ends (or until revealing them wins the game).

## 10. Special awards

### 10.1 Longest Road (2 VP)
A player's road length = the longest path along their own roads where each edge is used at most once
(vertices may be revisited). Paths are broken at vertices holding an opponent's building.
- First player to reach length ≥ 5 takes the award.
- Another player takes it only by **strictly** exceeding the holder's length.
- If the holder's road is broken (by an opponent settlement):
  - If the holder is still tied for longest, they keep it.
  - Otherwise, if exactly one player now has the unique longest (≥ 5), they take it.
  - Otherwise (a tie among others, or nobody ≥ 5), nobody holds it.
- Recompute after every road or settlement placement.

### 10.2 Largest Army (2 VP)
First player with ≥ 3 played Knights takes it; another player takes it only by strictly exceeding the holder's count.

## 11. Scoring and winning

### 11.1 Points
Settlement 1, City 2, Longest Road 2, Largest Army 2, each VP card 1.

### 11.2 Win
The game ends immediately when the **active** player has ≥ 10 VP (configurable, §12) during their turn, counting
hidden VP cards. A player reaching 10 off-turn (e.g. gaining Longest Road when someone else's road breaks, or
building in the special building phase, §4.4) wins at the first check in their next turn (start of their turn).

### 11.3 Stalemate (D167)
Once the development deck is empty, if no player's points (hidden VP cards included) have changed for 50 full
rounds, the game ends when that turn ends: the player with the most points wins; on a tie, the tied player who
reached their total first. (Found by simulation: a duel could reach a state where every road and city was used and
nobody could ever score again.)

## 12. Variant switches (config, all default to traditional)
| Key | Default | Meaning |
|---|---|---|
| `victoryPoints` | 10 | Points to win |
| `discardLimit` | 7 | Hand size above which you discard on a 7 |
| `friendlyRobber` | false | §6.8: the robber can't go on a tile touching an opponent with ≤ 2 public points |
| `dice` | `"random"` | `"balanced"` = draw from a shuffled deck of 36 outcomes |
| `numberPlacement` | `"randomConstrained"` | `"classicSpiral"`, `"randomConstrained"`, `"fullyRandom"` |
| `playerCount` | 4 | 2–6: 2 is the duel (§1.9), 5–6 use the large island (§1.8) |
| `pairedExtremes` | false | §5.4: a 2 or a 12 pays both the 2 and the 12 tiles |
| `startingResources` | `"second"` | §3.3: `"both"` = the first settlement pays at the start too |
| `devCardMix` | null | §1.5: the table's own development deck (counts per card) |
| `seatBidding` | false | §3.5: duel only; players bid extra points to win for the first seat |
| `specialBuild` | true for 5-6 players | §4.4: the special building phase; ignored below 5 players |

## 13. Information visibility
- Public: board, buildings, robber, each player's hand **count**, dev card **count**, played knights, awards, visible VP.
- Private to owner: exact resources (note: in a real game, perfect play could track these; the HUD may show a
  "known cards" tracker later as a beginner aid), unplayed dev card types.
- Engine exposes `viewFor(state, playerId)` which redacts private info. Hot-seat uses it too.
