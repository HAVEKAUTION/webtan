import { beforeEach, describe, expect, it } from 'vitest';
import { heuristicBot, playBotGame } from '@webtan/engine';
import { BrokenSaveError, LocalSession, brokenSave, hasSave } from './local';
import type { SeatInfo } from './types';

// a tiny in-memory localStorage for node
const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
  },
});

const KEY = 'webtan.save.v1';
const seats: SeatInfo[] = ['A', 'B', 'C'].map((name) => ({ name, kind: 'human', connected: true }));
const finished = () =>
  playBotGame({ seed: 'save-test', bots: [heuristicBot, heuristicBot, heuristicBot] }).log;

/** Audit 01 (save reliability): an old, damaged or unreadable save never breaks the game. */
describe('saved games survive format changes', () => {
  beforeEach(() => mem.clear());

  it('no save: nothing to continue', () => {
    expect(hasSave()).toBe(false);
    expect(LocalSession.load()).toBeNull();
  });

  it('a save from before bot levels and turn timers still opens (missing fields get defaults)', () => {
    mem.set(KEY, JSON.stringify({ log: finished(), seats, botDelayMs: 0 }));
    const s = LocalSession.load();
    expect(s).not.toBeNull();
    expect(s!.getSnapshot()).toBeTruthy();
  });

  it('a save that is not JSON starts fresh instead of crashing', () => {
    mem.set(KEY, '{not json');
    expect(LocalSession.load()).toBeNull();
  });

  it('a save that no longer replays is set aside for a bug report, and the player is told', () => {
    const log = finished();
    const bad = { ...log, actions: [{ type: 'no-such-action' }, ...log.actions] };
    mem.set(KEY, JSON.stringify({ log: bad, seats, botDelayMs: 0 }));
    expect(() => LocalSession.load()).toThrow(BrokenSaveError);
    expect(hasSave()).toBe(false);
    expect(brokenSave()).toContain('no-such-action');
  });
});
