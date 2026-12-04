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
import { generateShelfMap, shelfMap } from './shelf';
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

/** The number rule a map kind uses (recorded in the game's config). */
export function placementFor(kind: MapKind): NumberPlacement {
  return kind === 'classic' || kind === 'spread' || kind.startsWith('shelf:')
    ? 'randomConstrained'
    : (kind as NumberPlacement);
}

/** Is this a map kind the game knows (the generated kinds, or a map on the shelf)? */
export function isMapKind(kind: unknown): kind is MapKind {
  if (typeof kind !== 'string') return false;
  if (kind.startsWith('shelf:')) return shelfMap(kind.slice(6)) !== undefined;
  return ['classic', 'spread', 'randomConstrained', 'classicSpiral', 'fullyRandom'].includes(kind);
}

/** Pairs of neighbouring tiles with the same terrain (deserts not counted). */
export function sameTerrainPairs(map: ResolvedMapDef): number {
  const at = new Map(map.hexes.map((h) => [`${h.q},${h.r}`, h.terrain]));
  let n = 0;
  for (const h of map.hexes) {
    if (h.terrain === 'desert') continue;
    // each pair once: only the three "forward" neighbours
    for (const [dq, dr] of [
      [1, 0],
      [0, 1],
      [-1, 1],
    ] as const)
      if (at.get(`${h.q + dq},${h.r + dr}`) === h.terrain) n++;
  }
  return n;
}

/**
 * Builds a complete, validated map of the given kind ('spread': the best of many balanced layouts for keeping
 * the same terrain apart; a heavy biome can't always reach none, so it takes the fewest).
 */
export function generateMap(
  kind: MapKind,
  seed: string,
  opts: { biome?: BiomeId; size?: MapSize } = {},
): ResolvedMapDef {
  if (kind === 'spread') return spreadMap(seed, opts);
  // a map from the shelf has its own shape and tile mix: biome and size don't apply (D215)
  if (kind.startsWith('shelf:')) return generateShelfMap(kind.slice(6), seed);
  return generateKind(kind as Exclude<MapKind, 'spread' | `shelf:${string}`>, seed, opts);
}

/**
 * Deals `pool` onto the hexes, then swaps tiles until no two of a kind touch (or as few as the mix allows).
 * Sideways swaps are kept, which helps escape dead ends. Used by 'spread' and the map shelf (D213, D215).
 */
export function spreadTerrains(
  coords: readonly { q: number; r: number }[],
  pool: readonly Terrain[],
  rng: Rng,
  /** Tiles already chosen (the workshop's painted tiles): kept in place; `pool` fills the rest. */
  fixed?: readonly (Terrain | undefined)[],
): Terrain[] {
  const dealt = rng.shuffle(pool) as Terrain[];
  let next = 0; // in deal order, so boards without fixed tiles are dealt exactly as before
  const terr = coords.map((_, i) => fixed?.[i] ?? dealt[next++]!);
  const free = coords.flatMap((_, i) => (fixed?.[i] ? [] : [i]));
  if (free.length < 2) return terr;
  const index = new Map(coords.map((h, i) => [hexKey(h), i]));
  const near = coords.map((h) =>
    [
      [1, 0],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [0, -1],
      [1, -1],
    ]
      .map(([dq, dr]) => index.get(hexKey({ q: h.q + dq!, r: h.r + dr! })))
      .filter((j): j is number => j !== undefined),
  );
  const clash = (i: number, t: Terrain) =>
    t === 'desert' ? 0 : near[i]!.filter((j) => terr[j] === t).length;
  for (let step = 0; step < 4000; step++) {
    const i = free[rng.int(free.length)]!;
    const j = free[rng.int(free.length)]!;
    if (terr[i] === terr[j]) continue;
    const before = clash(i, terr[i]!) + clash(j, terr[j]!);
    [terr[i], terr[j]] = [terr[j]!, terr[i]!];
    const after = clash(i, terr[i]!) + clash(j, terr[j]!);
    if (after > before) [terr[i], terr[j]] = [terr[j]!, terr[i]!];
  }
  return terr;
}

/**
 * 'spread' (D213): the terrain is laid out first, swapping tiles until no two of a kind touch (or as few as the
 * tile mix allows), then numbers and harbours are placed by the usual balanced rules.
 */
function spreadMap(seed: string, opts: { biome?: BiomeId; size?: MapSize }): ResolvedMapDef {
  const biome = opts.biome ?? 'standard';
  if (!isBiomeId(biome)) throw new Error(`Unknown biome "${String(biome)}"`);
  const large = opts.size === 'large';
  const template = large ? largeTemplate() : standardTemplate();
  const pool = large ? scaleTerrains(biomeTerrains(biome), LARGE_SHAPE.length) : biomeTerrains(biome);
  const rng = new Rng(seedRng(`${seed}#spread`));
  const terr = spreadTerrains(template.hexes, poolOf(pool, template.hexes.length), rng);
  const def: MapDef = {
    ...template,
    hexes: template.hexes.map((h, i) => ({ q: h.q, r: h.r, terrain: terr[i]!, number: 'random' as const })),
  };
  const map = large
    ? resolveMap(def, seed, 'randomConstrained', pool, { numbers: LARGE_NUMBERS, ports: LARGE_PORTS })
    : resolveMap(def, seed, 'randomConstrained', pool);
  const v = validateMap(map);
  if (!v.ok) throw new Error(`Generated map is invalid: ${v.errors.join('; ')}`);
  const name = biome === 'standard' ? 'Spread island' : `${BIOMES[biome].name} (spread)`;
  return { ...map, id: `spread-${biome}-${large ? 'large' : 'standard'}-${seed}`, name };
}

/**
 * A complete, validated map of one generated kind. A biome other than 'standard' changes the tile mix of a
 * random island (the fixed classic layout ignores it, and the spiral falls back to random numbers if the
 * number of deserts differs).
 */
function generateKind(
  kind: Exclude<MapKind, 'spread' | `shelf:${string}`>,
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
