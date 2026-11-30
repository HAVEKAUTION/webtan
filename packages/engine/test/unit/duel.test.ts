import { describe, expect, it } from 'vitest';
import { checkInvariants, hardBot, heuristicBot, playBotGame, totalPoints } from '../../src';

describe('RULES §1.9 two players (duel)', () => {
  it('§1.9 duel games with the preset (15 points, discard above 9, friendly robber) finish cleanly', () => {
    for (const seed of ['duel-1', 'duel-2', 'duel-3']) {
      const r = playBotGame({
        seed,
        config: { playerCount: 2, victoryPoints: 15, discardLimit: 9, friendlyRobber: true },
        bots: [heuristicBot, hardBot],
      });
      expect(r.state.winner).not.toBeNull();
      expect(totalPoints(r.state, r.state.winner!)).toBeGreaterThanOrEqual(15);
      expect(checkInvariants(r.state)).toEqual([]);
    }
  });

  it('§1.9 plain two-player games (standard switches) finish cleanly too', () => {
    const r = playBotGame({ seed: 'duel-plain', config: { playerCount: 2 }, bots: [heuristicBot] });
    expect(r.state.winner).not.toBeNull();
    expect(checkInvariants(r.state)).toEqual([]);
  });
});
