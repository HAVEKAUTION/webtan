/**
 * Biomes (owner request 2026-11-30): named terrain mixes for the random island, so a game can be "brick-rich
 * desert" or "lumber-heavy jungle". A biome only changes how many of each tile are dealt; numbers, harbours and
 * all rules are unchanged. Later these become scenario presets (and possibly ranked rotations).
 */
import type { Terrain } from '../types';

export interface Biome {
  id: string;
  name: string;
  /** One line for the menu. */
  blurb: string;
  /** Tiles dealt onto the 19-hex island. Must sum to 19. */
  tiles: Record<Terrain, number>;
}

export const BIOMES = {
  standard: {
    id: 'standard',
    name: 'Temperate isle',
    blurb: 'The usual mix: nothing too rare.',
    tiles: { forest: 4, pasture: 4, fields: 4, hills: 3, mountains: 3, desert: 1 },
  },
  badlands: {
    id: 'badlands',
    name: 'Sunbaked badlands',
    blurb: 'Clay everywhere, three deserts; lumber and wool are scarce.',
    tiles: { forest: 2, pasture: 2, fields: 3, hills: 6, mountains: 3, desert: 3 },
  },
  jungle: {
    id: 'jungle',
    name: 'Deep jungle',
    blurb: 'Timber for days; ore and brick are hard to find.',
    tiles: { forest: 7, pasture: 4, fields: 3, hills: 2, mountains: 2, desert: 1 },
  },
  highlands: {
    id: 'highlands',
    name: 'Iron highlands',
    blurb: 'Mountains and quarries; wool is precious.',
    tiles: { forest: 3, pasture: 2, fields: 4, hills: 4, mountains: 5, desert: 1 },
  },
  plains: {
    id: 'plains',
    name: 'Golden plains',
    blurb: 'Grain and sheep galore; building materials run thin.',
    tiles: { forest: 3, pasture: 5, fields: 6, hills: 2, mountains: 2, desert: 1 },
  },
} as const satisfies Record<string, Biome>;

export type BiomeId = keyof typeof BIOMES;
export const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];

export function isBiomeId(x: unknown): x is BiomeId {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(BIOMES, x);
}

/** The biome's tiles as a flat list, in a fixed order (the generator shuffles it with the map RNG). */
export function biomeTerrains(id: BiomeId): Terrain[] {
  const t = BIOMES[id].tiles as Record<Terrain, number>;
  return (Object.keys(t) as Terrain[]).flatMap((terrain) => Array<Terrain>(t[terrain]).fill(terrain));
}
