import { describe, expect, it } from 'vitest';
import { emptyProgress, type RecentGame } from './progress';
import { summarise, titleFor } from './summary';

const game = (placement: number, points: number): RecentGame =>
  ({
    key: String(Math.random()),
    date: '2026-12-01',
    placement,
    players: 4,
    points,
    winner: 'x',
    names: [],
    log: {},
  }) as never;

describe('profile summary (owner 2026-12-01)', () => {
  it('is all zeros and no style for a new player', () => {
    const s = summarise(emptyProgress(), []);
    expect(s.winRate).toBe(0);
    expect(s.finishes.map((f) => f.pct)).toEqual([0, 0, 0, 0]);
    expect(s.style).toBeNull();
    expect(s.bestRecent).toBeNull();
  });

  it('counts finishes, averages per game and names the play style', () => {
    const p = emptyProgress();
    Object.assign(p.stats, {
      played: 4,
      wins: 1,
      placements: [1, 1, 1, 0, 1],
      pointsTotal: 30,
      roads: 12,
      cities: 9,
      devCards: 2,
      trades: 1,
    });
    const s = summarise(p, [game(1, 10), game(3, 6)]);
    expect(s.winRate).toBe(25);
    expect(s.avgPoints).toBe(7.5);
    expect(s.finishes.map((f) => f.count)).toEqual([1, 1, 1, 1]);
    expect(s.perGame.find((x) => x.label === 'Cities')!.value).toBe('2.3');
    expect(s.style).toBe('City planner');
    expect(s.bestRecent).toBe(10);
    expect(s.form.map((f) => f.placement)).toEqual([1, 3]);
  });

  it('titles grow with level', () => {
    expect(titleFor(1)).toBe('Newcomer');
    expect(titleFor(5)).toBe('Builder');
    expect(titleFor(20)).toBe('Island legend');
  });
});
