import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@webtan/engine';
import { pickShows } from './TableShow';

const item = (id: number, event: GameEvent) => ({ id, at: 1, event });
const names = (p: number) => `P${p}`;

describe('watchable turns', () => {
  it("shows an opponent's roll with their name", () => {
    const { roll, moment } = pickShows(
      [item(1, { type: 'DiceRolled', player: 2, dice: [3, 5], total: 8 })],
      names,
    );
    expect(roll).toMatchObject({ who: 'P2', total: 8, dice: [3, 5] });
    expect(moment).toBeNull();
  });

  it('a batch shows only the newest roll, and awards get a banner', () => {
    const { roll, moment } = pickShows(
      [
        item(1, { type: 'DiceRolled', player: 0, dice: [1, 1], total: 2 }),
        item(2, { type: 'DiceRolled', player: 1, dice: [6, 6], total: 12 }),
        item(3, { type: 'AwardChanged', award: 'longestRoad', from: null, to: 1, value: 5 }),
      ],
      names,
    );
    expect(roll?.total).toBe(12);
    expect(moment?.text).toBe('P1 takes Longest Road!');
  });
});
