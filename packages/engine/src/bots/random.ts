/**
 * randomBot: a uniformly random legal action with sensible weights, used for fuzzing. It builds whenever it
 * can (so games finish), trades and plays cards sometimes, and always ends its turn eventually.
 */
import type { Action } from '../actions';
import { RESOURCES, emptyCounts, type Resource } from '../types';
import { discardRandom, me, myHand, weighted, yearOfPlentyPick, type Bot } from './common';

export const randomBot: Bot = (view, legal, rng) => {
  const p = me(view);
  const hand = myHand(view);
  const ph = view.phase;

  if (legal.discardCount > 0) {
    return { type: 'discard', player: p, resources: discardRandom(hand, legal.discardCount, rng) };
  }
  if (legal.canRespondToTrade) {
    const offer = view.tradeOffer!;
    const canPay = RESOURCES.every((r) => hand[r] >= offer.get[r]);
    return { type: 'respondTrade', player: p, accept: canPay && rng.int(2) === 0 };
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
        const [give, get] = rng.pick(bankTrades);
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
