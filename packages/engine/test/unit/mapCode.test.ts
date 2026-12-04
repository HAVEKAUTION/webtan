import { describe, expect, it } from 'vitest';
import { decodeMap, encodeMap, sameBoard } from '../../src/maps/code';
import { generateMap } from '../../src/maps/generate';
import { BIOME_IDS } from '../../src/maps/biomes';
import { classicMap } from '../../src/maps/standard';
import type { ResolvedMapDef } from '../../src/maps/types';

const key = (m: ResolvedMapDef) =>
  JSON.stringify({
    h: [...m.hexes].sort((a, b) => a.r - b.r || a.q - b.q),
    p: [...m.ports].sort((a, b) => a.r - b.r || a.q - b.q || a.dir - b.dir),
    r: m.robber ?? null,
  });

describe('map codes (D212)', () => {
  it('every generated board survives the round trip: kinds, biomes, both island sizes', () => {
    for (const size of ['standard', 'large'] as const)
      for (const biome of BIOME_IDS)
        for (const kind of ['randomConstrained', 'classicSpiral', 'fullyRandom'] as const)
          for (let s = 0; s < 5; s++) {
            const m = generateMap(kind, `seed${s}`, { biome, size });
            const back = decodeMap(encodeMap(m));
            expect(back, `${size} ${biome} ${kind} ${s}`).not.toBeNull();
            expect(key(back!)).toBe(key(m));
          }
  });

  it('the classic board, with its robber, round-trips; a standard code is short', () => {
    const m = classicMap();
    const code = encodeMap(m);
    expect(key(decodeMap(code)!)).toBe(key(m));
    expect(code.replace(/-/g, '').length).toBeLessThanOrEqual(40);
  });

  it('an own shape (a two-island board) round-trips', () => {
    const base = generateMap('randomConstrained', 'x');
    // move the island's left half two columns away: a different shape the presets don't know
    const own: ResolvedMapDef = {
      ...base,
      hexes: base.hexes.map((h) => (h.q < 0 ? { ...h, q: h.q - 3 } : h)),
      ports: base.ports.map((p) => (p.q < 0 ? { ...p, q: p.q - 3 } : p)),
    };
    const code = encodeMap(own);
    const back = decodeMap(code);
    // D215: this once allowed a refusal, which hid that no own-shape code ever decoded
    expect(back).not.toBeNull();
    expect(key(back!)).toBe(key(own));
    expect(sameBoard(back!, own)).toBe(true);
  });

  it('typing is forgiving: lower case, spaces, O for zero, I or L for one', () => {
    const code = encodeMap(generateMap('randomConstrained', 'abc'));
    const sloppy = code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l');
    expect(decodeMap(sloppy)).not.toBeNull();
  });

  it('a mistyped character or nonsense is refused, not turned into some other board', () => {
    const code = encodeMap(generateMap('randomConstrained', 'abc')).replace(/-/g, '');
    let refused = 0;
    for (let i = 0; i < code.length; i++) {
      const c = code[i] === 'A' ? 'B' : 'A';
      if (decodeMap(code.slice(0, i) + c + code.slice(i + 1)) === null) refused++;
    }
    expect(refused).toBe(code.length);
    expect(decodeMap('')).toBeNull();
    expect(decodeMap('hello world')).toBeNull();
    expect(decodeMap('ZZZZZ-ZZZZZ-ZZZZZ')).toBeNull();
  });
});
