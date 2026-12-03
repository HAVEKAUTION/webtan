/** Local game: hot-seat humans + bots, engine in the browser, autosaved to localStorage. */
import {
  Rng,
  actorsFor,
  applyAction,
  eventFor,
  BOT_LEVELS,
  isBotLevel,
  type BotLevel,
  legalActions,
  replay,
  seedRng,
  viewFor,
  createGame,
  newLog,
  type Action,
  type GameConfig,
  type GameLog,
  type GameState,
  type ResolvedMapDef,
} from '@webtan/engine';
import { TurnClock, botPauseMs, runTimeouts } from '@webtan/protocol';
import { Emitter, secureSeed, type FeedItem, type SeatInfo, type Session, type Snapshot } from './types';

const SAVE_KEY = 'webtan.save.v1';

interface SaveFile {
  log: GameLog;
  seats: SeatInfo[];
  botDelayMs: number;
  /** Missing in saves from before bot levels: normal. */
  botLevel?: BotLevel;
  /** Turn timer seconds; missing/0 = off. */
  turnSeconds?: number;
}

export function hasSave(): boolean {
  try {
    return !!localStorage.getItem(SAVE_KEY);
  } catch {
    return false;
  }
}

const BROKEN_KEY = 'webtan.save.broken';

/** Thrown by LocalSession.load when the save exists but can't be replayed. */
export class BrokenSaveError extends Error {}

function setSaveAside() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) localStorage.setItem(BROKEN_KEY, raw);
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // storage blocked: nothing to move
  }
}

/** The save that couldn't be opened, as text for a bug report (null if none). */
export function brokenSave(): string | null {
  try {
    return localStorage.getItem(BROKEN_KEY);
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // storage blocked: nothing was saved
  }
}

export class LocalSession extends Emitter implements Session {
  readonly mode = 'local' as const;
  private state: GameState;
  private log: GameLog;
  private feed: FeedItem[] = [];
  private error: Snapshot['error'] = null;
  private version = 0;
  private snapshot: Snapshot | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private botRng: Rng;
  private nextId = 0;
  private focus = 0;
  private clock = new TurnClock(() =>
    runTimeouts(
      () => this.state,
      (a) => this.dispatch(a),
      (p) => this.seats[p]?.kind === 'human',
      this.botRng,
    ),
  );

  constructor(
    log: GameLog,
    private seats: SeatInfo[],
    private botDelayMs: number,
    private botLevel: BotLevel = 'normal',
    private turnSeconds = 0,
  ) {
    super();
    const r = replay(log);
    if (r.error) throw new Error(`Saved game failed at action ${r.error.index}: ${r.error.error.message}`);
    this.state = r.state;
    this.log = { ...log, actions: log.actions.slice(0, r.state.actionCount) };
    this.botRng = new Rng(seedRng(`${log.seed}#ui-bots#${log.actions.length}`));
    // Old events go into the log without toasts.
    for (const e of r.events) this.feed.push({ id: this.nextId++, event: e, at: 0 });
    this.refresh();
    this.scheduleBots();
  }

  /** A new game on the same island with the same players and settings, fresh dice and seat order. */
  rematch(): LocalSession {
    this.close();
    clearSave();
    return LocalSession.create(
      this.log.config,
      this.log.map,
      secureSeed(),
      this.seats,
      this.botDelayMs,
      this.botLevel,
      this.turnSeconds,
    );
  }

  static create(
    config: GameConfig,
    map: ResolvedMapDef,
    seed: string,
    seats: SeatInfo[],
    botDelayMs: number,
    botLevel: BotLevel = 'normal',
    turnSeconds = 0,
  ) {
    createGame(config, map, seed); // validates config/map early
    return new LocalSession(newLog(config, map, seed), seats, botDelayMs, botLevel, turnSeconds);
  }

  static load(): LocalSession | null {
    let save: SaveFile;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      save = JSON.parse(raw) as SaveFile;
    } catch {
      return null; // storage blocked or the save is not JSON: start fresh
    }
    try {
      return new LocalSession(
        save.log,
        save.seats,
        save.botDelayMs,
        save.botLevel ?? 'normal',
        save.turnSeconds ?? 0,
      );
    } catch (e) {
      // A damaged save, or one an older version can't replay: set it aside (for a bug report) and say so.
      setSaveAside();
      throw new BrokenSaveError(e instanceof Error ? e.message : String(e));
    }
  }

  getSnapshot = () => this.snapshot;

  canControl(seat: number) {
    return this.seats[seat]?.kind === 'human';
  }

  dispatch(action: Action) {
    const r = applyAction(this.state, action);
    if (!r.ok) {
      this.error = { id: this.nextId++, message: r.error.message };
      this.refresh();
      return;
    }
    this.state = r.state;
    this.log.actions.push(action);
    const now = Date.now();
    for (const e of r.events) this.feed.push({ id: this.nextId++, event: e, at: now });
    this.error = null;
    this.save();
    this.refresh();
    this.scheduleBots();
  }

  async getLog() {
    return this.log;
  }

  close() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.clock.stop();
  }

  /** The bots' skill at this table. */
  get level(): BotLevel {
    return this.botLevel;
  }

  /** A bot seat's difficulty: its own (D195), else the table's (older saves). */
  levelOf(seat: number): BotLevel {
    const own = this.seats[seat]?.level;
    return own && isBotLevel(own) ? own : this.botLevel;
  }

  setBotDelay(ms: number) {
    this.botDelayMs = ms;
  }

  private save() {
    try {
      const save: SaveFile = {
        log: this.log,
        seats: this.seats,
        botDelayMs: this.botDelayMs,
        botLevel: this.botLevel,
        turnSeconds: this.turnSeconds,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Storage full or blocked: the game still works, it just won't resume.
    }
  }

  /**
   * Whose eyes the screen shows: the human the game is waiting on (a discard or trade reply first, then the
   * active player), else the last human who looked. Bots' hands and private events stay hidden (owner request).
   */
  private focusSeat(): number {
    const s = this.state;
    const humans = this.seats.flatMap((x, i) => (x.kind === 'human' ? [i] : []));
    if (humans.length === 0) return this.focus;
    const actors = actorsFor(s).filter((p) => humans.includes(p));
    const waiting = actors.find((p) => p !== s.turn.active) ?? actors[0];
    if (waiting !== undefined) this.focus = waiting;
    else if (!humans.includes(this.focus)) this.focus = humans[0]!;
    return this.focus;
  }

  private refresh() {
    const s = this.state;
    const person = (p: number) => this.seats[p]?.kind === 'human';
    this.clock.update(s, this.turnSeconds, person);
    const deadline = this.clock.deadline;
    const allBots = this.seats.every((x) => x.kind === 'bot');
    const focus = this.focusSeat();
    const viewer = allBots ? 'spectator' : focus;
    this.snapshot = {
      view: viewFor(s, viewer),
      legal: this.seats.map((seat, i) => (seat.kind === 'human' && i === focus ? legalActions(s, i) : null)),
      seats: this.seats,
      mySeat: allBots ? null : focus,
      feed: this.feed.map((f) => ({ ...f, event: eventFor(f.event, viewer) })),
      error: this.error,
      version: ++this.version,
      clock: deadline === null ? null : { deadline, ms: this.clock.periodMs },
    };
    this.emit();
  }

  /** The next bot that may act now (discards and trade replies happen in parallel). */
  private botToAct(): number | null {
    const s = this.state;
    const isBot = (p: number) => this.seats[p]?.kind === 'bot';
    const actors = actorsFor(s);
    const others = actors.filter((p) => p !== s.turn.active || s.phase.kind === 'discard');
    if (others.length > 0) return others.find(isBot) ?? null;
    return actors.find(isBot) ?? null;
  }

  private scheduleBots() {
    if (this.timer) return;
    const first = this.botToAct();
    if (first === null) return;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        const who = this.botToAct();
        if (who === null) return;
        const action = BOT_LEVELS[this.levelOf(who)](
          viewFor(this.state, who),
          legalActions(this.state, who),
          this.botRng,
        );
        this.dispatch(action);
      },
      botPauseMs(this.state, first, this.botDelayMs, Math.random),
    );
  }
}
