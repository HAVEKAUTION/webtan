import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Rng,
  applyAction,
  classicMap,
  createGame,
  resolveMap,
  seedRng,
  timeoutAction,
  actorsFor,
  legalActions,
  viewFor,
  type GameState,
} from '@webtan/engine';
import { TurnClock, clockKey, clockMs, runTimeouts, turnKey } from '../src/clock';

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

/** A real game just past setup (everyone placed by the timeout step), waiting for the first roll. */
function afterSetup(): GameState {
  let s: GameState = game();
  const rng = new Rng(seedRng('setup'));
  while (s.phase.kind === 'setup') {
    const p = actorsFor(s)[0]!;
    const r = applyAction(s, timeoutAction(viewFor(s, p), legalActions(s, p), rng));
    if (!r.ok) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

describe('one clock per turn, never refilled (owner 2026-12-01, D124)', () => {
  afterEach(() => vi.useRealTimers());
  const people = () => true;
  const at = (s: GameState, phase: GameState['phase']): GameState => ({ ...s, phase });

  it('rolling, a 7, the robber and Road Building all share the turn; nothing restarts it', () => {
    vi.useFakeTimers({ now: 0 });
    const fired = vi.fn();
    const clock = new TurnClock(fired);
    const s = afterSetup();
    clock.update(s, 60, people, 0);
    expect(clock.deadline).toBe(60_000);
    vi.advanceTimersByTime(20_000 - Date.now());
    clock.update(at(s, { kind: 'main' }), 60, people, 20_000);
    expect(clock.deadline).toBe(60_000); // same end, not 80 s
    vi.advanceTimersByTime(30_000 - Date.now());
    clock.update(at(s, { kind: 'moveRobber', source: 'knight' }), 60, people, 30_000);
    expect(clock.deadline).toBe(60_000);
    clock.update(at(s, { kind: 'roadBuilding', remaining: 2 }), 60, people, 35_000);
    expect(clock.deadline).toBe(60_000);
    clock.update(at(s, { kind: 'main' }), 60, people, 40_000);
    expect(clock.deadline).toBe(60_000);
    vi.advanceTimersByTime(60_000 - Date.now() - 1);
    expect(fired).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fired).toHaveBeenCalledTimes(1);
    clock.stop();
  });

  it('others discarding get their own short clock; the turn waits, then carries on where it was', () => {
    vi.useFakeTimers({ now: 0 });
    const clock = new TurnClock(() => {});
    const s = afterSetup();
    clock.update(at(s, { kind: 'main' }), 60, people, 0);
    vi.advanceTimersByTime(10_000 - Date.now());
    const other = (s.turn.active + 1) % s.players.length;
    clock.update(at(s, { kind: 'discard', pending: { [other]: 4 } }), 60, people, 10_000);
    expect(clock.deadline).toBe(10_000 + 20_000);
    vi.advanceTimersByTime(25_000 - Date.now());
    clock.update(at(s, { kind: 'moveRobber', source: 'seven' }), 60, people, 25_000);
    expect(clock.deadline).toBe(25_000 + 50_000); // 50 s were left when the discard began
    clock.stop();
  });

  it('a reconnect or a stand-in never refills the turn: going away and back resumes the same budget', () => {
    vi.useFakeTimers({ now: 0 });
    const clock = new TurnClock(() => {});
    const s = afterSetup();
    clock.update(s, 60, people, 0);
    vi.advanceTimersByTime(40_000 - Date.now());
    clock.update(s, 60, () => false, 40_000); // away: nobody to wait on
    expect(clock.deadline).toBeNull();
    vi.advanceTimersByTime(90_000 - Date.now());
    clock.update(s, 60, people, 90_000); // back
    expect(clock.deadline).toBe(90_000 + 20_000);
    expect(clock.turnLeft(90_000)).toBe(20_000);
    clock.stop();
  });

  it('a new turn gets a full clock; setup rounds count as separate turns', () => {
    vi.useFakeTimers({ now: 0 });
    const clock = new TurnClock(() => {});
    const s = afterSetup();
    clock.update(s, 60, people, 0);
    vi.advanceTimersByTime(50_000 - Date.now());
    const next = { ...s, turn: { ...s.turn, number: s.turn.number + 1 } };
    clock.update(next, 60, people, 50_000);
    expect(clock.deadline).toBe(110_000);
    expect(turnKey(at(s, { kind: 'setup', round: 1, step: 'road' }))).not.toBe(
      turnKey(at(s, { kind: 'setup', round: 2, step: 'settlement' })),
    );
    clock.stop();
  });

  it('when the turn time runs out the turn ends in one go: one roll, never another attempt', () => {
    let s = afterSetup();
    const start = s.turn.number;
    const rolls: number[] = [];
    runTimeouts(
      () => s,
      (a) => {
        if (a.type === 'rollDice') rolls.push(a.player);
        const r = applyAction(s, a);
        if (!r.ok) throw new Error(r.error.message);
        s = r.state;
      },
      () => true,
      new Rng(seedRng('t2')),
    );
    expect(rolls).toHaveLength(1);
    // either the turn is over, or a 7 made others discard (they get their own clock for that)
    expect(s.turn.number > start || s.phase.kind === 'discard').toBe(true);
  });

  it('once expired, the turn has no time left: the next step after a discard times out at once', () => {
    vi.useFakeTimers({ now: 0 });
    const fired = vi.fn();
    const clock = new TurnClock(fired);
    const s = afterSetup();
    clock.update(s, 60, people, 0);
    vi.advanceTimersByTime(60_000);
    expect(fired).toHaveBeenCalledTimes(1);
    const other = (s.turn.active + 1) % s.players.length;
    clock.update(at(s, { kind: 'discard', pending: { [other]: 4 } }), 60, people, 60_000);
    clock.update(at(s, { kind: 'moveRobber', source: 'seven' }), 60, people, 61_000);
    expect(clock.deadline).toBe(61_000);
    vi.advanceTimersByTime(1);
    expect(fired).toHaveBeenCalledTimes(2);
    clock.stop();
  });

  it("a reply to a bot's trade offer gets a short clock of its own", () => {
    const s = afterSetup();
    const me = (s.turn.active + 1) % s.players.length;
    const offer = {
      ...at(s, { kind: 'main' }),
      tradeOffer: {
        from: s.turn.active,
        give: {},
        get: {},
        to: [me],
        responses: { [me]: 'pending' as const },
      },
    } as GameState;
    vi.useFakeTimers({ now: 0 });
    const clock = new TurnClock(() => {});
    clock.update(offer, 90, (p) => p === me, 0);
    expect(clock.deadline).toBe(30_000);
    clock.stop();
  });
});
