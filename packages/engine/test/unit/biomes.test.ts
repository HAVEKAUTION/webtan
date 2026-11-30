import { describe, expect, it } from 'vitest';
import {
  BIOMES,
  BIOME_IDS,
  TERRAINS,
  createGame,
  generateMap,
  playBotGame,
  heuristicBot,
  validateMap,
} from '../../src';

describe('BOARD_GEOMETRY Generators: biomes', () => {
  it('every biome deals exactly 19 tiles', () => {
    for (const id of BIOME_IDS) {
      const sum = Object.values(BIOMES[id].tiles).reduce((a: number, b: number) => a + b, 0);
      expect(sum, id).toBe(19);
    }
  });

  it('a biome island has exactly the biome tile mix, is valid and is reproducible', () => {
    for (const id of BIOME_IDS) {
      for (const kind of ['randomConstrained', 'fullyRandom', 'classicSpiral', 'classic'] as const) {
        for (let i = 0; i < 5; i++) {
          const map = generateMap(kind, `b-${i}`, { biome: id });
          expect(validateMap(map).ok, `${id}/${kind}`).toBe(true);
          if (kind === 'classic' && id === 'standard') continue; // the fixed layout
          const counts = Object.fromEntries(
            TERRAINS.map((t) => [t, map.hexes.filter((h) => h.terrain === t).length]),
          );
          expect(counts, `${id}/${kind}`).toEqual(BIOMES[id].tiles);
          expect(generateMap(kind, `b-${i}`, { biome: id })).toEqual(map);
        }
      }
    }
  });

  it('the standard biome gives the same map as before biomes existed', () => {
    expect(generateMap('randomConstrained', 'seed-x', { biome: 'standard' })).toEqual(
      generateMap('randomConstrained', 'seed-x'),
    );
  });

  it('unknown biomes are rejected', () => {
    expect(() => generateMap('randomConstrained', 's', { biome: 'moon' as never })).toThrow(/biome/);
  });

  it('bot games finish on every biome', () => {
    for (const id of BIOME_IDS) {
      createGame({ playerCount: 4 }, generateMap('randomConstrained', `play-${id}`, { biome: id }), 'x');
      const r = playBotGame({
        seed: `biome-${id}`,
        biome: id,
        bots: [heuristicBot, heuristicBot, heuristicBot, heuristicBot],
      });
      expect(r.failure, id).toBeUndefined();
      expect(r.state.winner, id).not.toBeNull();
    }
  });
});
