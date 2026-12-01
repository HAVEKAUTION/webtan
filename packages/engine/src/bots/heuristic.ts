/**
 * heuristicBot: "fun to play against", not strong. Scores settlement spots by pips/diversity/ports, builds
 * when it can, trades toward its next build, and robs the leader. Stateless; randomness from the bot RNG.
 */
import type { Action } from '../actions';
import type { LegalSummary } from '../legal';
import type { Rng } from '../rng';
import {
  COSTS,
  RESOURCES,
  emptyCounts,
  pips,
  totalCards,
  type EdgeId,
  type Resource,
  type ResourceCounts,
  type VertexId,
} from '../types';
import type { PlayerView } from '../view';
import { discardLargest, has, me, missing, myHand, vertexScore, yearOfPlentyPick, type Bot } from './common';

type Goal = 'city' | 'settlement' | 'road' | 'devCard';

/** Empty corner whose neighbours are all empty (distance rule), ignoring road connection. */
function openSpot(view: PlayerView, v: VertexId): boolean {
  const topo = view.board.topology;
  return !view.vertices[v] && topo.vertexNeighbors[v]!.every((n) => !view.vertices[n]);
}

/** Settlement spots touching my roads (cost ignored). */
function reachableSpots(view: PlayerView, p: number): VertexId[] {
  const topo = view.board.topology;
  const out: VertexId[] = [];
  for (let v = 0; v < view.vertices.length; v++) {
    if (openSpot(view, v) && topo.vertexEdges[v]!.some((e) => view.edges[e] === p)) out.push(v);
  }
  return out;
}

function best<T>(items: readonly T[], score: (x: T) => number, rng: Rng): T | undefined {
  let top: T | undefined;
  let topScore = -Infinity;
  for (const x of items) {
    const s = score(x) + rng.int(1000) / 100000; // tiny random tie-break
    if (s > topScore) {
      top = x;
      topScore = s;
    }
  }
  return top;
}

/** How promising a road is: value of the best settlement spot it opens, within two steps. */
function roadScore(view: PlayerView, e: EdgeId): number {
  const topo = view.board.topology;
  let score = 0;
  for (const v of topo.edgeVertices[e]!) {
    if (openSpot(view, v)) score = Math.max(score, vertexScore(view, v));
    for (const n of topo.vertexNeighbors[v]!) {
      if (openSpot(view, n)) score = Math.max(score, vertexScore(view, n) * 0.7);
    }
  }
  return score;
}

function chooseGoal(view: PlayerView, p: number): Goal {
  const self = view.players[p]!;
  const hasSettlement = view.vertices.some((b) => b && b.owner === p && b.kind === 'settlement');
  if (self.supply.cities > 0 && hasSettlement) {
    const hand = myHand(view);
    // Prefer a settlement when we're closer to one and have somewhere to put it.
    const spots = reachableSpots(view, p).length > 0 && self.supply.settlements > 0;
    if (spots && totalCards(missing(hand, COSTS.settlement)) < totalCards(missing(hand, COSTS.city)))
      return 'settlement';
    return 'city';
  }
  if (self.supply.settlements > 0 && reachableSpots(view, p).length > 0) return 'settlement';
  if (self.supply.roads > 0 && self.supply.settlements > 0) return 'road';
  return view.devDeckCount > 0 ? 'devCard' : 'city';
}

const GOAL_COST: Record<Goal, Partial<ResourceCounts>> = COSTS;

/** Bank/port trade: give a surplus resource (not needed for the goal) for one that is missing. */
function bankTradeToward(view: PlayerView, legal: LegalSummary, goal: Goal): [Resource, Resource] | null {
  const hand = myHand(view);
  const need = missing(hand, GOAL_COST[goal]);
  const missingTotal = totalCards(need);
  if (missingTotal === 0 || missingTotal > 2) return null;
  const want = RESOURCES.find((r) => need[r] > 0 && view.bank[r] > 0);
  if (!want) return null;
  for (const give of RESOURCES) {
    if (give === want) continue;
    const surplus = hand[give] - (GOAL_COST[goal][give] ?? 0);
    if (surplus >= legal.tradeRates[give]) return [give, want];
  }
  return null;
}

/**
 * A big hand invites the robber (RULES §6.1), so spend it (owner 2026-12-01: a bot sat on 26 cards). Find the
 * first build the bank can complete from our surplus, through as many trades as it takes, and make the first
 * trade. Goals in order: the usual goal, then a city, a settlement, a development card, a road.
 */
function bigHandTrade(
  view: PlayerView,
  legal: LegalSummary,
  p: number,
  first: Goal,
): [Resource, Resource] | null {
  const self = view.players[p]!;
  const hasSettlement = view.vertices.some((b) => b && b.owner === p && b.kind === 'settlement');
  const possible: Record<Goal, boolean> = {
    city: self.supply.cities > 0 && hasSettlement,
    settlement: self.supply.settlements > 0 && reachableSpots(view, p).length > 0,
    devCard: view.devDeckCount > 0,
    road: self.supply.roads > 0,
  };
  const order: Goal[] = [first, 'city', 'settlement', 'devCard', 'road'];
  for (const goal of order) {
    if (!possible[goal]) continue;
    const plan = tradePlan(myHand(view), view.bank, legal.tradeRates, GOAL_COST[goal]);
    if (plan === 'none') continue; // affordable yet not built (nowhere to put it): try the next build
    if (plan) return plan;
  }
  return null;
}

/**
 * "N for anything" (RULES §7.3, D142): if the offered cards help, counter with the cards this bot can best spare
 * (its biggest piles, never what it needs for its next build, never what is offered); otherwise decline.
 */
export function answerAnyOffer(view: PlayerView, p: number): Action {
  const offer = view.tradeOffer!;
  const n = offer.getAny ?? 1;
  const hand = myHand(view);
  const goal = GOAL_COST[chooseGoal(view, p)];
  const helps = RESOURCES.some((r) => offer.give[r] > 0 && hand[r] < (goal[r] ?? 0));
  const decline: Action = { type: 'respondTrade', player: p, accept: false };
  if (!helps || isLeader(view, offer.from)) return decline;
  const spare = { ...hand };
  for (const r of RESOURCES) spare[r] = offer.give[r] > 0 ? 0 : Math.max(0, hand[r] - (goal[r] ?? 0));
  const give = emptyCounts();
  for (let k = 0; k < n; k++) {
    const r = RESOURCES.reduce((best, x) => (spare[x] > spare[best] ? x : best), RESOURCES[0]!);
    if (spare[r] <= 0) return decline;
    spare[r]--;
    give[r]++;
  }
  return { type: 'counterTrade', player: p, give, get: { ...offer.give } };
}

/** Bots never feed the leader (owner 2026-12-01): whoever is alone in front on 4+ points, or 2 from winning. */
export function isLeader(view: Pick<PlayerView, 'players' | 'config'>, seat: number): boolean {
  const theirs = view.players[seat]!.publicPoints;
  const ahead = view.players.every((q, i) => i === seat || q.publicPoints < theirs);
  return (ahead && theirs >= 4) || theirs >= view.config.victoryPoints - 2;
}

/** First bank trade of a plan that makes `cost` affordable using only surplus; 'none' if already affordable. */
export function tradePlan(
  hand: ResourceCounts,
  bank: ResourceCounts,
  rates: Record<Resource, number>,
  cost: Partial<ResourceCounts>,
): [Resource, Resource] | 'none' | null {
  const h = { ...hand };
  const b = { ...bank };
  let firstTrade: [Resource, Resource] | null = null;
  for (const want of RESOURCES) {
    while (h[want] < (cost[want] ?? 0)) {
      if (b[want] <= 0) return null;
      const give = RESOURCES.find((r) => r !== want && h[r] - (cost[r] ?? 0) >= rates[r]);
      if (!give) return null;
      h[give] -= rates[give];
      b[give] += rates[give];
      h[want] += 1;
      b[want] -= 1;
      firstTrade ??= [give, want];
    }
  }
  return firstTrade ?? 'none';
}

function robberHex(view: PlayerView, legal: LegalSummary, p: number, rng: Rng): number {
  const topo = view.board.topology;
  return (
    best(
      legal.robberHexes,
      (h) => {
        const hex = view.board.hexes[h]!;
        let s = 0;
        for (const v of topo.hexVertices[h]!) {
          const b = view.vertices[v];
          if (!b) continue;
          const weight = (b.kind === 'city' ? 2 : 1) * pips(hex.number);
          if (b.owner === p) s -= 10 * weight;
          else
            s +=
              weight * (1 + view.players[b.owner]!.publicPoints / 4) +
              (view.players[b.owner]!.resourceCount > 0 ? 2 : 0);
        }
        return s;
      },
      rng,
    ) ?? legal.robberHexes[0]!
  );
}

function robberHurtsMe(view: PlayerView, p: number): boolean {
  if (view.robberHex === null) return false;
  return view.board.topology.hexVertices[view.robberHex]!.some((v) => view.vertices[v]?.owner === p);
}

export const heuristicBot: Bot = (view, legal, rng) => {
  const p = me(view);
  const hand = myHand(view);
  const ph = view.phase;

  if (legal.discardCount > 0)
    return { type: 'discard', player: p, resources: discardLargest(hand, legal.discardCount) };

  if (legal.canRespondToTrade && view.tradeOffer!.getAny) return answerAnyOffer(view, p);
  if (legal.canRespondToTrade) {
    const offer = view.tradeOffer!;
    const goal = chooseGoal(view, p);
    const need = missing(hand, GOAL_COST[goal]);
    const helps = RESOURCES.some((r) => offer.give[r] > 0 && need[r] > 0);
    const affordable = RESOURCES.every((r) => hand[r] >= offer.get[r]);
    const spare = RESOURCES.every(
      (r) => offer.get[r] === 0 || hand[r] - offer.get[r] >= (GOAL_COST[goal][r] ?? 0),
    );
    const leaderish = isLeader(view, offer.from);
    return { type: 'respondTrade', player: p, accept: helps && affordable && spare && !leaderish };
  }

  if (ph.kind === 'setup') {
    if (ph.step === 'settlement') {
      return {
        type: 'buildSettlement',
        player: p,
        vertex: best(legal.settlementVertices, (v) => vertexScore(view, v), rng)!,
      };
    }
    return { type: 'buildRoad', player: p, edge: best(legal.roadEdges, (e) => roadScore(view, e), rng)! };
  }
  if (ph.kind === 'moveRobber') return { type: 'moveRobber', player: p, hex: robberHex(view, legal, p, rng) };
  if (ph.kind === 'steal') {
    const victim = best(
      legal.stealCandidates,
      (c) => view.players[c]!.resourceCount + view.players[c]!.publicPoints,
      rng,
    )!;
    return { type: 'steal', player: p, victim };
  }
  if (ph.kind === 'roadBuilding')
    return { type: 'buildRoad', player: p, edge: best(legal.roadEdges, (e) => roadScore(view, e), rng)! };

  if (ph.kind === 'preRoll') {
    if (legal.playable.knight && robberHurtsMe(view, p)) return { type: 'playKnight', player: p };
    return { type: 'rollDice', player: p };
  }

  // Main phase.
  if (view.tradeOffer) {
    if (legal.canConfirmTradeWith.length)
      return { type: 'confirmTrade', player: p, with: legal.canConfirmTradeWith[0]! };
    // Counter-offers: take one that brings a card we need, costs no more than we offered, and keeps our goal.
    const offer = view.tradeOffer;
    const goal = chooseGoal(view, p);
    const need = missing(hand, GOAL_COST[goal]);
    const good = legal.canAcceptCounterFrom.find((q) => {
      const c = offer.counters?.[q];
      if (!c) return false;
      const helps = RESOURCES.some((r) => c.give[r] > 0 && need[r] > 0);
      const cheap = totalCards(c.get) <= totalCards(offer.give);
      const spare = RESOURCES.every((r) => c.get[r] === 0 || hand[r] - c.get[r] >= (GOAL_COST[goal][r] ?? 0));
      return helps && cheap && spare;
    });
    if (good !== undefined) return { type: 'acceptCounter', player: p, with: good };
    return { type: 'cancelTrade', player: p };
  }

  if (legal.cityVertices.length) {
    return {
      type: 'buildCity',
      player: p,
      vertex: best(legal.cityVertices, (v) => vertexScore(view, v), rng)!,
    };
  }
  if (legal.settlementVertices.length) {
    return {
      type: 'buildSettlement',
      player: p,
      vertex: best(legal.settlementVertices, (v) => vertexScore(view, v), rng)!,
    };
  }

  const goal = chooseGoal(view, p);
  const action = playCard(view, legal, p, goal, rng);
  if (action) return action;

  if (
    legal.roadEdges.length &&
    (goal === 'road' || (goal === 'settlement' && reachableSpots(view, p).length === 0))
  ) {
    return { type: 'buildRoad', player: p, edge: best(legal.roadEdges, (e) => roadScore(view, e), rng)! };
  }

  const trade = bankTradeToward(view, legal, goal);
  if (trade) return { type: 'bankTrade', player: p, give: trade[0], get: trade[1] };

  if (legal.canBuyDevCard && (goal === 'devCard' || totalCards(hand) > 7 || !has(hand, GOAL_COST[goal]))) {
    // Buy a card when it doesn't eat into the goal, or when the hand is big enough to fear a 7.
    const after = { ...hand, ore: hand.ore - 1, wool: hand.wool - 1, grain: hand.grain - 1 };
    if (
      goal === 'devCard' ||
      totalCards(hand) > 7 ||
      totalCards(missing(after, GOAL_COST[goal])) <= totalCards(missing(hand, GOAL_COST[goal]))
    ) {
      return { type: 'buyDevCard', player: p };
    }
  }

  if (legal.roadEdges.length && totalCards(hand) > 7) {
    return { type: 'buildRoad', player: p, edge: best(legal.roadEdges, (e) => roadScore(view, e), rng)! };
  }

  if (totalCards(hand) > 7) {
    const big = bigHandTrade(view, legal, p, goal);
    if (big) return { type: 'bankTrade', player: p, give: big[0], get: big[1] };
  }

  // Occasionally ask the table for the one card we're missing (stateless, so only sometimes, to avoid loops).
  const need = missing(hand, GOAL_COST[goal]);
  if (totalCards(need) === 1 && rng.int(3) === 0) {
    const want = RESOURCES.find((r) => need[r] > 0)!;
    const surplus = RESOURCES.find((r) => r !== want && hand[r] > (GOAL_COST[goal][r] ?? 0));
    if (surplus) {
      const give = emptyCounts();
      const get = emptyCounts();
      give[surplus] = 1;
      get[want] = 1;
      const to = view.players.map((x) => x.id).filter((id) => id !== p);
      return { type: 'proposeTrade', player: p, give, get, to };
    }
  }

  return { type: 'endTurn', player: p };
};

function playCard(view: PlayerView, legal: LegalSummary, p: number, goal: Goal, rng: Rng): Action | null {
  const hand = myHand(view);
  if (legal.playable.knight && (robberHurtsMe(view, p) || rng.int(3) === 0))
    return { type: 'playKnight', player: p };
  if (legal.playable.yearOfPlenty) {
    const need = missing(hand, GOAL_COST[goal]);
    const want = RESOURCES.flatMap((r) => Array<Resource>(need[r]).fill(r));
    return { type: 'playYearOfPlenty', player: p, resources: yearOfPlentyPick(view, want, rng) };
  }
  if (legal.playable.roadBuilding && (goal === 'road' || reachableSpots(view, p).length === 0)) {
    return { type: 'playRoadBuilding', player: p };
  }
  if (legal.playable.monopoly) {
    const othersCards = view.players.filter((x) => x.id !== p).reduce((s, x) => s + x.resourceCount, 0);
    if (othersCards >= 8) {
      const need = missing(hand, GOAL_COST[goal]);
      const r = RESOURCES.find((x) => need[x] > 0) ?? 'ore';
      return { type: 'playMonopoly', player: p, resource: r };
    }
  }
  return null;
}
