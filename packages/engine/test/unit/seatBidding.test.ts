import { describe, expect, it } from 'vitest';
import {
  actorsFor,
  checkInvariants,
  generateMap,
  heuristicBot,
  legalActions,
  playBotGame,
  pointsToWin,
  totalPoints,
  viewFor,
} from '../../src';
import { act, actEvents, expectError, newGame } from '../helpers';

const duel = () => newGame({ playerCount: 2, seatBidding: true, victoryPoints: 15, discardLimit: 9 });

describe('RULES §3.5 duel seat bidding (D221)', () => {
  it('§3.5 a bidding duel starts with both players bidding; other tables never bid', () => {
    const s = duel();
    expect(s.phase.kind).toBe('bidding');
    expect(actorsFor(s)).toEqual([0, 1]);
    expect(legalActions(s, 0).canBid).toBe(true);
    expect(newGame({ seatBidding: true }).phase.kind).toBe('setup');
    expect(newGame({ playerCount: 2 }).phase.kind).toBe('setup');
  });

  it('§3.5 a bid stays secret from the other player until both are in, and can only be made once', () => {
    const s = act(duel(), { type: 'bidSeat', player: 0, points: 3 });
    const ph1 = viewFor(s, 1).phase;
    expect(ph1.kind === 'bidding' && ph1.bids[0]).toBe(-1);
    const ph0 = viewFor(s, 0).phase;
    expect(ph0.kind === 'bidding' && ph0.bids[0]).toBe(3);
    expect(actorsFor(s)).toEqual([1]);
    expectError(s, { type: 'bidSeat', player: 0, points: 1 }, 'WRONG_PHASE');
    expectError(s, { type: 'bidSeat', player: 1, points: 9 }, 'INVALID_ACTION');
  });

  it('§3.5 the higher bid goes first and plays to that many more points', () => {
    let s = act(duel(), { type: 'bidSeat', player: 0, points: 1 });
    const r = actEvents(s, { type: 'bidSeat', player: 1, points: 3 });
    s = r.state;
    expect(r.events.at(-1)).toMatchObject({ type: 'SeatBidsRevealed', bids: [1, 3], first: 1, tie: false });
    expect(s.turnOrder).toEqual([1, 0]);
    expect(s.turn.active).toBe(1);
    expect(s.phase).toMatchObject({ kind: 'setup', round: 1, step: 'settlement' });
    expect(pointsToWin(s, 1)).toBe(18);
    expect(pointsToWin(s, 0)).toBe(15);
    expect(viewFor(s, 0).handicap).toEqual([0, 3]);
  });

  it('§3.5 equal bids: the game RNG picks the first seat, the same way every replay, and it pays the bid', () => {
    const run = () => {
      const s = act(act(duel(), { type: 'bidSeat', player: 0, points: 2 }), {
        type: 'bidSeat',
        player: 1,
        points: 2,
      });
      return s;
    };
    const a = run();
    const b = run();
    expect(a.turnOrder).toEqual(b.turnOrder);
    expect(a.handicap![a.turnOrder[0]!]).toBe(2);
    expect(a.handicap![a.turnOrder[1]!]).toBe(0);
  });

  it('bots bid, then play duels to the end; the first seat needs its extra points to win', () => {
    for (const seed of ['b1', 'b2', 'b3', 'b4']) {
      const g = playBotGame({
        seed,
        bots: [heuristicBot],
        map: generateMap('randomConstrained', seed),
        config: { playerCount: 2, seatBidding: true, victoryPoints: 15, discardLimit: 9 },
        check: (s) => checkInvariants(s)[0] ?? null,
      });
      expect(g.failure).toBeUndefined();
      const w = g.state.winner!;
      expect(totalPoints(g.state, w)).toBeGreaterThanOrEqual(pointsToWin(g.state, w));
      expect(g.state.handicap).toBeDefined();
    }
  });
});
