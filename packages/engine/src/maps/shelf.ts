/**
 * The map shelf (custom matches item 4, D215): hand-made named islands. Each has a fixed shape; its tiles are
 * dealt fresh each game (kept apart like the Spread island) and numbers placed by the usual balanced rules, so a
 * named map is a place you learn, never the same game twice. Our own shapes and names.
 *
 * Shapes are drawn as text, one line per row of hexes: '#' land, '~' a lake (sea inside the island), anything
 * else open sea. In row r the hex at character x has q = (x - r) / 2, so land sits on alternating characters
 * (even x on even rows, odd x on odd rows).
 */
import { hexKey, neighbor, type Hex } from '../geometry/hex';
import { buildTopology } from '../geometry/topology';
import { Rng, seedRng } from '../rng';
import type { PortType, Terrain } from '../types';
import { resolveMap, spreadTerrains } from './generate';
import type { MapDef, ResolvedMapDef } from './types';
import { validateMap } from './validate';

export interface ShelfMap {
  id: string;
  name: string;
  /** One line for the shelf card. */
  blurb: string;
  /** The player counts it plays best with. */
  players: [number, number];
  rows: string[];
}

export const SHELF: readonly ShelfMap[] = [
  {
    id: 'lagoon',
    name: 'Lagoon',
    blurb: 'A ring of land round a calm lake. No desert, and no middle to fight over.',
    players: [3, 4],
    rows: ['  # # #', ' # # # #', '# # ~ # #', ' # # # #', '  # # #'],
  },
  {
    id: 'twin-isles',
    name: 'Twin Isles',
    blurb: 'Two islands joined by a sandbar. Whoever holds the bridge holds the trade.',
    players: [3, 4],
    rows: ['  # #     # #', ' # # #   # # #', '  # # # # # #', '   # #   # #'],
  },
  {
    id: 'long-coast',
    name: 'The Long Coast',
    blurb: 'A narrow shore, three tiles deep. Every road races along the beach.',
    players: [3, 4],
    rows: ['# # # # # # #', ' # # # # # #', '# # # # # # #'],
  },
  {
    id: 'crescent',
    name: 'Crescent Moon',
    blurb: 'A curved island round a sheltered bay. The tips are lonely, the middle is crowded.',
    players: [3, 4],
    rows: ['    # # # #', '   # # # #', '  # # #', ' # # #', '  # # # #', '   # # # #'],
  },
  {
    id: 'three-bays',
    name: 'Three Bays',
    blurb: 'A small island bitten by three bays. Tight and quick, good for three.',
    players: [2, 3],
    rows: ['  #   #', ' # # # #', '# # # # #', '   # #', '  # # #'],
  },
  {
    id: 'archipelago',
    name: 'Archipelago',
    blurb: 'Four islets and open water between. Roads stop at the shore: choose your island well.',
    players: [3, 4],
    rows: ['  # #     # #', ' # # #   # # #', '', ' # # #   # # #', '  # #     # #'],
  },
  {
    id: 'isthmus',
    name: 'The Isthmus',
    blurb: 'Two round lands joined by a single tile of road. Five fits well.',
    players: [4, 5],
    rows: ['  # # #', ' # # # #', '  # # #', '   # #', '    #', '   # #', '  # # #', ' # # # #', '  # # #'],
  },
  {
    id: 'diamond',
    name: 'The Diamond',
    blurb: 'A slanted island with two sharp points. Corners matter more than usual.',
    players: [3, 4],
    rows: ['# # # #', ' # # # #', '  # # # #', '   # # # #', '    # # # #'],
  },
  {
    id: 'fishers-isle',
    name: "Fisher's Isle",
    blurb: "Jimbob's home waters: a small island for two or three. Every tile counts.",
    players: [2, 3],
    rows: ['  # # #', ' # # # #', '# # # # #', ' # # #'],
  },
  {
    id: 'great-lagoon',
    name: 'Great Lagoon',
    blurb: 'A wide ring round a lake of seven tiles, for five or six. Long roads, many harbours.',
    players: [5, 6],
    rows: [
      '    # # # #',
      '   # # # # #',
      '  # # ~ ~ # #',
      ' # # ~ ~ ~ # #',
      '  # # ~ ~ # #',
      '   # # # # #',
      '    # # # #',
    ],
  },
];

export function shelfMap(id: string): ShelfMap | undefined {
  return SHELF.find((m) => m.id === id);
}

/** The land hexes of a drawing, centred near (0, 0). Lakes ('~') are sea inside the island. */
export function shelfShape(rows: readonly string[]): Hex[] {
  const out: Hex[] = [];
  rows.forEach((row, r) => {
    [...row].forEach((c, x) => {
      if (c !== '#') return;
      if ((x - r) % 2 !== 0) throw new Error(`Shelf drawing: "#" at row ${r}, column ${x} is off the grid`);
      out.push({ q: (x - r) / 2, r });
    });
  });
  // centre: shift by the rounded middle row and the middle q of that row's span
  const midR = Math.round((Math.min(...out.map((h) => h.r)) + Math.max(...out.map((h) => h.r))) / 2);
  const xs = out.map((h) => 2 * h.q + h.r);
  const midX = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
  const dq = Math.round((midX - midR) / 2);
  return out.map((h) => ({ q: h.q - dq, r: h.r - midR }));
}

/** Tiles for n land hexes: the standard 4:4:4:3:3 mix plus deserts (none for a lagoon ring under 20). */
function terrainPool(n: number, deserts: number): Terrain[] {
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
function numberPool(n: number): number[] {
  const base = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const out: number[] = [];
  while (out.length + base.length <= n) out.push(...base);
  const rest = n - out.length;
  for (let i = 0; i < rest; i++) out.push(base[Math.floor(((i + 0.5) * base.length) / rest)]!);
  return out;
}

/** Harbour spots spread round the outer coast (never on a lake, never two sharing a corner). */
function harbourSlots(shape: readonly Hex[], count: number): { q: number; r: number; dir: number }[] {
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

/** A shelf map dealt for one game. Deterministic for the same id and seed. */
export function generateShelfMap(id: string, seed: string): ResolvedMapDef {
  const m = shelfMap(id);
  if (!m) throw new Error(`Unknown shelf map "${id}"`);
  const shape = shelfShape(m.rows);
  const n = shape.length;
  const lake = m.rows.some((r) => r.includes('~'));
  const deserts = lake && n < 20 ? 0 : n >= 28 ? 2 : 1;
  const terrains = terrainPool(n, deserts);
  const producing = n - deserts;
  const harbours = Math.max(5, Math.round((n * 9) / 19));
  const portTypes: PortType[] = Array.from({ length: harbours }, (_, i) =>
    i % 9 < 4 ? 'any' : (['lumber', 'brick', 'wool', 'grain', 'ore'] as const)[(i % 9) - 4]!,
  );
  const rng = new Rng(seedRng(`${seed}#shelf`));
  const terr = spreadTerrains(shape, terrains, rng);
  const def: MapDef = {
    id: `shelf-${id}`,
    name: m.name,
    hexes: shape.map((h, i) => ({ q: h.q, r: h.r, terrain: terr[i]!, number: 'random' as const })),
    ports: harbourSlots(shape, harbours).map((s) => ({ ...s, type: 'random' as const })),
  };
  const map = resolveMap(def, seed, 'randomConstrained', terrains, {
    numbers: numberPool(producing),
    ports: portTypes,
  });
  const v = validateMap(map);
  if (!v.ok) throw new Error(`Shelf map ${id} is invalid: ${v.errors.join('; ')}`);
  return { ...map, id: `shelf-${id}-${seed}`, name: m.name };
}
