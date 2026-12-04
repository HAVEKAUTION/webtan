/**
 * The map shelf (custom matches item 4, D215): hand-made named islands. Each has a fixed shape; its tiles are
 * dealt fresh each game (kept apart like the Spread island) and numbers placed by the usual balanced rules, so a
 * named map is a place you learn, never the same game twice. Our own shapes and names.
 *
 * Shapes are drawn as text, one line per row of hexes: '#' land, '~' a lake (sea inside the island), anything
 * else open sea. In row r the hex at character x has q = (x - r) / 2, so land sits on alternating characters
 * (even x on even rows, odd x on odd rows).
 */
import type { Hex } from '../geometry/hex';
import { Rng, seedRng } from '../rng';
import { harbourCount, harbourSlots, numberPool, portTypesFor, terrainPool } from './deal';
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
  const harbours = harbourCount(n);
  const portTypes = portTypesFor(harbours);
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
