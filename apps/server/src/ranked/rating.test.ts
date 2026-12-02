import { describe, expect, it } from 'vitest';
import { START_RATING, cooldownMs, placements, rate } from './rating';

describe('ranked ratings (D148)', () => {
  it('equal players: the winner gains what the last place loses, and the total stays the same', () => {
    const after = rate([1, 2, 3, 4].map((place) => ({ rating: START_RATING, games: 20, place })));
    expect(after[0]).toBeGreaterThan(START_RATING);
    expect(after[3]).toBeLessThan(START_RATING);
    expect(after[0]! - START_RATING).toBe(START_RATING - after[3]!);
    expect(after.reduce((a, b) => a + b, 0)).toBeCloseTo(4 * START_RATING, -1);
  });
  it('beating stronger players is worth more than beating weaker ones', () => {
    const [upset] = rate([
      { rating: 1100, games: 20, place: 1 },
      { rating: 1400, games: 20, place: 2 },
    ]);
    const [expectedWin] = rate([
      { rating: 1400, games: 20, place: 1 },
      { rating: 1100, games: 20, place: 2 },
    ]);
    expect(upset! - 1100).toBeGreaterThan(expectedWin! - 1400);
  });
  it('new players move faster while provisional', () => {
    const fresh = rate([
      { rating: 1200, games: 0, place: 1 },
      { rating: 1200, games: 0, place: 2 },
    ]);
    const settled = rate([
      { rating: 1200, games: 30, place: 1 },
      { rating: 1200, games: 30, place: 2 },
    ]);
    expect(fresh[0]! - 1200).toBeGreaterThan(settled[0]! - 1200);
  });
  it('places: winner first, then by points with ties shared, anyone who abandoned last', () => {
    expect(placements([10, 7, 7, 5], 0, new Set())).toEqual([1, 2, 2, 4]);
    // seat 1 had more points but left: below everyone who stayed
    expect(placements([10, 9, 4, 3], 0, new Set([1]))).toEqual([1, 4, 2, 3]);
    expect(placements([10, 9, 4, 3], 0, new Set([1, 3]))).toEqual([1, 3, 2, 3]);
  });
  it('abandoning costs a ranked cooldown that doubles each time in a day, capped at a day', () => {
    expect(cooldownMs(0)).toBe(0);
    expect(cooldownMs(1)).toBe(15 * 60_000);
    expect(cooldownMs(2)).toBe(30 * 60_000);
    expect(cooldownMs(20)).toBe(24 * 3_600_000);
  });
});
