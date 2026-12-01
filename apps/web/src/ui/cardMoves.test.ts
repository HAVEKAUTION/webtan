import { describe, expect, it } from 'vitest';
import { emptyCounts } from '@webtan/engine';
import { movesFor } from './cardMoves';

describe('every card movement is animated (D141)', () => {
  it('a 4:1 bank trade: four cards to the bank, one back', () => {
    const m = movesFor({ type: 'BankTraded', player: 2, give: 'wool', giveCount: 4, get: 'ore' });
    expect(m.filter((x) => x.to === 'bank' && x.from === 2 && x.card === 'wool')).toHaveLength(4);
    expect(m.at(-1)).toEqual({ from: 'bank', to: 2, card: 'ore' });
  });
  it('a player trade moves both sides; a hidden steal moves face down', () => {
    const t = movesFor({
      type: 'TradeCompleted',
      from: 0,
      with: 1,
      give: { ...emptyCounts(), brick: 2 },
      get: { ...emptyCounts(), grain: 1 },
    });
    expect(t).toEqual([
      { from: 0, to: 1, card: 'brick' },
      { from: 0, to: 1, card: 'brick' },
      { from: 1, to: 0, card: 'grain' },
    ]);
    expect(movesFor({ type: 'CardStolen', thief: 3, victim: 1, resource: null, random: true })).toEqual([
      { from: 1, to: 3, card: null },
    ]);
  });
  it('builds pay the bank; free builds and plain events move nothing', () => {
    expect(movesFor({ type: 'CityBuilt', player: 0, vertex: 4 })).toHaveLength(5);
    expect(movesFor({ type: 'RoadBuilt', player: 0, edge: 1, free: true })).toEqual([]);
    expect(movesFor({ type: 'TurnEnded', player: 0 })).toEqual([]);
  });
});
