/**
 * Dealing an island of any shape (D215, D216): a balanced tile mix and number set for its size, and harbours
 * spread round its outer coast. Shared by the map shelf and the map workshop.
 */
import { hexKey, neighbor, type Hex } from '../geometry/hex';
import { buildTopology } from '../geometry/topology';
import type { PortType, Terrain } from '../types';

/** About nine harbours per 19 tiles, never fewer than five. */
export function harbourCount(tiles: number): number {
  return Math.max(5, Math.round((tiles * 9) / 19));
}

/** Harbour types in the usual 4 any : 5 resource mix, repeated for bigger islands. */
export function portTypesFor(count: number): PortType[] {
  return Array.from({ length: count }, (_, i) =>
    i % 9 < 4 ? 'any' : (['lumber', 'brick', 'wool', 'grain', 'ore'] as const)[(i % 9) - 4]!,
  );
}

/** Tiles for n land hexes: the standard 4:4:4:3:3 mix plus deserts (none for a lagoon ring under 20). */
export function terrainPool(n: number, deserts: number): Terrain[] {
  const land = n - deserts;
  const parts: [Terrain, number][] = [
    ['forest', 4],
    ['pasture', 4],
    ['fields', 4],
    ['hills', 3],
    ['mountains', 3],
  ];
  const counts = parts.map(([t, w]) => [t, Math.floor((land * w) / 18), (land * w) / 18] as const);
  let left = land - counts.reduce((a, c) => a + c[1], 0);
  const out = counts.map(([t, c]) => [t, c] as [Terrain, number]);
  // largest remainders first, ties to the earlier (more common) terrain
  const order = counts.map((c, i) => [c[2] - c[1], i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) if (left-- > 0) out[i]![1]++;
  const pool: Terrain[] = [];
  for (const [t, c] of out) for (let i = 0; i < c; i++) pool.push(t);
  for (let i = 0; i < deserts; i++) pool.push('desert');
  return pool;
}

/** Numbers for n producing tiles: the standard 18, repeated, with any remainder spread evenly across them. */
export function numberPool(n: number): number[] {
  const base = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const out: number[] = [];
  while (out.length + base.length <= n) out.push(...base);
  const rest = n - out.length;
  for (let i = 0; i < rest; i++) out.push(base[Math.floor(((i + 0.5) * base.length) / rest)]!);
  return out;
}

/** Harbour spots spread round the outer coast (never on a lake, never two sharing a corner). */
export function harbourSlots(shape: readonly Hex[], count: number): { q: number; r: number; dir: number }[] {
  const land = new Set(shape.map(hexKey));
  // the open sea: everything reachable from far outside without crossing land
  const radius =
    Math.max(...shape.map((h) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)))) + 1;
  const inside = (h: Hex) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)) <= radius;
  const start = { q: radius, r: 0 };
  const open = new Set([hexKey(start)]);
  const queue = [start];
  while (queue.length) {
    const h = queue.pop()!;
    for (let d = 0; d < 6; d++) {
      const n = neighbor(h, d);
      const k = hexKey(n);
      if (!inside(n) || land.has(k) || open.has(k)) continue;
      open.add(k);
      queue.push(n);
    }
  }
  const sides: { q: number; r: number; dir: number; angle: number }[] = [];
  for (const h of shape)
    for (let d = 0; d < 6; d++)
      if (open.has(hexKey(neighbor(h, d)))) {
        const n = neighbor(h, d);
        // the side's middle, in pixel-like coordinates, for ordering round the island
        const x = h.q + h.r / 2 + (n.q + n.r / 2);
        const y = h.r + n.r;
        sides.push({ q: h.q, r: h.r, dir: d, angle: Math.atan2(y * 0.866, x) });
      }
  sides.sort((a, b) => a.angle - b.angle || a.q - b.q || a.r - b.r || a.dir - b.dir);
  const topo = buildTopology(shape);
  const ids = new Map(shape.map((h, i) => [hexKey(h), i]));
  const cornersOf = (s: { q: number; r: number; dir: number }) =>
    topo.edgeVertices[topo.hexEdges[ids.get(hexKey(s))!]![s.dir]!]!;
  const used = new Set<number>();
  const out: { q: number; r: number; dir: number }[] = [];
  const step = sides.length / count;
  for (let i = 0; i < count; i++) {
    // the evenly spaced side, or the next free one after it
    for (let k = 0; k < sides.length; k++) {
      const s = sides[(Math.floor(i * step) + k) % sides.length]!;
      const [a, b] = cornersOf(s);
      if (used.has(a) || used.has(b)) continue;
      used.add(a);
      used.add(b);
      out.push({ q: s.q, r: s.r, dir: s.dir });
      break;
    }
  }
  return out;
}
