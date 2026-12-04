/**
 * The fairness meter (custom matches item 2, D213): how even a board is, in words a player understands.
 * Three checks, each a number and, when it matters, a plain note:
 * - start spots: every seat drafts its two best starting corners in snake order (distance rule kept); the gap
 *   between the best and worst seat's production, as a share of the average;
 * - resource spread: a resource whose tiles sit on poor numbers is scarce for everyone;
 * - hot spots: 6 and 8 touching, the same number twice side by side, and big clumps of one terrain.
 * Pure and deterministic, so the same board always gets the same rating.
 */
import { buildTopology } from '../geometry/topology';
import { RESOURCES, TERRAIN_RESOURCE, pips, type Resource } from '../types';
import type { ResolvedMapDef } from './types';

export type FairnessRating = 'fair' | 'uneven' | 'wild';

export interface Fairness {
  rating: FairnessRating;
  /** 0 = perfectly even; about 1 and above = wild. */
  score: number;
  /** Best seat's opening production over the worst seat's, minus one (0.2 = the best seat starts 20% richer). */
  startGap: number;
  /** Plain-language reasons, worst first; empty for a fair board. */
  notes: string[];
}

const NAMES: Record<Resource, string> = {
  lumber: 'Lumber',
  brick: 'Brick',
  wool: 'Wool',
  grain: 'Grain',
  ore: 'Ore',
};

/** How good a corner is to start on: its production, a little extra for variety. */
function spotValue(map: ResolvedMapDef, hexIds: readonly number[]): number {
  let total = 0;
  const kinds = new Set<Resource>();
  for (const h of hexIds) {
    const hex = map.hexes[h]!;
    const r = TERRAIN_RESOURCE[hex.terrain];
    if (!r) continue;
    total += pips(hex.number);
    kinds.add(r);
  }
  return total + 0.5 * kinds.size;
}

/** Each seat's two opening corners, picked best-first in snake order (1..n, n..1), never next to a taken corner. */
function draft(map: ResolvedMapDef, players: number): number[] {
  const topo = buildTopology(map.hexes.map((h) => ({ q: h.q, r: h.r })));
  const values = topo.vertexHexes.map((hs) => spotValue(map, hs));
  const order = values.map((_, i) => i).sort((a, b) => values[b]! - values[a]! || a - b);
  const blocked = new Set<number>();
  const totals = Array(players).fill(0) as number[];
  const seats = [...Array(players).keys(), ...[...Array(players).keys()].reverse()];
  for (const seat of seats) {
    const pick = order.find((v) => !blocked.has(v));
    if (pick === undefined) break;
    totals[seat]! += values[pick]!;
    blocked.add(pick);
    for (const n of topo.vertexNeighbors[pick]!) blocked.add(n);
  }
  return totals;
}

export function boardFairness(map: ResolvedMapDef, players = 4): Fairness {
  const notes: { weight: number; text: string }[] = [];

  // start spots
  const totals = draft(map, Math.max(2, Math.min(6, players)));
  const best = Math.max(...totals);
  const worst = Math.min(...totals);
  const startGap = worst > 0 ? best / worst - 1 : 1;
  if (startGap > 0.2)
    notes.push({
      weight: startGap,
      text: `The first seat's best start is about ${Math.round(startGap * 100)}% richer than the last seat's.`,
    });

  // resource spread: each resource's share of all pips against its share of the producing tiles
  const tiles = new Map<Resource, number>();
  const pipsBy = new Map<Resource, number>();
  for (const h of map.hexes) {
    const r = TERRAIN_RESOURCE[h.terrain];
    if (!r) continue;
    tiles.set(r, (tiles.get(r) ?? 0) + 1);
    pipsBy.set(r, (pipsBy.get(r) ?? 0) + pips(h.number));
  }
  const allTiles = [...tiles.values()].reduce((a, b) => a + b, 0);
  const allPips = [...pipsBy.values()].reduce((a, b) => a + b, 0);
  let spread = 0;
  for (const r of RESOURCES) {
    const t = tiles.get(r) ?? 0;
    if (!t || !allPips) continue;
    const ratio = (pipsBy.get(r) ?? 0) / allPips / (t / allTiles);
    const off = Math.abs(1 - ratio);
    spread = Math.max(spread, off);
    if (ratio < 0.7) notes.push({ weight: off, text: `${NAMES[r]} is scarce: its tiles have poor numbers.` });
    else if (ratio > 1.35)
      notes.push({ weight: off * 0.8, text: `${NAMES[r]} is plentiful: its tiles have the best numbers.` });
  }

  // hot spots
  const topo = buildTopology(map.hexes.map((h) => ({ q: h.q, r: h.r })));
  let red = 0;
  let twins = 0;
  let clumps = 0;
  for (let e = 0; e < topo.edgeCount; e++) {
    const hs = topo.edgeHexes[e]!;
    if (hs.length !== 2) continue;
    const a = map.hexes[hs[0]!]!;
    const b = map.hexes[hs[1]!]!;
    const isRed = (n?: number) => n === 6 || n === 8;
    if (isRed(a.number) && isRed(b.number)) red++;
    else if (a.number !== undefined && a.number === b.number) twins++;
  }
  // a corner where three tiles of one terrain meet is a clump
  for (const hs of topo.vertexHexes) {
    if (hs.length === 3) {
      const t = map.hexes[hs[0]!]!.terrain;
      if (t !== 'desert' && hs.every((h) => map.hexes[h]!.terrain === t)) clumps++;
    }
  }
  if (red)
    notes.push({
      weight: 0.25 * red,
      text: red === 1 ? 'A 6 and an 8 touch.' : `6s and 8s touch in ${red} places.`,
    });
  if (twins)
    notes.push({
      weight: 0.12 * twins,
      text:
        twins === 1
          ? 'The same number sits twice side by side.'
          : `The same number sits side by side in ${twins} places.`,
    });
  if (clumps)
    notes.push({
      weight: 0.1 * clumps,
      text: `Tiles of one kind clump together in ${clumps} ${clumps === 1 ? 'place' : 'places'}.`,
    });

  // hot spots count per standard-size island, so a 30-tile board isn't marked down for being big
  const per = 19 / Math.max(1, map.hexes.length);
  const score = startGap * 2 + spread * 0.8 + (red * 0.25 + twins * 0.1 + clumps * 0.06) * per;
  const rating: FairnessRating = score < FAIR_BELOW ? 'fair' : score < UNEVEN_BELOW ? 'uneven' : 'wild';
  return {
    rating,
    score: Math.round(score * 100) / 100,
    startGap: Math.round(startGap * 100) / 100,
    notes: notes.sort((a, b) => b.weight - a.weight).map((n) => n.text),
  };
}

/** Thresholds, calibrated on thousands of generated boards (D213). */
export const FAIR_BELOW = 0.55;
export const UNEVEN_BELOW = 1.0;
