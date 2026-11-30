import { describe, expect, it } from 'vitest';
import {
  Rng,
  applyAction,
  legalActions,
  seedRng,
  timeoutAction,
  totalCards,
  viewFor,
  type GameState,
} from '../../src';
import { act, actEvents, corner, expectError, hexAt, scenario } from '../helpers';

const none = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };

function seven(build: (sc: ReturnType<typeof scenario>) => ReturnType<typeof scenario>): GameState {
  const s = build(scenario().turn(0, false).rollTo(7)).build();
  return act(s, { type: 'rollDice', player: 0 });
}

describe('RULES §6.1 discard on a 7', () => {
  it('nobody over the limit → straight to moving the robber', () => {
    const s = seven((sc) => sc.hand(1, { ore: 7 }));
    expect(s.phase).toEqual({ kind: 'moveRobber', source: 'seven' });
  });

  it('8 cards discard 4, 9 cards discard 4, 7 cards none; several discarders in any order', () => {
    const s = seven((sc) => sc.hand(0, { ore: 8 }).hand(1, { wool: 5, grain: 4 }).hand(2, { brick: 7 }));
    expect(s.phase).toEqual({ kind: 'discard', pending: { 0: 4, 1: 4 } });
    // player 1 first, then the active player
    const a = act(s, { type: 'discard', player: 1, resources: { ...none, wool: 3, grain: 1 } });
    expect(a.phase).toEqual({ kind: 'discard', pending: { 0: 4 } });
    expect(a.players[1]!.resources).toMatchObject({ wool: 2, grain: 3 });
    const b = act(a, { type: 'discard', player: 0, resources: { ...none, ore: 4 } });
    expect(b.phase).toEqual({ kind: 'moveRobber', source: 'seven' });
    expect(b.bank.ore).toBe(19 - 8 + 4);
  });

  it('must discard exactly the right number, of cards you hold, only if you owe a discard', () => {
    const s = seven((sc) => sc.hand(1, { wool: 10 }).hand(2, { ore: 3 }));
    expectError(s, { type: 'discard', player: 1, resources: { ...none, wool: 4 } }, 'WRONG_DISCARD_COUNT');
    expectError(s, { type: 'discard', player: 1, resources: { ...none, wool: 6 } }, 'WRONG_DISCARD_COUNT');
    expectError(
      s,
      { type: 'discard', player: 1, resources: { ...none, wool: 4, ore: 1 } },
      'NOT_ENOUGH_CARDS',
    );
    expectError(s, { type: 'discard', player: 2, resources: { ...none, ore: 1 } }, 'NOT_DISCARDING');
    const done = act(s, { type: 'discard', player: 1, resources: { ...none, wool: 5 } });
    expectError(done, { type: 'discard', player: 1, resources: { ...none, wool: 5 } }, 'WRONG_PHASE');
  });

  it('nothing else happens until all discards are done', () => {
    const s = seven((sc) => sc.hand(1, { wool: 10 }));
    expectError(s, { type: 'moveRobber', player: 0, hex: 0 }, 'WRONG_PHASE');
    expectError(s, { type: 'endTurn', player: 0 }, 'WRONG_PHASE');
  });

  it('discardLimit is configurable (RULES §12)', () => {
    const s = act(scenario({ discardLimit: 9 }).hand(1, { ore: 9 }).turn(0, false).rollTo(7).build(), {
      type: 'rollDice',
      player: 0,
    });
    expect(s.phase.kind).toBe('moveRobber');
  });
});

describe('RULES §6.2 moving the robber', () => {
  it('must move to a different hex; desert allowed', () => {
    const s = seven((sc) => sc.mutate((x) => (x.robberHex = 0)));
    expectError(s, { type: 'moveRobber', player: 0, hex: 0 }, 'ROBBER_SAME_HEX');
    expectError(s, { type: 'moveRobber', player: 1, hex: 3 }, 'NOT_YOUR_TURN');
    const desert = s.board.hexes.findIndex((h) => h.terrain === 'desert');
    const after = act(s, { type: 'moveRobber', player: 0, hex: desert });
    expect(after.robberHex).toBe(desert);
    expect(after.phase.kind).toBe('main');
  });

  it('robber that starts off-board can go to any hex', () => {
    const s = seven((sc) => sc.mutate((x) => (x.robberHex = null)));
    for (let h = 0; h < s.board.hexes.length; h++) {
      expect(applyAction(s, { type: 'moveRobber', player: 0, hex: h }).ok).toBe(true);
    }
  });
});

describe('RULES §6.3 stealing', () => {
  const base = scenario().build();
  const h = hexAt(base, 1, -1);
  const c = (i: number) => corner(base, h, i);

  it('zero candidates (nobody there) → back to Main, no steal step', () => {
    const s = seven((sc) => sc);
    const { state, events } = actEvents(s, { type: 'moveRobber', player: 0, hex: h });
    expect(state.phase.kind).toBe('main');
    expect(events).toContainEqual({ type: 'NoStealPossible', player: 0 });
  });

  it('candidates exclude yourself and opponents with no cards', () => {
    const s = seven((sc) =>
      sc.settlement(0, c(0)).settlement(1, c(2)).settlement(2, c(4)).hand(1, {}).hand(2, { ore: 1 }),
    );
    const after = act(s, { type: 'moveRobber', player: 0, hex: h });
    expect(after.phase).toEqual({ kind: 'steal', candidates: [2], source: 'seven' });
  });

  it('exactly one candidate still requires the steal action', () => {
    const s = seven((sc) => sc.settlement(1, c(0)).hand(1, { wool: 1 }));
    const a = act(s, { type: 'moveRobber', player: 0, hex: h });
    expect(a.phase).toEqual({ kind: 'steal', candidates: [1], source: 'seven' });
    expectError(a, { type: 'endTurn', player: 0 }, 'WRONG_PHASE');
    expectError(a, { type: 'steal', player: 0, victim: 2 }, 'NOT_A_STEAL_CANDIDATE');
    const { state, events } = actEvents(a, { type: 'steal', player: 0, victim: 1 });
    expect(state.players[0]!.resources.wool).toBe(1);
    expect(state.players[1]!.resources.wool).toBe(0);
    expect(events).toContainEqual({
      type: 'CardStolen',
      thief: 0,
      victim: 1,
      resource: 'wool',
      random: false,
    });
    expect(state.phase.kind).toBe('main');
  });

  it('several candidates: thief picks; a random card moves; totals are conserved', () => {
    const s = seven((sc) =>
      sc.settlement(1, c(0)).settlement(2, c(3), 'city').hand(1, { ore: 2, grain: 2 }).hand(2, { brick: 3 }),
    );
    const a = act(s, { type: 'moveRobber', player: 0, hex: h });
    expect(a.phase).toEqual({ kind: 'steal', candidates: [1, 2], source: 'seven' });
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const b = act({ ...a, rng: seedRng(`steal-${i}`) }, { type: 'steal', player: 0, victim: 1 });
      expect(totalCards(b.players[0]!.resources)).toBe(1);
      expect(totalCards(b.players[1]!.resources)).toBe(3);
      seen.add(Object.entries(b.players[0]!.resources).find(([, n]) => n === 1)![0]);
    }
    expect([...seen].sort()).toEqual(['grain', 'ore']);
  });

  it('a 7 rolled before setup buildings exist still works end to end', () => {
    const s = seven((sc) => sc);
    expect(s.phase.kind).toBe('moveRobber');
  });
});

describe('RULES §6.5 Knight moves the robber without discards', () => {
  it('pre-roll Knight → move → steal → back to pre-roll', () => {
    const base = scenario().build();
    const h = hexAt(base, 1, -1);
    const s = scenario()
      .settlement(1, corner(base, h, 0))
      .hand(1, { ore: 9 })
      .hand(0, { wool: 9 })
      .devCards(0, ['knight'])
      .turn(0, false)
      .build();
    const a = act(s, { type: 'playKnight', player: 0 });
    expect(a.phase).toEqual({ kind: 'moveRobber', source: 'knight' });
    const b = act(a, { type: 'moveRobber', player: 0, hex: h });
    const c = act(b, { type: 'steal', player: 0, victim: 1 });
    expect(c.phase.kind).toBe('preRoll');
    expect(c.players[1]!.resources.ore).toBe(8); // no discard for anyone
    expect(c.players[0]!.resources.wool).toBe(9);
    expect(c.players[0]!.knightsPlayed).toBe(1);
  });
});

describe('RULES §6.3 variant: steal from a random player (owner request)', () => {
  const base = scenario().build();
  const h = hexAt(base, 1, -1);
  const c = (i: number) => corner(base, h, i);
  const setup = (seed: string) => {
    const s = seven((sc) =>
      sc.settlement(1, c(0)).settlement(2, c(3)).hand(1, { wool: 2 }).hand(2, { ore: 2 }),
    );
    return act({ ...s, rng: seedRng(seed) }, { type: 'moveRobber', player: 0, hex: h });
  };

  it('robs one eligible player, chosen by the engine, and marks the steal as random', () => {
    const victims = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const a = setup(`sr-${i}`);
      expect(a.phase).toEqual({ kind: 'steal', candidates: [1, 2], source: 'seven' });
      const { state, events } = actEvents(a, { type: 'stealRandom', player: 0 });
      const ev = events.find((e) => e.type === 'CardStolen');
      expect(ev).toMatchObject({ type: 'CardStolen', thief: 0, random: true });
      if (ev?.type === 'CardStolen') victims.add(ev.victim);
      expect(totalCards(state.players[0]!.resources)).toBe(1);
      expect(state.phase.kind).toBe('main');
    }
    expect(victims).toEqual(new Set([1, 2]));
  });

  it('a chosen steal is not marked random', () => {
    const { events } = actEvents(setup('x'), { type: 'steal', player: 0, victim: 1 });
    expect(events.find((e) => e.type === 'CardStolen')).toMatchObject({ random: false });
  });

  it('only during the steal step, and only for the active player', () => {
    expectError(scenario().turn(0).build(), { type: 'stealRandom', player: 0 }, 'WRONG_PHASE');
    expect(applyAction(setup('y'), { type: 'stealRandom', player: 1 }).ok).toBe(false);
  });
});

describe('RULES §6.5 with a Knight you always choose (owner 2026-12-01)', () => {
  const base = scenario().build();
  const h = hexAt(base, 1, -1);
  const knightState = (withConfig?: (s: GameState) => GameState) => {
    let s = scenario()
      .settlement(1, corner(base, h, 0))
      .settlement(2, corner(base, h, 3))
      .hand(1, { ore: 3 })
      .hand(2, { wool: 3 })
      .devCards(0, ['knight'])
      .turn(0, false)
      .build();
    if (withConfig) s = withConfig(s);
    return act(s, { type: 'playKnight', player: 0 });
  };

  it('§6.5 no random robber after a Knight', () => {
    expectError(knightState(), { type: 'randomRobber', player: 0 }, 'KNIGHT_CHOOSES');
  });

  it('§6.5 no "leave it to chance" victim after a Knight; choosing still works', () => {
    const s = act(knightState(), { type: 'moveRobber', player: 0, hex: h });
    expect(s.phase).toMatchObject({ kind: 'steal', source: 'knight' });
    expectError(s, { type: 'stealRandom', player: 0 }, 'KNIGHT_CHOOSES');
    const after = act(s, { type: 'steal', player: 0, victim: 2 });
    expect(after.players[2]!.resources.wool).toBe(2);
  });

  it('§6.5 the "random victim" table setting applies to a 7 only, not to a Knight', () => {
    const s = act(
      knightState((x) => ({ ...x, config: { ...x.config, robberSteal: 'random' } })),
      { type: 'moveRobber', player: 0, hex: h },
    );
    expect(s.phase).toMatchObject({ kind: 'steal', source: 'knight' });
  });

  it('§6.5 random robber and random victim still work after a 7', () => {
    const s = seven((sc) => sc.settlement(1, corner(base, h, 0)).hand(1, { ore: 2 }));
    expect(applyAction(s, { type: 'randomRobber', player: 0 }).ok).toBe(true);
  });
});

describe('RULES §6.5 out of time during a Knight: chosen, not random', () => {
  it('the timeout step after a Knight moves the robber and picks a victim deliberately', () => {
    const base = scenario().build();
    const h = hexAt(base, 1, -1);
    let s = scenario()
      .settlement(1, corner(base, h, 0))
      .hand(1, { ore: 3 })
      .devCards(0, ['knight'])
      .turn(0, false)
      .build();
    s = act(s, { type: 'playKnight', player: 0 });
    const rng = new Rng(seedRng('kt'));
    const a = timeoutAction(viewFor(s, 0), legalActions(s, 0), rng);
    expect(a.type).toBe('moveRobber');
    s = act(s, a);
    if (s.phase.kind === 'steal') {
      const b = timeoutAction(viewFor(s, 0), legalActions(s, 0), rng);
      expect(b.type).toBe('steal');
      expect(applyAction(s, b).ok).toBe(true);
    }
  });
});
