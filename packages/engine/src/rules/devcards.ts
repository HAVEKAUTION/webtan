/** Playing development cards (RULES §9). Buying lives in build.ts (§8.2). */
import { ruleError, type RuleError } from '../errors';
import type { GameState } from '../state';
import { RESOURCES, emptyCounts, totalCards, type DevCard, type PlayerId } from '../types';
import { updateLargestArmy } from './awards';
import { cancelOffer, player, requireActive, type Ctx, type Handler } from './common';
import { hasLegalRoad } from './placement';

const NAMES: Record<DevCard, string> = {
  knight: 'Knight',
  roadBuilding: 'Road Building',
  yearOfPlenty: 'Year of Plenty',
  monopoly: 'Monopoly',
  victoryPoint: 'Victory Point',
};

/** RULES §9.1 timing checks shared by every playable card. */
export function playError(s: GameState, p: PlayerId, card: DevCard): RuleError | null {
  const notActive = requireActive(s, p);
  if (notActive) return notActive;
  if (s.phase.kind !== 'preRoll' && s.phase.kind !== 'main') {
    return ruleError('WRONG_PHASE', "You can't play a development card right now.");
  }
  if (s.turn.devCardPlayed)
    return ruleError('DEV_CARD_ALREADY_PLAYED', 'You already played a development card this turn.');
  const pl = player(s, p);
  if (!pl.devCards.includes(card)) {
    if (pl.newDevCards.includes(card)) {
      return ruleError('CARD_BOUGHT_THIS_TURN', `You can't play a ${NAMES[card]} on the turn you bought it.`);
    }
    return ruleError('NO_SUCH_CARD', `You don't have a ${NAMES[card]} card.`);
  }
  return null;
}

function consume(s: GameState, ctx: Ctx, p: PlayerId, card: DevCard): void {
  const pl = player(s, p);
  pl.devCards.splice(pl.devCards.indexOf(card), 1);
  pl.playedDevCards.push(card);
  s.turn.devCardPlayed = true;
  cancelOffer(s, ctx, 'cardPlayed');
  ctx.events.push({ type: 'DevCardPlayed', player: p, card });
}

/** RULES §9.2, §6.5 */
export const playKnight: Handler<'playKnight'> = (s, a, ctx) => {
  const err = playError(s, a.player, 'knight');
  if (err) return err;
  consume(s, ctx, a.player, 'knight');
  player(s, a.player).knightsPlayed += 1;
  updateLargestArmy(s, ctx, a.player);
  s.phase = { kind: 'moveRobber', source: 'knight' };
};

/** RULES §9.3. Can't be played when no road can be placed at all. */
export const playRoadBuilding: Handler<'playRoadBuilding'> = (s, a, ctx) => {
  const err = playError(s, a.player, 'roadBuilding');
  if (err) return err;
  const pl = player(s, a.player);
  if (pl.supply.roads <= 0) return ruleError('NO_PIECES', 'You have no roads left to place.');
  if (!hasLegalRoad(s, a.player)) return ruleError('NO_LEGAL_PLACEMENT', 'There is nowhere to place a road.');
  consume(s, ctx, a.player, 'roadBuilding');
  s.phase = { kind: 'roadBuilding', remaining: Math.min(2, pl.supply.roads) };
};

/** RULES §9.4 */
export const playYearOfPlenty: Handler<'playYearOfPlenty'> = (s, a, ctx) => {
  const err = playError(s, a.player, 'yearOfPlenty');
  if (err) return err;
  const bankTotal = totalCards(s.bank);
  if (bankTotal === 0) return ruleError('BANK_EMPTY', 'The bank is empty.');
  const want = Math.min(2, bankTotal);
  if (a.resources.length !== want) {
    return ruleError('INVALID_ACTION', `Choose ${want} resource${want === 1 ? '' : 's'}.`);
  }
  const take = emptyCounts();
  for (const r of a.resources) take[r] += 1;
  if (RESOURCES.some((r) => take[r] > s.bank[r]))
    return ruleError('BANK_EMPTY', "The bank doesn't have those.");
  consume(s, ctx, a.player, 'yearOfPlenty');
  const pl = player(s, a.player);
  for (const r of RESOURCES) {
    s.bank[r] -= take[r];
    pl.resources[r] += take[r];
  }
  ctx.events.push({ type: 'YearOfPlentyTaken', player: a.player, resources: take });
};

/** RULES §9.5 */
export const playMonopoly: Handler<'playMonopoly'> = (s, a, ctx) => {
  const err = playError(s, a.player, 'monopoly');
  if (err) return err;
  consume(s, ctx, a.player, 'monopoly');
  const me = player(s, a.player);
  let total = 0;
  for (const other of s.players) {
    if (other.id === a.player) continue;
    const n = other.resources[a.resource];
    other.resources[a.resource] = 0;
    me.resources[a.resource] += n;
    total += n;
  }
  ctx.events.push({ type: 'MonopolyTaken', player: a.player, resource: a.resource, total });
};
