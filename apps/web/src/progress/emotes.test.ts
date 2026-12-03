import { describe, expect, it } from 'vitest';
import { emoteHint, emotesOwned } from './emotes';
import { emptyProgress } from './progress';

describe('earned emotes (D193)', () => {
  it('a new player has the free ones only', () => {
    const own = emotesOwned(emptyProgress());
    expect(own.has('ahoy')).toBe(true);
    expect(own.has('sheep')).toBe(true);
    expect(own.has('crown')).toBe(false);
    expect(emoteHint('crown')).toMatch(/Win 10/);
    expect(emoteHint('ahoy')).toBeNull();
  });
  it('levels and achievements unlock the rest', () => {
    const p = {
      ...emptyProgress(),
      xp: 10_000,
      achievements: { firstWin: 'x', champion: 'x', thickSkin: 'x' },
    };
    const own = emotesOwned(p);
    for (const id of ['zzz', 'dice', 'trophy', 'crown', 'sneaky'] as const) expect(own.has(id)).toBe(true);
  });
  it('each islander is earned by winning on its kind of island', () => {
    expect(emotesOwned(emptyProgress()).has('farmer')).toBe(false);
    const p = { ...emptyProgress(), achievements: { win_plains: 'x', win_highlands: 'x' } };
    const own = emotesOwned(p);
    expect(own.has('farmer')).toBe(true);
    expect(own.has('miner')).toBe(true);
    expect(own.has('lumberjack')).toBe(false);
    expect(emoteHint('brickmaker')).toMatch(/badlands/);
  });
});
