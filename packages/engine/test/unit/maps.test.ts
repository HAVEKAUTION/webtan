import { describe, expect, it } from 'vitest';
import { generateMap, resolveMap, standardTemplate } from '../../src/maps/generate';
import { classicMap, SPIRAL_NUMBERS, STANDARD_NUMBERS, STANDARD_TERRAINS } from '../../src/maps/standard';
import { DEFAULT_CONSTRAINTS, numberViolations, validateMap } from '../../src/maps/validate';
import type { ResolvedMapDef } from '../../src/maps/types';
import { hexKey, ring } from '../../src/geometry/hex';

function sorted<T>(xs: T[]): T[] {
  return [...xs].sort();
}

function expectStandardComponents(m: ResolvedMapDef) {
  expect(sorted(m.hexes.map((h) => h.terrain))).toEqual(sorted([...STANDARD_TERRAINS]));
  expect(m.hexes.flatMap((h) => (h.number === undefined ? [] : [h.number])).sort((a, b) => a - b)).toEqual([
    ...STANDARD_NUMBERS,
  ]);
  expect(m.ports).toHaveLength(9);
  expect(m.ports.filter((p) => p.type === 'any')).toHaveLength(4);
  for (const r of ['lumber', 'brick', 'wool', 'grain', 'ore']) {
    expect(m.ports.filter((p) => p.type === r)).toHaveLength(1);
  }
  for (const h of m.hexes) expect(h.number === undefined).toBe(h.terrain === 'desert');
}

describe('BOARD_GEOMETRY map validation', () => {
  it('classic map is valid and uses the standard components', () => {
    const m = classicMap();
    expect(validateMap(m)).toEqual({ ok: true, errors: [], warnings: [] });
    expectStandardComponents(m);
  });

  it('classic map has no adjacent red numbers and no adjacent identical numbers', () => {
    expect(numberViolations(classicMap(), { ...DEFAULT_CONSTRAINTS, pipBand: null })).toEqual([]);
  });

  it('rejects duplicates, bad terrain, bad numbers, desert numbers, missing numbers', () => {
    const base = classicMap();
    const dup = { ...base, hexes: [...base.hexes, base.hexes[0]!] };
    expect(validateMap(dup).errors.join()).toMatch(/twice/);
    const bad = JSON.parse(JSON.stringify(base)) as ResolvedMapDef;
    bad.hexes[0]!.terrain = 'lava' as never;
    bad.hexes[1]!.number = 7;
    bad.hexes[9]!.number = 6; // desert
    delete bad.hexes[2]!.number;
    const errs = validateMap(bad).errors.join('\n');
    expect(errs).toMatch(/invalid terrain/);
    expect(errs).toMatch(/invalid number 7/);
    expect(errs).toMatch(/desert must not have a number/);
    expect(errs).toMatch(/missing number/);
  });

  it('rejects ports not on the coast, on the sea, and sharing a vertex', () => {
    const base = classicMap();
    const inland = { ...base, ports: [{ q: 0, r: 0, dir: 0, type: 'any' as const }] };
    expect(validateMap(inland).errors.join()).toMatch(/not on the coast/);
    const sea = { ...base, ports: [{ q: 5, r: 5, dir: 0, type: 'any' as const }] };
    expect(validateMap(sea).errors.join()).toMatch(/not land/);
    // two adjacent coastal sides of the same corner hex share a vertex
    const sharing = {
      ...base,
      ports: [
        { q: 2, r: -2, dir: 0, type: 'any' as const },
        { q: 2, r: -2, dir: 5, type: 'any' as const },
      ],
    };
    expect(validateMap(sharing).errors.join()).toMatch(/share a vertex/);
  });

  it('warns (not errors) on a disconnected board', () => {
    const m: ResolvedMapDef = {
      id: 'islands',
      name: 'Islands',
      hexes: [
        { q: 0, r: 0, terrain: 'forest', number: 6 },
        { q: 3, r: 0, terrain: 'hills', number: 8 },
      ],
      ports: [],
    };
    const v = validateMap(m);
    expect(v.ok).toBe(true);
    expect(v.warnings).toContain('Board is not connected');
  });

  it('unresolved maps validate only with resolved:false', () => {
    expect(validateMap(standardTemplate()).ok).toBe(false);
    expect(validateMap(standardTemplate(), { resolved: false }).ok).toBe(true);
  });
});

describe('BOARD_GEOMETRY generators', () => {
  it('randomConstrained: constraints hold for 1,000 seeds', () => {
    let balanced = 0;
    for (let i = 0; i < 1000; i++) {
      const m = generateMap('randomConstrained', `seed-${i}`);
      expectStandardComponents(m);
      expect(numberViolations(m, { ...DEFAULT_CONSTRAINTS, pipBand: null })).toEqual([]);
      if (numberViolations(m, DEFAULT_CONSTRAINTS).length === 0) balanced++;
    }
    // Balance is the first constraint relaxed, but should essentially always be met.
    expect(balanced).toBeGreaterThan(990);
  });

  it('is deterministic per seed, varies between seeds', () => {
    expect(generateMap('randomConstrained', 'a')).toEqual(generateMap('randomConstrained', 'a'));
    expect(generateMap('randomConstrained', 'a')).not.toEqual(generateMap('randomConstrained', 'b'));
  });

  it('classicSpiral: numbers follow the spiral sequence from some corner, skipping the desert', () => {
    for (let i = 0; i < 50; i++) {
      const m = generateMap('classicSpiral', `spiral-${i}`);
      expectStandardComponents(m);
      const byKey = new Map(m.hexes.map((h) => [hexKey(h), h]));
      const matches = [0, 1, 2, 3, 4, 5].some((c) => {
        const seq = [...ring(2, c), ...ring(1, c), ...ring(0)]
          .map((h) => byKey.get(hexKey(h))!)
          .filter((h) => h.terrain !== 'desert')
          .map((h) => h.number);
        return JSON.stringify(seq) === JSON.stringify(SPIRAL_NUMBERS);
      });
      expect(matches).toBe(true);
    }
  });

  it('fullyRandom: valid standard components', () => {
    for (let i = 0; i < 50; i++) expectStandardComponents(generateMap('fullyRandom', `fr-${i}`));
  });

  it('resolveMap keeps fixed values and only fills random ones', () => {
    const t = standardTemplate();
    t.hexes[0] = { q: t.hexes[0]!.q, r: t.hexes[0]!.r, terrain: 'mountains', number: 12 };
    t.ports[0]!.type = 'ore';
    const m = resolveMap(t, 'fixed');
    expect(m.hexes[0]).toMatchObject({ terrain: 'mountains', number: 12 });
    expect(m.ports[0]!.type).toBe('ore');
    expect(validateMap(m).ok).toBe(true);
  });
});
