import { beforeEach, describe, expect, it } from 'vitest';
import { heuristicBot, playBotGame } from '@webtan/engine';
import { loadProgress, loadRecent, markGuided, mergeRecent, recordGame } from './store';

// a tiny in-memory localStorage for node
const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
  },
});

const game = (seed: string) => playBotGame({ seed, bots: [heuristicBot, heuristicBot, heuristicBot] });

describe('finishing the tutorial earns a calling card (owner 2026-12-04)', () => {
  beforeEach(() => mem.clear());

  it('the guided first game, once finished, unlocks "Learned the ropes" whatever the placing', () => {
    const g = game('guided-1');
    markGuided(g.log.seed);
    const r = recordGame(g.log, 1, ['A', 'B', 'C'])!;
    expect(r.result.unlocked.map((a) => a.id)).toContain('graduate');
    expect(loadProgress().achievements.graduate).toBeTruthy();
  });

  it('an ordinary game does not', () => {
    const g = game('ordinary-1');
    markGuided('some-other-seed');
    const r = recordGame(g.log, 0, ['A', 'B', 'C'])!;
    expect(r.result.unlocked.map((a) => a.id)).not.toContain('graduate');
  });
});

describe('recent matches kept with the account (D253)', () => {
  beforeEach(() => mem.clear());

  it('the account brings its games to a new device, newest first, without doubles', () => {
    const g = game('here-1');
    recordGame(g.log, 0, ['A', 'B', 'C']);
    const mine = loadRecent();
    const fromAccount = [
      { ...mine[0]!, key: 'old', date: '2026-12-01T10:00:00.000Z' },
      { ...mine[0]!, key: 'new', date: '2099-01-01T10:00:00.000Z' },
      mine[0]!,
    ];
    expect(mergeRecent(fromAccount)).toBe(true);
    expect(loadRecent().map((r) => r.key)).toEqual(['new', mine[0]!.key, 'old']);
    expect(mergeRecent(fromAccount)).toBe(false); // nothing new the second time
  });
});
