import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_OPTIONS, ruleBadges } from './index';

describe('rule badges (D214)', () => {
  it('a standard table says only its board, points and timer', () => {
    expect(ruleBadges(DEFAULT_ROOM_OPTIONS)).toEqual(['Balanced board', 'First to 10', '1 min 30 s turns']);
  });
  it('house rules and a shared board show up in plain words', () => {
    const b = ruleBadges({
      ...DEFAULT_ROOM_OPTIONS,
      mapCode: 'X',
      friendlyRobber: true,
      robberToll: true,
      dice: 'balanced',
      discardLimit: 9,
      turnSeconds: 0,
    });
    expect(b).toEqual([
      'Shared board',
      'First to 10',
      'Discard above 9',
      'Friendly robber',
      'Robber toll',
      'Balanced dice',
      'No turn timer',
    ]);
  });
  it('a 6-player table on auto size says large island; a biome is named', () => {
    const b = ruleBadges({ ...DEFAULT_ROOM_OPTIONS, playerCount: 6, biome: 'jungle' });
    expect(b).toContain('Large island');
    expect(b).toContain('Deep jungle');
  });
});
