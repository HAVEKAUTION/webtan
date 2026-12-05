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
/** Quick picks for the turn timer; any whole number of seconds in TURN_SECONDS_MIN..MAX is allowed too (D255). */
export const TURN_SECONDS_CHOICES = [0, 60, 90, 120] as const;
export const TURN_SECONDS_MIN = 15;
export const TURN_SECONDS_MAX = 30 * 60;

/** A turn timer the server accepts: 0 (off) or whole seconds from 15 s to 30 minutes (owner 2026-12-05). */
export function isTurnSeconds(t: unknown): t is number {
  return (
    t === 0 || (Number.isInteger(t) && (t as number) >= TURN_SECONDS_MIN && (t as number) <= TURN_SECONDS_MAX)
  );
}

/** "Off", "45 seconds", "2 minutes", "1 min 30 s". */
export function formatTurnSeconds(t: number): string {
  if (t === 0) return 'Off';
  if (t < 60) return `${t} seconds`;
  const m = Math.floor(t / 60);
  const s = t % 60;
  return s ? `${m} min ${s} s` : `${m} minute${m === 1 ? '' : 's'}`;
}

/** Identifies the current wait (changes on any new step); null once the game is over. Used by runTimeouts. */
export function clockKey(s: GameState): string | null {
  if (s.winner !== null) return null;
  return `${s.turn.number}:${s.turn.active}:${s.phase.kind}`;
}

/**
 * One budget per turn (owner 2026-12-01, D124): the active player's whole turn (roll, robber, building, Road
 * Building...) shares one countdown that never restarts within the turn, not after a step, a 7, a dev card or a
 * reconnect. Setup placements count as a turn each round.
 */
export function turnKey(s: GameState): string {
  const ph = s.phase;
  const setup = ph.kind === 'setup' ? `:setup${ph.round}` : '';
  return `${s.turn.number}:${s.turn.active}${setup}`;
}

/** Discards, replies to someone else's trade offer and building between turns are quick: a third of the turn time, at least 20 s. */
export function clockMs(s: GameState, turnSeconds: number): number {
  return quickStep(s) ? quickMs(turnSeconds) : turnSeconds * 1000;
}

function quickMs(turnSeconds: number): number {
  return Math.max(20, Math.round(turnSeconds / 3)) * 1000;
}

/**
 * Steps where people other than the turn's player decide: they get their own short clock (the turn pauses). The
 * special building phase (RULES §4.4) is one: each builder gets a quick clock of their own.
 */
function quickStep(s: GameState): boolean {
  return s.phase.kind === 'discard' || s.phase.kind === 'bidding' || s.phase.kind === 'specialBuild';
}

export class TurnClock {
  /** The current wait: the turn (`turnKey`) or a quick step (discard, a reply to a bot's offer); null if none. */
  private key: string | null = null;
  private timer: unknown = null;
  /** When the current clock runs out (ms, this machine's clock), or null when no clock is running. */
  deadline: number | null = null;
  /** Full length of the current countdown (ms), for drawing the dial. */
  periodMs = 0;
  /** The turn whose budget is tracked, its time left (ms) and when the running part started. */
  private budgetTurn: string | null = null;
  private budgetLeft = 0;
  private budgetSeconds = 0;
  private runningSince: number | null = null;

  constructor(private onExpire: () => void) {}

  /** A new game. */
  newGame() {
    this.stop();
    this.budgetTurn = null;
  }

  /** Turn time left (ms) for the current turn, including any running countdown. */
  turnLeft(now = Date.now()): number {
    return Math.max(0, this.budgetLeft - (this.runningSince === null ? 0 : now - this.runningSince));
  }

  /**
   * Call after every state change. `human`: whether a person must act now, or a test for which players are
   * people. The clock runs only while a person is being waited on. The active player's turn budget is spent only
   * while they are the one deciding; it pauses (never refills) while others discard, a bot stands in, or nobody
   * human is waited on, and it is reset only by a new turn.
   */
  update(s: GameState, turnSeconds: number, human: boolean | ((p: number) => boolean), now = Date.now()) {
    const isHuman = typeof human === 'function' ? human : () => human;
    const tk = turnKey(s);
    if (tk !== this.budgetTurn || turnSeconds !== this.budgetSeconds) {
      this.budgetSeconds = turnSeconds;
      this.pause(now);
      this.budgetTurn = tk;
      this.budgetLeft = turnSeconds * 1000;
    }
    const actors = s.winner !== null || turnSeconds <= 0 ? [] : actorsFor(s);
    let key: string | null = null;
    if (actors.length > 0) {
      if (!quickStep(s) && isHuman(s.turn.active)) key = tk;
      else if (actors.some(isHuman))
        key = `${clockKey(s)}:quick:${quickStep(s) ? '' : JSON.stringify(s.tradeOffer)}`;
    }
    if (key === this.key) return;
    this.pause(now);
    this.stop();
    this.key = key;
    if (key === null) return;
    if (key === tk) {
      this.periodMs = turnSeconds * 1000;
      this.runningSince = now;
      this.deadline = now + this.budgetLeft;
    } else {
      this.periodMs = quickMs(turnSeconds);
      this.deadline = now + this.periodMs;
    }
    this.timer = setTimeout(() => this.expire(), Math.max(0, this.deadline - now));
  }

  private expire() {
    this.timer = null;
    if (this.key === this.budgetTurn) {
      this.budgetLeft = 0;
      this.runningSince = null;
    }
    this.onExpire();
  }

  /** Charge the turn budget for the time its countdown has been running. */
  private pause(now: number) {
    if (this.runningSince === null) return;
    this.budgetLeft = Math.max(0, this.budgetLeft - (now - this.runningSince));
    this.runningSince = null;
  }

  stop() {
    this.pause(Date.now());
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.key = null;
    this.deadline = null;
    this.periodMs = 0;
  }
}

/**
 * Plays the timeout step for every person the game is waiting on until the expired wait is over. A turn's time
 * running out ends that turn (roll, robber, end turn, as needed); a quick step (a discard, a reply to someone's
 * offer) ends when that step does. Stops early when nobody human is left to wait on or a new quick step starts
 * (other people then get their own clock for it).
 */
export function runTimeouts(
  getState: () => GameState,
  apply: (a: Action) => void,
  isHuman: (p: number) => boolean,
  rng: Rng,
) {
  const first = getState();
  const startQuick = quickStep(first);
  const startClock = clockKey(first);
  const startTurn = turnKey(first);
  for (let i = 0; i < 40; i++) {
    const s = getState();
    if (s.winner !== null || turnKey(s) !== startTurn) return;
    if (startQuick ? clockKey(s) !== startClock : i > 0 && quickStep(s)) return;
    const humans = actorsFor(s).filter(isHuman);
    if (humans.length === 0) return;
    const next = nextActor(s);
    const p = next !== null && humans.includes(next) ? next : humans[0]!;
    const before = s;
    apply(timeoutAction(viewFor(s, p), legalActions(s, p), rng));
    if (getState() === before) return; // the step was refused: never spin
  }
}
