/**
 * What happens when a player's turn clock runs out (owner 2026-11-30: a visible turn timer). The game takes the
 * smallest step that moves things on and never spends the player's cards on their behalf: decline a trade,
 * roll, end the turn (or pass in the special building phase), discard the largest piles, let chance move the robber and pick the victim after a 7 (after a
 * Knight the normal bot chooses instead, RULES §6.5). Placement steps
 * that must happen (setup, Road Building) use the normal bot's choice. Pure and deterministic like every bot.
 */
import type { Action } from '../actions';
import { discardLargest, myHand, type Bot } from './common';
import { heuristicBot } from './heuristic';

export const timeoutAction: Bot = (view, legal, rng) => {
  const p = legal.player;
  // out of time to bid for the first seat: bid nothing (RULES §3.5)
  if (legal.canBid) return { type: 'bidSeat', player: p, points: 0 };
  if (legal.discardCount > 0)
    return { type: 'discard', player: p, resources: discardLargest(myHand(view), legal.discardCount) };
  if (legal.canRespondToTrade) return { type: 'respondTrade', player: p, accept: false };
  const ph = view.phase;
  // RULES §6.5: a Knight's robber is never left to chance; out of time, the game makes a sensible choice instead.
  const knight = (ph.kind === 'moveRobber' || ph.kind === 'steal') && ph.source === 'knight';
  if (knight) return heuristicBot(view, legal, rng);
  const step: Action | null =
    ph.kind === 'preRoll'
      ? { type: 'rollDice', player: p }
      : ph.kind === 'moveRobber'
        ? { type: 'randomRobber', player: p }
        : ph.kind === 'steal'
          ? { type: 'stealRandom', player: p }
          : ph.kind === 'specialBuild'
            ? { type: 'endTurn', player: p }
            : ph.kind === 'main'
              ? view.tradeOffer?.from === p
                ? { type: 'cancelTrade', player: p }
                : { type: 'endTurn', player: p }
              : null;
  return step ?? heuristicBot(view, legal, rng);
};
