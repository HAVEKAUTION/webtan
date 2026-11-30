import { describe, expect, it } from 'vitest';
import { publicPoints, totalPoints, type GameState } from '../../src';
import { act, actEvents, autoSetup, corner, expectError, hexAt, scenario, side } from '../helpers';

const base = scenario().build();
const A = hexAt(base, 0, -2);
const B = hexAt(base, -1, 2);
const C = hexAt(base, 2, 0);
const D = hexAt(base, -2, 0);
const c = (h: number, i: number) => corner(base, h, i);
const run = (h: number, n: number) => Array.from({ length: n }, (_, i) => side(base, h, i));
const outward = (s: GameState, h: number, v: number) =>
  s.board.topology.vertexEdges[v]!.find((x) => !s.board.topology.hexEdges[h]!.includes(x))!;

function withTopCard(s: GameState, card: GameState['devDeck'][number]): GameState {
  const i = s.devDeck.lastIndexOf(card);
  const deck = s.devDeck.slice();
  deck.splice(i, 1);
  deck.push(card);
  return { ...s, devDeck: deck };
}

describe('RULES §11.1 points', () => {
  it('settlement 1, city 2, longest road 2, largest army 2, VP card 1 (hidden)', () => {
    const s = scenario()
      .settlement(0, c(C, 0))
      .settlement(0, c(C, 3), 'city')
      .road(0, ...run(A, 5))
      .devCards(0, ['victoryPoint'])
      .devCards(0, ['victoryPoint'], true)
      .mutate((x) => {
        x.players[0]!.knightsPlayed = 3;
        x.awards.largestArmy = 0;
      })
      .build();
    expect(s.awards.longestRoad).toBe(0);
    expect(publicPoints(s, 0)).toBe(1 + 2 + 2 + 2);
    expect(totalPoints(s, 0)).toBe(1 + 2 + 2 + 2 + 2);
    expect(totalPoints(s, 1)).toBe(0);
  });
});

describe('RULES §11.2 winning', () => {
  /** p0 on 9 points: 3 cities + 3 hidden VP cards. */
  function nine() {
    return scenario()
      .settlement(0, c(C, 0), 'city')
      .settlement(0, c(C, 2), 'city')
      .settlement(0, c(C, 4), 'city')
      .devCards(0, ['victoryPoint', 'victoryPoint', 'victoryPoint'])
      .hand(0, { ore: 1, wool: 1, grain: 1 })
      .turn(0);
  }

  it('the active player wins immediately on reaching 10, counting hidden VP cards bought this turn', () => {
    const s = withTopCard(nine().build(), 'victoryPoint');
    expect(totalPoints(s, 0)).toBe(9);
    const { state, events } = actEvents(s, { type: 'buyDevCard', player: 0 });
    expect(state.phase.kind).toBe('gameOver');
    expect(state.winner).toBe(0);
    expect(events.at(-1)).toEqual({ type: 'GameWon', player: 0, points: 10 });
    expectError(state, { type: 'endTurn', player: 0 }, 'GAME_OVER');
  });

  it('no win below the target', () => {
    const s = withTopCard(nine().build(), 'knight');
    const state = act(s, { type: 'buyDevCard', player: 0 });
    expect(state.phase.kind).toBe('main');
    expect(state.winner).toBeNull();
  });

  it('victoryPoints is configurable (RULES §12)', () => {
    const s = scenario({ victoryPoints: 5 })
      .settlement(0, c(C, 0), 'city')
      .settlement(0, c(C, 3), 'city')
      .devCards(0, ['victoryPoint'])
      .turn(0, false)
      .rollTo(8)
      .build();
    const state = act(s, { type: 'rollDice', player: 0 });
    expect(state.winner).toBe(0);
  });

  it('reaching 10 off-turn wins at the start of your next turn, not before', () => {
    const s0 = scenario().build();
    const tail = outward(s0, A, c(A, 5));
    const into = outward(s0, A, c(A, 1));
    // p2 holds Longest Road (6 on A); p1 has 5 roads on B plus 4 cities (8 points); p0 breaks p2's road.
    let s = scenario()
      .road(2, ...run(A, 5), tail)
      .road(1, ...run(B, 5))
      .settlement(1, c(C, 0), 'city')
      .settlement(1, c(C, 2), 'city')
      .settlement(1, c(C, 4), 'city')
      .settlement(1, c(D, 0), 'city')
      .road(0, into)
      .give(0, { brick: 1, lumber: 1, wool: 1, grain: 1 })
      .turn(0)
      .build();
    expect(s.awards.longestRoad).toBe(2);
    expect(totalPoints(s, 1)).toBe(8);
    s = act(s, { type: 'buildSettlement', player: 0, vertex: c(A, 1) });
    expect(s.awards.longestRoad).toBe(1);
    expect(totalPoints(s, 1)).toBe(10);
    expect(s.phase.kind).toBe('main'); // p1 does not win on p0's turn
    expect(s.winner).toBeNull();
    const { state, events } = actEvents(s, { type: 'endTurn', player: 0 });
    expect(state.turn.active).toBe(1);
    expect(state.winner).toBe(1);
    expect(state.phase.kind).toBe('gameOver');
    expect(events.at(-1)).toEqual({ type: 'GameWon', player: 1, points: 10 });
  });

  it('no wins during setup', () => {
    // 2 points each after setup, target 3: nobody has won yet
    const x = autoSetup(scenario({ victoryPoints: 3 }).build());
    expect(x.winner).toBeNull();
    expect(x.phase.kind).toBe('preRoll');
  });
});
