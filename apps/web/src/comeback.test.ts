import { describe, expect, it } from 'vitest';
import { onGame, onVisit } from './comeback';

const day = (d: string) => Date.parse(`${d}T12:00:00Z`);

describe('coming-back counts (D273)', () => {
  it('a new browser is a new player once; later visits send back1, back7, back30 once each', () => {
    let r = onVisit(null, day('2026-12-06'), false);
    expect(r.send).toEqual(['newPlayer']);
    r = onVisit(r.v, day('2026-12-06'), false);
    expect(r.send).toEqual([]); // same day
    r = onVisit(r.v, day('2026-12-08'), false);
    expect(r.send).toEqual(['back1']);
    r = onVisit(r.v, day('2026-12-09'), false);
    expect(r.send).toEqual([]);
    r = onVisit(r.v, day('2027-01-20'), false); // away for weeks: both at once
    expect(r.send).toEqual(['back7', 'back30']);
    expect(r.v.first).toBe('2026-12-06');
  });

  it('a browser that played before this existed sends nothing, ever', () => {
    let r = onVisit(null, day('2026-12-06'), true);
    expect(r.send).toEqual([]);
    r = onVisit(r.v, day('2026-12-20'), true);
    expect(r.send).toEqual([]);
    expect(onGame(r.v, 'start').send).toEqual([]);
  });

  it('first game, first finish and a second game are each sent once', () => {
    let v = onVisit(null, day('2026-12-06'), false).v;
    const steps: string[][] = [];
    for (const what of ['start', 'finish', 'start', 'start', 'finish'] as const) {
      const r = onGame(v, what);
      v = r.v;
      steps.push(r.send);
    }
    expect(steps).toEqual([['firstGame'], ['firstFinish'], ['secondGame'], [], []]);
  });
});
