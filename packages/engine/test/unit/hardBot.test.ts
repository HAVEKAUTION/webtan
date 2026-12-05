import { describe, expect, it } from 'vitest';
import { checkInvariants, hardBot, heuristicBot, playBotGame } from '../../src';

describe('Hard bot', () => {
  it('plays legal, complete games against Normal bots', () => {
    for (const seed of ['hard-1', 'hard-2', 'hard-3']) {
      const r = playBotGame({ seed, bots: [hardBot, heuristicBot, heuristicBot, heuristicBot] });
      expect(r.state.winner).not.toBeNull();
      expect(checkInvariants(r.state)).toEqual([]);
    }
  });

  it('wins clearly more than an even share against three Normal bots (400 games, seat rotated, D143)', () => {
    let wins = 0;
    for (let i = 0; i < 400; i++) {
      const seat = i % 4;
      const bots = [0, 1, 2, 3].map((j) => (j === seat ? hardBot : heuristicBot));
      if (playBotGame({ seed: `hard-bench-${i}`, bots }).state.winner === seat) wins++;
    }
    // Even share is 25% (100). Measured 34% over 2,000 games (tools/bench-bots.ts); floor at 30%.
    expect(wins).toBeGreaterThanOrEqual(120);
    // fixed seeds, so the result never changes; only the time does, and a busy machine took it past the default
  }, 120_000);
});
