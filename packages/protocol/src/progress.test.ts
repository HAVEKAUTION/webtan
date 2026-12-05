import { describe, expect, it } from 'vitest';
import { heuristicBot, playBotGame, replay } from '@webtan/engine';
import { applyResult, assessGame, biomeOf, emptyProgress, gameWeight, levelOf, placements } from './progress';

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
    expect(gameWeight(['normal', 'normal', 'normal'])).toBe(0.3); // D195 weights
    expect(gameWeight(['easy'])).toBeLessThan(gameWeight(['hard']));
    expect(gameWeight(['sameDevice'])).toBeLessThan(1);
    expect(gameWeight(['online', 'normal'])).toBe(0.65);
  });
});

describe('XP by opponents applied to a real game', () => {
  it('the same win is worth 0.3 of the placement XP against Normal bots (D195); achievements stay whole', () => {
    const game = playBotGame({ seed: 'xp-weight', bots: [heuristicBot] });
    const winner = replay(game.log).state.winner!;
    const people = assessGame(game.log, winner, emptyProgress(), ['online', 'online', 'online'])!;
    const bots = assessGame(game.log, winner, emptyProgress(), ['normal', 'normal', 'normal'])!;
    const fromAchievements = people.unlocked.length * 50;
    expect(bots.weight).toBe(0.3);
    // each part is rounded on its own, so allow one XP either way
    expect(Math.abs(bots.xp - fromAchievements - (people.xp - fromAchievements) * 0.3)).toBeLessThanOrEqual(
      1,
    );
  });
});

describe('achievements for each kind of island (owner 2026-12-01: a completionist goal)', () => {
  const on = (id: string) => ({ ...game.log, map: { ...game.log.map, id } });
  const winner = replay(game.log).state.winner!;

  it('reads the island kind from the map', () => {
    expect(biomeOf(on('jungle-randomConstrained-abc'))).toBe('jungle');
    expect(biomeOf(on('large-highlands-classic-abc'))).toBe('highlands');
    expect(biomeOf(on('classic'))).toBe('standard');
    expect(biomeOf(on('randomConstrained-abc'))).toBe('standard');
  });

  it('winning on an island earns its achievement; losers get nothing for it', () => {
    const won = assessGame(on('badlands-randomConstrained-x'), winner, emptyProgress())!;
    expect(won.unlocked.map((a) => a.id)).toContain('win_badlands');
    const loser = placements(replay(game.log).state)[1]!;
    const lost = assessGame(on('badlands-randomConstrained-x'), loser, emptyProgress())!;
    expect(lost.unlocked.map((a) => a.id)).not.toContain('win_badlands');
  });

  it('the fifth kind of island completes Island hopper', () => {
    const before = emptyProgress();
    for (const b of ['standard', 'badlands', 'jungle', 'highlands'])
      before.achievements[`win_${b}`] = '2026-12-01';
    const r = assessGame(on('plains-randomConstrained-x'), winner, before)!;
    expect(r.unlocked.map((a) => a.id)).toEqual(expect.arrayContaining(['win_plains', 'islandHopper']));
    const notYet = assessGame(on('jungle-randomConstrained-x'), winner, emptyProgress())!;
    expect(notYet.unlocked.map((a) => a.id)).not.toContain('islandHopper');
  });
});

describe('mergeProgress (owner moves an old account, D265)', () => {
  it('adds games and points, keeps the earlier achievement date, and never counts one game twice', async () => {
    const { mergeProgress, emptyProgress } = await import('./progress');
    const a = { ...emptyProgress(), xp: 100, counted: ['g1'], achievements: { firstWin: '2026-12-01' } };
    a.stats = { ...a.stats, played: 3, wins: 1, placements: [1, 2, 0, 0] };
    const b = {
      ...emptyProgress(),
      xp: 40,
      counted: ['g2'],
      achievements: { firstWin: '2026-12-03', trader: 'x' },
    };
    b.stats = { ...b.stats, played: 2, placements: [0, 1, 1, 0] };
    const m = mergeProgress(a, b);
    expect(m.xp).toBe(140);
    expect(m.stats.played).toBe(5);
    expect(m.stats.placements).toEqual([1, 3, 1, 0]);
    expect(m.achievements).toEqual({ firstWin: '2026-12-01', trader: 'x' });
    expect(mergeProgress(a, { ...b, counted: ['g1'] })).toBe(a); // overlap: the bigger side, not a sum
  });
});
