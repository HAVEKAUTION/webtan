/** validateMap (BOARD_GEOMETRY.md "Validation") plus number-placement constraint checks used by generators. */
import { hexKey, neighbor, type Hex } from '../geometry/hex';
import { buildTopology } from '../geometry/topology';
import { TERRAINS, isResource, pips, TERRAIN_RESOURCE, type Resource } from '../types';
import type { MapDef, ResolvedMapDef } from './types';

export interface MapValidation {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

function isValidNumber(n: unknown): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= 2 && n <= 12 && n !== 7;
}

/**
 * Validates a map. With `resolved: true` (default) every random field must already be filled in, and every
 * non-desert hex must have a number.
 */
export function validateMap(map: MapDef | ResolvedMapDef, opts: { resolved?: boolean } = {}): MapValidation {
  const resolved = opts.resolved ?? true;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!map || !Array.isArray(map.hexes) || !Array.isArray(map.ports)) {
    return { ok: false, errors: ['Map must have hexes and ports arrays'], warnings };
  }
  if (map.hexes.length === 0) errors.push('Map has no hexes');

  const land = new Map<string, number>();
  map.hexes.forEach((h, i) => {
    if (!Number.isInteger(h.q) || !Number.isInteger(h.r)) {
      errors.push(`Hex ${i}: coordinates must be integers`);
      return;
    }
    const k = hexKey(h);
    if (land.has(k)) errors.push(`Hex ${k} appears twice`);
    land.set(k, i);
    const t = h.terrain as string;
    if (!(TERRAINS as readonly string[]).includes(t) && !(t === 'random' && !resolved)) {
      errors.push(`Hex ${k}: invalid terrain "${t}"`);
    }
    const n = h.number;
    if (t === 'desert') {
      if (n !== undefined) errors.push(`Hex ${k}: desert must not have a number`);
    } else if (n === undefined) {
      if (resolved || t !== 'random') errors.push(`Hex ${k}: missing number`);
    } else if (!isValidNumber(n) && !(n === 'random' && !resolved)) {
      errors.push(`Hex ${k}: invalid number ${String(n)}`);
    }
  });

  if (errors.length === 0) {
    const coords: Hex[] = map.hexes.map((h) => ({ q: h.q, r: h.r }));
    const topo = buildTopology(coords);
    const portVertices = new Map<number, number>();
    map.ports.forEach((p, i) => {
      const k = hexKey(p);
      const hid = land.get(k);
      const typeOk = p.type === 'any' || isResource(p.type) || (p.type === 'random' && !resolved);
      if (!typeOk) errors.push(`Port ${i}: invalid type "${String(p.type)}"`);
      if (hid === undefined) return void errors.push(`Port ${i}: hex ${k} is not land`);
      if (!Number.isInteger(p.dir) || p.dir < 0 || p.dir > 5) return void errors.push(`Port ${i}: bad dir`);
      if (land.has(hexKey(neighbor(p, p.dir))))
        return void errors.push(`Port ${i}: side is not on the coast`);
      const e = topo.hexEdges[hid]![p.dir]!;
      for (const v of topo.edgeVertices[e]!) {
        const other = portVertices.get(v);
        if (other !== undefined) errors.push(`Ports ${other} and ${i} share a vertex`);
        portVertices.set(v, i);
      }
    });

    if (map.robber && !land.has(hexKey(map.robber))) errors.push('Robber start is not a land hex');

    // Connectivity (warning only, so island maps stay possible later).
    const seen = new Set<string>([hexKey(coords[0]!)]);
    const stack = [coords[0]!];
    while (stack.length) {
      const h = stack.pop()!;
      for (let d = 0; d < 6; d++) {
        const n = neighbor(h, d);
        const nk = hexKey(n);
        if (land.has(nk) && !seen.has(nk)) {
          seen.add(nk);
          stack.push(n);
        }
      }
    }
    if (seen.size !== land.size) warnings.push('Board is not connected');
  }

  return { ok: errors.length === 0, errors, warnings };
}

export interface NumberConstraints {
  noAdjacentRed: boolean;
  noAdjacentIdentical: boolean;
  /** Each resource's average pips per hex must fall within this band (null = no balance check). */
  pipBand: [number, number] | null;
}

export const DEFAULT_CONSTRAINTS: NumberConstraints = {
  noAdjacentRed: true,
  noAdjacentIdentical: true,
  pipBand: [2.4, 4.2],
};

/** Returns the list of constraint violations for a resolved map (empty = all good). */
export function numberViolations(map: ResolvedMapDef, c: NumberConstraints): string[] {
  const out: string[] = [];
  const byKey = new Map(map.hexes.map((h) => [hexKey(h), h]));
  for (const h of map.hexes) {
    if (h.number === undefined) continue;
    for (let d = 0; d < 3; d++) {
      // Only check half the directions so each pair is checked once.
      const n = byKey.get(hexKey(neighbor(h, d)));
      if (!n || n.number === undefined) continue;
      if (c.noAdjacentRed && pips(h.number) === 5 && pips(n.number) === 5) {
        out.push(`red numbers adjacent at ${hexKey(h)} and ${hexKey(n)}`);
      }
      if (c.noAdjacentIdentical && h.number === n.number) {
        out.push(`identical numbers adjacent at ${hexKey(h)} and ${hexKey(n)}`);
      }
    }
  }
  if (c.pipBand) {
    const [lo, hi] = c.pipBand;
    const sum = new Map<Resource, { pips: number; hexes: number }>();
    for (const h of map.hexes) {
      const res = TERRAIN_RESOURCE[h.terrain];
      if (!res) continue;
      const cur = sum.get(res) ?? { pips: 0, hexes: 0 };
      cur.pips += pips(h.number);
      cur.hexes += 1;
      sum.set(res, cur);
    }
    for (const [res, { pips: p, hexes }] of sum) {
      const avg = p / hexes;
      if (avg < lo || avg > hi) out.push(`${res} average pips ${avg.toFixed(2)} outside [${lo}, ${hi}]`);
    }
  }
  return out;
}
