import { describe, expect, it } from 'vitest';
import { checkInvariants, generateMap, heuristicBot, playBotGame, viewFor } from '../../src';
import { ROLL_HISTORY } from '../../src/rules/roll';

describe('roll history (D225)', () => {
  it('keeps the last rolls in order, who rolled each, and agrees with the roll counts', () => {
    const g = playBotGame({
      seed: 'hist-1',
      bots: [heuristicBot],
      map: generateMap('randomConstrained', 'hist-1'),
      config: { playerCount: 4 },
      check: (s) => checkInvariants(s)[0] ?? null,
    });
    expect(g.failure).toBeUndefined();
    const recent = g.state.stats.recent!;
    const total = g.state.stats.rolls.reduce((a, b) => a + b, 0);
    expect(recent).toHaveLength(Math.min(ROLL_HISTORY, total));
    for (const [p, t] of recent) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(4);
      expect(t).toBeGreaterThanOrEqual(2);
      expect(t).toBeLessThanOrEqual(12);
    }
    // turns go round in order, so consecutive rolls are by consecutive seats
    const order = g.state.turnOrder;
    for (let i = 1; i < recent.length; i++)
      expect(order.indexOf(recent[i]![0])).toBe((order.indexOf(recent[i - 1]![0]) + 1) % 4);
    expect(viewFor(g.state, 0).stats.recent).toEqual(recent);
  });
});
