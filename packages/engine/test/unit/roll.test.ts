import { describe, expect, it } from 'vitest';
import { applyAction, totalCards } from '../../src';
import { act, actEvents, corner, expectError, hexAt, scenario } from '../helpers';

/** Hills 6 at (0,-1): p0 settlement on corner 0, p1 city on corner 3. */
function hills6() {
  const base = scenario().build();
  const h = hexAt(base, 0, -1);
  const sc = scenario()
    .settlement(0, corner(base, h, 0))
    .settlement(1, corner(base, h, 3), 'city')
    .turn(0, false)
    .rollTo(6);
  return { sc, h };
}

describe('RULES §4 turn structure', () => {
  it('§4.2 nothing but dev cards before rolling', () => {
    const s = scenario().settlement(0, 0).give(0, { brick: 5, lumber: 5 }).turn(0, false).build();
    expectError(s, { type: 'endTurn', player: 0 }, 'MUST_ROLL_FIRST');
    expectError(
      s,
      { type: 'buildRoad', player: 0, edge: s.board.topology.vertexEdges[0]![0]! },
      'MUST_ROLL_FIRST',
    );
    expectError(s, { type: 'bankTrade', player: 0, give: 'brick', get: 'ore' }, 'MUST_ROLL_FIRST');
    expectError(s, { type: 'buyDevCard', player: 0 }, 'MUST_ROLL_FIRST');
  });

  it('§4.1 rolling moves to Main; can only roll once; only the active player rolls', () => {
    const s = scenario().turn(0, false).rollTo(8).build();
    expectError(s, { type: 'rollDice', player: 1 }, 'NOT_YOUR_TURN');
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(state.phase.kind).toBe('main');
    expect(state.turn.rolled).toBe(true);
    expect(state.turn.dice![0] + state.turn.dice![1]).toBe(8);
    expect(events[0]).toMatchObject({ type: 'DiceRolled', total: 8 });
    expectError(state, { type: 'rollDice', player: 0 }, 'WRONG_PHASE');
  });

  it('§4.1 ending the turn passes to the next seat and matures bought dev cards', () => {
    const s = scenario().devCards(0, ['knight'], true).turn(3).build();
    const s2 = scenario().devCards(0, ['knight'], true).turn(0).build();
    const after = act(s2, { type: 'endTurn', player: 0 });
    expect(after.turn).toMatchObject({ active: 1, rolled: false, devCardPlayed: false });
    expect(after.turn.number).toBe(s2.turn.number + 1);
    expect(after.phase.kind).toBe('preRoll');
    expect(after.players[0]!.devCards).toEqual(['knight']);
    expect(after.players[0]!.newDevCards).toEqual([]);
    // wraps around
    expect(act(s, { type: 'endTurn', player: 3 }).turn.active).toBe(0);
  });

  it('dice are reproducible from the state RNG', () => {
    const s = scenario().turn(0, false).build();
    const a = act(s, { type: 'rollDice', player: 0 });
    const b = act(s, { type: 'rollDice', player: 0 });
    expect(a.turn.dice).toEqual(b.turn.dice);
    expect(a.rng).toEqual(b.rng);
    expect(a.rng).not.toEqual(s.rng);
  });
});

describe('RULES §5 production', () => {
  it('§5.1 settlement gets 1, city gets 2', () => {
    const { sc } = hills6();
    const s = sc.build();
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(state.players[0]!.resources.brick).toBe(1);
    expect(state.players[1]!.resources.brick).toBe(2);
    expect(totalCards(state.players[0]!.resources)).toBe(1);
    expect(state.bank.brick).toBe(19 - 3);
    expect(events.filter((e) => e.type === 'ResourcesProduced')).toHaveLength(2);
  });

  it('§5.1 non-matching numbers produce nothing', () => {
    const { sc } = hills6();
    const s = sc.rollTo(9).build();
    const state = act(s, { type: 'rollDice', player: 0 });
    expect(totalCards(state.players[0]!.resources) + totalCards(state.players[1]!.resources)).toBe(0);
  });

  it('§6.4 the robber blocks its hex', () => {
    const { sc, h } = hills6();
    const s = sc.mutate((x) => (x.robberHex = h)).build();
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(state.players[1]!.resources.brick).toBe(0);
    expect(events).toContainEqual({ type: 'ProductionBlocked', hex: h });
  });

  it('§5.2 production for one hex adds across adjacent hexes with the same number', () => {
    // A settlement touching two hexes with different numbers only collects from the rolled one.
    const base = scenario().build();
    const h = hexAt(base, 0, -1);
    const v = corner(base, h, 4); // also touches (0,-2) mountains 10 and (1,-2) pasture 2
    const s = scenario().settlement(0, v).turn(0, false).rollTo(6).build();
    const state = act(s, { type: 'rollDice', player: 0 });
    expect(state.players[0]!.resources).toMatchObject({ brick: 1, ore: 0 });
  });

  it('§5.3 shortage with one player owed: they get what is left', () => {
    const base = scenario().build();
    const h = hexAt(base, 0, -1);
    const s = scenario()
      .settlement(1, corner(base, h, 3), 'city')
      .give(2, { brick: 18 })
      .turn(0, false)
      .rollTo(6)
      .build();
    expect(s.bank.brick).toBe(1);
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(state.players[1]!.resources.brick).toBe(1);
    expect(state.bank.brick).toBe(0);
    expect(events).toContainEqual({ type: 'ProductionShortage', resource: 'brick', owed: 2, paid: 1 });
  });

  it('§5.3 shortage with several players owed: nobody gets that resource', () => {
    const { sc } = hills6();
    const s = sc.give(2, { brick: 17 }).build();
    expect(s.bank.brick).toBe(2); // owed 3
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(state.players[0]!.resources.brick).toBe(0);
    expect(state.players[1]!.resources.brick).toBe(0);
    expect(state.bank.brick).toBe(2);
    expect(events).toContainEqual({ type: 'ProductionShortage', resource: 'brick', owed: 3, paid: 0 });
  });

  it('§5.3 exactly enough in the bank pays everyone', () => {
    const { sc } = hills6();
    const s = sc.give(2, { brick: 16 }).build();
    const state = act(s, { type: 'rollDice', player: 0 });
    expect(state.players[0]!.resources.brick + state.players[1]!.resources.brick).toBe(3);
    expect(state.bank.brick).toBe(0);
  });

  it('§5.3 shortage of one resource does not affect another', () => {
    // Fields 6 at (-1,2) produces grain on the same roll.
    const base = scenario().build();
    const hills = hexAt(base, 0, -1);
    const fields = hexAt(base, -1, 2);
    const s = scenario()
      .settlement(0, corner(base, hills, 0))
      .settlement(1, corner(base, hills, 3))
      .settlement(2, corner(base, fields, 0))
      .give(3, { brick: 18 })
      .turn(0, false)
      .rollTo(6)
      .build();
    const state = act(s, { type: 'rollDice', player: 0 });
    expect(state.players[0]!.resources.brick + state.players[1]!.resources.brick).toBe(0);
    expect(state.players[2]!.resources.grain).toBe(1);
    expect(applyAction(state, { type: 'endTurn', player: 0 }).ok).toBe(true);
  });
});
