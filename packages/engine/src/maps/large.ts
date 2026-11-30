/**
 * The large island for 5–6 players (RULES §1.8): 30 tiles in rows of 3-4-5-6-5-4-3, 28 number tokens and 11
 * harbours. Tile and harbour counts scale the standard mix (two deserts); biomes scale the same way.
 */
import { hexKey, hexesInRadius, neighbor, type Hex } from '../geometry/hex';
import { buildTopology, coastalCycle } from '../geometry/topology';
import type { PortType, Terrain } from '../types';

/** Radius-3 island minus the east end of every row: rows of 3,4,5,6,5,4,3 (30 tiles). */
export const LARGE_SHAPE: readonly Hex[] = hexesInRadius(3).filter((h) => {
  const maxQ = Math.min(3, 3 - h.r);
  return h.q !== maxQ;
});

/** RULES §1.8: 2 and 12 twice, every other number three times (28 tokens for 28 non-desert tiles). */
export const LARGE_NUMBERS: readonly number[] = [
  2,
  2,
  12,
  12,
  ...[3, 4, 5, 6, 8, 9, 10, 11].flatMap((n) => [n, n, n]),
];

/** RULES §1.8: 11 harbours: five 3:1 and six 2:1 (one per resource, plus a second wool). */
export const LARGE_PORTS: readonly PortType[] = [
  'any',
  'any',
  'any',
  'any',
  'any',
  'lumber',
  'brick',
  'wool',
  'wool',
  'grain',
  'ore',
];

/**
 * Scales a tile mix to `size` tiles (largest remainder), so a 19-tile biome becomes a 30-tile one with the same
 * character. The standard mix gives 6/6/6/5/5 plus 2 deserts.
 */
export function scaleTerrains(pool: readonly Terrain[], size: number): Terrain[] {
  const counts = new Map<Terrain, number>();
  for (const t of pool) counts.set(t, (counts.get(t) ?? 0) + 1);
  const exact = [...counts].map(([t, n]) => ({ t, x: (n * size) / pool.length }));
  const out = exact.map((e) => ({ t: e.t, n: Math.floor(e.x), rem: e.x - Math.floor(e.x) }));
  let left = size - out.reduce((a, e) => a + e.n, 0);
  for (const e of [...out].sort((a, b) => b.rem - a.rem)) {
    if (left <= 0) break;
    e.n++;
    left--;
  }
  return out.flatMap((e) => Array<Terrain>(e.n).fill(e.t));
}

/** 11 harbour slots spread evenly round the coast, never two on neighbouring coastal edges. */
export function largePortSlots(): { q: number; r: number; dir: number }[] {
  const topo = buildTopology(LARGE_SHAPE);
  const cycle = coastalCycle(topo);
  const land = new Set(LARGE_SHAPE.map(hexKey));
  const n = LARGE_PORTS.length;
  return Array.from({ length: n }, (_, i) => {
    const e = cycle[Math.floor((i * cycle.length) / n)]!;
    const [a, b] = topo.edgeHexCoords[e]!;
    const h = land.has(hexKey(a)) ? a : b;
    const sea = h === a ? b : a;
    const dir = [0, 1, 2, 3, 4, 5].find((d) => hexKey(neighbor(h, d)) === hexKey(sea))!;
    return { q: h.q, r: h.r, dir };
  });
}
