/**
 * RULES §4.4 (D267): the special building phase for 5-6 players. After a turn ends, every other player in seat
 * order may build and buy development cards, with no trading and no cards played; then the next turn starts.
 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  applyAction,
  checkInvariants,
  createGame,
  generateMap,
  heuristicBot,
  hardBot,
  legalActions,
  playBotGame,
  randomBot,
  replay,
  type GameConfig,
  type GameState,
} from '../../src';
import { act, actEvents, autoSetup, expectError, Scenario } from '../helpers';

const RICH = { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 };

function fivePlayers(config: Partial<GameConfig> = {}): Scenario {
  const map = generateMap('randomConstrained', 'sbp', { size: 'large' });
  const base = createGame(
    { ...DEFAULT_CONFIG, playerCount: 5, randomSeatOrder: false, specialBuild: true, ...config },
    map,
    'sbp',
  );
  return new Scenario(autoSetup(base)).emptyHands().turn(0);
}

const end = (s: GameState, p: number) => act(s, { type: 'endTurn', player: p });

describe('RULES §4.4 special building phase (5-6 players)', () => {
  it('§4.4 ending a turn lets the next seat build; the turn number stays until the next turn starts', () => {
    let s = fivePlayers().give(1, RICH).build();
    const turn = s.turn.number;
    const r = actEvents(s, { type: 'endTurn', player: 0 });
    s = r.state;
    expect(s.phase).toEqual({ kind: 'specialBuild', ender: 0 });
    expect(s.turn.active).toBe(1);
    expect(s.turn.number).toBe(turn);
    expect(r.events.map((e) => e.type)).toEqual(['TurnEnded', 'SpecialBuildStarted']);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('§4.4 builders take part in seat order; after the last one the seat after the ender starts its turn', () => {
    let s = fivePlayers().give(1, RICH).give(2, RICH).give(3, RICH).give(4, RICH).build();
    s = end(s, 0);
    const order: number[] = [];
    while (s.phase.kind === 'specialBuild') {
      order.push(s.turn.active);
      s = end(s, s.turn.active);
    }
    expect(order).toEqual([1, 2, 3, 4]);
    expect(s.phase.kind).toBe('preRoll');
    expect(s.turn.active).toBe(1);
    expect(s.turn.number).toBe(2);
  });

  it('§4.4 players who cannot build or buy anything are skipped; with nobody able, the next turn starts at once', () => {
    let s = fivePlayers().give(3, RICH).build();
    s = end(s, 0);
    expect(s.turn.active).toBe(3); // 1 and 2 hold no cards
    s = end(s, 3);
    expect(s.phase.kind).toBe('preRoll');
    expect(s.turn.active).toBe(1);

    let t = fivePlayers().build();
    t = end(t, 0);
    expect(t.phase.kind).toBe('preRoll');
    expect(t.turn.active).toBe(1);
  });

  it('§4.4 the builder may build roads, settlements and cities and buy cards, paying as usual', () => {
    let s = end(fivePlayers().give(1, RICH).build(), 0);
    const l = legalActions(s, 1);
    expect(l.canEndTurn).toBe(true);
    expect(l.roadEdges.length).toBeGreaterThan(0);
    expect(l.cityVertices.length).toBeGreaterThan(0);
    expect(l.canBuyDevCard).toBe(true);
    s = act(s, { type: 'buildRoad', player: 1, edge: l.roadEdges[0]! });
    s = act(s, { type: 'buildCity', player: 1, vertex: l.cityVertices[0]! });
    s = act(s, { type: 'buyDevCard', player: 1 });
    expect(s.players[1]!.resources).toEqual({ brick: 3, lumber: 3, wool: 3, grain: 1, ore: 0 });
    expect(s.phase.kind).toBe('specialBuild');
    expect(checkInvariants(s)).toEqual([]);
  });

  it('§4.4 no trading of any kind and no development cards in the special building phase', () => {
    const s = end(
      fivePlayers()
        .give(1, { ...RICH, wool: 8 })
        .devCards(1, ['knight', 'yearOfPlenty'])
        .build(),
      0,
    );
    const l = legalActions(s, 1);
    expect(l.canTrade).toBe(false);
    expect(Object.values(l.playable).some(Boolean)).toBe(false);
    expectError(s, { type: 'bankTrade', player: 1, give: 'wool', get: 'ore' }, 'WRONG_PHASE');
    const give = { brick: 0, lumber: 0, wool: 1, grain: 0, ore: 0 };
    const get = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 1 };
    expect(applyAction(s, { type: 'proposeTrade', player: 1, give, get, to: [2] }).ok).toBe(false);
    expectError(s, { type: 'playKnight', player: 1 }, 'WRONG_PHASE');
    expectError(s, { type: 'playYearOfPlenty', player: 1, resources: ['ore', 'ore'] }, 'WRONG_PHASE');
    expect(applyAction(s, { type: 'rollDice', player: 1 }).ok).toBe(false);
  });

  it('§4.4 only the current builder may act; the player whose turn ended may not', () => {
    const s = end(fivePlayers().give(0, RICH).give(1, RICH).give(2, RICH).build(), 0);
    const edge = legalActions(s, 1).roadEdges[0]!;
    expectError(s, { type: 'buildRoad', player: 0, edge }, 'NOT_YOUR_TURN');
    expectError(s, { type: 'buyDevCard', player: 2 }, 'NOT_YOUR_TURN');
    expectError(s, { type: 'endTurn', player: 2 }, 'NOT_YOUR_TURN');
  });

  it("§4.4 a card bought in the special building phase can be played on the buyer's next turn", () => {
    let s = fivePlayers().give(1, { ore: 1, wool: 1, grain: 1 }).build();
    s.devDeck.push('knight');
    s = end(s, 0);
    s = act(s, { type: 'buyDevCard', player: 1 });
    s = end(s, 1); // nobody else can build: player 1's own turn starts
    expect(s.turn.active).toBe(1);
    expect(legalActions(s, 1).playable.knight).toBe(true);
  });

  it('§4.4 §11.2 points reached while building between turns win only at the start of your own turn', () => {
    let s = fivePlayers({ victoryPoints: 3 }).give(2, RICH).turn(1).build();
    s = end(s, 1);
    expect(s.turn.active).toBe(2);
    const city = legalActions(s, 2).cityVertices[0]!;
    s = act(s, { type: 'buildCity', player: 2, vertex: city }); // 3 points, but not their turn yet
    expect(s.winner).toBeNull();
    expect(s.phase.kind).toBe('specialBuild');
    s = end(s, 2); // nobody else can build: player 2's turn starts and they win at once
    expect(s.turn.active).toBe(2);
    expect(s.winner).toBe(2);
  });

  it('§4.4 is off for four players, and for games started before the rule (no specialBuild in the config)', () => {
    const four = createGame(
      { ...DEFAULT_CONFIG, playerCount: 4, randomSeatOrder: false, specialBuild: true },
      generateMap('randomConstrained', 'sbp4'),
      'sbp4',
    );
    let s = new Scenario(autoSetup(four)).give(1, RICH).turn(0).build();
    expect(end(s, 0).phase.kind).toBe('preRoll');

    s = fivePlayers({ specialBuild: undefined }).give(1, RICH).build();
    expect(end(s, 0).phase.kind).toBe('preRoll');
  });

  it('§4.4 bot games with five and six players finish, keep every invariant and replay exactly', () => {
    for (const playerCount of [5, 6]) {
      for (const seed of ['a', 'b']) {
        let phases = 0;
        const r = playBotGame({
          seed: `sbp-${playerCount}-${seed}`,
          config: { playerCount },
          bots: [heuristicBot, hardBot, randomBot],
          check: (st) => {
            if (st.phase.kind === 'specialBuild') phases++;
            const bad = checkInvariants(st);
            return bad.length ? bad.join('; ') : null;
          },
        });
        expect(r.failure).toBeUndefined();
        expect(r.state.winner).not.toBeNull();
        expect(phases).toBeGreaterThan(0);
        const again = replay(r.log);
        expect(again.error).toBeUndefined();
        expect(again.state.winner).toBe(r.state.winner);
      }
    }
  });
});
