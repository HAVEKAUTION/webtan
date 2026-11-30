/**
 * Turn timer (owner 2026-11-30), shared by the local game and the server. Not part of the rules engine: time is
 * outside the engine. When a clock runs out the game plays `timeoutAction` for the people it is waiting on,
 * which never spends their cards (see engine bots/timeout.ts).
 */
import {
  actorsFor,
  legalActions,
  nextActor,
  timeoutAction,
  viewFor,
  type Action,
  type GameState,
  type Rng,
} from '@webtan/engine';

// This package has no DOM or Node typings; both runtimes provide timers.
declare function setTimeout(fn: () => void, ms: number): unknown;
declare function clearTimeout(id: unknown): void;

/** Choices offered in the menus; 0 = no timer. */
export const TURN_SECONDS_CHOICES = [0, 60, 90, 120] as const;

/** The clock restarts whenever this changes: a new turn, or a new kind of step (discard, robber...). */
export function clockKey(s: GameState): string | null {
  if (s.winner !== null) return null;
  return `${s.turn.number}:${s.turn.active}:${s.phase.kind}`;
}

/** Discards and robbing are quick decisions: a third of the turn time, at least 20 s. */
export function clockMs(s: GameState, turnSeconds: number): number {
  const k = s.phase.kind;
  const quick = k === 'discard' || k === 'moveRobber' || k === 'steal';
  return (quick ? Math.max(20, Math.round(turnSeconds / 3)) : turnSeconds) * 1000;
}

export class TurnClock {
  private key: string | null = null;
  private timer: unknown = null;
  /** When the current clock runs out (ms, this machine's clock), or null when no clock is running. */
  deadline: number | null = null;

  constructor(private onExpire: () => void) {}

  /** Call after every state change. `waitingOnHuman`: the clock only runs while a person must act. */
  update(s: GameState, turnSeconds: number, waitingOnHuman: boolean, now = Date.now()) {
    const key = turnSeconds > 0 && waitingOnHuman ? clockKey(s) : null;
    if (key === this.key) return;
    this.stop();
    this.key = key;
    if (key === null) return;
    const ms = clockMs(s, turnSeconds);
    this.deadline = now + ms;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.onExpire();
    }, ms);
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.key = null;
    this.deadline = null;
  }
}

/**
 * Plays the timeout step for every person the game is waiting on in the current clock period (trade replies
 * first, then the active player). Stops as soon as the period ends or nobody human is left to wait on.
 */
export function runTimeouts(
  getState: () => GameState,
  apply: (a: Action) => void,
  isHuman: (p: number) => boolean,
  rng: Rng,
) {
  const start = clockKey(getState());
  for (let i = 0; i < 12; i++) {
    const s = getState();
    if (clockKey(s) !== start) return;
    const humans = actorsFor(s).filter(isHuman);
    if (humans.length === 0) return;
    const first = nextActor(s);
    const p = first !== null && humans.includes(first) ? first : humans[0]!;
    apply(timeoutAction(viewFor(s, p), legalActions(s, p), rng));
  }
}
