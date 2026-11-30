import { describe, expect, it } from 'vitest';
import { actorsFor, legalActions, type Action, type GameState } from '../../src';
import { act, actEvents, corner, expectError, hexAt, scenario, side } from '../helpers';

const none = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
const give = { ...none, wool: 2 };
const get = { ...none, ore: 1 };

function offered(to: number[] = [1, 2, 3]): GameState {
  const s = scenario()
    .hand(0, { wool: 3, brick: 1, lumber: 1 })
    .hand(1, { ore: 2 })
    .hand(2, { ore: 1 })
    .hand(3, {})
    .turn(0)
    .build();
  return act(s, { type: 'proposeTrade', player: 0, give, get, to });
}

describe('RULES §7.3 player trade', () => {
  it('propose → accept → confirm with exactly one acceptor', () => {
    let s = offered();
    expect(s.tradeOffer).toMatchObject({
      from: 0,
      to: [1, 2, 3],
      responses: { 1: 'pending', 2: 'pending', 3: 'pending' },
    });
    expect(actorsFor(s)).toEqual([0, 1, 2, 3]);
    s = act(s, { type: 'respondTrade', player: 1, accept: true });
    s = act(s, { type: 'respondTrade', player: 2, accept: true });
    s = act(s, { type: 'respondTrade', player: 3, accept: false });
    expect(legalActions(s, 0).canConfirmTradeWith).toEqual([1, 2]);
    const { state, events } = actEvents(s, { type: 'confirmTrade', player: 0, with: 2 });
    expect(state.players[0]!.resources).toMatchObject({ wool: 1, ore: 1 });
    expect(state.players[2]!.resources).toMatchObject({ wool: 2, ore: 0 });
    expect(state.players[1]!.resources).toMatchObject({ ore: 2, wool: 0 });
    expect(state.tradeOffer).toBeNull();
    expect(state.bank).toEqual(s.bank);
    expect(events).toContainEqual({ type: 'TradeCompleted', from: 0, with: 2, give, get });
  });

  it("can't confirm with someone who hasn't accepted", () => {
    let s = offered();
    expectError(s, { type: 'confirmTrade', player: 0, with: 1 }, 'TRADE_NOT_ACCEPTED');
    s = act(s, { type: 'respondTrade', player: 1, accept: false });
    expectError(s, { type: 'confirmTrade', player: 0, with: 1 }, 'TRADE_NOT_ACCEPTED');
  });

  it('both sides must give at least one card (no gifts)', () => {
    const s = scenario().hand(0, { wool: 3 }).turn(0).build();
    expectError(s, { type: 'proposeTrade', player: 0, give: none, get, to: [1] }, 'BAD_TRADE');
    expectError(s, { type: 'proposeTrade', player: 0, give, get: none, to: [1] }, 'BAD_TRADE');
  });

  it("can't swap a resource for the same resource", () => {
    const s = scenario().hand(0, { wool: 3 }).turn(0).build();
    expectError(
      s,
      {
        type: 'proposeTrade',
        player: 0,
        give: { ...none, wool: 2 },
        get: { ...none, wool: 1, ore: 1 },
        to: [1],
      },
      'BAD_TRADE',
    );
  });

  it('only the active player proposes; opponents cannot trade with each other or themselves', () => {
    const s = scenario().hand(0, { wool: 3 }).hand(1, { wool: 3 }).turn(0).build();
    expectError(s, { type: 'proposeTrade', player: 1, give, get, to: [2] }, 'NOT_YOUR_TURN');
    expectError(s, { type: 'proposeTrade', player: 0, give, get, to: [0] }, 'BAD_TRADE');
    expectError(s, { type: 'proposeTrade', player: 0, give, get, to: [] }, 'BAD_TRADE');
    expectError(s, { type: 'proposeTrade', player: 0, give, get, to: [1, 1] }, 'BAD_TRADE');
    const pre = scenario().hand(0, { wool: 3 }).turn(0, false).build();
    expectError(pre, { type: 'proposeTrade', player: 0, give, get, to: [1] }, 'MUST_ROLL_FIRST');
  });

  it('you must hold what you offer; responders must hold what is asked', () => {
    const s = scenario().hand(0, { wool: 1 }).turn(0).build();
    expectError(s, { type: 'proposeTrade', player: 0, give, get, to: [1] }, 'NOT_ENOUGH_CARDS');
    const o = offered();
    expectError(o, { type: 'respondTrade', player: 3, accept: true }, 'NOT_ENOUGH_CARDS');
    expect(act(o, { type: 'respondTrade', player: 3, accept: false }).tradeOffer!.responses[3]).toBe(
      'declined',
    );
  });

  it('only recipients may respond', () => {
    const s = offered([1]);
    expectError(s, { type: 'respondTrade', player: 2, accept: true }, 'NOT_OFFERED_TO_YOU');
    expectError(s, { type: 'respondTrade', player: 0, accept: true }, 'NOT_OFFERED_TO_YOU');
  });

  it('both sides must still hold the cards at confirmation', () => {
    let s = offered();
    s = act(s, { type: 'respondTrade', player: 2, accept: true });
    const gone: GameState = {
      ...s,
      players: s.players.map((p) => (p.id === 2 ? { ...p, resources: { ...none } } : p)),
    };
    expectError(gone, { type: 'confirmTrade', player: 0, with: 2 }, 'NOT_ENOUGH_CARDS');
    expect(legalActions(gone, 0).canConfirmTradeWith).toEqual([]);
    const meGone: GameState = {
      ...s,
      players: s.players.map((p) => (p.id === 0 ? { ...p, resources: { ...none, wool: 1 } } : p)),
    };
    expectError(meGone, { type: 'confirmTrade', player: 0, with: 2 }, 'NOT_ENOUGH_CARDS');
  });

  describe('offers are cancelled when the active player…', () => {
    const base = scenario().build();
    const h = hexAt(base, 0, 0);
    function rich(): GameState {
      const s = scenario()
        .settlement(0, corner(base, h, 0))
        .hand(0, { wool: 3, brick: 2, lumber: 2, ore: 1, grain: 1 })
        .hand(1, { ore: 2 })
        .devCards(0, ['monopoly'])
        .turn(0)
        .build();
      return act(s, { type: 'proposeTrade', player: 0, give, get, to: [1] });
    }
    const cases: [string, Action][] = [
      ['builds a road', { type: 'buildRoad', player: 0, edge: side(base, h, 1) }],
      ['buys a card', { type: 'buyDevCard', player: 0 }],
      ['plays a card', { type: 'playMonopoly', player: 0, resource: 'grain' }],
      ['proposes a new offer', { type: 'proposeTrade', player: 0, give: { ...none, wool: 1 }, get, to: [1] }],
      ['ends the turn', { type: 'endTurn', player: 0 }],
      ['cancels it', { type: 'cancelTrade', player: 0 }],
    ];
    for (const [name, action] of cases) {
      it(name, () => {
        const { state, events } = actEvents(rich(), action);
        if (action.type === 'proposeTrade') expect(state.tradeOffer?.give.wool).toBe(1);
        else expect(state.tradeOffer).toBeNull();
        expect(events.some((e) => e.type === 'TradeCancelled')).toBe(true);
      });
    }
  });

  it('responding after the offer is gone fails', () => {
    const s = act(offered(), { type: 'cancelTrade', player: 0 });
    expectError(s, { type: 'respondTrade', player: 1, accept: true }, 'NO_TRADE_OFFER');
    expectError(s, { type: 'cancelTrade', player: 0 }, 'NO_TRADE_OFFER');
  });
});

describe('RULES §7.3 counter-offers (owner request)', () => {
  const cGive = { ...none, ore: 1 };
  const cGet = { ...none, wool: 1, brick: 1 };

  it('an addressee counters; the offerer takes it and the counter terms are what trade', () => {
    let s = offered();
    const r = actEvents(s, { type: 'counterTrade', player: 1, give: cGive, get: cGet });
    s = r.state;
    expect(r.events).toContainEqual({ type: 'TradeCountered', player: 1, give: cGive, get: cGet });
    expect(s.tradeOffer!.responses[1]).toBe('countered');
    expect(legalActions(s, 0).canAcceptCounterFrom).toEqual([1]);
    const { state, events } = actEvents(s, { type: 'acceptCounter', player: 0, with: 1 });
    expect(state.players[0]!.resources).toMatchObject({ wool: 2, brick: 0, ore: 1 });
    expect(state.players[1]!.resources).toMatchObject({ ore: 1, wool: 1, brick: 1 });
    expect(state.tradeOffer).toBeNull();
    expect(events).toContainEqual({ type: 'TradeCompleted', from: 0, with: 1, give: cGet, get: cGive });
  });

  it('countering needs the cards you would give, a valid shape, and an offer addressed to you', () => {
    expectError(offered(), { type: 'counterTrade', player: 3, give: cGive, get: cGet }, 'NOT_ENOUGH_CARDS');
    expectError(offered(), { type: 'counterTrade', player: 1, give: cGive, get: none }, 'BAD_TRADE');
    expectError(
      offered([2]),
      { type: 'counterTrade', player: 1, give: cGive, get: cGet },
      'NOT_OFFERED_TO_YOU',
    );
    expectError(offered(), { type: 'counterTrade', player: 0, give: cGive, get: cGet }, 'NOT_OFFERED_TO_YOU');
  });

  it('only a standing counter can be accepted, only by the offerer, only if both still hold the cards', () => {
    const s = offered();
    expectError(s, { type: 'acceptCounter', player: 0, with: 1 }, 'NO_COUNTER_OFFER');
    const c = act(s, { type: 'counterTrade', player: 2, give: cGive, get: { ...none, lumber: 1 } });
    expect(legalActions(c, 1).canAcceptCounterFrom).toEqual([]);
    expectError(c, { type: 'acceptCounter', player: 1, with: 2 }, 'NOT_YOUR_TURN');
    // the offerer spends the lumber the counter asks for → no longer acceptable
    const poorer = {
      ...c,
      players: c.players.map((p, i) => (i === 0 ? { ...p, resources: { ...p.resources, lumber: 0 } } : p)),
    };
    expect(legalActions(poorer, 0).canAcceptCounterFrom).toEqual([]);
    expectError(poorer, { type: 'acceptCounter', player: 0, with: 2 }, 'NOT_ENOUGH_CARDS');
  });

  it('countering again replaces your counter; a new offer clears all counters', () => {
    let s = act(offered(), { type: 'counterTrade', player: 1, give: cGive, get: cGet });
    s = act(s, { type: 'counterTrade', player: 1, give: { ...none, ore: 2 }, get: cGet });
    expect(s.tradeOffer!.counters![1]!.give.ore).toBe(2);
    s = act(s, { type: 'proposeTrade', player: 0, give, get, to: [1] });
    expect(s.tradeOffer!.counters ?? {}).toEqual({});
  });
});
