/**
 * RULES §3.5 duel seat bidding (D221). Going first is worth a lot between two players, so each secretly bids how
 * many extra points they will need to win in exchange for the first seat. The higher bid starts and plays to that
 * many more points; the other plays to the normal target. Equal bids: a fair coin from the game RNG decides, and
 * the winner of the toss pays their bid. Then setup starts as usual (§3.2) from the first seat.
 */
import { ruleError } from '../errors';
import { Rng } from '../rng';
import type { Handler } from './common';

export const MAX_SEAT_BID = 5;

export const bidSeat: Handler<'bidSeat'> = (s, a, ctx) => {
  const ph = s.phase;
  if (ph.kind !== 'bidding')
    return ruleError('WRONG_PHASE', 'Bids are only made before setup in a bidding duel.');
  if (ph.bids[a.player] !== undefined) return ruleError('WRONG_PHASE', 'You have already bid.');
  if (!Number.isInteger(a.points) || a.points < 0 || a.points > MAX_SEAT_BID)
    return ruleError('INVALID_ACTION', `A bid is 0 to ${MAX_SEAT_BID} points.`);
  ph.bids[a.player] = a.points;
  ctx.events.push({ type: 'SeatBidPlaced', player: a.player });
  const ids = s.players.map((p) => p.id);
  if (ids.some((p) => ph.bids[p] === undefined)) return;
  const bids = ids.map((p) => ph.bids[p]!);
  const top = Math.max(...bids);
  const tied = ids.filter((p) => bids[p] === top);
  let first = tied[0]!;
  if (tied.length > 1) {
    const rng = new Rng(s.rng);
    first = tied[rng.int(tied.length)]!;
    s.rng = rng.state;
  }
  s.turnOrder = [first, ...ids.filter((p) => p !== first)];
  s.handicap = ids.map((p) => (p === first ? top : 0));
  s.phase = { kind: 'setup', round: 1, step: 'settlement' };
  s.turn = { ...s.turn, active: first };
  ctx.events.push({ type: 'SeatBidsRevealed', bids, first, tie: tied.length > 1 });
};
