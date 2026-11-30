/**
 * The theatre (owner request): watch a finished or saved game back, step by step, with its full log.
 * Read-only: it replays the GameLog through the engine and never accepts actions.
 */
import {
  applyAction,
  createGame,
  viewFor,
  type GameEvent,
  type GameLog,
  type GameState,
} from '@webtan/engine';
import { Emitter, type FeedItem, type SeatInfo, type Session, type Snapshot } from './types';

export const REPLAY_SPEEDS = [1500, 700, 300, 100] as const;

export class ReplaySession extends Emitter implements Session {
  readonly mode = 'replay' as const;
  /** states[i] = the game after i actions. */
  private states: GameState[];
  /** events[i] = what action i produced. */
  private events: GameEvent[][];
  private seats: SeatInfo[];
  private pos = 0;
  private playing = false;
  private speed: number = REPLAY_SPEEDS[1];
  private reveal = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private snapshot: Snapshot | null = null;
  private version = 0;
  /** Set when the log stops early (an action the engine rejected). */
  readonly brokenAt: number | null;

  constructor(
    private log: GameLog,
    names: string[] = [],
  ) {
    super();
    let s = createGame(log.config, log.map, log.seed);
    this.states = [s];
    this.events = [];
    let broken: number | null = null;
    for (let i = 0; i < log.actions.length; i++) {
      const r = applyAction(s, log.actions[i]!);
      if (!r.ok) {
        broken = i;
        break;
      }
      s = r.state;
      this.states.push(s);
      this.events.push(r.events);
    }
    this.brokenAt = broken;
    this.seats = s.players.map((_, i) => ({
      name: names[i] || `Player ${i + 1}`,
      kind: 'human',
      connected: true,
    }));
    this.refresh(false);
  }

  /** Parses a pasted/downloaded log file. Accepts an optional `names` array next to the log fields. */
  static fromJson(text: string): ReplaySession {
    const data = JSON.parse(text) as GameLog & { names?: unknown };
    if (!data || !Array.isArray(data.actions) || !data.map || !data.config) {
      throw new Error('That file is not a Webtan game log.');
    }
    const names = Array.isArray(data.names) ? data.names.map(String) : [];
    return new ReplaySession(data, names);
  }

  get length() {
    return this.states.length - 1;
  }
  get position() {
    return this.pos;
  }
  get isPlaying() {
    return this.playing;
  }
  get stepMs() {
    return this.speed;
  }
  get revealHands() {
    return this.reveal;
  }

  seek(i: number) {
    this.pos = Math.max(0, Math.min(this.length, Math.round(i)));
    if (this.pos === this.length) this.pause();
    this.refresh(true);
  }
  step(d: number) {
    this.pause();
    this.seek(this.pos + d);
  }
  /** Jumps to the start of the next/previous turn. */
  turnStep(d: 1 | -1) {
    this.pause();
    const turn = this.states[this.pos]!.turn.number;
    let i = this.pos;
    if (d > 0) while (i < this.length && this.states[i]!.turn.number === turn) i++;
    else {
      while (i > 0 && this.states[i]!.turn.number === turn) i--;
      const prev = this.states[i]!.turn.number;
      while (i > 0 && this.states[i - 1]!.turn.number === prev) i--;
    }
    this.seek(i);
  }
  play() {
    if (this.pos >= this.length) this.pos = 0;
    this.playing = true;
    this.tick();
    this.refresh(false);
  }
  pause() {
    this.playing = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.refresh(false);
  }
  setSpeed(ms: number) {
    this.speed = ms;
    this.refresh(false);
  }
  setReveal(on: boolean) {
    this.reveal = on;
    this.refresh(false);
  }

  private tick() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!this.playing) return;
      this.seek(this.pos + 1);
      if (this.playing) this.tick();
    }, this.speed);
  }

  private refresh(fresh: boolean) {
    const s = this.states[this.pos]!;
    const feed: FeedItem[] = [];
    let id = 0;
    const now = Date.now();
    for (let i = 0; i < this.pos; i++) {
      for (const e of this.events[i]!)
        feed.push({ id: id++, event: e, at: fresh && i === this.pos - 1 ? now : 0 });
    }
    this.snapshot = {
      view: viewFor(s, 'spectator', { revealHands: this.reveal }),
      legal: this.seats.map(() => null),
      seats: this.seats,
      mySeat: null,
      feed,
      error: null,
      version: ++this.version,
      clock: null,
    };
    this.emit();
  }

  getSnapshot = () => this.snapshot;
  dispatch() {}
  canControl() {
    return false;
  }
  async getLog() {
    return this.log;
  }
  close() {
    this.pause();
  }
}
