/**
 * heuristicBot: "fun to play against", not strong. Scores settlement spots by pips/diversity/ports, builds
 * when it can, trades toward its next build, and robs the leader. Stateless; randomness from the bot RNG.
 */
import type { Action } from '../actions';
import type { LegalSummary } from '../legal';
import type { Rng } from '../rng';
import { RESOURCES, emptyCounts, totalCards, type Resource } from '../types';
import type { PlayerView } from '../view';
import { discardLargest, has, me, missing, myHand, vertexScore, yearOfPlentyPick, type Bot } from './common';

import {
  GOAL_COST,
  answerAnyOffer,
  bankTradeToward,
  best,
  bigHandTrade,
  chooseGoal,
  isLeader,
  reachableSpots,
  roadScore,
  robberHex,
  robberHurtsMe,
  type Goal,
} from './plan';

import { specialBuildMove } from './specialBuild';

export { answerAnyOffer, isLeader, tradePlan } from './plan';
export const heuristicBot: Bot = (view, legal, rng) => {
  const p = me(view);
  const hand = myHand(view);
  const ph = view.phase;

  // RULES §3.5: the first seat is worth about a point between two players
  if (legal.canBid) return { type: 'bidSeat', player: p, points: rng.int(3) === 0 ? 2 : 1 };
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

  if (ph.kind === 'specialBuild') return specialBuildMove(view, legal, rng);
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
