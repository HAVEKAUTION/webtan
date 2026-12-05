import { describe, expect, it } from 'vitest';
import { TOMBSTONE_MS, cleanKept, mergeKept } from './keep';

const NOW = 1_800_000_000_000;

describe('islands and rule sets follow the account (D261)', () => {
  it('the newer change of each item wins, newest first', () => {
    const a = [
      { id: 'x', updated: 5, data: { name: 'old' } },
      { id: 'y', updated: 9, data: { name: 'y' } },
    ];
    const b = [{ id: 'x', updated: 7, data: { name: 'new' } }];
    expect(mergeKept(a, b, 'islands', NOW)).toEqual([
      { id: 'y', updated: 9, data: { name: 'y' } },
      { id: 'x', updated: 7, data: { name: 'new' } },
    ]);
  });

  it('a deletion beats an older copy, so an offline device cannot bring the item back', () => {
    const merged = mergeKept(
      [{ id: 'x', updated: NOW - 10, data: { name: 'x' } }],
      [{ id: 'x', updated: NOW - 5, deleted: true }],
      'islands',
      NOW,
    );
    expect(merged).toEqual([{ id: 'x', updated: NOW - 5, deleted: true }]);
  });

  it('old deletions are forgotten and the list is capped per kind', () => {
    const old = { id: 'gone', updated: NOW - TOMBSTONE_MS - 1, deleted: true as const };
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, updated: i, data: { name: `${i}` } }));
    const merged = mergeKept([old, ...many], [], 'rulesets', NOW);
    expect(merged).toHaveLength(20);
    expect(merged[0]!.id).toBe('r29');
  });

  it('only well-formed lists are accepted', () => {
    expect(cleanKept([{ id: 'a', updated: 1, data: { name: 'a' } }], 'islands')).toHaveLength(1);
    expect(cleanKept([{ id: 'a b', updated: 1, data: {} }], 'islands')).toBeNull();
    expect(cleanKept([{ id: 'a', updated: -1, data: {} }], 'islands')).toBeNull();
    expect(cleanKept([{ id: 'a', updated: 1 }], 'islands')).toBeNull();
    expect(cleanKept([{ id: 'a', updated: 1, data: { big: 'x'.repeat(50_000) } }], 'rulesets')).toBeNull();
    expect(cleanKept('nope', 'islands')).toBeNull();
  });
});
