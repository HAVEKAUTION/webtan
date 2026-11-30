import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  applyAction,
  checkInvariants,
  heuristicBot,
  playBotGame,
  randomBot,
  replay,
  ACTION_TYPES,
  type Action,
  type GameState,
} from '../../src';

describe('bots', () => {
  for (const [name, bots] of [
    ['randomBot', [randomBot]],
    ['heuristicBot', [heuristicBot]],
    ['mixed', [heuristicBot, randomBot]],
  ] as const) {
    it(`${name}: 20 games finish with a winner, only legal actions, invariants hold`, () => {
      for (let i = 0; i < 20; i++) {
        const r = playBotGame({
          seed: `${name}-${i}`,
          bots: [...bots],
          check: (s) => checkInvariants(s).join('; ') || null,
        });
        expect(r.failure).toBeUndefined();
        expect(r.state.phase.kind).toBe('gameOver');
        expect(r.state.winner).not.toBeNull();
      }
    });
  }

  it('bot games are deterministic per seed and replay exactly', () => {
    const a = playBotGame({ seed: 'det', bots: [heuristicBot, randomBot] });
    const b = playBotGame({ seed: 'det', bots: [heuristicBot, randomBot] });
    expect(a.log).toEqual(b.log);
    expect(replay(a.log).state).toEqual(a.state);
  });

  it('heuristic bots finish faster than random bots on average', () => {
    const turns = (bots: (typeof randomBot)[]) =>
      Array.from(
        { length: 10 },
        (_, i) => playBotGame({ seed: `speed-${i}`, bots }).state.turn.number,
      ).reduce((x, y) => x + y) / 10;
    expect(turns([heuristicBot])).toBeLessThan(turns([randomBot]));
  });

  it('3-player games work', () => {
    const r = playBotGame({ seed: 'three', bots: [heuristicBot], config: { playerCount: 3 } });
    expect(r.failure).toBeUndefined();
    expect(r.state.players).toHaveLength(3);
  });
});

/** States sampled from bot games, for property tests. */
const samples: GameState[] = (() => {
  const out: GameState[] = [];
  for (let i = 0; i < 6; i++) {
    const r = playBotGame({ seed: `sample-${i}`, bots: [randomBot] });
    let s = replay({ ...r.log, actions: [] }).state;
    r.log.actions.forEach((a, k) => {
      const res = applyAction(s, a);
      if (res.ok) s = res.state;
      if (k % 37 === 0) out.push(s);
    });
  }
  return out;
})();

const arbAction: fc.Arbitrary<Action> = fc
  .record({
    type: fc.constantFrom(...ACTION_TYPES),
    player: fc.integer({ min: -1, max: 4 }),
    vertex: fc.integer({ min: -1, max: 60 }),
    edge: fc.integer({ min: -1, max: 80 }),
    hex: fc.integer({ min: -1, max: 20 }),
    victim: fc.integer({ min: 0, max: 3 }),
    with: fc.integer({ min: 0, max: 3 }),
    accept: fc.boolean(),
    give: fc.constantFrom('lumber', 'brick', 'wool', 'grain', 'ore'),
    get: fc.constantFrom('lumber', 'brick', 'wool', 'grain', 'ore'),
    resource: fc.constantFrom('lumber', 'brick', 'wool', 'grain', 'ore'),
    resources: fc.oneof(
      fc.array(fc.constantFrom('lumber', 'brick', 'wool', 'grain', 'ore'), { maxLength: 3 }),
      fc.record({ ore: fc.nat(6), wool: fc.nat(6), grain: fc.nat(3) }),
    ),
    to: fc.array(fc.integer({ min: 0, max: 3 }), { maxLength: 4 }),
  })
  .map((r) => {
    // Shape the record into the right fields for its type (others are ignored by the engine).
    const a: Record<string, unknown> = { ...r };
    if (r.type === 'proposeTrade') {
      a.give = { [r.give]: 1 };
      a.get = { [r.get]: 1 };
    }
    return a as unknown as Action;
  });

describe('TESTING.md §3 property tests', () => {
  it('random actions on real states never throw; failures leave state unchanged; successes keep invariants', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: samples.length - 1 }), arbAction, (i, action) => {
        const s = samples[i]!;
        const before = JSON.stringify(s);
        const r = applyAction(s, action);
        expect(JSON.stringify(s)).toBe(before);
        if (r.ok) expect(checkInvariants(r.state)).toEqual([]);
        else expect(r.error.code).not.toBe('INTERNAL_ERROR');
      }),
      { numRuns: 3000 },
    );
  });

  it('actions by a player who is not expected to act are rejected', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: samples.length - 1 }), arbAction, (i, action) => {
        const s = samples[i]!;
        if (s.phase.kind === 'discard' || s.tradeOffer) return;
        if (action.player === s.turn.active) return;
        expect(applyAction(s, action).ok).toBe(false);
      }),
      { numRuns: 2000 },
    );
  });
});
