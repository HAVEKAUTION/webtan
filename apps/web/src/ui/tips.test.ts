import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, applyAction, createGame, generateMap, legalActions, viewFor } from '@webtan/engine';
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

  it('explains the crossed-out corners once a settlement blocks corners nearby (owner 2026-12-01)', () => {
    let s = createGame(DEFAULT_CONFIG, generateMap('randomConstrained', 'tips'), 'tips');
    const first = s.turn.active;
    expect(beginnerTip(viewFor(s, first), legalActions(s, first), first)).not.toMatch(/Crossed-out/);
    const v = legalActions(s, first).settlementVertices[5]!;
    let r = applyAction(s, { type: 'buildSettlement', player: first, vertex: v });
    if (!r.ok) throw new Error(r.error.message);
    s = r.state;
    r = applyAction(s, { type: 'buildRoad', player: first, edge: legalActions(s, first).roadEdges[0]! });
    if (!r.ok) throw new Error(r.error.message);
    s = r.state;
    const next = s.turn.active;
    expect(beginnerTip(viewFor(s, next), legalActions(s, next), next)).toMatch(/Crossed-out/);
  });
});
