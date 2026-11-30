import { describe, expect, it } from 'vitest';
import { totalCards } from '../../src';
import { act, actEvents, corner, hexAt, scenario } from '../helpers';

/** Hills 6 at (0,-1): player 0 has a settlement on it, player 1 a city; player 2 owns the robber sitting there. */
function tolled(robberToll: boolean, owner: number | null = 2) {
  const base = scenario().build();
  const h = hexAt(base, 0, -1);
  const s = scenario({ robberToll })
    .settlement(0, corner(base, h, 0))
    .settlement(1, corner(base, h, 3), 'city')
    .turn(0, false)
    .rollTo(6)
    .mutate((x) => {
      x.robberHex = h;
      x.robberOwner = owner;
    })
    .build();
  return { s, h };
}

describe("RULES §6.7 variant: the robber's toll (owner's house rule)", () => {
  it('§6.7 the robber owner collects 1 of the blocked tile on its roll; the tile still pays nobody else', () => {
    const { s, h } = tolled(true);
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(state.players[2]!.resources.brick).toBe(1);
    expect(state.players[0]!.resources.brick).toBe(0);
    expect(state.players[1]!.resources.brick).toBe(0);
    expect(state.bank.brick).toBe(s.bank.brick - 1);
    expect(events).toContainEqual({ type: 'ProductionBlocked', hex: h, tollTo: 2 });
  });

  it('§6.7 off by default: the robber only blocks (§6.4)', () => {
    const { s, h } = tolled(false);
    const { state, events } = actEvents(s, { type: 'rollDice', player: 0 });
    expect(totalCards(state.players[2]!.resources)).toBe(0);
    expect(events).toContainEqual({ type: 'ProductionBlocked', hex: h });
  });

  it('§6.6 nobody owns the robber at the start, so no toll', () => {
    const { s } = tolled(true, null);
    const state = act(s, { type: 'rollDice', player: 0 });
    expect(state.players.every((p) => totalCards(p.resources) === 0)).toBe(true);
  });

  it('§6.6 moving the robber makes you its owner', () => {
    const base = scenario().build();
    const h = hexAt(base, 1, -1);
    const s = scenario({ robberToll: true }).devCards(3, ['knight']).turn(3).build();
    const a = act(s, { type: 'playKnight', player: 3 });
    const moved = act(a, { type: 'moveRobber', player: 3, hex: h });
    expect(moved.robberOwner).toBe(3);
  });

  it('§6.7 the toll obeys the bank shortage rule (§5.3)', () => {
    const { s } = tolled(true);
    const empty = { ...s, bank: { ...s.bank, brick: 0 }, players: s.players.map((p) => ({ ...p })) };
    // keep cards conserved: the 19 brick sit in player 3's hand
    empty.players[3] = {
      ...empty.players[3]!,
      resources: { ...empty.players[3]!.resources, brick: s.bank.brick },
    };
    const { state, events } = actEvents(empty, { type: 'rollDice', player: 0 });
    expect(state.players[2]!.resources.brick).toBe(0);
    // one player owed: they get whatever the bank has left, here nothing
    expect(events).toContainEqual({ type: 'ProductionShortage', resource: 'brick', owed: 1, paid: 0 });
  });
});
