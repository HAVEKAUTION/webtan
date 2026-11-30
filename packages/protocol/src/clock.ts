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

/** Spare time each person gets per game (one turn's worth), spent only when their own turn's timer runs out. */
export function bankMs(turnSeconds: number): number {
  return turnSeconds * 1000;
}

/** Steps where the active player is the one deciding, so their time bank may be spent. */
const BANK_PHASES = new Set(['setup', 'preRoll', 'main', 'roadBuilding']);

export class TurnClock {
  private key: string | null = null;
  private timer: unknown = null;
  /** When the current clock runs out (ms, this machine's clock), or null when no clock is running. */
  deadline: number | null = null;
  /** Length of the current countdown (ms): the step's time, or the bank being spent. */
  periodMs = 0;
  /** True while the active player is spending their time bank. */
  banking = false;
  private owner: number | null = null;
  private bankStart = 0;
  private turnSeconds = 0;
  private banks = new Map<number, number>();

  /** onBank: the countdown was extended by someone's bank (tell the players). */
  constructor(
    private onExpire: () => void,
    private onBank: () => void = () => {},
  ) {}

  /** A new game: everyone's bank is full again. */
  newGame() {
    this.stop();
    this.banks.clear();
  }

  /** Bank left for a player (ms). */
  bankLeft(p: number): number {
    return this.banks.get(p) ?? bankMs(this.turnSeconds);
  }

  /**
   * Call after every state change. `human`: either whether a person must act now (no time bank), or a test for
   * which players are people: the clock runs while a person must act, and a person whose own turn runs out
   * spends their bank before the game acts for them.
   */
  update(s: GameState, turnSeconds: number, human: boolean | ((p: number) => boolean), now = Date.now()) {
    const waiting = typeof human === 'function' ? actorsFor(s).some(human) : human;
    const key = turnSeconds > 0 && waiting ? clockKey(s) : null;
    if (key === this.key) return;
    this.settle(now);
    this.stop();
    this.turnSeconds = turnSeconds;
    this.key = key;
    if (key === null) return;
    const ms = clockMs(s, turnSeconds);
    this.periodMs = ms;
    this.deadline = now + ms;
    this.owner =
      typeof human === 'function' && BANK_PHASES.has(s.phase.kind) && human(s.turn.active)
        ? s.turn.active
        : null;
    this.timer = setTimeout(() => this.expire(now + ms), ms);
  }

  private expire(now: number) {
    this.timer = null;
    const p = this.owner;
    if (!this.banking && p !== null) {
      const left = this.bankLeft(p);
      if (left >= 1000) {
        this.banking = true;
        this.bankStart = now;
        this.periodMs = left;
        this.deadline = now + left;
        this.timer = setTimeout(() => this.expire(now + left), left);
        this.onBank();
        return;
      }
    }
    if (this.banking && p !== null) this.banks.set(p, 0);
    this.onExpire();
  }

  /** Charge the bank for the time spent from it in the period that is ending. */
  private settle(now: number) {
    if (!this.banking || this.owner === null) return;
    this.banks.set(this.owner, Math.max(0, this.bankLeft(this.owner) - (now - this.bankStart)));
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.key = null;
    this.deadline = null;
    this.periodMs = 0;
    this.banking = false;
    this.owner = null;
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
