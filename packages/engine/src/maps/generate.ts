/**
 * Map generators (BOARD_GEOMETRY.md "Generators"). All are reproducible from a seed string.
 * The map RNG is derived from `${seed}#map`, so it is independent of the in-game RNG stream.
 */
import { hexKey, ring } from '../geometry/hex';
import { Rng, seedRng } from '../rng';
import type { PortType, Terrain } from '../types';
import {
  SPIRAL_NUMBERS,
  STANDARD_NUMBERS,
  STANDARD_PORTS,
  STANDARD_SHAPE,
  STANDARD_TERRAINS,
  classicMap,
  standardPortSlots,
} from './standard';
import { BIOMES, biomeTerrains, isBiomeId, type BiomeId } from './biomes';
import { LARGE_NUMBERS, LARGE_PORTS, LARGE_SHAPE, largePortSlots, scaleTerrains } from './large';
import type { MapDef, MapKind, NumberPlacement, ResolvedMapDef } from './types';
import { DEFAULT_CONSTRAINTS, numberViolations, validateMap, type NumberConstraints } from './validate';

const MAX_ATTEMPTS_PER_LEVEL = 3000;

/** Repeats/truncates a pool to the length needed. */
function poolOf<T>(pool: readonly T[], n: number): T[] {
  return Array.from({ length: n }, (_, i) => pool[i % pool.length] as T);
}

/** The standard island with every field random. */
export function standardTemplate(): MapDef {
  return {
    id: 'standard-random',
    name: 'Random island',
    hexes: STANDARD_SHAPE.map((h) => ({ q: h.q, r: h.r, terrain: 'random', number: 'random' })),
    ports: standardPortSlots().map((s) => ({ ...s, type: 'random' })),
  };
}

/** The 30-tile island for 5–6 players, every field random. */
export function largeTemplate(): MapDef {
  return {
    id: 'large-random',
    name: 'Large island',
    hexes: LARGE_SHAPE.map((h) => ({ q: h.q, r: h.r, terrain: 'random', number: 'random' })),
    ports: largePortSlots().map((s) => ({ ...s, type: 'random' })),
  };
}

/** Island size for a player count: 5–6 players need the large island. */
export type MapSize = 'standard' | 'large';
/** Island size: 'auto' picks the large island for 5–6 players (RULES §1.8); any table may choose either. */
export type IslandChoice = 'auto' | MapSize;
export function mapSizeFor(playerCount: number, choice: IslandChoice = 'auto'): MapSize {
  if (choice !== 'auto') return choice;
  return playerCount > 4 ? 'large' : 'standard';
}

/** Constraint relaxation order when a board can't be found: balance first, then identical, then red. */
const RELAXATION: NumberConstraints[] = [
  DEFAULT_CONSTRAINTS,
  { ...DEFAULT_CONSTRAINTS, pipBand: null },
  { noAdjacentRed: true, noAdjacentIdentical: false, pipBand: null },
  { noAdjacentRed: false, noAdjacentIdentical: false, pipBand: null },
];

/**
 * Fills every 'random' field in a map from the standard component pools (repeated for bigger maps).
 * Fixed values already in the map are kept and do not shrink the pools.
 */
export function resolveMap(
  def: MapDef,
  seed: string,
  placement: NumberPlacement = 'randomConstrained',
  terrainPool: readonly Terrain[] = STANDARD_TERRAINS,
  pools: { numbers: readonly number[]; ports: readonly PortType[] } = {
    numbers: STANDARD_NUMBERS,
    ports: STANDARD_PORTS,
  },
): ResolvedMapDef {
  const rng = new Rng(seedRng(`${seed}#map`));

  const randomTerrainIdx = def.hexes.flatMap((h, i) => (h.terrain === 'random' ? [i] : []));
  const terrains = rng.shuffle(poolOf(terrainPool, randomTerrainIdx.length));
  const withTerrain = def.hexes.map((h) => ({ ...h }));
  randomTerrainIdx.forEach((hi, j) => (withTerrain[hi]!.terrain = terrains[j] as Terrain));

  const portIdx = def.ports.flatMap((p, i) => (p.type === 'random' ? [i] : []));
  const portTypes = rng.shuffle(poolOf(pools.ports, portIdx.length));
  const ports = def.ports.map((p) => ({ ...p }));
  portIdx.forEach((pi, j) => (ports[pi]!.type = portTypes[j] as PortType));

  // Desert never gets a number; other hexes needing one get 'random'.
  const base: ResolvedMapDef = {
    id: def.id,
    name: def.name,
    hexes: withTerrain.map((h) => {
      const terrain = h.terrain as Terrain;
      if (terrain === 'desert') return { q: h.q, r: h.r, terrain };
      return { q: h.q, r: h.r, terrain, number: typeof h.number === 'number' ? h.number : NaN };
    }),
    ports: ports.map((p) => ({ ...p, type: p.type as PortType })),
    ...(def.robber ? { robber: def.robber } : {}),
  };
  const needIdx = base.hexes.flatMap((h, i) => (h.number !== undefined && Number.isNaN(h.number) ? [i] : []));
  const pool = poolOf(pools.numbers, needIdx.length);

  const assign = (nums: readonly number[]): ResolvedMapDef => {
    const hexes = base.hexes.map((h) => ({ ...h }));
    needIdx.forEach((hi, j) => (hexes[hi]!.number = nums[j]!));
    return { ...base, hexes };
  };

  if (needIdx.length === 0) return base;

  if (placement === 'classicSpiral') {
    const spiral = spiralOrder(base, rng);
    if (spiral) return spiral;
    placement = 'randomConstrained';
  }
  if (placement === 'fullyRandom') return assign(rng.shuffle(pool));

  let last = assign(pool);
  for (const constraints of RELAXATION) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_LEVEL; attempt++) {
      last = assign(rng.shuffle(pool));
      if (numberViolations(last, constraints).length === 0) return last;
    }
  }
  return last;
}

/**
 * Traditional spiral: outer ring from a random corner, then inner ring, then centre, skipping the desert.
 * Only defined for the standard 19-hex shape with all numbers random; returns null otherwise.
 */
function spiralOrder(base: ResolvedMapDef, rng: Rng): ResolvedMapDef | null {
  const keys = new Set(base.hexes.map(hexKey));
  const standard = STANDARD_SHAPE.every((h) => keys.has(hexKey(h))) && keys.size === STANDARD_SHAPE.length;
  if (!standard) return null;
  const nonDesert = base.hexes.filter((h) => h.terrain !== 'desert').length;
  if (nonDesert !== SPIRAL_NUMBERS.length) return null;
  const corner = rng.int(6);
  const order = [...ring(2, corner), ...ring(1, corner), ...ring(0)].map(hexKey);
  const hexes = base.hexes.map((h) => ({ ...h }));
  const byKey = new Map(hexes.map((h) => [hexKey(h), h]));
  let n = 0;
  for (const k of order) {
    const h = byKey.get(k)!;
    if (h.terrain === 'desert') continue;
    h.number = SPIRAL_NUMBERS[n++]!;
  }
  return { ...base, hexes };
}

/**
 * Builds a complete, validated map of the given kind. A biome other than 'standard' changes the tile mix of a
 * random island (the fixed classic layout ignores it, and the spiral falls back to random numbers if the
 * number of deserts differs).
 */
export function generateMap(
  kind: MapKind,
  seed: string,
  opts: { biome?: BiomeId; size?: MapSize } = {},
): ResolvedMapDef {
  const biome = opts.biome ?? 'standard';
  if (!isBiomeId(biome)) throw new Error(`Unknown biome "${String(biome)}"`);
  let map: ResolvedMapDef;
  if (opts.size === 'large') {
    // no fixed layout or spiral for the large island: numbers are placed randomly with the usual constraints
    const placement: NumberPlacement = kind === 'fullyRandom' ? 'fullyRandom' : 'randomConstrained';
    map = resolveMap(
      largeTemplate(),
      seed,
      placement,
      scaleTerrains(biomeTerrains(biome), LARGE_SHAPE.length),
      {
        numbers: LARGE_NUMBERS,
        ports: LARGE_PORTS,
      },
    );
    const label = biome === 'standard' ? 'Large island' : `${BIOMES[biome].name} (large)`;
    map = { ...map, id: `large-${biome}-${kind}-${seed}`, name: label };
  } else if (kind === 'classic' && biome === 'standard') {
    map = classicMap();
  } else {
    const placement: NumberPlacement = kind === 'classic' ? 'randomConstrained' : kind;
    map = resolveMap(standardTemplate(), seed, placement, biomeTerrains(biome));
    const label =
      biome === 'standard'
        ? kind === 'classicSpiral'
          ? 'Spiral island'
          : 'Random island'
        : BIOMES[biome].name;
    map = { ...map, id: biome === 'standard' ? `${kind}-${seed}` : `${biome}-${kind}-${seed}`, name: label };
  }
  const v = validateMap(map);
  if (!v.ok) throw new Error(`Generated map is invalid: ${v.errors.join('; ')}`);
  return map;
}
