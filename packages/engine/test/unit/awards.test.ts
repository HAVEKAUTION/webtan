import { describe, expect, it } from 'vitest';
import { longestRoadLength, type GameState } from '../../src';
import { act, actEvents, corner, hexAt, scenario, side } from '../helpers';

const base = scenario().build();
/** Three hexes far enough apart that their corners never touch. */
const A = hexAt(base, 0, -2);
const B = hexAt(base, -1, 2);
const C = hexAt(base, 2, 0);
const centre = hexAt(base, 0, 0);
const east = hexAt(base, 1, 0);
const c = (h: number, i: number) => corner(base, h, i);
const e = (h: number, i: number) => side(base, h, i);
/** Sides 0..n-1 of a hex: a path c5-c0-c1-...  */
const run = (h: number, n: number) => Array.from({ length: n }, (_, i) => e(h, i));
/** The edge at vertex v that is not a side of hex h. */
const outward = (s: GameState, h: number, v: number) =>
  s.board.topology.vertexEdges[v]!.find((x) => !s.board.topology.hexEdges[h]!.includes(x))!;

const RICH = { brick: 9, lumber: 9, wool: 9, grain: 9, ore: 9 };

describe('RULES §10.1 longest road length', () => {
  it('a simple path', () => {
    expect(
      longestRoadLength(
        scenario()
          .road(0, ...run(A, 5))
          .build(),
        0,
      ),
    ).toBe(5);
  });

  it('a loop of 6', () => {
    expect(
      longestRoadLength(
        scenario()
          .road(0, ...run(centre, 6))
          .build(),
        0,
      ),
    ).toBe(6);
  });

  it('a fork counts only the longest branch through', () => {
    // path c0-c1-c2-c3 (sides 1,2,3) plus a 1-edge spur at c1
    const s0 = scenario().road(0, e(centre, 1), e(centre, 2), e(centre, 3)).build();
    const spur = outward(s0, centre, c(centre, 1));
    const s = scenario().road(0, e(centre, 1), e(centre, 2), e(centre, 3), spur).build();
    expect(longestRoadLength(s, 0)).toBe(3);
  });

  it('a loop with a tail', () => {
    const s0 = scenario().build();
    const tail = outward(s0, A, c(A, 2));
    expect(
      longestRoadLength(
        scenario()
          .road(0, ...run(A, 6), tail)
          .build(),
        0,
      ),
    ).toBe(7);
  });

  it('a figure-eight (two loops sharing a side) uses every edge', () => {
    const edges = new Set([...run(centre, 6), ...run(east, 6)]);
    expect(edges.size).toBe(11);
    expect(
      longestRoadLength(
        scenario()
          .road(0, ...edges)
          .build(),
        0,
      ),
    ).toBe(11);
  });

  it("an opponent's building breaks the path; the road may end at it", () => {
    // path c5-c0-c1-c2-c3-c4, opponent at c1 → pieces of 2 and 3
    const s = scenario()
      .road(0, ...run(A, 5))
      .settlement(1, c(A, 1))
      .build();
    expect(longestRoadLength(s, 0)).toBe(3);
    // own building does not break
    const own = scenario()
      .road(0, ...run(A, 5))
      .settlement(0, c(A, 1))
      .build();
    expect(longestRoadLength(own, 0)).toBe(5);
  });

  it('separate networks are not added together', () => {
    expect(
      longestRoadLength(
        scenario()
          .road(0, ...run(A, 3), ...run(B, 3))
          .build(),
        0,
      ),
    ).toBe(3);
  });
});

describe('RULES §10.1 longest road award', () => {
  it('first to reach 5 takes it', () => {
    const s = scenario()
      .settlement(0, c(A, 5))
      .road(0, ...run(A, 4))
      .give(0, RICH)
      .turn(0)
      .build();
    expect(s.awards.longestRoad).toBeNull();
    const { state, events } = actEvents(s, { type: 'buildRoad', player: 0, edge: e(A, 4) });
    expect(state.awards.longestRoad).toBe(0);
    expect(events).toContainEqual({
      type: 'AwardChanged',
      award: 'longestRoad',
      from: null,
      to: 0,
      value: 5,
    });
  });

  it('a tie does not take it; strictly exceeding does', () => {
    const s = scenario()
      .road(0, ...run(A, 5))
      .settlement(1, c(B, 5))
      .road(1, ...run(B, 4))
      .give(1, RICH)
      .turn(1)
      .build();
    expect(s.awards.longestRoad).toBe(0);
    const tied = act(s, { type: 'buildRoad', player: 1, edge: e(B, 4) });
    expect(tied.awards.longestRoad).toBe(0);
    const ahead = act(tied, { type: 'buildRoad', player: 1, edge: e(B, 5) });
    expect(ahead.awards.longestRoad).toBe(1);
  });

  /** p0 holds Longest Road with 6: a tail off c5, then sides 0..4 of A (tail-c5-c0-c1-c2-c3-c4). */
  function breakSetup(p1Len: number, p2Len: number) {
    const s0 = scenario().build();
    const tail = outward(s0, A, c(A, 5));
    // p0: sides 0..4 of A plus a tail off c5 → length 6
    // p3: a road ending at c1 of A from outside, ready to settle there
    const into = outward(s0, A, c(A, 1));
    return scenario()
      .road(0, ...run(A, 5), tail)
      .road(1, ...run(B, p1Len))
      .road(2, ...run(C, p2Len))
      .road(3, into)
      .give(3, RICH)
      .turn(3)
      .build();
  }

  it('break: a unique new longest (≥5) takes it', () => {
    const s = breakSetup(5, 4);
    expect(s.awards.longestRoad).toBe(0);
    const { state, events } = actEvents(s, { type: 'buildSettlement', player: 3, vertex: c(A, 1) });
    expect(state.players[0]!.longestRoad).toBe(3); // tail-c5-c0-c1 and c1-c2-c3-c4
    expect(state.awards.longestRoad).toBe(1);
    expect(events).toContainEqual({ type: 'AwardChanged', award: 'longestRoad', from: 0, to: 1, value: 5 });
  });

  it('break: a tie among others → nobody holds it', () => {
    const state = act(breakSetup(5, 5), { type: 'buildSettlement', player: 3, vertex: c(A, 1) });
    expect(state.awards.longestRoad).toBeNull();
  });

  it('break: nobody else ≥ 5 → nobody holds it', () => {
    const state = act(breakSetup(4, 3), { type: 'buildSettlement', player: 3, vertex: c(A, 1) });
    expect(state.awards.longestRoad).toBeNull();
  });

  it('break: holder still tied for longest keeps it', () => {
    // Settling at c5 cuts off only the tail: p0 drops to 5, tied with p1
    const s0 = scenario().build();
    const tail = outward(s0, A, c(A, 5));
    const into = e(A, 5);
    const s = scenario()
      .road(0, ...run(A, 5), tail)
      .road(1, ...run(B, 5))
      .road(3, into)
      .give(3, RICH)
      .turn(3)
      .build();
    expect(s.awards.longestRoad).toBe(0);
    const state = act(s, { type: 'buildSettlement', player: 3, vertex: c(A, 5) });
    expect(state.players[0]!.longestRoad).toBe(5); // c5-c0-c1-c2-c3-c4
    expect(state.awards.longestRoad).toBe(0);
  });
});

describe('RULES §10.2 largest army', () => {
  it('first to 3 knights takes it; a tie does not; strictly more does', () => {
    let s = scenario()
      .devCards(0, ['knight'])
      .turn(0)
      .mutate((x) => (x.players[0]!.knightsPlayed = 2))
      .build();
    const r = actEvents(s, { type: 'playKnight', player: 0 });
    expect(r.state.awards.largestArmy).toBe(0);
    expect(r.events).toContainEqual({
      type: 'AwardChanged',
      award: 'largestArmy',
      from: null,
      to: 0,
      value: 3,
    });

    s = scenario()
      .devCards(1, ['knight', 'knight'])
      .turn(1)
      .mutate((x) => {
        x.players[0]!.knightsPlayed = 3;
        x.players[1]!.knightsPlayed = 2;
        x.awards.largestArmy = 0;
      })
      .build();
    const tied = act(s, { type: 'playKnight', player: 1 });
    expect(tied.awards.largestArmy).toBe(0);
    const next = { ...tied, phase: { kind: 'main' as const }, turn: { ...tied.turn, devCardPlayed: false } };
    const ahead = act(next, { type: 'playKnight', player: 1 });
    expect(ahead.awards.largestArmy).toBe(1);
  });

  it('fewer than 3 knights never takes it', () => {
    const s = scenario()
      .devCards(0, ['knight'])
      .turn(0)
      .mutate((x) => (x.players[0]!.knightsPlayed = 1))
      .build();
    expect(act(s, { type: 'playKnight', player: 0 }).awards.largestArmy).toBeNull();
  });
});
