import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../progress/progress';
import { mergeProfiles, type CloudProfile } from './merge';

const copy = (
  over: Partial<CloudProfile> & { xp?: number; ach?: Record<string, string>; claimed?: number[] },
) => ({
  v: 1 as const,
  updated: over.updated ?? 1,
  color: over.color ?? 0,
  showcase: { claimed: over.claimed ?? [], showcase: over.showcase?.showcase },
  progress: { ...emptyProgress(), xp: over.xp ?? 0, achievements: over.ach ?? {}, counted: [] },
});

describe('profile on two devices (accounts)', () => {
  it('no copy on the account yet: this device wins', () => {
    const l = copy({ xp: 50 });
    expect(mergeProfiles(l, null)).toBe(l);
  });

  it('more XP wins progress; achievements and claimed rewards are joined, earliest date kept', () => {
    const l = copy({ xp: 100, ach: { firstWin: '2026-12-02' }, claimed: [2] });
    const r = copy({ xp: 300, ach: { firstWin: '2026-12-01', veteran: '2026-12-03' }, claimed: [3] });
    const m = mergeProfiles(l, r);
    expect(m.progress.xp).toBe(300);
    expect(m.progress.achievements).toEqual({ firstWin: '2026-12-01', veteran: '2026-12-03' });
    expect(m.showcase.claimed).toEqual([2, 3]);
  });

  it('the newer copy decides colour and showcase', () => {
    const l = copy({ updated: 5, color: 2 });
    const r = copy({ updated: 9, color: 4 });
    expect(mergeProfiles(l, r).color).toBe(4);
    expect(mergeProfiles(r, l).color).toBe(4);
  });
});
