import { describe, expect, it } from 'vitest';
import {
  SHELF,
  boardFairness,
  decodeMap,
  encodeMap,
  generateMap,
  generateShelfMap,
  heuristicBot,
  isMapKind,
  playBotGame,
  shelfShape,
  validateMap,
} from '../../src';

describe('map shelf (D215)', () => {
  it('has ten named maps, each drawn on the grid with unique ids', () => {
    expect(SHELF).toHaveLength(10);
    expect(new Set(SHELF.map((m) => m.id)).size).toBe(10);
    for (const m of SHELF) expect(shelfShape(m.rows).length).toBeGreaterThanOrEqual(15);
  });

  it('every map deals valid, fair boards, reproducible from the seed, new tiles per seed', () => {
    for (const m of SHELF) {
      let fair = 0;
      for (let i = 0; i < 20; i++) {
        const map = generateShelfMap(m.id, `t${i}`);
        expect(validateMap(map).ok).toBe(true);
        if (boardFairness(map, m.players[1]).rating === 'fair') fair++;
      }
      expect(fair, m.id).toBeGreaterThanOrEqual(18);
      expect(encodeMap(generateShelfMap(m.id, 'a'))).toBe(encodeMap(generateShelfMap(m.id, 'a')));
      expect(encodeMap(generateShelfMap(m.id, 'a'))).not.toBe(encodeMap(generateShelfMap(m.id, 'b')));
    }
  });

  it('a lake stays sea: no tile and no harbour on the Lagoon middle', () => {
    const map = generateShelfMap('lagoon', 'x');
    expect(map.hexes.some((h) => h.q === 0 && h.r === 0)).toBe(false);
    expect(map.hexes.some((h) => h.terrain === 'desert')).toBe(false);
  });

  it('shelf maps are map kinds, round-trip as board codes, and bots finish a game on each', () => {
    expect(isMapKind('shelf:lagoon')).toBe(true);
    expect(isMapKind('shelf:nowhere')).toBe(false);
    for (const m of SHELF) {
      const map = generateMap(`shelf:${m.id}`, 'g');
      expect(encodeMap(decodeMap(encodeMap(map))!)).toBe(encodeMap(map));
      const g = playBotGame({ seed: 'g', bots: [heuristicBot], map, config: { playerCount: m.players[1] } });
      expect(g.failure, m.id).toBeUndefined();
      expect(g.state.winner).not.toBeNull();
    }
  }, 120000);
});
