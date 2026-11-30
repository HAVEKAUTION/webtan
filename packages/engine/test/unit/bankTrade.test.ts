import { describe, expect, it } from 'vitest';
import { legalActions, tradeRate } from '../../src';
import { act, actEvents, expectError, scenario } from '../helpers';

function portOf(type: string) {
  const s = scenario().build();
  const port = s.board.ports.find((p) => p.type === type)!;
  return port;
}

describe('RULES §7.1 bank trade', () => {
  it('4 identical → 1 of a different type', () => {
    const s = scenario().settlement(0, 0).hand(0, { wool: 4 }).turn(0).build();
    const { state, events } = actEvents(s, { type: 'bankTrade', player: 0, give: 'wool', get: 'ore' });
    expect(state.players[0]!.resources).toMatchObject({ wool: 0, ore: 1 });
    expect(state.bank.wool).toBe(s.bank.wool + 4);
    expect(state.bank.ore).toBe(s.bank.ore - 1);
    expect(events).toContainEqual({ type: 'BankTraded', player: 0, give: 'wool', giveCount: 4, get: 'ore' });
  });

  it('needs enough cards; cannot receive the same type', () => {
    const s = scenario().hand(0, { wool: 3 }).turn(0).build();
    expectError(s, { type: 'bankTrade', player: 0, give: 'wool', get: 'ore' }, 'NOT_ENOUGH_CARDS');
    expectError(s, { type: 'bankTrade', player: 0, give: 'wool', get: 'wool' }, 'BAD_TRADE');
  });

  it('only the active player, only in Main', () => {
    const s = scenario().hand(1, { wool: 4 }).turn(0).build();
    expectError(s, { type: 'bankTrade', player: 1, give: 'wool', get: 'ore' }, 'NOT_YOUR_TURN');
    const pre = scenario().hand(0, { wool: 4 }).turn(0, false).build();
    expectError(pre, { type: 'bankTrade', player: 0, give: 'wool', get: 'ore' }, 'MUST_ROLL_FIRST');
  });
});

describe('RULES §7.2 port trade', () => {
  it('3:1 generic port via either vertex of the port edge', () => {
    const port = portOf('any');
    for (const v of port.vertices) {
      const s = scenario().settlement(0, v).hand(0, { grain: 3 }).turn(0).build();
      expect(tradeRate(s, 0, 'grain')).toBe(3);
      const after = act(s, { type: 'bankTrade', player: 0, give: 'grain', get: 'brick' });
      expect(after.players[0]!.resources).toMatchObject({ grain: 0, brick: 1 });
    }
  });

  it('2:1 specific port only for its resource; a city works too', () => {
    const port = portOf('ore');
    const s = scenario().settlement(0, port.vertices[1], 'city').hand(0, { ore: 2, wool: 3 }).turn(0).build();
    expect(tradeRate(s, 0, 'ore')).toBe(2);
    expect(tradeRate(s, 0, 'wool')).toBe(4);
    const after = act(s, { type: 'bankTrade', player: 0, give: 'ore', get: 'lumber' });
    expect(after.players[0]!.resources).toMatchObject({ ore: 0, lumber: 1 });
    expectError(s, { type: 'bankTrade', player: 0, give: 'wool', get: 'lumber' }, 'NOT_ENOUGH_CARDS');
  });

  it("best rate is always used; someone else's port doesn't help", () => {
    const any = portOf('any');
    const wool = portOf('wool');
    const s = scenario()
      .settlement(0, any.vertices[0])
      .settlement(0, wool.vertices[0])
      .settlement(1, portOf('grain').vertices[0])
      .turn(0)
      .build();
    expect(tradeRate(s, 0, 'wool')).toBe(2);
    expect(tradeRate(s, 0, 'grain')).toBe(3);
    expect(tradeRate(s, 1, 'grain')).toBe(2);
    expect(tradeRate(s, 2, 'grain')).toBe(4);
    expect(legalActions(s, 0).tradeRates).toEqual({ lumber: 3, brick: 3, wool: 2, grain: 3, ore: 3 });
  });
});

describe('RULES §7.4 bank availability', () => {
  it('fails if the bank lacks the requested resource', () => {
    const s = scenario().hand(0, { wool: 4 }).give(1, { ore: 19 }).turn(0).build();
    expectError(s, { type: 'bankTrade', player: 0, give: 'wool', get: 'ore' }, 'BANK_EMPTY');
  });
});
