/** Planning helpers for the heuristic bot (split out to keep engine files under ~300 lines). */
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
import { missing, myHand, vertexScore } from './common';

export type Goal = 'city' | 'settlement' | 'road' | 'devCard';

/** Empty corner whose neighbours are all empty (distance rule), ignoring road connection. */
export function openSpot(view: PlayerView, v: VertexId): boolean {
  const topo = view.board.topology;
  return !view.vertices[v] && topo.vertexNeighbors[v]!.every((n) => !view.vertices[n]);
}

/** Settlement spots touching my roads (cost ignored). */
export function reachableSpots(view: PlayerView, p: number): VertexId[] {
  const topo = view.board.topology;
  const out: VertexId[] = [];
  for (let v = 0; v < view.vertices.length; v++) {
    if (openSpot(view, v) && topo.vertexEdges[v]!.some((e) => view.edges[e] === p)) out.push(v);
  }
  return out;
}

export function best<T>(items: readonly T[], score: (x: T) => number, rng: Rng): T | undefined {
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
export function roadScore(view: PlayerView, e: EdgeId): number {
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

export function chooseGoal(view: PlayerView, p: number): Goal {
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

export const GOAL_COST: Record<Goal, Partial<ResourceCounts>> = COSTS;

/** Bank/port trade: give a surplus resource (not needed for the goal) for one that is missing. */
export function bankTradeToward(
  view: PlayerView,
  legal: LegalSummary,
  goal: Goal,
): [Resource, Resource] | null {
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
export function bigHandTrade(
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

export function robberHex(view: PlayerView, legal: LegalSummary, p: number, rng: Rng): number {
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

export function robberHurtsMe(view: PlayerView, p: number): boolean {
  if (view.robberHex === null) return false;
  return view.board.topology.hexVertices[view.robberHex]!.some((v) => view.vertices[v]?.owner === p);
}
