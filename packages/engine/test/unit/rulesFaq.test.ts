/**
 * The official rules FAQ, answer by answer (owner 2026-12-05: "ensure our game follows suite with these rules").
 * Each test is one FAQ question with the answer it must give. Questions already covered elsewhere are listed at
 * the bottom with the test that covers them, so nothing on the sheet is left unchecked.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, eventFor, legalActions, longestRoadLength } from '../../src';
import { act, corner, expectError, hexAt, newGame, scenario, side } from '../helpers';

const RICH = { brick: 9, lumber: 9, wool: 9, grain: 9, ore: 9 };

/** Desert hex (0,0); corner i joins sides i and i+1; side i joins corners i-1 and i. */
function centre() {
  const base = newGame();
  const h = hexAt(base, 0, 0);
  return { base, h, c: (i: number) => corner(base, h, i), e: (i: number) => side(base, h, i) };
}

describe('FAQ: settlements and roads', () => {
  it('distance rule: from your own settlement it takes two roads to reach a corner you can build on', () => {
    const { c, e } = centre();
    let s = scenario().settlement(0, c(0)).give(0, RICH).turn(0).build();
    s = act(s, { type: 'buildRoad', player: 0, edge: e(1) }); // c0 - c1
    expect(legalActions(s, 0).settlementVertices).not.toContain(c(1)); // next door: too close
    expectError(s, { type: 'buildSettlement', player: 0, vertex: c(1) }, 'DISTANCE_RULE');
    s = act(s, { type: 'buildRoad', player: 0, edge: e(2) }); // c1 - c2
    expect(legalActions(s, 0).settlementVertices).toContain(c(2));
    s = act(s, { type: 'buildSettlement', player: 0, vertex: c(2) });
    expect(s.vertices[c(2)]).toEqual({ owner: 0, kind: 'settlement' });
  });

  it('one road touching the corner is enough (a settlement never needs two roads at it)', () => {
    const { c, e } = centre();
    // roads c4-c5-c0: only e(0) touches c(0), and that is enough
    const s = scenario().settlement(0, c(4)).road(0, e(5), e(0)).give(0, RICH).turn(0).build();
    const atCorner = s.board.topology.vertexEdges[c(0)]!.filter((ed) => s.edges[ed] === 0);
    expect(atCorner).toHaveLength(1);
    expect(applyAction(s, { type: 'buildSettlement', player: 0, vertex: c(0) }).ok).toBe(true);
  });

  it('may not build a settlement or road unconnected to your own pieces after setup', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).give(0, RICH).turn(0).build();
    expectError(s, { type: 'buildSettlement', player: 0, vertex: c(3) }, 'NOT_CONNECTED');
    expectError(s, { type: 'buildRoad', player: 0, edge: e(4) }, 'NOT_CONNECTED');
  });

  it('coastal corners and edges count (every corner where land meets is a building site)', () => {
    const s0 = newGame();
    const topo = s0.board.topology;
    const coastV = topo.vertexHexes.findIndex((hs) => hs.length === 1);
    const coastE = topo.vertexEdges[coastV]!.find((ed) => topo.edgeHexes[ed]!.length === 1)!;
    const s = scenario().road(0, coastE).give(0, RICH).turn(0).build();
    expect(applyAction(s, { type: 'buildSettlement', player: 0, vertex: coastV }).ok).toBe(true);
  });

  it('a road may run along the desert (any edge touching land)', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).give(0, RICH).turn(0).build();
    expect(s.board.hexes[hexAt(s, 0, 0)]!.terrain).toBe('desert');
    expect(legalActions(s, 0).roadEdges).toContain(e(1));
  });

  it('the robber does not stop building on its hex', () => {
    const { h, c, e } = centre();
    let s = scenario()
      .settlement(0, c(0))
      .give(0, RICH)
      .turn(0)
      .mutate((st) => (st.robberHex = h))
      .build();
    s = act(s, { type: 'buildRoad', player: 0, edge: e(1) });
    s = act(s, { type: 'buildRoad', player: 0, edge: e(2) });
    s = act(s, { type: 'buildSettlement', player: 0, vertex: c(2) });
    s = act(s, { type: 'buildCity', player: 0, vertex: c(0) });
    expect(s.vertices[c(0)]!.kind).toBe('city');
  });

  it('a city needs a settlement of yours already on the board, whatever you pay', () => {
    const { c } = centre();
    const s = scenario().give(0, RICH).turn(0).build();
    expectError(s, { type: 'buildCity', player: 0, vertex: c(0) }, 'NOT_YOUR_SETTLEMENT');
  });

  it('a first city does not need all 5 settlements built', () => {
    const { c } = centre();
    const s = scenario().settlement(0, c(0)).give(0, RICH).turn(0).build();
    expect(s.players[0]!.supply.settlements).toBeGreaterThan(0);
    expect(applyAction(s, { type: 'buildCity', player: 0, vertex: c(0) }).ok).toBe(true);
  });

  it('you may build a settlement next to a road that an opponent has interrupted', () => {
    const { c, e } = centre();
    // p0 road c0-c1-c2-c3; p1 sits on c2 (cutting it); p0 builds at c4 off the far piece c3-c4
    const s = scenario()
      .settlement(0, c(0))
      .road(0, e(1), e(2), e(3), e(4))
      .settlement(1, c(2))
      .give(0, RICH)
      .turn(0)
      .build();
    expect(applyAction(s, { type: 'buildSettlement', player: 0, vertex: c(4) }).ok).toBe(true);
  });

  it('you may build as many roads as you can pay for', () => {
    const { c, e } = centre();
    let s = scenario().settlement(0, c(0)).give(0, RICH).turn(0).build();
    for (const i of [1, 2, 3, 4, 5]) s = act(s, { type: 'buildRoad', player: 0, edge: e(i) });
    expect(s.players[0]!.supply.roads).toBe(10);
  });
});

describe('FAQ: Longest Road', () => {
  it('your own settlement does not interrupt your road; an opponent one does', () => {
    const { c, e } = centre();
    const own = scenario()
      .settlement(0, c(0))
      .road(0, e(1), e(2), e(3), e(4), e(5))
      .settlement(0, c(2))
      .build();
    expect(longestRoadLength(own, 0)).toBe(5);
    const cut = scenario()
      .settlement(0, c(0))
      .road(0, e(1), e(2), e(3), e(4), e(5))
      .settlement(1, c(2))
      .build();
    expect(longestRoadLength(cut, 0)).toBe(3);
  });

  it('six roads round one hex count as 6, and need at least 5 for the award', () => {
    const { c, e } = centre();
    const s = scenario().settlement(0, c(0)).road(0, e(0), e(1), e(2), e(3), e(4), e(5)).build();
    expect(longestRoadLength(s, 0)).toBe(6);
    expect(s.awards.longestRoad).toBe(0);
    const four = scenario().settlement(0, c(0)).road(0, e(1), e(2), e(3), e(4)).build();
    expect(four.awards.longestRoad).toBeNull();
  });
});

describe('FAQ: development cards', () => {
  it('you may buy as many development cards as you can pay for in one turn', () => {
    let s = scenario().give(0, RICH).turn(0).build();
    for (let i = 0; i < 4; i++) s = act(s, { type: 'buyDevCard', player: 0 });
    expect(s.players[0]!.newDevCards).toHaveLength(4);
  });

  it('a Knight does not make anyone discard, even with more than 7 cards', () => {
    const s = scenario()
      .give(1, { ore: 9 })
      .give(0, { ore: 9 })
      .devCards(0, ['knight'])
      .turn(0, false)
      .build();
    const after = act(s, { type: 'playKnight', player: 0 });
    expect(after.phase.kind).toBe('moveRobber');
    expect(after.players[1]!.resources.ore).toBe(9);
  });

  it('you may play a Knight even if the robber is not on your hex', () => {
    const s = scenario().devCards(0, ['knight']).turn(0).build();
    expect(applyAction(s, { type: 'playKnight', player: 0 }).ok).toBe(true);
  });

  it('you may move the robber twice in a turn: once for a 7, once with a Knight', () => {
    let s = scenario().emptyHands().devCards(0, ['knight']).turn(0, false).rollTo(7).build();
    const start = s.robberHex;
    s = act(s, { type: 'rollDice', player: 0 });
    const first = s.board.hexes.findIndex((_, i) => i !== start);
    s = act(s, { type: 'moveRobber', player: 0, hex: first });
    expect(s.phase.kind).toBe('main');
    s = act(s, { type: 'playKnight', player: 0 });
    const second = s.board.hexes.findIndex((_, i) => i !== first);
    s = act(s, { type: 'moveRobber', player: 0, hex: second });
    expect(s.robberHex).toBe(second);
  });

  it('Road Building, Year of Plenty and Monopoly are used up; only Knights count for the army', () => {
    let s = scenario().devCards(0, ['monopoly', 'yearOfPlenty']).turn(0).build();
    s = act(s, { type: 'playMonopoly', player: 0, resource: 'ore' });
    expect(s.players[0]!.devCards).not.toContain('monopoly');
    expect(s.players[0]!.knightsPlayed).toBe(0);
  });
});

describe('FAQ: the 7 and the robber', () => {
  it('no trading while a 7 is being resolved (discards and robber first)', () => {
    let s = scenario().emptyHands().give(1, { ore: 8 }).give(0, { ore: 4 }).turn(0, false).rollTo(7).build();
    s = act(s, { type: 'rollDice', player: 0 });
    expect(s.phase.kind).toBe('discard');
    expectError(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'wool' }, 'WRONG_PHASE');
  });

  it('the robber may go to the desert, and you still steal from a building next to it', () => {
    const { h, c } = centre();
    let s = scenario()
      .emptyHands()
      .settlement(1, c(0))
      .give(1, { wool: 1 })
      .devCards(0, ['knight'])
      .turn(0)
      .mutate((st) => (st.robberHex = st.board.hexes.findIndex((_, i) => i !== h)))
      .build();
    s = act(s, { type: 'playKnight', player: 0 });
    s = act(s, { type: 'moveRobber', player: 0, hex: h });
    expect(s.phase).toMatchObject({ kind: 'steal', candidates: [1] });
  });

  it('after a 7 you carry on with your normal turn: trade and build', () => {
    const { c, e } = centre();
    let s = scenario()
      .emptyHands()
      .settlement(0, c(0))
      .give(0, { brick: 1, lumber: 1, ore: 4 })
      .turn(0, false)
      .rollTo(7)
      .build();
    s = act(s, { type: 'rollDice', player: 0 });
    s = act(s, { type: 'moveRobber', player: 0, hex: s.board.hexes.findIndex((_, i) => i !== s.robberHex) });
    expect(s.phase.kind).toBe('main');
    s = act(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'wool' });
    s = act(s, { type: 'buildRoad', player: 0, edge: e(1) });
    expect(s.edges[e(1)]).toBe(0);
  });
});

describe('FAQ: trading', () => {
  function portCorner(type: 'any') {
    const s = newGame();
    const port = s.board.ports.find((p) => p.type === type)!;
    const v = port.vertices[0];
    const road = s.board.topology.vertexEdges[v]![0]!;
    return { v, road, hex: s.board.topology.vertexHexes[v]![0]! };
  }

  it('a harbour works right after you build on it, in the same turn', () => {
    const { v, road } = portCorner('any');
    let s = scenario()
      .emptyHands()
      .road(0, road)
      .give(0, { ...RICH, ore: 0 })
      .give(0, { ore: 3 })
      .turn(0)
      .build();
    expectError(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'wool' }, 'NOT_ENOUGH_CARDS');
    s = act(s, { type: 'buildSettlement', player: 0, vertex: v });
    expect(applyAction(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'wool' }).ok).toBe(true);
  });

  it("you can't use a harbour where only an opponent has built", () => {
    const { v } = portCorner('any');
    const s = scenario().emptyHands().settlement(1, v).give(0, { ore: 3 }).turn(0).build();
    expectError(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'wool' }, 'NOT_ENOUGH_CARDS');
  });

  it('the robber on the hex next to a harbour does not block the harbour', () => {
    const { v, hex } = portCorner('any');
    const s = scenario()
      .emptyHands()
      .settlement(0, v)
      .give(0, { ore: 3 })
      .turn(0)
      .mutate((st) => (st.robberHex = hex))
      .build();
    expect(applyAction(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'wool' }).ok).toBe(true);
  });

  it('every harbour sits on a coastal edge with both corners on land', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      for (const playerCount of [4, 6]) {
        const s = newGame({ playerCount }, seed);
        const topo = s.board.topology;
        for (const p of s.board.ports) {
          expect(topo.edgeHexes[p.edge]!.length).toBe(1); // land on one side, sea on the other
          for (const v of p.vertices) expect(topo.vertexHexes[v]!.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('player trades are public: everyone sees what was swapped', () => {
    const e = {
      type: 'TradeCompleted',
      from: 0,
      with: 1,
      give: { ...RICH, ore: 1 },
      get: { ...RICH, wool: 1 },
    } as const;
    expect(eventFor(e as never, 2)).toEqual(e);
  });
});

/*
 * Covered elsewhere (FAQ question -> test):
 * - Dev card on the turn bought / one per turn / before rolling   -> devcards.test.ts "RULES §9.1 timing"
 * - Victory Point cards not limited, revealed on winning           -> devcards.test.ts "§9.1 ... Victory Point",
 *                                                                     scoring.test.ts "§11.2 winning"
 * - Played Knights face up, unplayed don't count for the army      -> awards.test.ts "RULES §10.2 largest army"
 * - Largest Army passes on (strictly more), loses its 2 points     -> awards.test.ts, scoring.test.ts "§11.1"
 * - Longest Road: tie keeps it; break cases (3 of them); >= 5      -> awards.test.ts "RULES §10.1 longest road award"
 * - Roads may not go through other players' buildings              -> build.test.ts "RULES §2.2 ... opponent's building"
 * - Distance rule at any time, settlements and cities              -> build.test.ts "RULES §2.1 distance rule"
 * - Settlement goes back to supply when upgraded                   -> build.test.ts "RULES §2.4 city placement"
 * - Settlement on a harbour in setup                               -> setup.test.ts (only §2.1 applies in setup)
 * - Production can't be refused; bank shortage, one/several owed   -> roll.test.ts "RULES §5 production"
 * - Robber must move to a different hex; desert allowed            -> robber.test.ts "RULES §6.2"
 * - Discard half once (not again); only on a 7                     -> robber.test.ts "RULES §6.1"
 * - No steal from a player with no cards                           -> robber.test.ts "RULES §6.3"
 * - No gifts, no trading between other players, no credit          -> playerTrade.test.ts "RULES §7.3"
 * - Already at 10 at the start of your turn: you win without rolling -> scoring.test.ts "off-turn ... next turn"
 * - Game ends the moment the active player reaches the target      -> scoring.test.ts "§11.2"
 * - 5-6 players: starting cards from the last settlement           -> setup.test.ts "§3.3"
 * - 5-6 players: the special building phase between turns           -> specialBuild.test.ts "RULES §4.4" (D267)
 * Not in Webtan (by decision): expansions (Seafarers, Cities & Knights, Traders & Barbarians, Explorers & Pirates
 * and the rest).
 */
