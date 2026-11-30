import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@webtan/engine';
import { deltaBursts } from './deltas';

const prod = (player: number, grain: number): GameEvent => ({
  type: 'ResourcesProduced',
  player,
  resources: { lumber: 0, brick: 0, wool: 0, grain, ore: 0 },
});

describe('banner +/− chips (owner bug: flashing, looked like extra cards)', () => {
  const feed = [
    { id: 1, at: 1000, event: prod(0, 1) },
    { id: 2, at: 1000, event: prod(0, 1) },
    { id: 3, at: 1000, event: prod(1, 2) },
  ];

  it('totals one burst and keeps the same numbers and key while it is shown', () => {
    for (const now of [1100, 2000, 3000, 4000]) {
      const d = deltaBursts(feed, now, 3200);
      expect(d.get(0)).toEqual({ id: 2, items: [{ key: 'grain', n: 2 }] });
      expect(d.get(1)?.items).toEqual([{ key: 'grain', n: 2 }]);
    }
    expect(deltaBursts(feed, 4300, 3200).size).toBe(0);
  });

  it('a later roll starts a new burst instead of adding to the old one', () => {
    const later = [...feed, { id: 4, at: 3500, event: prod(0, 1) }];
    expect(deltaBursts(later, 3600, 3200).get(0)).toEqual({ id: 4, items: [{ key: 'grain', n: 1 }] });
  });
});
