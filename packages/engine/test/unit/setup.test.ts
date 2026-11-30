import { describe, expect, it } from 'vitest';
import { applyAction, classicMap, createGame, legalActions, totalCards } from '../../src';
import { act, autoSetup, corner, expectError, hexAt, newGame, side } from '../helpers';

describe('RULES §3.1 player order', () => {
  it('fixed seat order when randomSeatOrder is off; seat 0 starts', () => {
    const s = newGame();
    expect(s.turnOrder).toEqual([0, 1, 2, 3]);
    expect(s.turn.active).toBe(0);
  });

  it('random seat order comes from the seed and is reproducible', () => {
    const orders = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const a = createGame({}, classicMap(), `seat-${i}`);
      const b = createGame({}, classicMap(), `seat-${i}`);
      expect(a.turnOrder).toEqual(b.turnOrder);
      expect([...a.turnOrder].sort()).toEqual([0, 1, 2, 3]);
      expect(a.turn.active).toBe(a.turnOrder[0]);
      orders.add(a.turnOrder.join());
    }
    expect(orders.size).toBeGreaterThan(5);
  });

  it('supports 3 players', () => {
    const s = autoSetup(newGame({ playerCount: 3 }));
    expect(s.players).toHaveLength(3);
    expect(s.phase.kind).toBe('preRoll');
  });
});

describe('RULES §3.2 snake placement', () => {
  it('order is P0..P3 then P3..P0, settlement then road each time', () => {
    let s = newGame();
    const seen: number[] = [];
    while (s.phase.kind === 'setup') {
      const p = s.turn.active;
      const l = legalActions(s, p);
      expect(s.phase.step).toBe('settlement');
      seen.push(p);
      s = act(s, { type: 'buildSettlement', player: p, vertex: l.settlementVertices[0]! });
      expect(s.phase).toMatchObject({ kind: 'setup', step: 'road' });
      expect(s.turn.active).toBe(p);
      s = act(s, { type: 'buildRoad', player: p, edge: legalActions(s, p).roadEdges[0]! });
    }
    expect(seen).toEqual([0, 1, 2, 3, 3, 2, 1, 0]);
    expect(s.phase.kind).toBe('preRoll');
    expect(s.turn).toMatchObject({ number: 1, active: 0, rolled: false });
  });

  it('setup settlement needs no road, but the distance rule applies', () => {
    let s = newGame();
    const h = hexAt(s, 0, 0);
    s = act(s, { type: 'buildSettlement', player: 0, vertex: corner(s, h, 0) });
    s = act(s, { type: 'buildRoad', player: 0, edge: side(s, h, 0) });
    // corner 1 is adjacent to corner 0 (they share side 1)
    expectError(s, { type: 'buildSettlement', player: 1, vertex: corner(s, h, 1) }, 'DISTANCE_RULE');
    expectError(s, { type: 'buildSettlement', player: 1, vertex: corner(s, h, 0) }, 'OCCUPIED');
    expect(applyAction(s, { type: 'buildSettlement', player: 1, vertex: corner(s, h, 2) }).ok).toBe(true);
  });

  it('setup road must touch the settlement just placed', () => {
    let s = newGame();
    const h = hexAt(s, 0, 0);
    s = act(s, { type: 'buildSettlement', player: 0, vertex: corner(s, h, 0) });
    expectError(s, { type: 'buildRoad', player: 0, edge: side(s, h, 3) }, 'NOT_NEXT_TO_SETTLEMENT');
    expect(applyAction(s, { type: 'buildRoad', player: 0, edge: side(s, h, 1) }).ok).toBe(true);
  });

  it('wrong step / wrong player / wrong actions are rejected', () => {
    const s = newGame();
    expectError(s, { type: 'buildRoad', player: 0, edge: 0 }, 'WRONG_PHASE');
    expectError(s, { type: 'buildSettlement', player: 1, vertex: 0 }, 'NOT_YOUR_TURN');
    expectError(s, { type: 'rollDice', player: 0 }, 'WRONG_PHASE');
    expectError(s, { type: 'endTurn', player: 0 }, 'WRONG_PHASE');
    expectError(s, { type: 'buildCity', player: 0, vertex: 0 }, 'WRONG_PHASE');
    const s2 = act(s, { type: 'buildSettlement', player: 0, vertex: 0 });
    expectError(s2, { type: 'buildSettlement', player: 0, vertex: 20 }, 'WRONG_PHASE');
  });

  it('setup placements are free', () => {
    const s = autoSetup(newGame());
    for (const p of s.players) {
      expect(p.supply).toEqual({ roads: 13, settlements: 3, cities: 4 });
    }
  });
});

describe('RULES §3.3 starting resources', () => {
  it('only the round-2 settlement pays out, one card per adjacent producing hex', () => {
    let s = newGame();
    // Round 1 for all four players.
    for (let i = 0; i < 4; i++) {
      const p = s.turn.active;
      s = act(s, { type: 'buildSettlement', player: p, vertex: legalActions(s, p).settlementVertices[0]! });
      expect(totalCards(s.players[p]!.resources)).toBe(0);
      s = act(s, { type: 'buildRoad', player: p, edge: legalActions(s, p).roadEdges[0]! });
    }
    // Round 2: player 3 places next to the desert at (0,0) and two producing hexes.
    const desert = hexAt(s, 0, 0);
    const v = legalActions(s, 3).settlementVertices.find((x) =>
      s.board.topology.vertexHexes[x]!.includes(desert),
    )!;
    const hexes = s.board.topology.vertexHexes[v]!;
    const expected = hexes.filter((h) => s.board.hexes[h]!.resource !== null).length;
    s = act(s, { type: 'buildSettlement', player: 3, vertex: v });
    expect(totalCards(s.players[3]!.resources)).toBe(expected);
    expect(expected).toBe(hexes.length - 1);
    for (const h of hexes) {
      const res = s.board.hexes[h]!.resource;
      if (res) expect(s.players[3]!.resources[res]).toBeGreaterThanOrEqual(1);
    }
  });

  it('bank limits apply', () => {
    let s = newGame();
    for (let i = 0; i < 4; i++) {
      const p = s.turn.active;
      s = act(s, { type: 'buildSettlement', player: p, vertex: legalActions(s, p).settlementVertices[0]! });
      s = act(s, { type: 'buildRoad', player: p, edge: legalActions(s, p).roadEdges[0]! });
    }
    const drained = { ...s, bank: { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 } };
    const v = legalActions(drained, 3).settlementVertices[0]!;
    const after = act(drained, { type: 'buildSettlement', player: 3, vertex: v });
    expect(totalCards(after.players[3]!.resources)).toBe(0);
  });
});

describe('RULES §3.4 robber start', () => {
  it('starts on the desert', () => {
    const s = newGame();
    expect(s.board.hexes[s.robberHex!]!.terrain).toBe('desert');
  });

  it('starts off-board on a map without a desert', () => {
    const m = classicMap();
    const noDesert = {
      ...m,
      robber: undefined,
      hexes: m.hexes.map((h) =>
        h.terrain === 'desert' ? { q: h.q, r: h.r, terrain: 'forest' as const, number: 7 + 3 } : h,
      ),
    };
    delete noDesert.robber;
    const s = createGame({ randomSeatOrder: false }, noDesert, 'x');
    expect(s.robberHex).toBeNull();
  });
});
