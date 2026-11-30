import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, totalCards, type GameState } from '../../src';
import { act, actEvents, corner, expectError, hexAt, scenario, side } from '../helpers';

const none = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };

describe('RULES §9.1 timing', () => {
  it("a card bought this turn can't be played until a later turn", () => {
    let s = scenario().hand(0, { ore: 1, wool: 1, grain: 1 }).turn(0).build();
    // make sure the top card is a monopoly
    s = { ...s, devDeck: [...s.devDeck.filter((c, i) => i !== s.devDeck.indexOf('monopoly')), 'monopoly'] };
    s = act(s, { type: 'buyDevCard', player: 0 });
    expectError(s, { type: 'playMonopoly', player: 0, resource: 'ore' }, 'CARD_BOUGHT_THIS_TURN');
    expect(legalActions(s, 0).playable.monopoly).toBe(false);
    // next time it's player 0's turn, it's playable
    for (let p = 0; p < 4; p++)
      s = act(
        { ...s, phase: { kind: 'main' }, turn: { ...s.turn, rolled: true } },
        { type: 'endTurn', player: s.turn.active },
      );
    expect(s.turn.active).toBe(0);
    expect(applyAction(s, { type: 'playMonopoly', player: 0, resource: 'ore' }).ok).toBe(true);
  });

  it('at most one card per turn', () => {
    const s = scenario().devCards(0, ['monopoly', 'yearOfPlenty']).turn(0).build();
    const a = act(s, { type: 'playMonopoly', player: 0, resource: 'ore' });
    expectError(
      a,
      { type: 'playYearOfPlenty', player: 0, resources: ['ore', 'ore'] },
      'DEV_CARD_ALREADY_PLAYED',
    );
    expect(legalActions(a, 0).playable.yearOfPlenty).toBe(false);
  });

  it('playable before rolling and in Main, not in other phases or by others', () => {
    const s = scenario().devCards(0, ['monopoly']).devCards(1, ['monopoly']).turn(0, false).build();
    expect(applyAction(s, { type: 'playMonopoly', player: 0, resource: 'ore' }).ok).toBe(true);
    expectError(s, { type: 'playMonopoly', player: 1, resource: 'ore' }, 'NOT_YOUR_TURN');
    const discard: GameState = { ...s, phase: { kind: 'discard', pending: { 2: 4 } } };
    expectError(discard, { type: 'playMonopoly', player: 0, resource: 'ore' }, 'WRONG_PHASE');
    const steal: GameState = { ...s, phase: { kind: 'steal', candidates: [1] } };
    expectError(steal, { type: 'playMonopoly', player: 0, resource: 'ore' }, 'WRONG_PHASE');
  });

  it("you can't play a card you don't have", () => {
    const s = scenario().turn(0).build();
    expectError(s, { type: 'playKnight', player: 0 }, 'NO_SUCH_CARD');
    expectError(s, { type: 'playRoadBuilding', player: 0 }, 'NO_SUCH_CARD');
  });

  it('a Victory Point card bought this turn does not block playing another card', () => {
    const s = scenario().devCards(0, ['knight']).devCards(0, ['victoryPoint'], true).turn(0).build();
    expect(applyAction(s, { type: 'playKnight', player: 0 }).ok).toBe(true);
  });
});

describe('RULES §9.2 Knight', () => {
  it('stays face-up and counts toward the army', () => {
    const s = scenario().devCards(0, ['knight']).turn(0).build();
    const { state, events } = actEvents(s, { type: 'playKnight', player: 0 });
    expect(state.players[0]!.playedDevCards).toEqual(['knight']);
    expect(state.players[0]!.devCards).toEqual([]);
    expect(state.players[0]!.knightsPlayed).toBe(1);
    expect(state.turn.devCardPlayed).toBe(true);
    expect(events).toContainEqual({ type: 'DevCardPlayed', player: 0, card: 'knight' });
  });
});

describe('RULES §9.3 Road Building', () => {
  const base = scenario().build();
  const h = hexAt(base, 0, 0);
  const c = (i: number) => corner(base, h, i);
  const e = (i: number) => side(base, h, i);

  it('places 2 free roads, then returns to the phase it came from', () => {
    const s = scenario().settlement(0, c(0)).devCards(0, ['roadBuilding']).turn(0, false).build();
    const a = act(s, { type: 'playRoadBuilding', player: 0 });
    expect(a.phase).toEqual({ kind: 'roadBuilding', remaining: 2 });
    expectError(a, { type: 'rollDice', player: 0 }, 'WRONG_PHASE');
    const b = act(a, { type: 'buildRoad', player: 0, edge: e(1) });
    expect(b.phase).toEqual({ kind: 'roadBuilding', remaining: 1 });
    const d = act(b, { type: 'buildRoad', player: 0, edge: e(2) });
    expect(d.phase.kind).toBe('preRoll');
    expect(d.bank).toEqual(s.bank); // free
    expect(d.players[0]!.supply.roads).toBe(13);
    expectError(b, { type: 'buildRoad', player: 0, edge: e(4) }, 'NOT_CONNECTED');
  });

  it('with only 1 road piece left, places 1', () => {
    const s = scenario()
      .settlement(0, c(0))
      .devCards(0, ['roadBuilding'])
      .turn(0)
      .mutate((x) => (x.players[0]!.supply.roads = 1))
      .build();
    const a = act(s, { type: 'playRoadBuilding', player: 0 });
    expect(a.phase).toEqual({ kind: 'roadBuilding', remaining: 1 });
    const b = act(a, { type: 'buildRoad', player: 0, edge: e(1) });
    expect(b.phase.kind).toBe('main');
  });

  it('no pieces or no legal spots: the card cannot be played (and is kept)', () => {
    const noPieces = scenario()
      .settlement(0, c(0))
      .devCards(0, ['roadBuilding'])
      .turn(0)
      .mutate((x) => (x.players[0]!.supply.roads = 0))
      .build();
    expectError(noPieces, { type: 'playRoadBuilding', player: 0 }, 'NO_PIECES');
    // Settlement with all its edges taken by opponents: nowhere to build.
    const boxed = scenario().settlement(0, c(0));
    const edges = boxed.build().board.topology.vertexEdges[c(0)]!;
    const s = boxed
      .road(1, ...edges)
      .devCards(0, ['roadBuilding'])
      .turn(0)
      .build();
    expectError(s, { type: 'playRoadBuilding', player: 0 }, 'NO_LEGAL_PLACEMENT');
    expect(legalActions(s, 0).playable.roadBuilding).toBe(false);
  });

  it('ends early automatically if the first road leaves no legal spot', () => {
    // Own settlement at c(0); every other edge there is an opponent road, and an opponent building sits at the
    // far end of e(1) (artificial, but legal for the road rules), so after e(1) there is nowhere left.
    const sc = scenario().settlement(0, c(0)).settlement(1, c(1));
    const s0 = sc.build();
    const around = s0.board.topology.vertexEdges[c(0)]!.filter((x) => x !== e(1));
    const s = sc
      .road(2, ...around)
      .devCards(0, ['roadBuilding'])
      .turn(0)
      .build();
    const a = act(s, { type: 'playRoadBuilding', player: 0 });
    expect(a.phase).toEqual({ kind: 'roadBuilding', remaining: 2 });
    const b = act(a, { type: 'buildRoad', player: 0, edge: e(1) });
    expect(b.phase.kind).toBe('main');
  });
});

describe('RULES §9.4 Year of Plenty', () => {
  it('takes any 2 (same or different)', () => {
    const s = scenario().devCards(0, ['yearOfPlenty', 'yearOfPlenty']).turn(0).build();
    const a = act(s, { type: 'playYearOfPlenty', player: 0, resources: ['ore', 'ore'] });
    expect(a.players[0]!.resources.ore).toBe(2);
    expect(a.bank.ore).toBe(17);
    const b = act(s, { type: 'playYearOfPlenty', player: 0, resources: ['ore', 'wool'] });
    expect(b.players[0]!.resources).toMatchObject({ ore: 1, wool: 1 });
    expectError(s, { type: 'playYearOfPlenty', player: 0, resources: ['ore'] }, 'INVALID_ACTION');
  });

  it('depleted bank: only one card left → take one; none → cannot play; unavailable choice → error', () => {
    const one = scenario()
      .devCards(0, ['yearOfPlenty'])
      .give(1, { lumber: 19, brick: 19, wool: 19, grain: 19, ore: 18 })
      .turn(0)
      .build();
    expect(totalCards(one.bank)).toBe(1);
    expectError(one, { type: 'playYearOfPlenty', player: 0, resources: ['ore', 'ore'] }, 'INVALID_ACTION');
    expectError(one, { type: 'playYearOfPlenty', player: 0, resources: ['wool'] }, 'BANK_EMPTY');
    expect(
      act(one, { type: 'playYearOfPlenty', player: 0, resources: ['ore'] }).players[0]!.resources.ore,
    ).toBe(1);

    const empty = scenario()
      .devCards(0, ['yearOfPlenty'])
      .give(1, { lumber: 19, brick: 19, wool: 19, grain: 19, ore: 19 })
      .turn(0)
      .build();
    expectError(empty, { type: 'playYearOfPlenty', player: 0, resources: [] }, 'BANK_EMPTY');
    expect(legalActions(empty, 0).playable.yearOfPlenty).toBe(false);

    const noOre = scenario().devCards(0, ['yearOfPlenty']).give(1, { ore: 19 }).turn(0).build();
    expectError(noOre, { type: 'playYearOfPlenty', player: 0, resources: ['ore', 'wool'] }, 'BANK_EMPTY');
  });
});

describe('RULES §9.5 Monopoly', () => {
  it('takes every card of that type from every opponent', () => {
    const s = scenario()
      .devCards(0, ['monopoly'])
      .hand(0, { grain: 1 })
      .hand(1, { grain: 3, ore: 1 })
      .hand(3, { grain: 2 })
      .turn(0)
      .build();
    const { state, events } = actEvents(s, { type: 'playMonopoly', player: 0, resource: 'grain' });
    expect(state.players[0]!.resources.grain).toBe(6);
    expect(state.players[1]!.resources).toEqual({ ...none, ore: 1 });
    expect(state.players[3]!.resources.grain).toBe(0);
    expect(events).toContainEqual({ type: 'MonopolyTaken', player: 0, resource: 'grain', total: 5 });
  });

  it('nobody holding it: takes nothing, card is still used', () => {
    const s = scenario().devCards(0, ['monopoly']).turn(0).build();
    const a = act(s, { type: 'playMonopoly', player: 0, resource: 'wool' });
    expect(a.players[0]!.resources.wool).toBe(0);
    expect(a.players[0]!.playedDevCards).toEqual(['monopoly']);
  });
});

describe('RULES §9.6 Victory Point cards', () => {
  it('are hidden points (see view tests) and are never played', () => {
    const s = scenario().devCards(0, ['victoryPoint']).turn(0).build();
    const l = legalActions(s, 0);
    expect(Object.values(l.playable).some(Boolean)).toBe(false);
  });
});
