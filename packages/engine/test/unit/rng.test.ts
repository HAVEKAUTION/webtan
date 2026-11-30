import { describe, expect, it } from 'vitest';
import { Rng, seedRng } from '../../src/rng';

describe('seeded RNG', () => {
  it('same seed → same sequence; different seeds diverge', () => {
    const a = new Rng(seedRng('hello'));
    const b = new Rng(seedRng('hello'));
    const c = new Rng(seedRng('hellp'));
    const sa = Array.from({ length: 20 }, () => a.nextU32());
    const sb = Array.from({ length: 20 }, () => b.nextU32());
    const sc = Array.from({ length: 20 }, () => c.nextU32());
    expect(sa).toEqual(sb);
    expect(sa).not.toEqual(sc);
  });

  it('state is serialisable and resumes exactly', () => {
    const a = new Rng(seedRng('x'));
    a.nextU32();
    const saved = JSON.parse(JSON.stringify(a.state));
    const b = new Rng(saved);
    expect(b.nextU32()).toBe(a.nextU32());
  });

  it('does not mutate the state it was created from', () => {
    const s = seedRng('frozen');
    const copy = [...s];
    const r = new Rng(Object.freeze(s));
    r.nextU32();
    expect([...s]).toEqual(copy);
  });

  it('die() is in 1..6 and roughly uniform', () => {
    const r = new Rng(seedRng('dice'));
    const hist = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) hist[r.die()]!++;
    expect(hist[0]).toBe(0);
    for (let f = 1; f <= 6; f++) {
      expect(hist[f]).toBeGreaterThan(9400);
      expect(hist[f]).toBeLessThan(10600);
    }
  });

  it('shuffle returns a permutation and leaves input alone', () => {
    const r = new Rng(seedRng('shuffle'));
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = r.shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort()).toEqual(input);
  });

  it('int rejects bad bounds', () => {
    const r = new Rng(seedRng('b'));
    expect(() => r.int(0)).toThrow();
    expect(() => r.int(1.5)).toThrow();
  });
});
