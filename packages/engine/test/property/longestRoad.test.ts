import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { longestRoadLength, type GameState } from '../../src';
import { scenario } from '../helpers';

const base = scenario().build();
const E = base.board.topology.edgeCount;
const V = base.board.topology.vertexCount;

function withRoads(edges: number[], settlements: number[] = []): GameState {
  const s = { ...base, edges: base.edges.slice(), vertices: base.vertices.slice() };
  for (const e of edges) s.edges[e] = 0;
  for (const v of settlements) s.vertices[v] = { owner: 1, kind: 'settlement' };
  return s;
}

const roadSet = fc.uniqueArray(fc.integer({ min: 0, max: E - 1 }), { maxLength: 15 });

describe('BOARD_GEOMETRY longest road properties', () => {
  it('length never exceeds the number of roads', () => {
    fc.assert(
      fc.property(roadSet, (edges) => {
        expect(longestRoadLength(withRoads(edges), 0)).toBeLessThanOrEqual(edges.length);
      }),
      { numRuns: 500 },
    );
  });

  it('adding a road never decreases the length', () => {
    fc.assert(
      fc.property(roadSet, fc.integer({ min: 0, max: E - 1 }), (edges, extra) => {
        fc.pre(!edges.includes(extra));
        const before = longestRoadLength(withRoads(edges), 0);
        const after = longestRoadLength(withRoads([...edges, extra]), 0);
        expect(after).toBeGreaterThanOrEqual(before);
      }),
      { numRuns: 500 },
    );
  });

  it("an opponent's settlement never increases the length", () => {
    fc.assert(
      fc.property(roadSet, fc.integer({ min: 0, max: V - 1 }), (edges, v) => {
        const before = longestRoadLength(withRoads(edges), 0);
        const after = longestRoadLength(withRoads(edges, [v]), 0);
        expect(after).toBeLessThanOrEqual(before);
      }),
      { numRuns: 500 },
    );
  });

  it('a single connected path of n roads has length n', () => {
    // Walk greedily from a vertex to build a simple path, then check.
    fc.assert(
      fc.property(fc.integer({ min: 0, max: V - 1 }), fc.integer({ min: 1, max: 15 }), (start, n) => {
        const topo = base.board.topology;
        const seen = new Set([start]);
        const path: number[] = [];
        let v = start;
        while (path.length < n) {
          const next = topo.vertexEdges[v]!.find((e) => {
            const [a, b] = topo.edgeVertices[e]!;
            return !seen.has(a === v ? b : a);
          });
          if (next === undefined) break;
          const [a, b] = topo.edgeVertices[next]!;
          v = a === v ? b : a;
          seen.add(v);
          path.push(next);
        }
        expect(longestRoadLength(withRoads(path), 0)).toBe(path.length);
      }),
      { numRuns: 300 },
    );
  });
});
