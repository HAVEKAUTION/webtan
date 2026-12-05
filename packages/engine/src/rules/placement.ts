/** Placement predicates (RULES §2). Shared by handlers and legalActions so they can never disagree. */
import { ruleError, type RuleError } from '../errors';
import type { GameState } from '../state';
import type { EdgeId, PlayerId, VertexId } from '../types';

function validVertex(s: GameState, v: unknown): v is VertexId {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < s.vertices.length;
}
function validEdge(s: GameState, e: unknown): e is EdgeId {
  return typeof e === 'number' && Number.isInteger(e) && e >= 0 && e < s.edges.length;
}

/** RULES §2.1 + §2.3. In setup only the distance rule applies (§3.2). */
export function settlementError(s: GameState, p: PlayerId, v: VertexId, setup: boolean): RuleError | null {
  if (!validVertex(s, v)) return ruleError('INVALID_ACTION', 'No such corner.');
  if (s.vertices[v]) return ruleError('OCCUPIED', 'That corner is already taken.');
  const topo = s.board.topology;
  if (topo.vertexNeighbors[v]!.some((n) => s.vertices[n])) {
    return ruleError(
      'DISTANCE_RULE',
      'Too close: no settlement may be right next to another. Leave at least one empty corner between them.',
    );
  }
  if (!setup && !topo.vertexEdges[v]!.some((e) => s.edges[e] === p)) {
    return ruleError('NOT_CONNECTED', 'A settlement must touch one of your roads.');
  }
  return null;
}

/** Can `p`'s road network continue through vertex `v`? (§2.2: an opponent building breaks it.) */
function connectsAt(s: GameState, p: PlayerId, v: VertexId, viaEdge: EdgeId): boolean {
  const b = s.vertices[v];
  if (b) return b.owner === p;
  return s.board.topology.vertexEdges[v]!.some((e) => e !== viaEdge && s.edges[e] === p);
}

/**
 * RULES §2.2. During setup the road must touch the settlement just placed (`setupVertex`, §3.2).
 */
export function roadError(s: GameState, p: PlayerId, e: EdgeId, setupVertex?: VertexId): RuleError | null {
  if (!validEdge(s, e)) return ruleError('INVALID_ACTION', 'No such edge.');
  if (s.edges[e] !== null) return ruleError('OCCUPIED', 'There is already a road there.');
  const [a, b] = s.board.topology.edgeVertices[e]!;
  if (setupVertex !== undefined) {
    if (a !== setupVertex && b !== setupVertex) {
      return ruleError(
        'NOT_NEXT_TO_SETTLEMENT',
        'Your setup road must touch the settlement you just placed.',
      );
    }
    return null;
  }
  if (!connectsAt(s, p, a, e) && !connectsAt(s, p, b, e)) {
    return ruleError('NOT_CONNECTED', 'A road must connect to your own road, settlement or city.');
  }
  return null;
}

/** RULES §2.4 */
export function cityError(s: GameState, p: PlayerId, v: VertexId): RuleError | null {
  if (!validVertex(s, v)) return ruleError('INVALID_ACTION', 'No such corner.');
  const b = s.vertices[v];
  if (!b || b.owner !== p || b.kind !== 'settlement') {
    return ruleError('NOT_YOUR_SETTLEMENT', 'A city must replace one of your own settlements.');
  }
  return null;
}

export function legalSettlementVertices(s: GameState, p: PlayerId, setup: boolean): VertexId[] {
  const out: VertexId[] = [];
  for (let v = 0; v < s.vertices.length; v++) if (!settlementError(s, p, v, setup)) out.push(v);
  return out;
}

export function legalRoadEdges(s: GameState, p: PlayerId, setupVertex?: VertexId): EdgeId[] {
  const out: EdgeId[] = [];
  for (let e = 0; e < s.edges.length; e++) if (!roadError(s, p, e, setupVertex)) out.push(e);
  return out;
}

export function hasLegalRoad(s: GameState, p: PlayerId): boolean {
  for (let e = 0; e < s.edges.length; e++) if (!roadError(s, p, e)) return true;
  return false;
}

/**
 * RULES §2.1 explained (owner 2026-12-01: show where you cannot build, and why). Empty corners ruled out by the
 * distance rule. In setup that is all of them; later only those on your own roads, so the board isn't flooded.
 */
export function distanceBlockedVertices(s: GameState, p: PlayerId, setup: boolean): VertexId[] {
  const topo = s.board.topology;
  const out: VertexId[] = [];
  for (let v = 0; v < s.vertices.length; v++) {
    if (s.vertices[v]) continue;
    if (!topo.vertexNeighbors[v]!.some((n) => s.vertices[n])) continue;
    if (!setup && !topo.vertexEdges[v]!.some((e) => s.edges[e] === p)) continue;
    out.push(v);
  }
  return out;
}

export function legalCityVertices(s: GameState, p: PlayerId): VertexId[] {
  const out: VertexId[] = [];
  for (let v = 0; v < s.vertices.length; v++) if (!cityError(s, p, v)) out.push(v);
  return out;
}
