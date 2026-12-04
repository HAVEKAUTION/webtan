import { describe, expect, it } from 'vitest';
import { boardFairness, generateMap, isMapKind } from '@webtan/engine';
import {
  CUP_MAX_LOSSES,
  CUP_MAX_WINS,
  CUP_THEMES,
  addToRun,
  cupOutcome,
  cupRules,
  validRules,
  weeklyCup,
} from './index';

const DAY = 24 * 60 * 60 * 1000;

describe('weekly cup (D219)', () => {
  it('one cup a week, its own id, from the date alone', () => {
    const start = Date.UTC(2026, 10, 30);
    const a = weeklyCup(start + 2 * DAY);
    expect(a.name).toBe(CUP_THEMES[0]!.name);
    expect(a.endsAt - a.startsAt).toBe(7 * DAY);
    expect(weeklyCup(start + 6.99 * DAY).id).toBe(a.id);
    expect(weeklyCup(start + 7 * DAY).id).not.toBe(a.id);
    expect(weeklyCup(start + 7 * CUP_THEMES.length * DAY).name).toBe(a.name);
  });
  it('every cup has a fair map, valid rules and a turn timer for 3 and 4 players', () => {
    for (const t of CUP_THEMES) {
      expect(isMapKind(t.mapKind)).toBe(true);
      for (const p of [3, 4]) {
        const r = cupRules(t, p);
        expect(validRules(r)).toBe(true);
        expect(r.turnSeconds).toBeGreaterThan(0);
        let fair = 0;
        for (let i = 0; i < 10; i++)
          if (boardFairness(generateMap(t.mapKind, `c${i}`), p).rating === 'fair') fair++;
        expect(fair).toBeGreaterThanOrEqual(9);
      }
    }
  });
  it('first wins, second is safe, lower or leaving loses; a run ends at max wins or max losses', () => {
    expect(cupOutcome(1, false)).toBe('win');
    expect(cupOutcome(2, false)).toBe('safe');
    expect(cupOutcome(3, false)).toBe('loss');
    expect(cupOutcome(1, true)).toBe('loss');
    let run = { wins: 0, losses: 0, games: 0, done: false };
    for (let i = 0; i < CUP_MAX_WINS; i++) run = addToRun(run, 'win');
    expect(run).toEqual({ wins: CUP_MAX_WINS, losses: 0, games: CUP_MAX_WINS, done: true });
    run = { wins: 0, losses: 0, games: 0, done: false };
    for (let i = 0; i < 10; i++) run = addToRun(run, 'safe');
    expect(run.done).toBe(false);
    for (let i = 0; i < CUP_MAX_LOSSES; i++) run = addToRun(run, 'loss');
    expect(run.done).toBe(true);
  });
});
