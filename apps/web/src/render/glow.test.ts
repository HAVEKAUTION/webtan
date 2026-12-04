import { describe, expect, it } from 'vitest';
import { GLOW_MS, glowLevels } from './glow';

/** Plays frames the way the board does: one material level per tile, written only from glowLevels. */
function run(rolls: { at: number; hexes: number[] }[], until: number, tiles = 6) {
  const shown = new Array<number>(tiles).fill(0);
  let glow: { hexes: number[]; start: number } | null = null;
  for (let t = 0; t <= until; t += 16) {
    for (const r of rolls) if (r.at === t) glow = { hexes: r.hexes, start: t };
    if (glow) {
      const { levels, done } = glowLevels(glow, t, tiles);
      levels.forEach((v, i) => (shown[i] = v));
      if (done) glow = null;
    }
  }
  return shown;
}

describe('the roll glow never leaves a tile off-coloured (D254)', () => {
  it('a glow fades back to every tile its own colour', () => {
    expect(run([{ at: 0, hexes: [1, 4] }], GLOW_MS + 100)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('a new roll before the last glow faded: the earlier tiles go back too (the bug)', () => {
    // second roll 800 ms in, when the first two tiles were at their brightest
    expect(
      run(
        [
          { at: 0, hexes: [1, 4] },
          { at: 800, hexes: [2] },
        ],
        800 + GLOW_MS + 100,
      ),
    ).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('only the rolled tiles glow, and a robber-blocked or missing tile index is ignored', () => {
    const { levels } = glowLevels({ hexes: [0, 9], start: 0 }, GLOW_MS / 2, 3);
    expect(levels[0]).toBeGreaterThan(0.5);
    expect(levels.slice(1)).toEqual([0, 0]);
  });
});
