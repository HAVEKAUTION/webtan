import { describe, expect, it } from 'vitest';
import { climbMs, climbXp } from './XpClimb';

describe('XP bar climbing on the finish screen (D233)', () => {
  it('starts where you were and ends where you are now', () => {
    expect(climbXp(140, 217, 0)).toBe(140);
    expect(climbXp(140, 217, 1)).toBe(217);
    expect(climbXp(140, 217, 5)).toBe(217);
    expect(climbXp(140, 217, -1)).toBe(140);
  });
  it('eases out: most of the climb happens early', () => {
    expect(climbXp(0, 100, 0.5)).toBeGreaterThan(50);
  });
  it('takes longer for bigger gains, never too long', () => {
    expect(climbMs(10)).toBeLessThan(climbMs(100));
    expect(climbMs(10000)).toBeLessThanOrEqual(2600);
  });
});
