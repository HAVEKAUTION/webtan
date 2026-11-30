import { describe, expect, it } from 'vitest';
import { seedRng, totalCards, viewFor } from '../../src';
import { act, actEvents, corner, hexAt, scenario } from '../helpers';

describe('RULES §12 variant robberSteal = "random" (owner request)', () => {
  const base = scenario().build();
  const h = hexAt(base, 1, -1);

  it('the engine picks the victim at random among eligible players; no steal step', () => {
    const victims = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const s = scenario({ robberSteal: 'random' })
        .settlement(1, corner(base, h, 0))
        .settlement(2, corner(base, h, 3))
        .hand(1, { ore: 1 })
        .hand(2, { wool: 1 })
        .turn(0, false)
        .rollTo(7)
        .build();
      // a 7, not a Knight: with a Knight the victim is always chosen (RULES §6.5)
      const a = { ...act(s, { type: 'rollDice', player: 0 }), rng: seedRng(`v-${i}`) };
      const { state, events } = actEvents(a, { type: 'moveRobber', player: 0, hex: h });
      expect(state.phase.kind).toBe('main');
      const stolen = events.find((e) => e.type === 'CardStolen');
      expect(stolen).toMatchObject({ thief: 0, random: true });
      if (stolen?.type === 'CardStolen') victims.add(stolen.victim);
      expect(totalCards(state.players[0]!.resources)).toBe(1);
    }
    expect([...victims].sort()).toEqual([1, 2]);
  });

  it('with no eligible victim nothing is stolen', () => {
    const s = scenario({ robberSteal: 'random' }).devCards(0, ['knight']).turn(0).build();
    const a = act(s, { type: 'playKnight', player: 0 });
    const { events } = actEvents(a, { type: 'moveRobber', player: 0, hex: h });
    expect(events.some((e) => e.type === 'CardStolen')).toBe(false);
  });
});

describe('dice stats', () => {
  it('counts each roll total, overall and per player (owner request)', () => {
    const s = scenario().turn(0, false).rollTo(8).build();
    const after = act(s, { type: 'rollDice', player: 0 });
    expect(after.stats.rolls[8]).toBe(1);
    expect(after.stats.rolls.reduce((a, b) => a + b, 0)).toBe(1);
    expect(viewFor(after, 2).stats.rolls[8]).toBe(1);
    expect(after.stats.rollsBy[0]![8]).toBe(1);
    expect(after.stats.rollsBy[1]!.reduce((a, b) => a + b, 0)).toBe(0);
    expect(viewFor(after, 2).stats.rollsBy[0]![8]).toBe(1);
  });

  it('viewFor revealHands shows every hand (hot-seat) but never the deck or RNG', () => {
    const s = scenario().hand(1, { ore: 2 }).devCards(2, ['monopoly']).build();
    const v = viewFor(s, 0, { revealHands: true });
    expect(v.players[1]!.resources!.ore).toBe(2);
    expect(v.players[2]!.devCards).toEqual(['monopoly']);
    expect(JSON.stringify(v)).not.toContain('"rng"');
  });
});

describe('RULES §12 variant: random robber chosen in-game (owner request)', () => {
  it('moves the robber to a random other hex and robs a random eligible player there', () => {
    const hexes = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const s = scenario().turn(0, false).rollTo(7).build();
      const before = s.robberHex;
      const a = { ...act(s, { type: 'rollDice', player: 0 }), rng: seedRng(`rr-${i}`) };
      const { state, events } = actEvents(a, { type: 'randomRobber', player: 0 });
      expect(state.robberHex).not.toBe(before);
      expect(state.phase.kind).not.toBe('moveRobber');
      expect(state.phase.kind).not.toBe('steal');
      expect(events[0]).toMatchObject({ type: 'RobberMoved', player: 0 });
      hexes.add(state.robberHex!);
    }
    expect(hexes.size).toBeGreaterThan(5);
  });

  it('is only allowed while moving the robber', () => {
    const s = scenario().turn(0).build();
    expect(() => act(s, { type: 'randomRobber', player: 0 })).toThrow();
  });
});
