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
import { TurnClock, bankMs, clockKey, clockMs, runTimeouts } from '../src/clock';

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

describe('time bank (ROADMAP turn clock)', () => {
  afterEach(() => vi.useRealTimers());
  const people = () => true;

  it('when your own turn runs out you spend your bank first; then the game acts for you', () => {
    vi.useFakeTimers({ now: 0 });
    const fired = vi.fn();
    const banked = vi.fn();
    const clock = new TurnClock(fired, banked);
    const s = game(); // setup: the active player places
    clock.update(s, 60, people, 0);
    vi.advanceTimersByTime(60_000);
    expect(fired).not.toHaveBeenCalled();
    expect(banked).toHaveBeenCalledTimes(1);
    expect(clock.banking).toBe(true);
    expect(clock.deadline).toBe(60_000 + bankMs(60));
    expect(clock.periodMs).toBe(bankMs(60));
    vi.advanceTimersByTime(bankMs(60));
    expect(fired).toHaveBeenCalledTimes(1);
    expect(clock.bankLeft(s.turn.active)).toBe(0);
    clock.stop();
  });

  it('acting while on the bank keeps what is left for later; a new game refills it', () => {
    vi.useFakeTimers({ now: 0 });
    const clock = new TurnClock(() => {});
    const s = game();
    clock.update(s, 60, people, 0);
    vi.advanceTimersByTime(60_000 + 20_000); // 20 s into the bank
    const next = { ...s, turn: { ...s.turn, number: s.turn.number + 1 } };
    clock.update(next, 60, people, 80_000);
    expect(clock.banking).toBe(false);
    expect(clock.bankLeft(s.turn.active)).toBe(bankMs(60) - 20_000);
    clock.newGame();
    expect(clock.bankLeft(s.turn.active)).toBe(bankMs(60));
    clock.stop();
  });

  it('no bank for quick steps, for bots, or when the caller only says someone is waiting', () => {
    vi.useFakeTimers({ now: 0 });
    const fired = vi.fn();
    const clock = new TurnClock(fired);
    const s = game();
    const discard = { ...s, phase: { kind: 'discard' as const, pending: { [s.turn.active]: 4 } } };
    clock.update(discard, 60, people, 0);
    vi.advanceTimersByTime(clockMs(discard, 60));
    expect(fired).toHaveBeenCalledTimes(1);
    clock.stop();
    clock.update(s, 60, true, 0);
    vi.advanceTimersByTime(60_000);
    expect(fired).toHaveBeenCalledTimes(2);
    clock.stop();
    clock.update(s, 60, (p) => p !== s.turn.active, 0); // the active player is a bot: nobody to wait on
    expect(clock.deadline).toBeNull();
  });
});
