import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, totalCards } from '../../src';
import { act, actEvents, corner, expectError, hexAt, newGame, scenario, side } from '../helpers';

const RICH = { brick: 9, lumber: 9, wool: 9, grain: 9, ore: 9 };

/** Desert hex (0,0): p0 settlement on corner 0. Side i joins corners i-1 and i. */
function centre() {
  const base = newGame();
  const h = hexAt(base, 0, 0);
  const c = (i: number) => corner(base, h, i);
  const e = (i: number) => side(base, h, i);
  return { h, c, e, sc: scenario().settlement(0, c(0)).give(0, RICH).turn(0) };
}

describe('RULES §2.1 distance rule', () => {
  it('exhaustive: a building blocks its own vertex and every neighbour, nothing else (edges and corners too)', () => {
    const base = newGame();
    const topo = base.board.topology;
    for (let v = 0; v < topo.vertexCount; v++) {
      const s = scenario().settlement(1, v).build();
      const legal = new Set(legalActions(s, 0).settlementVertices);
      for (let w = 0; w < topo.vertexCount; w++) {
        const blocked = w === v || topo.vertexNeighbors[v]!.includes(w);
        expect(legal.has(w)).toBe(!blocked);
      }
      // coastal vertices have 2 neighbours, inland 3
      expect([2, 3]).toContain(topo.vertexNeighbors[v]!.length);
    }
  });

  it('applies to cities as well as settlements, and to your own buildings', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0), 'city').road(0, e(1)).give(0, RICH).turn(0).build();
    expectError(s, { type: 'buildSettlement', player: 0, vertex: c(1) }, 'DISTANCE_RULE');
  });
});

describe('RULES §2.2 road placement', () => {
  it('must connect to own road, settlement or city', () => {
    const { sc, e } = centre();
    let s = sc.build();
    expectError(s, { type: 'buildRoad', player: 0, edge: e(3) }, 'NOT_CONNECTED');
    s = act(s, { type: 'buildRoad', player: 0, edge: e(1) }); // touches the settlement
    s = act(s, { type: 'buildRoad', player: 0, edge: e(2) }); // touches the road
    expect(s.edges[e(2)]).toBe(0);
  });

  it("can't connect through a vertex holding an opponent's building", () => {
    const { c, e } = centre();
    const s = scenario()
      .settlement(0, c(0))
      .road(0, e(1), e(2))
      .settlement(1, c(2))
      .give(0, RICH)
      .turn(0)
      .build();
    expectError(s, { type: 'buildRoad', player: 0, edge: e(3) }, 'NOT_CONNECTED');
    // every other edge at c(2) is blocked too
    for (const edge of s.board.topology.vertexEdges[c(2)]!) {
      if (edge !== e(2)) expect(legalActions(s, 0).roadEdges).not.toContain(edge);
    }
  });

  it('an empty vertex at the end of your own road connects', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).road(0, e(1)).give(0, RICH).turn(0).build();
    expect(applyAction(s, { type: 'buildRoad', player: 0, edge: e(2) }).ok).toBe(true);
  });

  it('occupied edges are rejected', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).road(1, e(1)).give(0, RICH).turn(0).build();
    expectError(s, { type: 'buildRoad', player: 0, edge: e(1) }, 'OCCUPIED');
  });
});

describe('RULES §2.3 settlement placement', () => {
  it('must touch your own road and respect distance', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).road(0, e(1), e(2)).give(0, RICH).turn(0).build();
    expectError(s, { type: 'buildSettlement', player: 0, vertex: c(1) }, 'DISTANCE_RULE');
    expectError(s, { type: 'buildSettlement', player: 0, vertex: c(3) }, 'NOT_CONNECTED');
    const after = act(s, { type: 'buildSettlement', player: 0, vertex: c(2) });
    expect(after.vertices[c(2)]).toEqual({ owner: 0, kind: 'settlement' });
  });

  it("an opponent's road does not count", () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).road(1, e(2)).give(0, RICH).turn(0).build();
    expectError(s, { type: 'buildSettlement', player: 0, vertex: c(2) }, 'NOT_CONNECTED');
  });
});

describe('RULES §2.4 city placement', () => {
  it('only on your own settlement; the settlement returns to supply', () => {
    const { c, sc } = centre();
    const s = sc.settlement(1, c(3)).build();
    expectError(s, { type: 'buildCity', player: 0, vertex: c(3) }, 'NOT_YOUR_SETTLEMENT');
    expectError(s, { type: 'buildCity', player: 0, vertex: c(2) }, 'NOT_YOUR_SETTLEMENT');
    const before = s.players[0]!.supply;
    const { state, events } = actEvents(s, { type: 'buildCity', player: 0, vertex: c(0) });
    expect(state.vertices[c(0)]).toEqual({ owner: 0, kind: 'city' });
    expect(state.players[0]!.supply).toEqual({
      ...before,
      cities: before.cities - 1,
      settlements: before.settlements + 1,
    });
    expect(events).toContainEqual({ type: 'CityBuilt', player: 0, vertex: c(0) });
    expectError(state, { type: 'buildCity', player: 0, vertex: c(0) }, 'NOT_YOUR_SETTLEMENT');
  });
});

describe('RULES §8.1 building requirements and §1.7 costs', () => {
  it('pays the exact cost to the bank', () => {
    const { sc, e, c } = centre();
    let s = sc.build();
    const bank0 = { ...s.bank };
    s = act(s, { type: 'buildRoad', player: 0, edge: e(1) });
    expect(s.bank).toEqual({ ...bank0, brick: bank0.brick + 1, lumber: bank0.lumber + 1 });
    s = act(s, { type: 'buildRoad', player: 0, edge: e(2) });
    const bank1 = { ...s.bank };
    s = act(s, { type: 'buildSettlement', player: 0, vertex: c(2) });
    expect(s.bank).toEqual({
      ...bank1,
      brick: bank1.brick + 1,
      lumber: bank1.lumber + 1,
      wool: bank1.wool + 1,
      grain: bank1.grain + 1,
    });
    const bank2 = { ...s.bank };
    s = act(s, { type: 'buildCity', player: 0, vertex: c(2) });
    expect(s.bank).toEqual({ ...bank2, ore: bank2.ore + 3, grain: bank2.grain + 2 });
    const bank3 = { ...s.bank };
    s = act(s, { type: 'buyDevCard', player: 0 });
    expect(s.bank).toEqual({ ...bank3, ore: bank3.ore + 1, wool: bank3.wool + 1, grain: bank3.grain + 1 });
  });

  it("can't afford → CANT_AFFORD, and state is untouched", () => {
    const { c, e } = centre();
    const s = scenario()
      .settlement(0, c(0))
      .road(0, e(1), e(2))
      .turn(0)
      .hand(0, { brick: 1, lumber: 1, wool: 1, ore: 2, grain: 1 })
      .build();
    expectError(s, { type: 'buildCity', player: 0, vertex: c(0) }, 'CANT_AFFORD');
    expect(applyAction(s, { type: 'buildSettlement', player: 0, vertex: c(2) }).ok).toBe(true);
    const poor = scenario().settlement(0, c(0)).turn(0).build();
    expectError(poor, { type: 'buildRoad', player: 0, edge: e(1) }, 'CANT_AFFORD');
    expectError(poor, { type: 'buildSettlement', player: 0, vertex: c(2) }, 'CANT_AFFORD');
    expectError(poor, { type: 'buyDevCard', player: 0 }, 'CANT_AFFORD');
  });

  it('§1.6 piece limits: no pieces in supply → NO_PIECES', () => {
    const { sc, e, c } = centre();
    const base = sc.build();
    const noRoads = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, supply: { ...p.supply, roads: 0 } } : p)),
    };
    expectError(noRoads, { type: 'buildRoad', player: 0, edge: e(1) }, 'NO_PIECES');
    const noSett = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, supply: { ...p.supply, settlements: 0 } } : p)),
    };
    expectError(noSett, { type: 'buildSettlement', player: 0, vertex: c(2) }, 'NO_PIECES');
    const noCity = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, supply: { ...p.supply, cities: 0 } } : p)),
    };
    expectError(noCity, { type: 'buildCity', player: 0, vertex: c(0) }, 'NO_PIECES');
  });

  it('only the active player builds, only in Main', () => {
    const { sc, e } = centre();
    const s = sc.give(1, RICH).build();
    expectError(s, { type: 'buildRoad', player: 1, edge: e(1) }, 'NOT_YOUR_TURN');
    const pre = { ...s, phase: { kind: 'preRoll' as const }, turn: { ...s.turn, rolled: false } };
    expectError(pre, { type: 'buildRoad', player: 0, edge: e(1) }, 'MUST_ROLL_FIRST');
  });
});

describe('RULES §8.2 buying development cards', () => {
  it('draws the top card into the "bought this turn" pile', () => {
    const { sc } = centre();
    const s = sc.build();
    const top = s.devDeck[s.devDeck.length - 1];
    const { state, events } = actEvents(s, { type: 'buyDevCard', player: 0 });
    expect(state.devDeck).toHaveLength(24);
    expect(state.players[0]!.newDevCards).toEqual([top]);
    expect(state.players[0]!.devCards).toEqual([]);
    expect(events).toContainEqual({ type: 'DevCardBought', player: 0, card: top });
  });

  it('fails when the deck is empty', () => {
    const { sc } = centre();
    const s = { ...sc.build(), devDeck: [] };
    expectError(s, { type: 'buyDevCard', player: 0 }, 'DECK_EMPTY');
  });

  it('the total hand count drops by exactly the cost', () => {
    const { sc } = centre();
    const s = sc.build();
    const after = act(s, { type: 'buyDevCard', player: 0 });
    expect(totalCards(after.players[0]!.resources)).toBe(totalCards(s.players[0]!.resources) - 3);
  });
});
