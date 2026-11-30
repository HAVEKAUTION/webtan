/** Typed rule errors and the Result type returned by applyAction. */
import type { GameEvent } from './events';
import type { GameState } from './state';

export type RuleErrorCode =
  | 'INVALID_ACTION'
  | 'GAME_OVER'
  | 'NOT_YOUR_TURN'
  | 'WRONG_PHASE'
  | 'MUST_ROLL_FIRST'
  | 'CANT_AFFORD'
  | 'NO_PIECES'
  | 'OCCUPIED'
  | 'DISTANCE_RULE'
  | 'NOT_CONNECTED'
  | 'NOT_NEXT_TO_SETTLEMENT'
  | 'NOT_YOUR_SETTLEMENT'
  | 'DECK_EMPTY'
  | 'BANK_EMPTY'
  | 'BAD_TRADE'
  | 'NOT_ENOUGH_CARDS'
  | 'NOT_DISCARDING'
  | 'WRONG_DISCARD_COUNT'
  | 'ROBBER_SAME_HEX'
  | 'ROBBER_FRIENDLY'
  | 'KNIGHT_CHOOSES'
  | 'NOT_A_STEAL_CANDIDATE'
  | 'DEV_CARD_ALREADY_PLAYED'
  | 'NO_SUCH_CARD'
  | 'CARD_BOUGHT_THIS_TURN'
  | 'NO_LEGAL_PLACEMENT'
  | 'NO_TRADE_OFFER'
  | 'NOT_OFFERED_TO_YOU'
  | 'TRADE_NOT_ACCEPTED'
  | 'NO_COUNTER_OFFER'
  | 'INTERNAL_ERROR';

export interface RuleError {
  code: RuleErrorCode;
  message: string;
}

export type ApplyResult =
  { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: RuleError };

export function ruleError(code: RuleErrorCode, message: string): RuleError {
  return { code, message };
}
