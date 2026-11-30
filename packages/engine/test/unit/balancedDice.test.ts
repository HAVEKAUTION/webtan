import { describe, expect, it } from 'vitest';
import { checkInvariants, seedRng, viewFor, type GameState } from '../../src';
import { act, scenario } from '../helpers';

/** Rolls `n` times as player 0, resetting to pre-roll each time (no turn passing needed for the dice). */
function rolls(
  dice: 'random' | 'balanced',
  n: number,
  seed = 'bal',
): { totals: number[]; codes: number[]; last: GameState } {
  let s = scenario({ dice }).emptyHands().turn(0, false).build();
  s = { ...s, rng: seedRng(seed) };
  const totals: number[] = [];
  const codes: number[] = [];
  for (let i = 0; i < n; i++) {
    const next = act(s, { type: 'rollDice', player: 0 });
    const d = next.turn.dice!;
    totals.push(d[0] + d[1]);
    codes.push((d[0] - 1) * 6 + (d[1] - 1));
    // back to pre-roll; hands emptied so a 7 never asks for discards
    s = {
      ...next,
      phase: { kind: 'preRoll' },
      turn: { ...next.turn, rolled: false, dice: null },
      players: next.players.map((p) => ({ ...p })),
    };
    for (const p of s.players) {
      for (const r of ['lumber', 'brick', 'wool', 'grain', 'ore'] as const) {
        s.bank = { ...s.bank, [r]: s.bank[r] + p.resources[r] };
        p.resources = { ...p.resources, [r]: 0 };
      }
    }
  }
  return { totals, codes, last: s };
}

describe('RULES §4.3 variant: balanced dice', () => {
  it('§4.3 the first 24 rolls never repeat a dice pair', () => {
    const { codes } = rolls('balanced', 24);
    expect(new Set(codes).size).toBe(24);
  });

  it('§4.3 the deck refills when 12 pairs are left, so a pair can come back', () => {
    const { codes } = rolls('balanced', 60);
    expect(new Set(codes).size).toBeLessThan(60);
  });

  it('§4.3 every total stays close to its true odds over a long game', () => {
    const { totals } = rolls('balanced', 2400);
    const ways = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
    for (let t = 2; t <= 12; t++) {
      const got = totals.filter((x) => x === t).length / totals.length;
      expect(Math.abs(got - ways[t]! / 36)).toBeLessThan(0.012);
    }
  });

  it('§4.3 the dice deck stays hidden from players and keeps the invariants', () => {
    const { last } = rolls('balanced', 30);
    expect(checkInvariants(last)).toEqual([]);
    expect('diceDeck' in viewFor(last, 0)).toBe(false);
  });

  it('§4.3 off by default: random dice keep no deck', () => {
    const { last } = rolls('random', 5);
    expect(last.diceDeck).toBeUndefined();
  });
});
