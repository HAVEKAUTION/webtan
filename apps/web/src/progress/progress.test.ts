import { describe, expect, it } from 'vitest';
import { heuristicBot, playBotGame, replay } from '@webtan/engine';
import { applyResult, assessGame, emptyProgress, gameWeight, levelOf, placements } from './progress';

const game = playBotGame({
  seed: 'progress-1',
  bots: [heuristicBot, heuristicBot, heuristicBot, heuristicBot],
});

describe('profile progress', () => {
  it('levels need 100 more XP each', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelOf(100).level).toBe(2);
    expect(levelOf(299).level).toBe(2);
    expect(levelOf(300).level).toBe(3);
  });

  it('the winner gets the most XP and shells; lower places get less, never negative', () => {
    const state = replay(game.log).state;
    const order = placements(state);
    expect(order[0]).toBe(state.winner);
    const results = order.map((seat) => assessGame(game.log, seat, emptyProgress())!);
    expect(results[0]!.won).toBe(true);
    expect(results[0]!.placement).toBe(1);
    expect(results[0]!.unlocked.map((a) => a.id)).toContain('firstWin');
    // placement XP alone (strip achievement and points bonuses) falls with each place
    const base = results.map((r) => r.xp - r.unlocked.length * 50 - r.points * 5);
    for (let i = 1; i < base.length; i++) expect(base[i]!).toBeLessThanOrEqual(base[i - 1]!);
    expect(results[0]!.shells).toBeGreaterThan(results[2]!.shells);
    expect(results.every((r) => r.xp > 0 && r.shells >= 0)).toBe(true);
  });

  it('a game counts once, and an achievement unlocks once', () => {
    const winner = replay(game.log).state.winner!;
    const p0 = emptyProgress();
    const r = assessGame(game.log, winner, p0)!;
    const p1 = applyResult(p0, r, '2026-12-01');
    expect(p1.stats.played).toBe(1);
    expect(p1.stats.wins).toBe(1);
    expect(p1.achievements.firstWin).toBe('2026-12-01');
    expect(applyResult(p1, r, '2026-12-02')).toBe(p1);
    const again = assessGame(game.log, winner, p1)!;
    expect(again.unlocked.map((a) => a.id)).not.toContain('firstWin');
  });
});

describe('XP by opponents (owner 2026-12-01: levelling too easy with bots)', () => {
  it('people online count fully, bots by skill, a second person on this device a bit less', () => {
    expect(gameWeight([])).toBe(1);
    expect(gameWeight(['online', 'online', 'online'])).toBe(1);
    expect(gameWeight(['normal', 'normal', 'normal'])).toBe(0.5);
    expect(gameWeight(['easy'])).toBeLessThan(gameWeight(['hard']));
    expect(gameWeight(['sameDevice'])).toBeLessThan(1);
    expect(gameWeight(['online', 'normal'])).toBe(0.75);
  });
});

describe('XP by opponents applied to a real game', () => {
  it('the same win is worth half the placement XP against Normal bots; achievements stay whole', () => {
    const game = playBotGame({ seed: 'xp-weight', bots: [heuristicBot] });
    const winner = replay(game.log).state.winner!;
    const people = assessGame(game.log, winner, emptyProgress(), ['online', 'online', 'online'])!;
    const bots = assessGame(game.log, winner, emptyProgress(), ['normal', 'normal', 'normal'])!;
    const fromAchievements = people.unlocked.length * 50;
    expect(bots.xp - fromAchievements).toBe(Math.round((people.xp - fromAchievements) * 0.5));
    expect(bots.weight).toBe(0.5);
  });
});
