import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Rng,
  applyAction,
  classicMap,
  createGame,
  resolveMap,
  seedRng,
  type GameState,
} from '@webtan/engine';
import { TurnClock, clockKey, clockMs, runTimeouts } from '../src/clock';

const game = () => createGame({}, resolveMap(classicMap(), 'c'), 'c');

describe('turn timer clock (owner request)', () => {
  afterEach(() => vi.useRealTimers());

  it('runs only with a time set and a person to wait on, and fires once per period', () => {
    vi.useFakeTimers();
    const fired = vi.fn();
    const clock = new TurnClock(fired);
    const s = game();
    clock.update(s, 0, true);
    expect(clock.deadline).toBeNull();
    clock.update(s, 60, false);
    expect(clock.deadline).toBeNull();
    clock.update(s, 60, true, 1000);
    expect(clock.deadline).toBe(1000 + 60_000);
    clock.update(s, 60, true, 5000); // same period: unchanged
    expect(clock.deadline).toBe(61_000);
    vi.advanceTimersByTime(60_000);
    expect(fired).toHaveBeenCalledTimes(1);
    clock.stop();
  });

  it('quick steps get a third of the time, at least 20 s', () => {
    const s = game();
    const discard = { ...s, phase: { kind: 'discard' as const, pending: {} } };
    expect(clockMs(discard, 90)).toBe(30_000);
    expect(clockMs(discard, 30)).toBe(20_000);
    expect(clockMs(s, 90)).toBe(90_000);
  });

  it('timeouts finish the period for the people being waited on (setup placements here)', () => {
    let s: GameState = game();
    const rng = new Rng(seedRng('t'));
    const start = clockKey(s);
    runTimeouts(
      () => s,
      (a) => {
        const r = applyAction(s, a);
        if (!r.ok) throw new Error(r.error.message);
        s = r.state;
      },
      () => true,
      rng,
    );
    expect(clockKey(s)).not.toBe(start);
  });
});
