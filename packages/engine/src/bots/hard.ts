/**
 * hardBot: the Normal bot's plan with the leaks plugged. It sees exactly what a player sees (its PlayerView), so
 * it never cheats; it is stronger because it
 *  - picks starting spots that complement each other (all five resources, brick and lumber early);
 *  - keeps the cards its next build needs when discarding;
 *  - refuses trades that help someone near the win, and only accepts trades that help it more;
 *  - aims the robber at the real leader's best tile (counting hidden cards as likely points);
 *  - races for Largest Army, and names the Monopoly resource the others produce most;
 *  - trades with the bank more readily toward its next build.
 * Everything else is delegated to heuristicBot.
 */
import { specialBuildMove } from './specialBuild';
import type { LegalSummary } from '../legal';
import {
  COSTS,
  RESOURCES,
  emptyCounts,
  pips,
  totalCards,
  type Resource,
  type ResourceCounts,
  type VertexId,
} from '../types';
import type { PlayerView } from '../view';
import { me, missing, myHand, vertexScore, type Bot } from './common';
import { answerAnyOffer, heuristicBot } from './heuristic';

/** How much each resource is worth in a starting spot: cities win games, so ore and grain lead (benchmarked, D143). */
const EARLY_WEIGHT: Record<Resource, number> = {
  lumber: 0.95,
  brick: 0.95,
  wool: 0.8,
  grain: 1.25,
  ore: 1.3,
};

/** Pips I already collect per resource. */
export function production(view: PlayerView, p: number): ResourceCounts {
  const out = emptyCounts();
  const topo = view.board.topology;
  view.vertices.forEach((b, v) => {
    if (!b || b.owner !== p) return;
    for (const h of topo.vertexHexes[v]!) {
      const hex = view.board.hexes[h]!;
      if (hex.resource && h !== view.robberHex)
        out[hex.resource] += pips(hex.number) * (b.kind === 'city' ? 2 : 1);
    }
  });
  return out;
}

/** Settlement value that rewards resources I lack (complementary starts). */
function spotValue(view: PlayerView, p: number, v: VertexId): number {
  const mine = production(view, p);
  const topo = view.board.topology;
  let score = 0;
  for (const h of topo.vertexHexes[v]!) {
    const hex = view.board.hexes[h]!;
    if (!hex.resource) continue;
    const pip = pips(hex.number) * (h === view.robberHex ? 0.3 : 1);
    const scarcity = mine[hex.resource] === 0 ? 1.4 : mine[hex.resource] < 4 ? 1.1 : 0.85;
    score += pip * EARLY_WEIGHT[hex.resource] * scarcity;
  }
  // ports matter more when we already produce plenty of the port's resource
  const port = view.board.vertexPort[v];
  if (port === 'any') score += 1.2;
  else if (port) score += mine[port] >= 5 ? 2.5 : 0.6;
  return score + vertexScore(view, v) * 0.15;
}

/** A rough "how close to winning" for each player: public points plus a share of unseen development cards. */
function threat(view: PlayerView, q: number): number {
  const pl = view.players[q]!;
  return pl.publicPoints + pl.devCardCount * 0.35 + pl.resourceCount * 0.05;
}

function leader(view: PlayerView, p: number): number | null {
  let top: number | null = null;
  for (const pl of view.players) {
    if (pl.id === p) continue;
    if (top === null || threat(view, pl.id) > threat(view, top)) top = pl.id;
  }
  return top;
}

type Goal = 'city' | 'settlement' | 'road' | 'devCard';

function goalOf(view: PlayerView, legalCanSettle: boolean, p: number, hand: ResourceCounts): Goal {
  const self = view.players[p]!;
  const hasSettlement = view.vertices.some((b) => b && b.owner === p && b.kind === 'settlement');
  if (legalCanSettle && self.supply.settlements > 0) return 'settlement';
  if (self.supply.cities > 0 && hasSettlement) {
    const cityGap = totalCards(missing(hand, COSTS.city));
    const settleGap = totalCards(missing(hand, COSTS.settlement));
    return cityGap <= settleGap + 1 ? 'city' : 'settlement';
  }
  if (self.supply.settlements > 0 && self.supply.roads > 0) return 'road';
  return 'devCard';
}

/** Discard what my next build doesn't need first, the biggest piles first. */
function smartDiscard(hand: ResourceCounts, count: number, keep: Partial<ResourceCounts>): ResourceCounts {
  const out = emptyCounts();
  const left = { ...hand };
  for (let i = 0; i < count; i++) {
    let pick: Resource | null = null;
    let worst = -Infinity;
    for (const r of RESOURCES) {
      if (left[r] === 0) continue;
      const spare = left[r] - (keep[r] ?? 0);
      const s = spare * 10 + left[r];
      if (s > worst) {
        worst = s;
        pick = r;
      }
    }
    left[pick!] -= 1;
    out[pick!] += 1;
  }
  return out;
}

function robberTarget(view: PlayerView, legal: LegalSummary, p: number): number {
  const topo = view.board.topology;
  const lead = leader(view, p);
  let bestHex = legal.robberHexes[0]!;
  let bestScore = -Infinity;
  for (const h of legal.robberHexes) {
    const hex = view.board.hexes[h]!;
    const pip = pips(hex.number);
    let s = 0;
    for (const v of topo.hexVertices[h]!) {
      const b = view.vertices[v];
      if (!b) continue;
      const w = (b.kind === 'city' ? 2 : 1) * pip;
      if (b.owner === p) s -= 12 * w;
      else s += w * (b.owner === lead ? 3 : 1) + (view.players[b.owner]!.resourceCount > 0 ? 1.5 : 0);
    }
    if (s > bestScore) {
      bestScore = s;
      bestHex = h;
    }
  }
  return bestHex;
}

/** Resource the others produce most of (what a Monopoly would likely catch), weighted toward what I need. */
function monopolyPick(view: PlayerView, p: number, need: ResourceCounts): Resource {
  const theirs = emptyCounts();
  for (const pl of view.players) {
    if (pl.id === p) continue;
    const prod = production(view, pl.id);
    for (const r of RESOURCES) theirs[r] += prod[r];
  }
  let best: Resource = 'ore';
  let top = -Infinity;
  for (const r of RESOURCES) {
    const s = theirs[r] + (need[r] > 0 ? 6 : 0);
    if (s > top) {
      top = s;
      best = r;
    }
  }
  return best;
}

export const hardBot: Bot = (view, legal, rng) => {
  const p = me(view);
  const hand = myHand(view);
  const ph = view.phase;
  const vp = view.config.victoryPoints;
  const canSettle = legal.settlementVertices.length > 0 && ph.kind === 'main';
  const goal = goalOf(view, canSettle, p, hand);
  const keep: Partial<ResourceCounts> = COSTS[goal];

  if (legal.canBid) return { type: 'bidSeat', player: p, points: 1 };
  if (legal.discardCount > 0)
    return { type: 'discard', player: p, resources: smartDiscard(hand, legal.discardCount, keep) };
  if (ph.kind === 'specialBuild') return specialBuildMove(view, legal, rng);

  if (ph.kind === 'setup' && ph.step === 'settlement' && legal.settlementVertices.length) {
    let top = legal.settlementVertices[0]!;
    let topScore = -Infinity;
    for (const v of legal.settlementVertices) {
      const s = spotValue(view, p, v) + rng.int(100) / 10000;
      if (s > topScore) {
        topScore = s;
        top = v;
      }
    }
    return { type: 'buildSettlement', player: p, vertex: top };
  }

  if (legal.canRespondToTrade && view.tradeOffer!.getAny) return answerAnyOffer(view, p);
  if (legal.canRespondToTrade) {
    const offer = view.tradeOffer!;
    const near = threat(view, offer.from) >= vp - 2.5;
    const need = missing(hand, keep);
    const gain = RESOURCES.reduce(
      (s, r) => s + Math.min(offer.give[r], need[r]) * 2 + offer.give[r] * 0.3,
      0,
    );
    const loss = RESOURCES.reduce(
      (s, r) => s + offer.get[r] * (hand[r] - offer.get[r] < (keep[r] ?? 0) ? 2 : 0.6),
      0,
    );
    const affordable = RESOURCES.every((r) => hand[r] >= offer.get[r]);
    return { type: 'respondTrade', player: p, accept: affordable && !near && gain > loss };
  }

  if (ph.kind === 'moveRobber') return { type: 'moveRobber', player: p, hex: robberTarget(view, legal, p) };
  if (ph.kind === 'steal') {
    const lead = leader(view, p);
    const victim =
      lead !== null && legal.stealCandidates.includes(lead)
        ? lead
        : [...legal.stealCandidates].sort(
            (a, b) => view.players[b]!.resourceCount - view.players[a]!.resourceCount,
          )[0]!;
    return { type: 'steal', player: p, victim };
  }

  const self = view.players[p]!;
  const armyRace = () => {
    const holder = view.awards.largestArmy;
    const top = Math.max(2, ...view.players.filter((x) => x.id !== p).map((x) => x.knightsPlayed));
    return holder !== p && self.knightsPlayed + 1 > top;
  };
  if (ph.kind === 'preRoll' && legal.playable.knight && armyRace()) return { type: 'playKnight', player: p };

  if (ph.kind === 'main' && !view.tradeOffer) {
    // Monopoly: name what the others produce most.
    if (legal.playable.monopoly) {
      const othersCards = view.players.filter((x) => x.id !== p).reduce((s, x) => s + x.resourceCount, 0);
      if (othersCards >= 6)
        return { type: 'playMonopoly', player: p, resource: monopolyPick(view, p, missing(hand, keep)) };
    }
    if (legal.playable.knight && armyRace()) return { type: 'playKnight', player: p };

    // Builds first (delegate), then bank trades toward the goal even when 3 cards short.
    if (!legal.cityVertices.length && !legal.settlementVertices.length) {
      const need = missing(hand, keep);
      const short = totalCards(need);
      if (short > 0 && short <= 3) {
        const want = RESOURCES.find((r) => need[r] > 0 && view.bank[r] > 0);
        if (want) {
          for (const give of RESOURCES) {
            if (give === want) continue;
            if (hand[give] - (keep[give] ?? 0) < legal.tradeRates[give]) continue;
            // only if the goal survives the trade (otherwise city/settlement could trade back and forth)
            const after = { ...hand, [give]: hand[give] - legal.tradeRates[give], [want]: hand[want] + 1 };
            if (goalOf(view, canSettle, p, after) === goal)
              return { type: 'bankTrade', player: p, give, get: want };
          }
        }
      }
    }
  }

  // Ask the table (not anyone close to winning) for a card the next build needs, offering a spare one.
  if (
    ph.kind === 'main' &&
    !view.tradeOffer &&
    !legal.cityVertices.length &&
    !legal.settlementVertices.length
  ) {
    const need = missing(hand, keep);
    const short = totalCards(need);
    if (short >= 1 && short <= 2 && rng.int(2) === 0) {
      const want = RESOURCES.find((r) => need[r] > 0)!;
      const spare = [...RESOURCES]
        .filter((r) => r !== want && hand[r] > (keep[r] ?? 0))
        .sort((x, y) => hand[y] - (keep[y] ?? 0) - (hand[x] - (keep[x] ?? 0)))[0];
      const to = view.players.map((x) => x.id).filter((q) => q !== p && threat(view, q) < vp - 2.5);
      if (spare && to.length) {
        const give = emptyCounts();
        const get = emptyCounts();
        give[spare] = 1;
        get[want] = 1;
        return { type: 'proposeTrade', player: p, give, get, to };
      }
    }
  }
  // Spare cards beyond the next build buy development cards (knights, points, Largest Army). Benchmarked, D143.
  if (
    ph.kind === 'main' &&
    !view.tradeOffer &&
    legal.canBuyDevCard &&
    !legal.cityVertices.length &&
    !legal.settlementVertices.length
  ) {
    const after = { ...hand, wool: hand.wool - 1, grain: hand.grain - 1, ore: hand.ore - 1 };
    if (goal === 'devCard' || totalCards(missing(after, keep)) <= totalCards(missing(hand, keep)))
      return { type: 'buyDevCard', player: p };
  }
  const a = heuristicBot(view, legal, rng);
  // Don't feed the leader: when proposing, leave out anyone close to winning.
  if (a.type === 'proposeTrade') {
    const to = a.to.filter((q) => threat(view, q) < vp - 2.5);
    return to.length ? { ...a, to } : { type: 'endTurn', player: p };
  }
  return a;
};
