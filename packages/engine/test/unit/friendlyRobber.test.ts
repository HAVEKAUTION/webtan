import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src';
import { act, corner, expectError, hexAt, scenario } from '../helpers';

/** Player 1 (1 point) sits on hex A; player 2 (3 points) on hex B; player 0 is moving the robber. */
function setup(friendlyRobber: boolean) {
  const base = scenario().build();
  const a = hexAt(base, 0, -1);
  const b = hexAt(base, 1, 0);
  const far = hexAt(base, -2, 2);
  const s = scenario({ friendlyRobber })
    .settlement(1, corner(base, a, 0))
    .settlement(2, corner(base, b, 3), 'city')
    .settlement(2, corner(base, far, 0))
    .hand(1, { ore: 2 })
    .hand(2, { ore: 2 })
    .turn(0, true)
    .mutate((x) => {
      x.phase = { kind: 'moveRobber', source: 'seven' };
    })
    .build();
  return { s, a, b };
}

describe('RULES §6.8 variant: friendly robber', () => {
  it('§6.8 the robber cannot go next to an opponent with 2 points or fewer', () => {
    const { s, a } = setup(true);
    expectError(s, { type: 'moveRobber', player: 0, hex: a }, 'ROBBER_FRIENDLY');
    expect(legalActions(s, 0).robberHexes).not.toContain(a);
  });

  it('§6.8 players above 2 points can still be robbed', () => {
    const { s, b } = setup(true);
    const next = act(s, { type: 'moveRobber', player: 0, hex: b });
    expect(next.robberHex).toBe(b);
    expect(legalActions(s, 0).robberHexes).toContain(b);
  });

  it('§6.8 off by default: anyone can be robbed', () => {
    const { s, a } = setup(false);
    expect(act(s, { type: 'moveRobber', player: 0, hex: a }).robberHex).toBe(a);
  });

  it('§6.8 if every tile is protected, the protection lifts', () => {
    const { s, a } = setup(true);
    const all = scenario({ friendlyRobber: true })
      .turn(0, true)
      .mutate((x) => {
        Object.assign(x, { ...s, vertices: s.vertices.map(() => null) });
        // player 1 (1 point) is on every tile
        for (let h = 0; h < x.board.hexes.length; h++) {
          const v = x.board.topology.hexVertices[h]![0]!;
          x.vertices[v] = { owner: 1, kind: 'settlement' };
        }
        x.players[1]!.supply.settlements = 4; // still only 1 public point
      })
      .build();
    expect(legalActions(all, 0).robberHexes.length).toBeGreaterThan(0);
    expect(act(all, { type: 'moveRobber', player: 0, hex: a }).robberHex).toBe(a);
  });
});
