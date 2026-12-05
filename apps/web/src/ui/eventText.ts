/**
 * Turns engine events into short story lines for the log and activity toasts (UX.md "Feedback and feel").
 * Resources and pieces are written as "{wool}"-style markers, which RichText draws as icons.
 */
import { RESOURCES, type GameEvent, type ResourceCounts } from '@webtan/engine';
import { DEV_NAME, RESOURCE_NAME } from './theme';

export function cardsText(c: ResourceCounts): string {
  return RESOURCES.filter((r) => c[r] > 0)
    .map((r) => `${c[r]}{${r}}`)
    .join(' ');
}

/** null = not worth a line. */
export function eventText(e: GameEvent, name: (p: number) => string): string | null {
  switch (e.type) {
    case 'TurnStarted':
      return `${name(e.player)}'s turn`;
    case 'SettlementBuilt':
      return `${name(e.player)} built a settlement {settlement}`;
    case 'RoadBuilt':
      return `${name(e.player)} built a road {road}`;
    case 'CityBuilt':
      return `${name(e.player)} built a city {city}`;
    case 'SetupResources':
      return `${name(e.player)} starts with ${cardsText(e.resources) || 'nothing'}`;
    case 'DiceRolled':
      return `${name(e.player)} rolled ${e.total}`;
    case 'ResourcesProduced':
      return `${name(e.player)} gets ${cardsText(e.resources)}`;
    case 'ProductionShortage':
      return `The bank is out of ${RESOURCE_NAME[e.resource]} {${e.resource}}: ${e.paid ? `only ${e.paid} paid` : 'nobody gets any'}`;
    case 'ProductionBlocked':
      return e.tollTo === undefined
        ? 'The robber blocks a tile'
        : `The robber blocks a tile; ${name(e.tollTo)} collects its toll`;
    case 'DiscardRequired':
      return 'A 7! Everyone with more than 7 cards discards half';
    case 'Discarded':
      return `${name(e.player)} discarded ${cardsText(e.resources)}`;
    case 'RobberMoved':
      return `${name(e.player)} moved the robber`;
    case 'NoStealPossible':
      return 'Nobody to rob there';
    case 'CardStolen': {
      const what = e.resource ? ` (${`{${e.resource}}`})` : '';
      return e.random
        ? `${name(e.thief)} left it to chance and robbed ${name(e.victim)}${what}`
        : `${name(e.thief)} robbed ${name(e.victim)}${what}`;
    }
    case 'DevCardBought':
      return `${name(e.player)} bought a development card {card}${e.card ? ` (${DEV_NAME[e.card]})` : ''}`;
    case 'DevCardPlayed':
      return `${name(e.player)} played ${DEV_NAME[e.card]}${e.card === 'knight' ? ' {knight}' : ''}`;
    case 'YearOfPlentyTaken':
      return `${name(e.player)} took ${cardsText(e.resources)} from the bank`;
    case 'MonopolyTaken':
      return `${name(e.player)} took every ${RESOURCE_NAME[e.resource]} {${e.resource}} (${e.total})`;
    case 'BankTraded':
      return `${name(e.player)} traded ${e.giveCount}{${e.give}} with the bank for 1{${e.get}}`;
    case 'TradeProposed':
      return `${name(e.player)} offers ${cardsText(e.give)} for ${
        e.getAny ? `${e.getAny} card${e.getAny > 1 ? 's' : ''} of anything` : cardsText(e.get)
      }`;
    case 'TradeResponded':
      return `${name(e.player)} ${e.accept ? 'accepted' : 'declined'}`;
    case 'TradeCountered':
      return `${name(e.player)} counter-offers ${cardsText(e.give)} for ${cardsText(e.get)}`;
    case 'TradeCompleted':
      return `${name(e.from)} gave ${cardsText(e.give)} to ${name(e.with)} for ${cardsText(e.get)}`;
    case 'TradeCancelled':
      return e.reason === 'cancelled' ? 'Trade offer withdrawn' : null;
    case 'AwardChanged': {
      const award = e.award === 'longestRoad' ? 'Longest Road' : 'Largest Army';
      return e.to === null ? `Nobody holds ${award} now` : `${name(e.to)} takes ${award}`;
    }
    case 'TurnEnded':
      return null;
    case 'SpecialBuildStarted':
      return `${name(e.player)} may build before the next turn`;
    case 'SpecialBuildDone':
      return null;
    case 'SeatBidPlaced':
      return `${name(e.player)} has bid for the first seat`;
    case 'SeatBidsRevealed':
      return e.tie
        ? `Both bid ${e.bids[e.first]}: the coin gave ${name(e.first)} the first seat${e.bids[e.first]! > 0 ? `, playing to ${e.bids[e.first]} more points` : ''}`
        : `${name(e.first)} bid ${e.bids[e.first]} and goes first, playing to ${e.bids[e.first]} more point${e.bids[e.first] === 1 ? '' : 's'}`;
    case 'GameWon':
      return `${name(e.player)} wins with ${e.points} points! {star}`;
  }
}

/** Events worth a short toast while you wait (others' actions; production goes in the log only). */
/** Key moments worth a line under a player's banner: trades, points, robberies, awards, cards played. */
export function isToastWorthy(e: GameEvent): boolean {
  return [
    'TradeCompleted',
    'BankTraded',
    'CardStolen',
    'SettlementBuilt',
    'CityBuilt',
    'DevCardPlayed',
    'MonopolyTaken',
    'AwardChanged',
    'GameWon',
  ].includes(e.type);
}

/** The player an event is "about" (for colouring lines). */
export function eventPlayer(e: GameEvent): number | null {
  if ('player' in e) return e.player;
  if (e.type === 'CardStolen') return e.thief;
  if (e.type === 'TradeCompleted') return e.from;
  if (e.type === 'AwardChanged') return e.to;
  return null;
}
