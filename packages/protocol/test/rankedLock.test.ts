import { describe, expect, it } from 'vitest';
import { RANKED_MIN_GAMES, rankedLock } from '../src/publishing';

describe('ranked opens after 3 finished games (D226)', () => {
  it('closed before, open from the third game, and says how many are left', () => {
    expect(RANKED_MIN_GAMES).toBe(3);
    expect(rankedLock(0)).toMatch(/3 more to go/);
    expect(rankedLock(2)).toMatch(/1 more to go/);
    expect(rankedLock(3)).toBeNull();
    expect(rankedLock(0, 0)).toBeNull();
  });
});
