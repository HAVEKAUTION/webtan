import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src';
import { act, expectError, newGame, scenario } from '../helpers';

describe('RULES §2.1 blocked corners are listed with the legal targets (owner: show where you cannot build)', () => {
  it('in setup, every empty corner next to a building is blocked, and none of them is a target', () => {
    let s = newGame();
    const v0 = legalActions(s, 0).settlementVertices[10]!;
    s = act(s, { type: 'buildSettlement', player: 0, vertex: v0 });
    const e0 = legalActions(s, 0).roadEdges[0]!;
    s = act(s, { type: 'buildRoad', player: 0, edge: e0 });
    const l = legalActions(s, 1);
    const near = s.board.topology.vertexNeighbors[v0]!;
    expect([...l.blockedVertices].sort((a, b) => a - b)).toEqual([...near].sort((a, b) => a - b));
    for (const v of l.blockedVertices) {
      expect(l.settlementVertices).not.toContain(v);
      expectError(s, { type: 'buildSettlement', player: 1, vertex: v }, 'DISTANCE_RULE');
    }
    // nobody else's turn gets hints
    expect(legalActions(s, 0).blockedVertices).toEqual([]);
  });

  it('later, only blocked corners on your own roads are listed, and only when you can afford a settlement', () => {
    const base = scenario().setupDone().turn(0).build();
    expect(legalActions(base, 0).blockedVertices).toEqual([]);
    const s = scenario().setupDone().give(0, { lumber: 1, brick: 1, wool: 1, grain: 1 }).turn(0).build();
    const l = legalActions(s, 0);
    expect(l.blockedVertices.length).toBeGreaterThan(0);
    for (const v of l.blockedVertices) {
      expect(s.board.topology.vertexEdges[v]!.some((e) => s.edges[e] === 0)).toBe(true);
      expectError(s, { type: 'buildSettlement', player: 0, vertex: v }, 'DISTANCE_RULE');
    }
  });
});
