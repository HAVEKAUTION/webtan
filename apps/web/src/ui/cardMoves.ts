/**
 * Every card that changes hands, as a list of moves to animate (owner list: "every card movement animated", D141).
 * Pure: one event in, the cards it moved out. Production flies from its tile instead (flights.tsx). A card nobody
 * else saw (a steal between two others, a development card bought) moves face down.
 */
import { COSTS, RESOURCES, type GameEvent, type Resource, type ResourceCounts } from '@webtan/engine';

/** A player's banner, or the bank (the middle of the table). */
export type Place = number | 'bank';
export interface CardMove {
  from: Place;
  to: Place;
  /** null: face down. */
  card: Resource | null;
}

const MAX_PER_EVENT = 10;

function cards(rs: Partial<ResourceCounts>): Resource[] {
  const out: Resource[] = [];
  for (const r of RESOURCES) for (let i = 0; i < (rs[r] ?? 0); i++) out.push(r);
  return out;
}
const moves = (list: Resource[], from: Place, to: Place): CardMove[] =>
  list.map((card) => ({ from, to, card }));

export function movesFor(e: GameEvent): CardMove[] {
  const out = ((): CardMove[] => {
    switch (e.type) {
      case 'BankTraded':
        return [
          ...moves(Array<Resource>(e.giveCount).fill(e.give), e.player, 'bank'),
          { from: 'bank', to: e.player, card: e.get },
        ];
      case 'TradeCompleted':
        return [...moves(cards(e.give), e.from, e.with), ...moves(cards(e.get), e.with, e.from)];
      case 'CardStolen':
        return [{ from: e.victim, to: e.thief, card: e.resource }];
      case 'Discarded':
        return moves(cards(e.resources), e.player, 'bank');
      case 'YearOfPlentyTaken':
        return moves(cards(e.resources), 'bank', e.player);
      case 'MonopolyTaken':
        // who gave how many is not shown to the table: the cards come from the middle
        return moves(Array<Resource>(e.total).fill(e.resource), 'bank', e.player);
      case 'DevCardBought':
        return [...moves(cards(COSTS.devCard), e.player, 'bank'), { from: 'bank', to: e.player, card: null }];
      case 'SettlementBuilt':
        return e.free ? [] : moves(cards(COSTS.settlement), e.player, 'bank');
      case 'RoadBuilt':
        return e.free ? [] : moves(cards(COSTS.road), e.player, 'bank');
      case 'CityBuilt':
        return moves(cards(COSTS.city), e.player, 'bank');
      default:
        return [];
    }
  })();
  return out.slice(0, MAX_PER_EVENT);
}
