/** Longest Road and Largest Army (RULES §10). */
import type { GameState } from '../state';
import type { EdgeId, PlayerId, VertexId } from '../types';
import type { Ctx } from './common';

export const LONGEST_ROAD_MIN = 5;
export const LARGEST_ARMY_MIN = 3;

/**
 * Longest trail along `p`'s roads, each edge used at most once (vertices may repeat). A path may end at a
 * vertex holding an opponent's building but not continue through it (BOARD_GEOMETRY.md).
 */
export function longestRoadLength(s: GameState, p: PlayerId): number {
  const topo = s.board.topology;
  const mine: EdgeId[] = [];
  for (let e = 0; e < s.edges.length; e++) if (s.edges[e] === p) mine.push(e);
  if (mine.length === 0) return 0;

  const used = new Set<EdgeId>();
  const blocked = (v: VertexId) => {
    const b = s.vertices[v];
    return !!b && b.owner !== p;
  };

  let best = 0;
  const dfs = (v: VertexId, len: number) => {
    if (len > best) best = len;
    if (blocked(v)) return;
    for (const e of topo.vertexEdges[v]!) {
      if (s.edges[e] !== p || used.has(e)) continue;
      used.add(e);
      const [a, b] = topo.edgeVertices[e]!;
      dfs(a === v ? b : a, len + 1);
      used.delete(e);
    }
  };

  // Start from both ends of every road edge. Starting a trail *at* a blocked vertex is fine: the first edge
  // leaves it, so we handle that by traversing the first edge explicitly.
  for (const e of mine) {
    const [a, b] = topo.edgeVertices[e]!;
    used.add(e);
    dfs(b, 1);
    dfs(a, 1);
    used.delete(e);
    if (best === mine.length) break;
  }
  return best;
}

/** RULES §10.1: recompute all lengths and move the award if needed. */
export function updateLongestRoad(s: GameState, ctx: Ctx): void {
  for (const pl of s.players) pl.longestRoad = longestRoadLength(s, pl.id);
  const lengths = s.players.map((pl) => pl.longestRoad);
  const max = Math.max(...lengths);
  const leaders = s.players.filter((pl) => pl.longestRoad === max).map((pl) => pl.id);
  const holder = s.awards.longestRoad;

  let next: PlayerId | null;
  if (holder !== null && lengths[holder]! >= LONGEST_ROAD_MIN && lengths[holder] === max) {
    next = holder; // still (tied for) longest: keeps it
  } else if (max >= LONGEST_ROAD_MIN && leaders.length === 1) {
    next = leaders[0]!;
  } else {
    next = null;
  }

  if (next !== holder) {
    s.awards.longestRoad = next;
    ctx.events.push({
      type: 'AwardChanged',
      award: 'longestRoad',
      from: holder,
      to: next,
      value: next === null ? max : lengths[next]!,
    });
  }
}

/** RULES §10.2: call after a Knight is played. */
export function updateLargestArmy(s: GameState, ctx: Ctx, p: PlayerId): void {
  const holder = s.awards.largestArmy;
  const k = s.players[p]!.knightsPlayed;
  if (holder === p || k < LARGEST_ARMY_MIN) return;
  if (holder === null || k > s.players[holder]!.knightsPlayed) {
    s.awards.largestArmy = p;
    ctx.events.push({ type: 'AwardChanged', award: 'largestArmy', from: holder, to: p, value: k });
  }
}
