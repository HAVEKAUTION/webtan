import { describe, expect, it } from 'vitest';
import { heuristicBot, legalActions, viewFor, type GameState } from '../../src';
import { act, actEvents, expectError, scenario } from '../helpers';
import { Rng, seedRng } from '../../src/rng';

const none = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };

function anyOffer(): GameState {
  const s = scenario()
    .hand(0, { wool: 3 })
    .hand(1, { ore: 2, brick: 1 })
    .hand(2, { grain: 1 })
    .turn(0)
    .build();
  return act(s, {
    type: 'proposeTrade',
    player: 0,
    give: { ...none, wool: 1 },
    get: none,
    to: [1, 2],
    getAny: 1,
  });
}

describe('RULES §7.3 "N for anything" offers (D142)', () => {
  it('ask for anything: addressees answer with a counter naming their cards; the offerer takes one', () => {
    let s = anyOffer();
    expect(s.tradeOffer).toMatchObject({ getAny: 1, to: [1, 2] });
    expectError(s, { type: 'respondTrade', player: 1, accept: true }, 'BAD_TRADE');
    s = act(s, { type: 'counterTrade', player: 1, give: { ...none, ore: 1 }, get: { ...none, wool: 1 } });
    expect(legalActions(s, 0).canAcceptCounterFrom).toContain(1);
    const { state, events } = actEvents(s, { type: 'acceptCounter', player: 0, with: 1 });
    expect(state.players[0]!.resources).toMatchObject({ wool: 2, ore: 1 });
    expect(state.players[1]!.resources).toMatchObject({ ore: 1, wool: 1 });
    expect(events).toContainEqual(expect.objectContaining({ type: 'TradeCompleted', from: 0, with: 1 }));
  });

  it('the counter must give exactly the number asked for; named cards and "anything" are not mixed', () => {
    const s = anyOffer();
    expectError(
      s,
      { type: 'counterTrade', player: 1, give: { ...none, ore: 2 }, get: { ...none, wool: 1 } },
      'BAD_TRADE',
    );
    const t = scenario().hand(0, { wool: 3 }).turn(0).build();
    expectError(
      t,
      {
        type: 'proposeTrade',
        player: 0,
        give: { ...none, wool: 1 },
        get: { ...none, ore: 1 },
        to: [1],
        getAny: 1,
      },
      'BAD_TRADE',
    );
    expectError(
      t,
      { type: 'proposeTrade', player: 0, give: { ...none, wool: 1 }, get: none, to: [1], getAny: 5 },
      'INVALID_ACTION', // at most 4: refused as a malformed request,
    );
  });

  it('bots answer an "anything" offer with a counter or a no, never a plain yes', () => {
    const s = anyOffer();
    for (const p of [1, 2]) {
      const a = heuristicBot(viewFor(s, p), legalActions(s, p), new Rng(seedRng('x')));
      expect(['counterTrade', 'respondTrade']).toContain(a.type);
      if (a.type === 'respondTrade') expect(a.accept).toBe(false);
      act(s, a); // legal either way
    }
  });
});
