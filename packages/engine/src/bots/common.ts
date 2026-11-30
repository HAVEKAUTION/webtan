/** Shared bot helpers. Bots see only their redacted PlayerView plus their LegalSummary. */
import type { Action } from '../actions';
import type { LegalSummary } from '../legal';
import type { Rng } from '../rng';
import {
  RESOURCES,
  emptyCounts,
  pips,
  totalCards,
  type Resource,
  type ResourceCounts,
  type VertexId,
} from '../types';
import type { PlayerView } from '../view';

export type Bot = (view: PlayerView, legal: LegalSummary, rng: Rng) => Action;

export function myHand(view: PlayerView): ResourceCounts {
  if (view.viewer === 'spectator') return emptyCounts();
  return view.players[view.viewer]!.resources ?? emptyCounts();
}

export function me(view: PlayerView): number {
  if (view.viewer === 'spectator') throw new Error('Bots must view as a player');
  return view.viewer;
}

/** Picks from weighted options (weights ≤ 0 are skipped). */
export function weighted<T>(rng: Rng, options: [number, T][]): T | undefined {
  const live = options.filter(([w]) => w > 0);
  const total = live.reduce((s, [w]) => s + w, 0);
  if (total <= 0) return undefined;
  let x = (rng.nextU32() / 0x100000000) * total;
  for (const [w, v] of live) {
    if (x < w) return v;
    x -= w;
  }
  return live[live.length - 1]![1];
}

/** Total pips, resource diversity and port value of a corner (for settlement choice). */
export function vertexScore(view: PlayerView, v: VertexId): number {
  const topo = view.board.topology;
  let score = 0;
  const kinds = new Set<Resource>();
  for (const h of topo.vertexHexes[v]!) {
    const hex = view.board.hexes[h]!;
    if (!hex.resource) continue;
    const p = pips(hex.number);
    score += h === view.robberHex ? p * 0.3 : p;
    kinds.add(hex.resource);
  }
  score += kinds.size * 1.5;
  const port = view.board.vertexPort[v];
  if (port === 'any') score += 1.5;
  else if (port) score += 1;
  return score;
}

/** Chooses `count` cards to discard, removing from the largest piles first (keeps variety). */
export function discardLargest(hand: ResourceCounts, count: number): ResourceCounts {
  const out = emptyCounts();
  const left = { ...hand };
  for (let i = 0; i < count; i++) {
    let best: Resource = 'lumber';
    for (const r of RESOURCES) if (left[r] > left[best]) best = r;
    left[best] -= 1;
    out[best] += 1;
  }
  return out;
}

/** Chooses `count` random cards to discard. */
export function discardRandom(hand: ResourceCounts, count: number, rng: Rng): ResourceCounts {
  const pool: Resource[] = RESOURCES.flatMap((r) => Array<Resource>(hand[r]).fill(r));
  const chosen = rng.shuffle(pool).slice(0, count);
  const out = emptyCounts();
  for (const r of chosen) out[r] += 1;
  return out;
}

/** Year of Plenty choice: `want` first, then anything the bank has. */
export function yearOfPlentyPick(view: PlayerView, want: Resource[], rng: Rng): Resource[] {
  const bank = { ...view.bank };
  const n = Math.min(2, totalCards(bank));
  const out: Resource[] = [];
  const candidates = [...want, ...rng.shuffle(RESOURCES)];
  for (const r of candidates) {
    if (out.length >= n) break;
    if (bank[r] > 0) {
      out.push(r);
      bank[r] -= 1;
    }
  }
  // Fill any remainder (e.g. want list exhausted) from whatever is left.
  for (const r of RESOURCES) {
    while (out.length < n && bank[r] > 0) {
      out.push(r);
      bank[r] -= 1;
    }
  }
  return out;
}

export function has(hand: ResourceCounts, need: Partial<ResourceCounts>): boolean {
  return RESOURCES.every((r) => hand[r] >= (need[r] ?? 0));
}

/** Resources missing to afford `cost`. */
export function missing(hand: ResourceCounts, cost: Partial<ResourceCounts>): ResourceCounts {
  const out = emptyCounts();
  for (const r of RESOURCES) out[r] = Math.max(0, (cost[r] ?? 0) - hand[r]);
  return out;
}
