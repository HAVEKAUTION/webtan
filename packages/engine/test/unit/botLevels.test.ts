import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, heuristicBot, isBotLevel, playBotGame, type BotLevel } from '../../src/index';

/** Wins for a Hard-strength player (heuristicBot) against three bots of one level, out of n games. */
function wins(level: BotLevel, n: number) {
  let w = 0;
  for (let i = 0; i < n; i++) {
    const seat = i % 4;
    const r = playBotGame({
      seed: `levels-${i}`,
      bots: [0, 1, 2, 3].map((j) => (j === seat ? heuristicBot : BOT_LEVELS[level])),
    });
    expect(r.state.winner).not.toBeNull(); // every level finishes its games
    if (r.state.winner === seat) w++;
  }
  return w;
}

describe('bot difficulty (owner 2026-12-05: four levels, Easy really easy; D195)', () => {
  it('four levels, in order', () => {
    expect(Object.keys(BOT_LEVELS)).toEqual(['easy', 'normal', 'hard', 'expert']);
    expect(isBotLevel('expert')).toBe(true);
    expect(isBotLevel('toString')).toBe(false);
  });

  it('Easy is clearly weaker than Normal (a decent player nearly always beats three Easy bots)', () => {
    const easy = wins('easy', 24);
    const normal = wins('normal', 24);
    expect(easy).toBeGreaterThanOrEqual(20);
    expect(easy).toBeGreaterThan(normal);
  }, 120_000);
});
