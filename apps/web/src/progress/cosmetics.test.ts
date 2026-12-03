import { describe, expect, it } from 'vitest';
import { emptyProgress } from './progress';
import {
  ACHIEVEMENT_REWARDS,
  DEFAULT_SHOWCASE,
  THEME_IDS,
  VOYAGE,
  claimable,
  cleanShowcase,
  statValue,
  unlocks,
} from './cosmetics';
import { ACHIEVEMENTS } from './progress';

/** XP needed to reach a level (levelOf: level n needs n*100 more). */
const xpFor = (level: number) => (level * (level - 1) * 100) / 2;

describe('profile cosmetics and the Voyage track (owner 2026-12-01)', () => {
  it('a new player has the starter set and nothing to claim', () => {
    const p = emptyProgress();
    const u = unlocks(p, []);
    expect([...u.cards]).toEqual(['harbour']);
    expect([...u.emblems]).toEqual(['settlement']);
    expect([...u.titles]).toEqual(['Newcomer']);
    expect(claimable(p, [])).toEqual([]);
  });

  it('reaching a level makes its reward claimable; claiming unlocks it', () => {
    const p = { ...emptyProgress(), xp: xpFor(3) };
    expect(claimable(p, [])).toEqual([2, 3]);
    expect(unlocks(p, []).cards.has('fields')).toBe(false);
    expect(unlocks(p, [3]).cards.has('fields')).toBe(true);
    expect(claimable(p, [2, 3])).toEqual([]);
  });

  it('a claimed level above your level does not count (a tampered save)', () => {
    expect(unlocks(emptyProgress(), [20]).cards.has('legend')).toBe(false);
  });

  it('achievements unlock their reward at once, and every achievement has one', () => {
    for (const a of ACHIEVEMENTS) expect(ACHIEVEMENT_REWARDS[a.id]).toBeDefined();
    const p = { ...emptyProgress(), achievements: { firstWin: '2026-12-01' } };
    expect(unlocks(p, []).emblems.has('star')).toBe(true);
  });

  it('the track covers each level from 2 to 20 once', () => {
    expect(VOYAGE.map((v) => v.level)).toEqual(Array.from({ length: 19 }, (_, i) => i + 2));
  });

  it('a stored showcase falls back for anything not unlocked or unknown', () => {
    const p = { ...emptyProgress(), achievements: { firstWin: '2026-12-01' } };
    const u = unlocks(p, []);
    const s = cleanShowcase(
      {
        card: 'legend',
        emblem: 'star',
        title: 'Governor',
        featured: ['firstWin', 'warlord'],
        stats: ['games'],
      },
      p,
      u,
    );
    expect(s.card).toBe('harbour');
    expect(s.emblem).toBe('star');
    expect(s.title).toBe('Newcomer');
    expect(s.featured).toEqual(['firstWin']);
    expect(s.stats).toEqual(DEFAULT_SHOWCASE.stats);
  });

  it('stat values read naturally', () => {
    const p = emptyProgress();
    Object.assign(p.stats, { played: 4, wins: 1, pointsTotal: 30 });
    expect(statValue(p, 'winRate')).toBe('25%');
    expect(statValue(p, 'avgPoints')).toBe('7.5');
    expect(statValue(p, 'achievements')).toBe(`0/${ACHIEVEMENTS.length}`);
  });
});

describe('unlock hints', () => {
  it('say where each locked thing comes from', async () => {
    const { unlockHint, ALL_TITLES } = await import('./cosmetics');
    expect(unlockHint({ kind: 'card', id: 'fields' })).toBe('Reach level 3');
    expect(unlockHint({ kind: 'card', id: 'storm' })).toBe('Achievement: Comeback');
    expect(ALL_TITLES[0]).toBe('Newcomer');
    expect(new Set(ALL_TITLES).size).toBe(ALL_TITLES.length);
  });

  it('server-granted rewards (D185) unlock their card and title, and nothing else', async () => {
    const { unlocks, unlockHint, ALL_TITLES } = await import('./cosmetics');
    const { emptyProgress } = await import('./progress');
    const none = unlocks(emptyProgress(), []);
    expect(none.cards.has('founder')).toBe(false);
    const u = unlocks(emptyProgress(), [], ['founder', 'bugHunter', 'nonsense']);
    expect(u.cards.has('founder') && u.cards.has('bugHunter')).toBe(true);
    expect(u.titles.has('Founding Tester') && u.titles.has('Bug Hunter')).toBe(true);
    expect(ALL_TITLES).toContain('Bug Hunter');
    expect(unlockHint({ kind: 'card', id: 'founder' })).toBe('Played in the closed beta');
  });
});

describe('profile themes (audit 02 proposal 7)', () => {
  it('start with Harbour; levels, achievements and server rewards unlock the rest', () => {
    const fresh = unlocks(emptyProgress(), []);
    expect([...fresh.themes]).toEqual(['harbour']);
    const p = { ...emptyProgress(), xp: 100_000, achievements: { warlord: 'x' } };
    const u = unlocks(p, []);
    expect(u.themes.has('midnight')).toBe(true);
    expect(u.themes.has('ember')).toBe(true);
    expect(u.themes.has('aurora')).toBe(false);
    expect(unlocks(emptyProgress(), [], ['founder']).themes.has('gilded')).toBe(true);
    expect(unlocks(emptyProgress(), [], ['maker']).themes.size).toBe(THEME_IDS.length);
  });
  it('a chosen theme you no longer have falls back to Harbour', () => {
    const p = emptyProgress();
    expect(cleanShowcase({ theme: 'aurora' }, p, unlocks(p, [])).theme).toBe('harbour');
  });
});
