/**
 * applyAction(state, action) → new state + events, or a typed RuleError. Never mutates its input and never
 * throws: handlers work on a private copy, so an error simply discards that copy.
 *
 * Phase transition table (keep accurate):
 *
 *   bidding --bidSeat (last bid)--> setup(r1, settlement) [the higher bid's seat first] (duel variant, §3.5)
 *   setup(r1, settlement) --buildSettlement--> setup(r1, road) --buildRoad--> setup(r1, settlement) [next seat]
 *                                                                       \--> setup(r2, settlement) [last seat]
 *   setup(r2, settlement) --buildSettlement (+starting resources)--> setup(r2, road)
 *   setup(r2, road) --buildRoad--> setup(r2, settlement) [previous seat] | preRoll [seat 0, turn 1]
 *   preRoll --rollDice ≠7--> main
 *   preRoll --rollDice =7--> discard (someone > limit) | moveRobber(seven)
 *   preRoll|main --playKnight--> moveRobber(knight)
 *   preRoll|main --playRoadBuilding--> roadBuilding --buildRoad×(1..2)--> preRoll|main (whichever it came from)
 *   preRoll|main --playYearOfPlenty|playMonopoly--> (same)
 *   discard --discard (last pending)--> moveRobber(seven)
 *   moveRobber --moveRobber--> steal (candidates) | preRoll|main (no candidates)
 *   steal --steal--> preRoll|main
 *   main --build/trade/buy/offer actions--> main
 *   main --endTurn--> preRoll [next seat]
 *   main --endTurn--> specialBuild [next seat builds] (5-6 players, §4.4, D267)
 *   specialBuild --endTurn ("Done")--> specialBuild [next builder] | preRoll [seat after the ender, new turn]
 *   specialBuild --buildRoad/buildSettlement/buildCity/buyDevCard--> specialBuild
 *   any --(active player reaches victoryPoints)--> gameOver
 *
 * "preRoll|main" = main if the dice have been rolled this turn, else preRoll.
 */
import { checkStalemate } from './rules/stalemate';
import type { Action, ActionType } from './actions';
import { ruleError, type ApplyResult, type RuleError } from './errors';
import { Rng } from './rng';
import { buildCity, buildRoad, buildSettlement, buyDevCard } from './rules/build';
import { cloneState, pointsToWin, totalPoints, type Ctx, type Handler } from './rules/common';
import { bidSeat } from './rules/bidding';
import { playKnight, playMonopoly, playRoadBuilding, playYearOfPlenty } from './rules/devcards';
import { discard, moveRobber, randomRobber, steal, stealRandom } from './rules/robber';
import { endTurn, rollDice } from './rules/roll';
import {
  bankTrade,
  cancelTrade,
  confirmTrade,
  proposeTrade,
  respondTrade,
  acceptCounter,
  counterTrade,
} from './rules/trade';
import type { GameState } from './state';
import { normaliseAction } from './validateAction';

const HANDLERS: { [T in ActionType]: Handler<T> } = {
  buildSettlement,
  buildRoad,
  buildCity,
  buyDevCard,
  rollDice,
  endTurn,
  discard,
  moveRobber,
  steal,
  randomRobber,
  stealRandom,
  bankTrade,
  playKnight,
  playRoadBuilding,
  playYearOfPlenty,
  playMonopoly,
  proposeTrade,
  respondTrade,
  confirmTrade,
  counterTrade,
  acceptCounter,
  cancelTrade,
  bidSeat,
};

/** RULES §11.2: the active player wins as soon as they have enough points during their turn. */
function checkWin(s: GameState, ctx: Ctx): void {
  const k = s.phase.kind;
  // §4.4: points reached while building between turns count at the start of that player's own turn
  if (k === 'setup' || k === 'bidding' || k === 'gameOver' || k === 'specialBuild') return;
  const p = s.turn.active;
  const points = totalPoints(s, p);
  if (points >= pointsToWin(s, p)) {
    s.phase = { kind: 'gameOver' };
    s.winner = p;
    s.tradeOffer = null;
    ctx.events.push({ type: 'GameWon', player: p, points });
  }
}

export function applyAction(state: GameState, action: Action): ApplyResult {
  if (state.phase.kind === 'gameOver')
    return { ok: false, error: ruleError('GAME_OVER', 'The game is over.') };
  const normalised = normaliseAction(state, action);
  if ('code' in normalised) return { ok: false, error: normalised };

  try {
    const draft = cloneState(state);
    const ctx: Ctx = { events: [], rng: new Rng(state.rng) };
    const handler = HANDLERS[normalised.type] as Handler<ActionType>;
    const err: RuleError | void = handler(draft, normalised as never, ctx);
    if (err) return { ok: false, error: err };
    draft.rng = ctx.rng.state;
    checkWin(draft, ctx);
    if (normalised.type === 'endTurn' && draft.phase.kind === 'preRoll') checkStalemate(draft, ctx);
    draft.actionCount = state.actionCount + 1;
    return { ok: true, state: draft, events: ctx.events };
  } catch (e) {
    return {
      ok: false,
      error: ruleError('INTERNAL_ERROR', `Engine bug: ${e instanceof Error ? e.message : String(e)}`),
    };
  }
}
