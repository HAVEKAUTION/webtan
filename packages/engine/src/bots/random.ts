/**
 * randomBot: a uniformly random legal action with sensible weights, used for fuzzing. It builds whenever it
 * can (so games finish), trades and plays cards sometimes, and always ends its turn eventually.
 */
import { specialBuildMove } from './specialBuild';
import type { Action } from '../actions';
import { COSTS, RESOURCES, emptyCounts, type Resource, type ResourceCounts } from '../types';
import type { PlayerView } from '../view';
import { discardRandom, me, myHand, weighted, yearOfPlentyPick, type Bot } from './common';

/** The cost of the build this bot would most like next: a city if it has a settlement to upgrade, else a settlement. */
function wishCost(view: PlayerView, p: number): Partial<ResourceCounts> {
  const self = view.players[p]!;
  const canUpgrade =
    self.supply.cities > 0 && view.vertices.some((b) => b?.owner === p && b.kind === 'settlement');
  return canUpgrade ? COSTS.city : COSTS.settlement;
}

export const randomBot: Bot = (view, legal, rng) => {
  const p = me(view);
  const hand = myHand(view);
  const ph = view.phase;

  if (legal.canBid) return { type: 'bidSeat', player: p, points: rng.int(3) };
  if (legal.discardCount > 0) {
    return { type: 'discard', player: p, resources: discardRandom(hand, legal.discardCount, rng) };
  }
  if (ph.kind === 'specialBuild')
    return rng.int(2) ? specialBuildMove(view, legal, rng) : { type: 'endTurn', player: p };
  if (legal.canRespondToTrade) {
    const offer = view.tradeOffer!;
    const canPay = RESOURCES.every((r) => hand[r] >= offer.get[r]);
    // "anything" offers need a counter naming cards: the random bot just says no
    return { type: 'respondTrade', player: p, accept: !offer.getAny && canPay && rng.int(2) === 0 };
  }
  if (view.turn.active !== p) throw new Error('randomBot asked to act out of turn');

  if (ph.kind === 'setup') {
    if (ph.step === 'settlement')
      return { type: 'buildSettlement', player: p, vertex: rng.pick(legal.settlementVertices) };
    return { type: 'buildRoad', player: p, edge: rng.pick(legal.roadEdges) };
  }
  if (ph.kind === 'moveRobber') return { type: 'moveRobber', player: p, hex: rng.pick(legal.robberHexes) };
  if (ph.kind === 'steal') return { type: 'steal', player: p, victim: rng.pick(legal.stealCandidates) };
  if (ph.kind === 'roadBuilding') return { type: 'buildRoad', player: p, edge: rng.pick(legal.roadEdges) };

  const cards: [number, () => Action][] = [
    [legal.playable.knight ? 3 : 0, () => ({ type: 'playKnight', player: p })],
    [legal.playable.roadBuilding ? 2 : 0, () => ({ type: 'playRoadBuilding', player: p })],
    [
      legal.playable.yearOfPlenty ? 2 : 0,
      () => ({ type: 'playYearOfPlenty', player: p, resources: yearOfPlentyPick(view, [], rng) }),
    ],
    [
      legal.playable.monopoly ? 1 : 0,
      () => ({ type: 'playMonopoly', player: p, resource: rng.pick(RESOURCES) }),
    ],
  ];

  if (ph.kind === 'preRoll') {
    const pick = weighted(rng, [...cards, [12, () => ({ type: 'rollDice', player: p }) as Action]]);
    return pick!();
  }

  // Main phase.
  if (view.tradeOffer) {
    if (legal.canConfirmTradeWith.length > 0 && rng.int(4) !== 0) {
      return { type: 'confirmTrade', player: p, with: rng.pick(legal.canConfirmTradeWith) };
    }
    return { type: 'cancelTrade', player: p };
  }

  const bankTrades: [Resource, Resource][] = RESOURCES.filter((r) => hand[r] >= legal.tradeRates[r]).flatMap(
    (give) =>
      RESOURCES.filter((get) => get !== give && view.bank[get] > 0).map((get): [Resource, Resource] => [
        give,
        get,
      ]),
  );
  // Mostly trade toward the next city/settlement, so games on stingy boards still finish (fuzz stall seen at
  // seed fuzz-1836: purely random trades never collected 3 ore + 2 grain in 1,500 turns).
  const wish = wishCost(view, p);
  const useful = bankTrades.filter(
    ([give, get]) => (wish[get] ?? 0) > hand[get] && hand[give] - (wish[give] ?? 0) >= legal.tradeRates[give],
  );
  const tradePool = useful.length && rng.int(4) !== 0 ? useful : bankTrades;
  const opponents = view.players.map((x) => x.id).filter((id) => id !== p);
  const options: [number, () => Action][] = [
    [
      legal.cityVertices.length ? 10 : 0,
      () => ({ type: 'buildCity', player: p, vertex: rng.pick(legal.cityVertices) }),
    ],
    [
      legal.settlementVertices.length ? 10 : 0,
      () => ({ type: 'buildSettlement', player: p, vertex: rng.pick(legal.settlementVertices) }),
    ],
    [
      legal.roadEdges.length ? 4 : 0,
      () => ({ type: 'buildRoad', player: p, edge: rng.pick(legal.roadEdges) }),
    ],
    [legal.canBuyDevCard ? 3 : 0, () => ({ type: 'buyDevCard', player: p })],
    [
      bankTrades.length ? 2 : 0,
      () => {
        const [give, get] = rng.pick(tradePool);
        return { type: 'bankTrade', player: p, give, get };
      },
    ],
    [
      RESOURCES.some((r) => hand[r] > 0) ? 1 : 0,
      () => {
        const give = emptyCounts();
        const get = emptyCounts();
        const g = rng.pick(RESOURCES.filter((r) => hand[r] > 0));
        give[g] = 1;
        get[rng.pick(RESOURCES.filter((r) => r !== g))] = 1;
        const to = rng.shuffle(opponents).slice(0, 1 + rng.int(opponents.length));
        return { type: 'proposeTrade', player: p, give, get, to };
      },
    ],
    ...cards,
    [3, () => ({ type: 'endTurn', player: p })],
  ];
  return weighted(rng, options)!();
};
