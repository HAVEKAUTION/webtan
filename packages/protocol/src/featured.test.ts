import { describe, expect, it } from 'vitest';
import { boardFairness, generateMap, isMapKind } from '@webtan/engine';
import { FEATURED_ROTATION, featuredRanked } from './index';

const DAY = 24 * 60 * 60 * 1000;

describe('featured ranked map (D218)', () => {
  it('changes every fortnight, in order, and says when', () => {
    const start = Date.UTC(2026, 10, 30);
    const a = featuredRanked(start + DAY);
    expect(a.mapKind).toBe(FEATURED_ROTATION[0]);
    expect(a.endsAt).toBe(start + 14 * DAY);
    expect(a.next).toBe(FEATURED_ROTATION[1]);
    expect(featuredRanked(start + 13.9 * DAY).mapKind).toBe(FEATURED_ROTATION[0]);
    expect(featuredRanked(start + 14 * DAY).mapKind).toBe(FEATURED_ROTATION[1]);
    // wraps round, and dates before the start still give a map
    expect(featuredRanked(start + 14 * FEATURED_ROTATION.length * DAY).mapKind).toBe(FEATURED_ROTATION[0]);
    expect(isMapKind(featuredRanked(start - 3 * DAY).mapKind)).toBe(true);
  });
  it('every map in the rotation is a real map and plays fair for 3 and 4', () => {
    for (const k of FEATURED_ROTATION) {
      expect(isMapKind(k)).toBe(true);
      for (const players of [3, 4]) {
        let fair = 0;
        for (let i = 0; i < 20; i++)
          if (boardFairness(generateMap(k, `r${i}`), players).rating === 'fair') fair++;
        expect(fair, `${k} ${players}`).toBeGreaterThanOrEqual(18);
      }
    }
  });
});
