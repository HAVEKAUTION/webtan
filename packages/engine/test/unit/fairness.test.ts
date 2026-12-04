import { describe, expect, it } from 'vitest';
import { boardFairness } from '../../src/maps/fairness';
import { generateMap, sameTerrainPairs } from '../../src/maps/generate';
import { BIOME_IDS } from '../../src/maps/biomes';
import { classicMap } from '../../src/maps/standard';
import { validateMap } from '../../src/maps/validate';

describe('fairness meter (D213)', () => {
  it('the classic layout is fair, with nothing to say', () => {
    const f = boardFairness(classicMap());
    expect(f.rating).toBe('fair');
    expect(f.notes).toEqual([]);
  });

  it('balanced random boards are almost always fair; anything-goes boards mostly are not', () => {
    let fairBalanced = 0;
    let fairWild = 0;
    for (let i = 0; i < 200; i++) {
      if (boardFairness(generateMap('randomConstrained', `f${i}`)).rating === 'fair') fairBalanced++;
      if (boardFairness(generateMap('fullyRandom', `f${i}`)).rating === 'fair') fairWild++;
    }
    expect(fairBalanced).toBeGreaterThan(190);
    expect(fairWild).toBeLessThan(60);
  });

  it('touching 6s and 8s are named in plain words', () => {
    const m = generateMap('randomConstrained', 'x');
    // put two 8s side by side: take any two neighbouring numbered tiles
    const a = m.hexes.findIndex((h) => h.number !== undefined && h.q === 0 && h.r === 0);
    const b = m.hexes.findIndex((h) => h.number !== undefined && h.q === 1 && h.r === 0);
    const hexes = m.hexes.map((h, i) => (i === a || i === b ? { ...h, number: 8 } : h));
    const f = boardFairness({ ...m, hexes });
    expect(f.notes.join(' ')).toMatch(/6 and an 8 touch|6s and 8s touch/);
  });

  it('is the same every time for the same board', () => {
    const m = generateMap('fullyRandom', 'same');
    expect(boardFairness(m)).toEqual(boardFairness(m));
  });
});

describe('spread island (D213)', () => {
  it('keeps the same terrain apart better than plain random, is valid, and is reproducible', () => {
    let spread = 0;
    let plain = 0;
    for (let i = 0; i < 30; i++) {
      const s = generateMap('spread', `s${i}`);
      expect(validateMap(s).ok).toBe(true);
      spread += sameTerrainPairs(s);
      plain += sameTerrainPairs(generateMap('randomConstrained', `s${i}`));
    }
    expect(spread).toBeLessThan(plain / 3);
    expect(generateMap('spread', 'a')).toEqual(generateMap('spread', 'a'));
    for (const biome of BIOME_IDS)
      expect(validateMap(generateMap('spread', 'b', { biome, size: 'large' })).ok).toBe(true);
  });
});
