import { describe, expect, it } from 'vitest';
import { activityFor } from './presence';

describe('Discord profile status (D262)', () => {
  it('says solo against how many bots, the turn and points, with an elapsed timer', () => {
    const a = activityFor({ at: 'game', mode: 'solo', turn: 12, points: 7, people: 1, seats: 4, since: 5 });
    expect(a).toMatchObject({
      details: 'Solo vs 3 bots',
      state: 'Turn 12 · 7 points',
      timestamps: { start: 5 },
    });
    expect(a.party).toBeUndefined();
  });
  it('online: the mode and the party size; at the end, the result', () => {
    expect(
      activityFor({ at: 'game', mode: 'ranked', turn: 3, points: 2, people: 4, seats: 4, since: 1 }),
    ).toMatchObject({ details: 'Ranked', party: { size: [4, 4] } });
    expect(
      activityFor({
        at: 'game',
        mode: 'casual',
        turn: 40,
        points: 8,
        people: 2,
        seats: 3,
        since: 1,
        result: 'over',
      }),
    ).toMatchObject({ state: 'Game over' });
    expect(activityFor({ at: 'lobby', mode: 'cup', people: 2, seats: 4 })).toMatchObject({
      details: 'Weekly cup: waiting to start',
      state: 'Looking for players',
      party: { size: [2, 4] },
    });
  });
  it('every screen has a line and the picture (Discord: art for every state, menus too)', () => {
    for (const at of ['menu', 'maps', 'builder', 'profile', 'replay', 'setup'] as const) {
      const a = activityFor({ at });
      expect(a.details.length).toBeGreaterThan(0);
      expect(a.details.length).toBeLessThan(40);
      expect(a.assets.large_image).toMatch(/^https:\/\/.+\.png$/);
    }
  });
});
