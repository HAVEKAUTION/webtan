import { describe, expect, it } from 'vitest';
import { seamlessLoop } from './synth';

describe('ambience loops have no seam (owner 2026-12-03: the sea was rough)', () => {
  it('the last sample flows into the first like any two neighbours', () => {
    // a random walk (like the sea's brown noise) whose end is far from its start
    const n = 48_000 + 4_000;
    const src = new Float32Array(n);
    let v = 0;
    for (let i = 0; i < n; i++) src[i] = v += i < n / 2 ? 0.001 : 0.0003;
    const out = seamlessLoop(src, 4_000);
    expect(out.length).toBe(48_000);
    const steps = Array.from({ length: out.length - 1 }, (_, i) => Math.abs(out[i + 1]! - out[i]!));
    const biggest = Math.max(...steps);
    expect(Math.abs(out[0]! - out[out.length - 1]!)).toBeLessThanOrEqual(biggest * 1.5);
    // without the blend the jump would be enormous
    expect(Math.abs(src[0]! - src[47_999]!)).toBeGreaterThan(biggest * 100);
  });
});
