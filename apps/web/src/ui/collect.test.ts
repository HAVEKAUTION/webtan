import { describe, expect, it } from 'vitest';
import { collectNote, countCollectables } from './collect';
import { emptyProgress } from '../progress/progress';
import { levelOf } from '../progress/progress';

describe('things to collect (owner 2026-12-04: notifications like gacha games)', () => {
  it('nothing waiting: no count, no note', () => {
    const c = countCollectables(emptyProgress(), [], [], [], 0);
    expect(c.total).toBe(0);
    expect(collectNote(c)).toBeNull();
  });

  it('counts unclaimed Voyage levels, unseen granted rewards and friend requests', () => {
    let xp = 0;
    while (levelOf(xp).level < 4) xp += 50;
    const p = { ...emptyProgress(), xp };
    const c = countCollectables(p, [2], ['founder', 'bugHunter'], ['founder'], 2);
    expect(c).toEqual({ voyage: 2, grants: 1, requests: 2, total: 5 });
    expect(collectNote(c)).toEqual({ text: '2 rewards to claim', tab: 'voyage' });
    expect(collectNote({ voyage: 0, grants: 1, requests: 0, total: 1 })?.tab).toBe('showcase');
    expect(collectNote({ voyage: 0, grants: 0, requests: 1, total: 1 })?.text).toBe('1 friend request');
  });
});
