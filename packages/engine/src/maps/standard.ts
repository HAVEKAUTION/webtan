/** The standard 19-hex island: shape, component pools, port slots, and our own fixed "classic" layout. */
import { hexesInRadius, neighbor, hexKey, type Hex } from '../geometry/hex';
import { buildTopology, coastalCycle } from '../geometry/topology';
import type { PortType, Terrain } from '../types';
import type { ResolvedMapDef } from './types';

/** RULES §1.1 */
export const STANDARD_TERRAINS: readonly Terrain[] = [
  ...Array<Terrain>(4).fill('forest'),
  ...Array<Terrain>(4).fill('pasture'),
  ...Array<Terrain>(4).fill('fields'),
  ...Array<Terrain>(3).fill('hills'),
  ...Array<Terrain>(3).fill('mountains'),
  'desert',
];

/** RULES §1.2 */
export const STANDARD_NUMBERS: readonly number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

/** RULES §1.3 */
export const STANDARD_PORTS: readonly PortType[] = [
  'any',
  'any',
  'any',
  'any',
  'lumber',
  'brick',
  'wool',
  'grain',
  'ore',
];

/** The traditional spiral number sequence, used by the classicSpiral generator. */
export const SPIRAL_NUMBERS: readonly number[] = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];

export const STANDARD_SHAPE: readonly Hex[] = hexesInRadius(2);

/** Positions along the 30-edge coastline where the 9 ports sit (gaps 3/4 so no two share a vertex). */
const PORT_SLOT_INDICES = [0, 3, 7, 10, 13, 17, 20, 23, 27];

/** Converts each chosen coastal edge into a (land hex, direction toward sea) slot. */
export function standardPortSlots(): { q: number; r: number; dir: number }[] {
  const topo = buildTopology(STANDARD_SHAPE);
  const cycle = coastalCycle(topo);
  const land = new Set(STANDARD_SHAPE.map(hexKey));
  return PORT_SLOT_INDICES.map((i) => {
    const [a, b] = topo.edgeHexCoords[cycle[i]!]!;
    const h = land.has(hexKey(a)) ? a : b;
    const sea = h === a ? b : a;
    const dir = [0, 1, 2, 3, 4, 5].find((d) => hexKey(neighbor(h, d)) === hexKey(sea))!;
    return { q: h.q, r: h.r, dir };
  });
}

/**
 * Our own fixed beginner layout. Checked by tests: standard counts, no adjacent 6/8, no adjacent identical.
 * Listed row by row, top (r = -2) to bottom (r = 2).
 */
const CLASSIC_ROWS: [number, number, Terrain, number?][] = [
  [0, -2, 'mountains', 10],
  [1, -2, 'pasture', 2],
  [2, -2, 'forest', 9],
  [-1, -1, 'fields', 12],
  [0, -1, 'hills', 6],
  [1, -1, 'pasture', 4],
  [2, -1, 'hills', 10],
  [-2, 0, 'fields', 9],
  [-1, 0, 'forest', 11],
  [0, 0, 'desert'],
  [1, 0, 'forest', 3],
  [2, 0, 'mountains', 8],
  [-2, 1, 'forest', 8],
  [-1, 1, 'mountains', 3],
  [0, 1, 'fields', 4],
  [1, 1, 'pasture', 5],
  [-2, 2, 'hills', 5],
  [-1, 2, 'fields', 6],
  [0, 2, 'pasture', 11],
];

const CLASSIC_PORT_TYPES: PortType[] = [
  'any',
  'wool',
  'any',
  'ore',
  'grain',
  'any',
  'lumber',
  'brick',
  'any',
];

export function classicMap(): ResolvedMapDef {
  const ports = standardPortSlots().map((s, i) => ({ ...s, type: CLASSIC_PORT_TYPES[i]! }));
  return {
    id: 'classic-4p',
    name: 'Classic',
    hexes: CLASSIC_ROWS.map(([q, r, terrain, number]) =>
      number === undefined ? { q, r, terrain } : { q, r, terrain, number },
    ),
    ports,
    robber: { q: 0, r: 0 },
  };
}
