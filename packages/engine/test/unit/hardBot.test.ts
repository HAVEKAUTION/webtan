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

  it('beats Normal bots more often than an even share (24 games, seat rotated)', () => {
    let wins = 0;
    for (let i = 0; i < 24; i++) {
      const seat = i % 4;
      const bots = [0, 1, 2, 3].map((j) => (j === seat ? hardBot : heuristicBot));
      if (playBotGame({ seed: `hard-bench-${i}`, bots }).state.winner === seat) wins++;
    }
    // Even share would be 6. Measured ~30% over 400 games (tools/bench-bots.ts); keep a loose floor here.
    expect(wins).toBeGreaterThanOrEqual(5);
  });
});
