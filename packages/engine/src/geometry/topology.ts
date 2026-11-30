/**
 * Exact board topology from hex coordinates alone (BOARD_GEOMETRY.md "Exact topology without floating point").
 *
 * Vertex key = the three hexes meeting at a corner (sorted). Edge key = the two hexes sharing a side (sorted).
 * Ids are dense integers assigned in sorted-key order, so they are stable across runs.
 */
import type { EdgeId, HexId, VertexId } from '../types';
import { compareHex, hexKey, neighbor, type Hex } from './hex';

export interface Topology {
  /** Land hex coordinates, indexed by HexId (same order as the map's hex list). */
  readonly hexCoords: readonly Hex[];
  readonly hexVertices: readonly (readonly VertexId[])[];
  readonly hexEdges: readonly (readonly EdgeId[])[];
  readonly vertexHexes: readonly (readonly HexId[])[];
  readonly vertexEdges: readonly (readonly EdgeId[])[];
  readonly vertexNeighbors: readonly (readonly VertexId[])[];
  /** The three hexes (land or sea) meeting at each vertex: for rendering. */
  readonly vertexHexCoords: readonly (readonly [Hex, Hex, Hex])[];
  readonly edgeVertices: readonly (readonly [VertexId, VertexId])[];
  readonly edgeHexes: readonly (readonly HexId[])[];
  /** The two hexes (land or sea) sharing each edge: for rendering and port lookup. */
  readonly edgeHexCoords: readonly (readonly [Hex, Hex])[];
  readonly edgeIsCoastal: readonly boolean[];
  readonly vertexCount: number;
  readonly edgeCount: number;
  readonly hexCount: number;
}

function sortedKey(hexes: Hex[]): string {
  return hexes.slice().sort(compareHex).map(hexKey).join('|');
}

/** Corner `i` of hex H lies between directions i and i+1. */
function cornerHexes(h: Hex, i: number): [Hex, Hex, Hex] {
  return [h, neighbor(h, i), neighbor(h, i + 1)];
}

/** Edge key for hex H's corner pair (i-1, i) ↔ side in direction i. */
export function edgeKeyOf(h: Hex, i: number): string {
  return sortedKey([h, neighbor(h, i)]);
}

export function buildTopology(landHexes: readonly Hex[]): Topology {
  const landIndex = new Map<string, HexId>();
  landHexes.forEach((h, i) => {
    const k = hexKey(h);
    if (landIndex.has(k)) throw new Error(`Duplicate hex ${k}`);
    landIndex.set(k, i);
  });

  // 1. Collect unique vertex/edge keys.
  const vertexByKey = new Map<string, [Hex, Hex, Hex]>();
  const edgeByKey = new Map<string, [Hex, Hex]>();
  for (const h of landHexes) {
    for (let i = 0; i < 6; i++) {
      const c = cornerHexes(h, i);
      vertexByKey.set(sortedKey(c), c.slice().sort(compareHex) as [Hex, Hex, Hex]);
      const e: [Hex, Hex] = [h, neighbor(h, i)];
      edgeByKey.set(sortedKey(e), e.slice().sort(compareHex) as [Hex, Hex]);
    }
  }
  const vertexKeys = [...vertexByKey.keys()].sort();
  const edgeKeys = [...edgeByKey.keys()].sort();
  const vId = new Map(vertexKeys.map((k, i) => [k, i]));
  const eId = new Map(edgeKeys.map((k, i) => [k, i]));

  // 2. Per-hex corners and sides, in clockwise order.
  // Corner i sits between sides i and i+1, so side i joins corners i-1 and i.
  const hexVertices = landHexes.map((h) =>
    Array.from({ length: 6 }, (_, i) => vId.get(sortedKey(cornerHexes(h, i))) as VertexId),
  );
  const hexEdges = landHexes.map((h) =>
    Array.from({ length: 6 }, (_, i) => eId.get(edgeKeyOf(h, i)) as EdgeId),
  );

  const vertexHexes: HexId[][] = vertexKeys.map(() => []);
  const edgeHexes: HexId[][] = edgeKeys.map(() => []);
  const edgeVerticesSets: Set<VertexId>[] = edgeKeys.map(() => new Set());
  landHexes.forEach((_, hid) => {
    const vs = hexVertices[hid] as VertexId[];
    const es = hexEdges[hid] as EdgeId[];
    vs.forEach((v) => {
      if (!vertexHexes[v]!.includes(hid)) vertexHexes[v]!.push(hid);
    });
    es.forEach((e, i) => {
      if (!edgeHexes[e]!.includes(hid)) edgeHexes[e]!.push(hid);
      edgeVerticesSets[e]!.add(vs[(i + 5) % 6]!);
      edgeVerticesSets[e]!.add(vs[i]!);
    });
  });

  const edgeVertices = edgeVerticesSets.map((s) => {
    const arr = [...s].sort((a, b) => a - b);
    if (arr.length !== 2) throw new Error('Topology: edge without exactly two vertices');
    return [arr[0], arr[1]] as [VertexId, VertexId];
  });

  const vertexEdges: EdgeId[][] = vertexKeys.map(() => []);
  edgeVertices.forEach(([a, b], e) => {
    vertexEdges[a]!.push(e);
    vertexEdges[b]!.push(e);
  });
  const vertexNeighbors = vertexEdges.map((es, v) =>
    es.map((e) => {
      const [a, b] = edgeVertices[e]!;
      return a === v ? b : a;
    }),
  );

  for (const hs of vertexHexes) hs.sort((a, b) => a - b);
  for (const hs of edgeHexes) hs.sort((a, b) => a - b);

  return {
    hexCoords: landHexes.slice(),
    hexVertices,
    hexEdges,
    vertexHexes,
    vertexEdges,
    vertexNeighbors,
    vertexHexCoords: vertexKeys.map((k) => vertexByKey.get(k)!),
    edgeVertices,
    edgeHexes,
    edgeHexCoords: edgeKeys.map((k) => edgeByKey.get(k)!),
    edgeIsCoastal: edgeHexes.map((hs) => hs.length === 1),
    vertexCount: vertexKeys.length,
    edgeCount: edgeKeys.length,
    hexCount: landHexes.length,
  };
}

/** The edge on side `dirIndex` of a land hex, or undefined. */
export function edgeOfHexSide(topo: Topology, hexId: HexId, dirIndex: number): EdgeId | undefined {
  return topo.hexEdges[hexId]?.[((dirIndex % 6) + 6) % 6];
}

/**
 * Coastal edges in order around the perimeter (for a single simply-connected island).
 * Starts at the lowest coastal edge id and walks toward its lower-id vertex. Deterministic.
 */
export function coastalCycle(topo: Topology): EdgeId[] {
  const coastal = topo.edgeIsCoastal.flatMap((c, e) => (c ? [e] : []));
  if (coastal.length === 0) return [];
  const coastalAt = (v: VertexId) => topo.vertexEdges[v]!.filter((e) => topo.edgeIsCoastal[e]);
  const out: EdgeId[] = [];
  const seen = new Set<EdgeId>();
  let e = coastal[0]!;
  let v = topo.edgeVertices[e]![1];
  while (!seen.has(e)) {
    seen.add(e);
    out.push(e);
    const next = coastalAt(v).find((x) => x !== e && !seen.has(x));
    if (next === undefined) break;
    const [a, b] = topo.edgeVertices[next]!;
    v = a === v ? b : a;
    e = next;
  }
  return out;
}
