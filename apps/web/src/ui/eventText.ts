/** Turns engine events into short story lines for the log and activity toasts (UX.md "Feedback and feel"). */
import { RESOURCES, type GameEvent, type ResourceCounts } from '@webtan/engine';
import { DEV_NAME, RESOURCE_ICON, RESOURCE_NAME } from './theme';

export function cardsText(c: ResourceCounts): string {
  return RESOURCES.filter((r) => c[r] > 0)
    .map((r) => `${c[r]} ${RESOURCE_ICON[r]}`)
    .join(' ');
}

/** null = not worth a line. */
export function eventText(e: GameEvent, name: (p: number) => string): string | null {
  switch (e.type) {
    case 'TurnStarted':
      return `— ${name(e.player)}'s turn —`;
    case 'SettlementBuilt':
      return `${name(e.player)} built a settlement`;
    case 'RoadBuilt':
      return `${name(e.player)} built a road`;
    case 'CityBuilt':
      return `${name(e.player)} upgraded to a city`;
    case 'SetupResources':
      return `${name(e.player)} starts with ${cardsText(e.resources) || 'nothing'}`;
    case 'DiceRolled':
      return `${name(e.player)} rolled ${e.total} (${e.dice[0]} + ${e.dice[1]})`;
    case 'ResourcesProduced':
      return `${name(e.player)} +${cardsText(e.resources)}`;
    case 'ProductionShortage':
      return `The bank ran out of ${RESOURCE_NAME[e.resource]}: ${e.paid ? `paid only ${e.paid}` : 'nobody gets it'}`;
    case 'ProductionBlocked':
      return 'The robber blocks a hex';
    case 'DiscardRequired':
      return 'A 7! Players with more than 7 cards discard half';
    case 'Discarded':
      return `${name(e.player)} discarded ${cardsText(e.resources)}`;
    case 'RobberMoved':
      return `${name(e.player)} moved the robber`;
    case 'NoStealPossible':
      return 'Nobody to rob there';
    case 'CardStolen': {
      const what = e.resource ? ` (${RESOURCE_ICON[e.resource]})` : '';
      return e.random
        ? `${name(e.thief)} robbed randomly: ${name(e.victim)}${what}`
        : `${name(e.thief)} chose to rob ${name(e.victim)}${what}`;
    }
    case 'DevCardBought':
      return `${name(e.player)} bought a development card${e.card ? ` (${DEV_NAME[e.card]})` : ''}`;
    case 'DevCardPlayed':
      return `${name(e.player)} played ${DEV_NAME[e.card]}`;
    case 'YearOfPlentyTaken':
      return `${name(e.player)} took ${cardsText(e.resources)} from the bank`;
    case 'MonopolyTaken':
      return `${name(e.player)} took every ${RESOURCE_NAME[e.resource]} (${e.total})`;
    case 'BankTraded':
      return `${name(e.player)} traded ${e.giveCount} ${RESOURCE_ICON[e.give]} to the bank for 1 ${RESOURCE_ICON[e.get]}`;
    case 'TradeProposed':
      return `${name(e.player)} offers ${cardsText(e.give)} for ${cardsText(e.get)}`;
    case 'TradeResponded':
      return `${name(e.player)} ${e.accept ? 'accepted' : 'declined'}`;
    case 'TradeCompleted':
      return `${name(e.from)} traded ${cardsText(e.give)} with ${name(e.with)} for ${cardsText(e.get)}`;
    case 'TradeCancelled':
      return e.reason === 'cancelled' ? 'Trade offer withdrawn' : null;
    case 'AwardChanged': {
      const award = e.award === 'longestRoad' ? 'Longest Road' : 'Largest Army';
      return e.to === null ? `Nobody holds ${award} now` : `${name(e.to)} takes ${award} (${e.value})`;
    }
    case 'TurnEnded':
      return null;
    case 'GameWon':
      return `🏆 ${name(e.player)} wins with ${e.points} points!`;
  }
}

/** The player an event is "about" (for colouring lines). */
export function eventPlayer(e: GameEvent): number | null {
  if ('player' in e) return e.player;
  if (e.type === 'CardStolen') return e.thief;
  if (e.type === 'TradeCompleted') return e.from;
  if (e.type === 'AwardChanged') return e.to;
  return null;
}
