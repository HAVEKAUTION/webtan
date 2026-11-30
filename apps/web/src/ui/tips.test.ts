import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, createGame, generateMap, legalActions, viewFor } from '@webtan/engine';
import { beginnerTip, missingText } from './tips';

describe('beginner tips', () => {
  it('missing cards read naturally', () => {
    const hand = { lumber: 1, brick: 0, wool: 0, grain: 1, ore: 0 };
    expect(missingText(hand, { lumber: 1, brick: 1, wool: 1, grain: 1 })).toBe('1 Brick and 1 Wool');
    expect(missingText(hand, { grain: 2, ore: 3 })).toBe('1 Grain and 3 Ore');
    expect(missingText(hand, { lumber: 1 })).toBe('');
  });

  it('setup tells you where and why, and only to the player whose turn it is', () => {
    const s = createGame(DEFAULT_CONFIG, generateMap('randomConstrained', 'tips'), 'tips');
    const first = s.turn.active;
    const tip = beginnerTip(viewFor(s, first), legalActions(s, first), first);
    expect(tip).toMatch(/settlement/i);
    const other = s.turnOrder.find((p) => p !== first)!;
    expect(beginnerTip(viewFor(s, other), legalActions(s, other), other)).toBeNull();
  });
});
