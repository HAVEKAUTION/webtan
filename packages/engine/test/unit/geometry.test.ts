import { describe, expect, it } from 'vitest';
import { buildTopology, coastalCycle } from '../../src/geometry/topology';
import { hexDistance, hexesInRadius, ring } from '../../src/geometry/hex';

const classic = buildTopology(hexesInRadius(2));

describe('BOARD_GEOMETRY hex helpers', () => {
  it('radius-2 board has 19 hexes', () => {
    expect(hexesInRadius(2)).toHaveLength(19);
  });

  it('ring(r) has 6r hexes all at distance r, starting at the requested corner', () => {
    for (const r of [1, 2, 3]) {
      for (let c = 0; c < 6; c++) {
        const hs = ring(r, c);
        expect(hs).toHaveLength(6 * r);
        expect(new Set(hs.map((h) => `${h.q},${h.r}`)).size).toBe(6 * r);
        for (const h of hs) expect(hexDistance(h, { q: 0, r: 0 })).toBe(r);
      }
    }
    expect(ring(0)).toEqual([{ q: 0, r: 0 }]);
  });
});

describe('BOARD_GEOMETRY topology (classic board)', () => {
  it('has 54 vertices, 72 edges, 30 coastal edges', () => {
    expect(classic.vertexCount).toBe(54);
    expect(classic.edgeCount).toBe(72);
    expect(classic.edgeIsCoastal.filter(Boolean)).toHaveLength(30);
  });

  it('every vertex has 2–3 edges and 1–3 land hexes', () => {
    for (let v = 0; v < classic.vertexCount; v++) {
      expect(classic.vertexEdges[v]!.length).toBeGreaterThanOrEqual(2);
      expect(classic.vertexEdges[v]!.length).toBeLessThanOrEqual(3);
      expect(classic.vertexHexes[v]!.length).toBeGreaterThanOrEqual(1);
      expect(classic.vertexHexes[v]!.length).toBeLessThanOrEqual(3);
    }
  });

  it('every edge has 2 distinct vertices and 1–2 land hexes', () => {
    for (let e = 0; e < classic.edgeCount; e++) {
      const [a, b] = classic.edgeVertices[e]!;
      expect(a).not.toBe(b);
      expect(classic.edgeHexes[e]!.length).toBeGreaterThanOrEqual(1);
      expect(classic.edgeHexes[e]!.length).toBeLessThanOrEqual(2);
    }
  });

  it('adjacency is symmetric and consistent', () => {
    for (let v = 0; v < classic.vertexCount; v++) {
      for (const n of classic.vertexNeighbors[v]!) expect(classic.vertexNeighbors[n]).toContain(v);
      for (const e of classic.vertexEdges[v]!) expect(classic.edgeVertices[e]).toContain(v);
    }
    for (let h = 0; h < classic.hexCount; h++) {
      expect(new Set(classic.hexVertices[h]).size).toBe(6);
      expect(new Set(classic.hexEdges[h]).size).toBe(6);
      for (const v of classic.hexVertices[h]!) expect(classic.vertexHexes[v]).toContain(h);
      for (const e of classic.hexEdges[h]!) expect(classic.edgeHexes[e]).toContain(h);
      // side i joins corners i-1 and i
      for (let i = 0; i < 6; i++) {
        const e = classic.hexEdges[h]![i]!;
        expect([...classic.edgeVertices[e]!].sort()).toEqual(
          [classic.hexVertices[h]![(i + 5) % 6]!, classic.hexVertices[h]![i]!].sort(),
        );
      }
    }
  });

  it('ids are deterministic across builds', () => {
    expect(buildTopology(hexesInRadius(2))).toEqual(classic);
  });

  it('coastal cycle visits all 30 coastal edges, consecutive edges share a vertex', () => {
    const cyc = coastalCycle(classic);
    expect(cyc).toHaveLength(30);
    expect(new Set(cyc).size).toBe(30);
    for (let i = 0; i < cyc.length; i++) {
      const a = classic.edgeVertices[cyc[i]!]!;
      const b = classic.edgeVertices[cyc[(i + 1) % cyc.length]!]!;
      expect(a.some((v) => b.includes(v))).toBe(true);
    }
  });

  it('works for odd shapes: a single hex and a 2-hex strip', () => {
    const one = buildTopology([{ q: 0, r: 0 }]);
    expect(one.vertexCount).toBe(6);
    expect(one.edgeCount).toBe(6);
    const two = buildTopology([
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ]);
    expect(two.vertexCount).toBe(10);
    expect(two.edgeCount).toBe(11);
    expect(two.edgeIsCoastal.filter(Boolean)).toHaveLength(10);
  });

  it('rejects duplicate hexes', () => {
    expect(() =>
      buildTopology([
        { q: 0, r: 0 },
        { q: 0, r: 0 },
      ]),
    ).toThrow();
  });
});
