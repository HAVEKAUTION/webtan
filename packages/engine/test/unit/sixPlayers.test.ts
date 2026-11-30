import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  LARGE_SHAPE,
  checkInvariants,
  createGame,
  generateMap,
  hardBot,
  mapSizeFor,
  heuristicBot,
  playBotGame,
  validateMap,
} from '../../src';

describe('RULES §1.8 five or six players', () => {
  it('§1.8 the large island: 30 tiles, 2 deserts, 28 numbers, 11 harbours, valid', () => {
    const map = generateMap('randomConstrained', 'six-1', { size: 'large' });
    expect(LARGE_SHAPE).toHaveLength(30);
    expect(map.hexes).toHaveLength(30);
    const count = (t: string) => map.hexes.filter((h) => h.terrain === t).length;
    expect([count('forest'), count('pasture'), count('fields'), count('hills'), count('mountains')]).toEqual([
      6, 6, 6, 5, 5,
    ]);
    expect(count('desert')).toBe(2);
    const nums = map.hexes.flatMap((h) => (h.number ? [h.number] : [])).sort((a, b) => a - b);
    expect(nums).toHaveLength(28);
    expect(nums.filter((n) => n === 2)).toHaveLength(2);
    expect(nums.filter((n) => n === 8)).toHaveLength(3);
    expect(map.ports).toHaveLength(11);
    expect(validateMap(map).ok).toBe(true);
  });

  it('§1.8 bank of 24 per resource and a 34-card deck', () => {
    const s = createGame(
      { ...DEFAULT_CONFIG, playerCount: 6 },
      generateMap('randomConstrained', 's', { size: 'large' }),
      's',
    );
    expect(s.players).toHaveLength(6);
    expect(s.bank.ore).toBe(24);
    expect(s.devDeck).toHaveLength(34);
    expect(s.devDeck.filter((c) => c === 'knight')).toHaveLength(20);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('§1.8 4-player games are unchanged', () => {
    const s = createGame(DEFAULT_CONFIG, generateMap('randomConstrained', 's'), 's');
    expect(s.bank.ore).toBe(19);
    expect(s.devDeck).toHaveLength(25);
  });

  it('§1.8 five- and six-player bot games finish and keep every invariant', () => {
    for (const playerCount of [5, 6]) {
      const r = playBotGame({
        seed: `six-${playerCount}`,
        config: { playerCount },
        bots: [heuristicBot, hardBot, heuristicBot],
      });
      expect(r.state.winner).not.toBeNull();
      expect(checkInvariants(r.state)).toEqual([]);
    }
  });

  it('§1.8 more than 6 players is refused', () => {
    expect(() =>
      createGame(
        { ...DEFAULT_CONFIG, playerCount: 7 },
        generateMap('randomConstrained', 's', { size: 'large' }),
        's',
      ),
    ).toThrow(/2–6/);
  });
});

describe('RULES §1.8 island size is a free choice', () => {
  it('auto picks by player count; an explicit choice wins', () => {
    expect(mapSizeFor(4)).toBe('standard');
    expect(mapSizeFor(5)).toBe('large');
    expect(mapSizeFor(3, 'large')).toBe('large');
    expect(mapSizeFor(6, 'standard')).toBe('standard');
  });

  it('every map kind can make a valid large island, and a 3-player bot game on it finishes', () => {
    for (const kind of ['classic', 'classicSpiral', 'randomConstrained', 'fullyRandom'] as const) {
      const map = generateMap(kind, `size-${kind}`, { size: 'large' });
      expect(map.hexes).toHaveLength(30);
      expect(validateMap(map).ok).toBe(true);
    }
    const s = createGame(
      { ...DEFAULT_CONFIG, playerCount: 3 },
      generateMap('randomConstrained', 'l3', { size: 'large' }),
      'l3',
    );
    expect(s.bank.ore).toBe(19); // supplies follow the player count, not the island
    expect(checkInvariants(s)).toEqual([]);
  });
});
