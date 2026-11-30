/**
 * What happens when a player's turn clock runs out (owner 2026-11-30: a visible turn timer). The game takes the
 * smallest step that moves things on and never spends the player's cards on their behalf: decline a trade,
 * roll, end the turn, discard the largest piles, let chance move the robber and pick the victim. Placement steps
 * that must happen (setup, Road Building) use the normal bot's choice. Pure and deterministic like every bot.
 */
import type { Action } from '../actions';
import { discardLargest, myHand, type Bot } from './common';
import { heuristicBot } from './heuristic';

export const timeoutAction: Bot = (view, legal, rng) => {
  const p = legal.player;
  if (legal.discardCount > 0)
    return { type: 'discard', player: p, resources: discardLargest(myHand(view), legal.discardCount) };
  if (legal.canRespondToTrade) return { type: 'respondTrade', player: p, accept: false };
  const ph = view.phase;
  const step: Action | null =
    ph.kind === 'preRoll'
      ? { type: 'rollDice', player: p }
      : ph.kind === 'moveRobber'
        ? { type: 'randomRobber', player: p }
        : ph.kind === 'steal'
          ? { type: 'stealRandom', player: p }
          : ph.kind === 'main'
            ? view.tradeOffer?.from === p
              ? { type: 'cancelTrade', player: p }
              : { type: 'endTurn', player: p }
            : null;
  return step ?? heuristicBot(view, legal, rng);
};
