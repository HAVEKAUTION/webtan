/**
 * The map workshop (custom matches item 5, D216): a player's own island as a draft. Each tile is painted or left
 * as "any tile" (dealt each game), and each number set or left as "any number" (placed by the balanced rules).
 * Harbours are spread round the coast for you. `finishDraft` turns a draft into a playable board, or says in
 * plain words what still stops it.
 */
import { hexKey } from '../geometry/hex';
import { Rng, seedRng } from '../rng';
import type { Terrain } from '../types';
import { harbourCount, harbourSlots, numberPool, portTypesFor, terrainPool } from './deal';
import { resolveMap, spreadTerrains } from './generate';
import type { MapDef, ResolvedMapDef } from './types';
import { validateMap } from './validate';

export interface DraftTile {
  q: number;
  r: number;
  terrain: Terrain | 'random';
  /** Left out for a desert; 'random' = placed for you. */
  number?: number | 'random';
}

export interface MapDraft {
  name: string;
  tiles: DraftTile[];
}

/** The canvas: tiles may sit up to this many steps from the middle (board codes hold -8..7). */
export const WORKSHOP_RADIUS = 6;
export const WORKSHOP_MIN_TILES = 10;
/** Board codes count tiles in 6 bits and harbours in 5. */
export const WORKSHOP_MAX_TILES = 60;
export const NUMBER_CHOICES = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] as const;

export function onCanvas(h: { q: number; r: number }): boolean {
  return Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)) <= WORKSHOP_RADIUS;
}

/** What stops a draft from being played, in plain words; empty when it is ready. */
export function draftProblems(draft: MapDraft): string[] {
  const out: string[] = [];
  const n = draft.tiles.length;
  if (n < WORKSHOP_MIN_TILES) out.push(`Add at least ${WORKSHOP_MIN_TILES} land tiles (you have ${n}).`);
  if (n > WORKSHOP_MAX_TILES) out.push(`Use at most ${WORKSHOP_MAX_TILES} land tiles (you have ${n}).`);
  const producing = draft.tiles.filter((t) => t.terrain !== 'desert').length;
  if (n >= WORKSHOP_MIN_TILES && producing < 6)
    out.push('Too many deserts: keep at least 6 tiles that produce.');
  if (draft.tiles.some((t) => !onCanvas(t))) out.push('A tile is off the edge of the canvas.');
  if (new Set(draft.tiles.map(hexKey)).size !== n) out.push('Two tiles share a spot.');
  const has = (t: Terrain) => draft.tiles.some((x) => x.terrain === t || x.terrain === 'random');
  for (const t of ['forest', 'hills', 'pasture', 'fields', 'mountains'] as const)
    if (n >= WORKSHOP_MIN_TILES && !has(t))
      out.push(`There is no ${NAMES[t]} tile, so nobody could ever get ${RESOURCE_WORD[t]}.`);
  return out;
}

const NAMES: Record<Terrain, string> = {
  forest: 'Forest',
  hills: 'Hills',
  pasture: 'Pasture',
  fields: 'Fields',
  mountains: 'Mountains',
  desert: 'Desert',
};
const RESOURCE_WORD: Record<Terrain, string> = {
  forest: 'Lumber',
  hills: 'Brick',
  pasture: 'Wool',
  fields: 'Grain',
  mountains: 'Ore',
  desert: '',
};

/**
 * One deal of a draft: "any" tiles get a balanced mix (kept apart from each other and from painted tiles of their
 * kind), "any" numbers the balanced placement, and harbours their spots. Deterministic for the same seed.
 */
export function finishDraft(
  draft: MapDraft,
  seed: string,
): { map: ResolvedMapDef | null; problems: string[] } {
  const problems = draftProblems(draft);
  if (problems.length) return { map: null, problems };
  const tiles = [...draft.tiles].sort((a, b) => a.r - b.r || a.q - b.q);
  const shape = tiles.map(({ q, r }) => ({ q, r }));
  const anyTiles = tiles.filter((t) => t.terrain === 'random').length;
  const rng = new Rng(seedRng(`${seed}#workshop`));
  const terr = spreadTerrains(
    shape,
    terrainPool(anyTiles, 0),
    rng,
    tiles.map((t) => (t.terrain === 'random' ? undefined : t.terrain)),
  );
  const hexes = tiles.map((t, i) => {
    const terrain = terr[i]!;
    if (terrain === 'desert') return { q: t.q, r: t.r, terrain };
    const fixed = typeof t.number === 'number' && (NUMBER_CHOICES as readonly number[]).includes(t.number);
    return { q: t.q, r: t.r, terrain, number: fixed ? (t.number as number) : ('random' as const) };
  });
  const harbours = harbourCount(tiles.length);
  const def: MapDef = {
    id: 'workshop',
    name: draft.name.trim() || 'My island',
    hexes,
    ports: harbourSlots(shape, harbours).map((s) => ({ ...s, type: 'random' as const })),
  };
  const needNumbers = hexes.filter((h) => h.number === 'random').length;
  const map = resolveMap(def, seed, 'randomConstrained', [], {
    numbers: numberPool(needNumbers),
    ports: portTypesFor(harbours),
  });
  const v = validateMap(map);
  if (!v.ok) return { map: null, problems: v.errors };
  return { map: { ...map, id: `workshop-${seed}` }, problems: [] };
}

/** A starting point for the canvas: the standard island's shape with every tile and number left to chance. */
export function blankDraft(name = 'My island', radius = 2): MapDraft {
  const tiles: DraftTile[] = [];
  for (let q = -radius; q <= radius; q++)
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++)
      tiles.push({ q, r, terrain: 'random', number: 'random' });
  return { name, tiles };
}

/** A draft that holds an existing board exactly (to edit a shelf map's deal or a pasted board code). */
export function draftFromMap(map: ResolvedMapDef, name: string): MapDraft {
  return {
    name,
    tiles: map.hexes.map((h) =>
      h.terrain === 'desert'
        ? { q: h.q, r: h.r, terrain: 'desert' }
        : { q: h.q, r: h.r, terrain: h.terrain, number: h.number ?? 'random' },
    ),
  };
}

/** Reads a draft sent by a player (a published map, D222): null unless every field is well formed. */
export function parseDraft(x: unknown): MapDraft | null {
  if (!x || typeof x !== 'object') return null;
  const d = x as { name?: unknown; tiles?: unknown };
  if (typeof d.name !== 'string' || d.name.length > 60 || !Array.isArray(d.tiles)) return null;
  if (d.tiles.length > WORKSHOP_MAX_TILES) return null;
  const terrains: readonly string[] = [
    'forest',
    'hills',
    'pasture',
    'fields',
    'mountains',
    'desert',
    'random',
  ];
  const tiles: DraftTile[] = [];
  for (const t of d.tiles as unknown[]) {
    if (!t || typeof t !== 'object') return null;
    const { q, r, terrain, number } = t as Record<string, unknown>;
    if (
      !Number.isInteger(q) ||
      !Number.isInteger(r) ||
      typeof terrain !== 'string' ||
      !terrains.includes(terrain)
    )
      return null;
    const tile: DraftTile = { q: q as number, r: r as number, terrain: terrain as DraftTile['terrain'] };
    if (terrain !== 'desert') {
      if (number === 'random' || number === undefined) tile.number = 'random';
      else if ((NUMBER_CHOICES as readonly unknown[]).includes(number)) tile.number = number as number;
      else return null;
    }
    tiles.push(tile);
  }
  return { name: d.name, tiles };
}
