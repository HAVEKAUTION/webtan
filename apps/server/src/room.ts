/**
 * One game room: lobby (seats, options), then a server-authoritative game. The room owns the GameLog; clients
 * only ever receive viewFor(their seat). Bots run here with a readable delay.
 */
import { gameConfigFor, optionsProblem } from './roomOptions';
import { PauseVote } from './pause';
import type { Opponent } from '@webtan/protocol/progress';
import { randomBytes } from 'node:crypto';
import {
  Rng,
  actorsFor,
  applyAction,
  createGame,
  eventFor,
  decodeMap,
  encodeMap,
  generateMap,
  mapSizeFor,
  BOT_LEVELS,
  type BotLevel,
  isBotLevel,
  legalActions,
  newLog,
  replay,
  type GameLog as EngineLog,
  seedRng,
  totalPoints,
  viewFor,
  type Action,
  type GameEvent,
  type GameLog,
  type GameState,
  type PlayerId,
} from '@webtan/engine';
import {
  DEFAULT_ROOM_OPTIONS,
  PLAYER_COLOR_COUNT,
  PLAYER_COLOR_NAMES,
  type LobbySeat,
  type LobbyState,
  type RankedSeatResult,
  type RoomOptions,
  type ServerMessage,
  TurnClock,
  QUICK_CHAT,
  EMOTES,
  type OpenTable,
  botPauseMs,
  runTimeouts,
  fairSeed,
  featuredRanked,
  cupRules,
  type Cup,
  ruleBadges,
  sha256,
  type FairnessProof,
} from '@webtan/protocol';
import { placements } from './ranked/rating';
import {
  type Client,
  type RankedHooks,
  rankedMap,
  rankedProblem,
  RESERVE_WAIT_MS,
  MAX_CLIENTS_PER_ROOM,
  IDLE_STAND_IN,
  STAND_IN_AFTER_MS,
  type SavedRoom,
  QUICK_FULL_MS,
  QUICK_JOIN_TURNS,
  QUICK_PLAYERS,
  QUICK_WAIT_MS,
} from './roomTypes';
export {
  type Client,
  type RankedHooks,
  rankedMap,
  rankedProblem,
  RESERVE_WAIT_MS,
  MAX_CLIENTS_PER_ROOM,
  IDLE_STAND_IN,
  STAND_IN_AFTER_MS,
  type SavedRoom,
} from './roomTypes';

export class Room {
  clients = new Map<string, Client>();
  hostId: string | null = null;
  options: RoomOptions = { ...DEFAULT_ROOM_OPTIONS };
  seats: LobbySeat[] = [];
  /** Colour id per seat (owner: pick your own colour). Defaults to the seat number. */
  colors: number[] = [0, 1, 2, 3, 4, 5];
  gameId = 0;
  game: { state: GameState; log: GameLog; events: GameEvent[] } | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  /** Seat -> when its human player disconnected (only while a game runs). */
  private awaySince = new Map<number, number>();
  private botRng = new Rng(seedRng(randomBytes(16).toString('hex')));
  /** Provable fairness (D96): the next game's secret, its public commitment, and the players' random strings. */
  private secret = randomBytes(16).toString('hex');
  private commit = sha256(this.secret);
  private entropy = new Map<string, string>();
  private lastProof: FairnessProof | null = null;
  /** The last game's board as a code (D214): "Same board again" in the lobby. */
  private lastBoard: string | null = null;
  /** Turn timer: when it runs out, the waited-on people get the timeout step (protocol/clock.ts). */
  private clock = new TurnClock(() => {
    if (!this.game) return;
    const timedOut = new Set<number>();
    runTimeouts(
      () => this.game!.state,
      (a) => {
        // only missed turns count (not ignored trade offers or discards)
        const st = this.game!.state;
        if (a.player === st.turn.active && st.phase.kind !== 'specialBuild') timedOut.add(a.player);
        void this.apply(a);
      },
      (p) => this.seats[p]?.kind === 'human',
      this.botRng,
    );
    for (const p of timedOut) this.noteTimeout(p);
  });
  /** Timeouts in a row per seat; at IDLE_STAND_IN a bot plays for that person until they make a move. */
  private timeouts = new Map<number, number>();
  /** Seats a bot is playing for because the person stopped responding (while still connected). */
  private idle = new Set<number>();

  private noteTimeout(p: number) {
    const n = (this.timeouts.get(p) ?? 0) + 1;
    this.timeouts.set(p, n);
    if (n < IDLE_STAND_IN || this.idle.has(p)) return;
    this.idle.add(p);
    this.broadcast();
    this.scheduleBots();
  }

  /** "I'm here" from a person a bot was playing for. */
  back(clientId: string) {
    const seat = this.seatOf(clientId);
    if (seat !== null) this.noteActive(seat);
  }

  /** The person made a move themselves: they are back. */
  private noteActive(p: number) {
    this.timeouts.delete(p);
    if (this.idle.delete(p)) this.broadcast();
  }

  /** Ranked game in progress (D148): the account at each seat, and whether its result is counted yet. */
  /** A ranked game, or a cup match (`cup` set, D219): who must play it out, and whether it was counted. */
  private ranked: { accounts: string[]; done: boolean; cup?: string } | null = null;
  private rankedResult: RankedSeatResult[] | null = null;

  constructor(
    private onLog: (log: GameLog & { names: string[] }, gameId: number) => void,
    /** The table's join code (rooms.ts); "LAN" for the local-network table. */
    readonly code = 'LAN',
    private rankedHooks: RankedHooks | null = null,
  ) {
    this.resetSeats();
  }

  /** Stops every timer (the table is being thrown away). */
  dispose() {
    if (this.quickTimer) clearTimeout(this.quickTimer);
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = null;
    this.clock.stop();
    if (this.reserveTimer) clearTimeout(this.reserveTimer);
    if (this.pauseTimer) clearTimeout(this.pauseTimer);
    this.disposed = true;
  }
  private disposed = false;

  /**
   * Everything needed to bring this table back after a server restart or deploy (RELEASE_PLAN 1.3, D159): the
   * game is stored as its action log and rebuilt by replaying it (the engine is deterministic), so nothing can
   * drift. Connections are not stored: everyone comes back as "away" and reconnects to their own seat.
   */
  toSaved(): SavedRoom {
    return {
      v: 1,
      code: this.code,
      hostId: this.hostId,
      options: this.options,
      seats: this.seats,
      colors: this.colors,
      gameId: this.gameId,
      log: this.game?.log ?? null,
      secret: this.secret,
      lastProof: this.lastProof,
      ranked: this.ranked,
      rankedResult: this.rankedResult,
      removed: [...this.removed],
      ...(this.reserved ? { reserved: this.reserved } : {}),
      clients: [...this.clients.values()].map((c) => ({
        id: c.id,
        name: c.name,
        ...(c.profile ? { profile: c.profile } : {}),
        ...(c.accountId ? { accountId: c.accountId } : {}),
        ...(c.platform ? { platform: c.platform } : {}),
        ...(c.phone ? { phone: true } : {}),
      })),
    };
  }

  /**
   * toSaved as JSON text, cheaply (D186): the load test showed saving 300 tables every 5 s stalled the server for up
   * to ~2 s, mostly re-serialising whole game logs. A log only ever grows, so each move is serialised once and kept.
   */
  toSavedJson(): string {
    const { log: _log, ...rest } = this.toSaved();
    return `${JSON.stringify(rest).slice(0, -1)},"log":${this.logJson()}}`;
  }

  private logCache: { log: GameLog; n: number; head: string; actions: string } | null = null;

  private logJson(): string {
    const log = this.game?.log;
    if (!log) return 'null';
    let c = this.logCache;
    if (!c || c.log !== log || c.n > log.actions.length) {
      const { actions: _a, ...head } = log;
      c = this.logCache = { log, n: 0, head: JSON.stringify(head).slice(0, -1), actions: '' };
    }
    for (; c.n < log.actions.length; c.n++) c.actions += (c.n ? ',' : '') + JSON.stringify(log.actions[c.n]);
    return `${c.head},"actions":[${c.actions}]}`;
  }

  /** The table as it was saved; null if its game no longer replays (e.g. after a rules change). */
  static restore(
    saved: SavedRoom,
    onLog: (log: EngineLog & { names: string[] }, gameId: number) => void,
    rankedHooks: RankedHooks | null,
  ): Room | null {
    if (saved?.v !== 1) return null;
    const room = new Room(onLog, saved.code, rankedHooks);
    room.options = { ...DEFAULT_ROOM_OPTIONS, ...saved.options };
    room.seats = saved.seats.map((x) => ({ ...x, connected: x.kind === 'bot' }));
    room.colors = saved.colors;
    room.gameId = saved.gameId;
    room.secret = saved.secret;
    room.commit = sha256(saved.secret);
    room.lastProof = saved.lastProof;
    room.ranked = saved.ranked;
    room.rankedResult = saved.rankedResult;
    room.removed = new Set(saved.removed);
    if (saved.reserved) {
      room.reserved = saved.reserved;
      if (!saved.log) room.calledOff = true; // it was still waiting for players: the queue starts again
    }
    room.hostId = saved.hostId;
    for (const c of saved.clients)
      room.clients.set(c.id, { ...c, connected: false, send: () => {}, eventCursor: 0 });
    if (saved.log) {
      const r = replay(saved.log);
      if (r.error) return null;
      room.game = { state: r.state, log: saved.log, events: r.events };
      // everyone is away until they reconnect: the usual grace time before a bot stands in for them
      const now = Date.now();
      room.seats.forEach((x, p) => x.kind === 'human' && room.awaySince.set(p, now));
      room.clock.newGame(); // the current turn starts a fresh clock (a restart shouldn't eat anyone's time)
      setTimeout(() => !room.disposed && room.scheduleBots(), STAND_IN_AFTER_MS + 50);
      room.syncClock();
    }
    return room;
  }

  private resetSeats() {
    const old = this.seats;
    this.seats = Array.from({ length: this.options.playerCount }, (_, i) => {
      const prev = old[i];
      return prev ? { ...prev } : this.botSeat(i);
    });
    for (const [i, s] of this.seats.entries()) if (s.kind === 'bot') s.name = this.botName(i);
  }

  private botName(seat: number) {
    return `${PLAYER_COLOR_NAMES[this.colors[seat] ?? seat] ?? 'Bot'} bot`;
  }
  private botSeat(seat: number): LobbySeat {
    return {
      kind: 'bot',
      clientId: null,
      name: this.botName(seat),
      connected: true,
      color: this.colors[seat] ?? seat,
    };
  }

  setColor(clientId: string, color: number): string | null {
    if (this.game) return 'Colours are chosen in the lobby.';
    const seat = this.seatOf(clientId);
    if (seat === null) return 'Take a seat first.';
    if (!Number.isInteger(color) || color < 0 || color >= PLAYER_COLOR_COUNT) return 'No such colour.';
    const other = this.colors.findIndex((c, i) => c === color && i !== seat);
    if (other >= 0) this.colors[other] = this.colors[seat]!;
    this.colors[seat] = color;
    for (const [i, s] of this.seats.entries()) {
      s.color = this.colors[i]!;
      if (s.kind === 'bot') s.name = this.botName(i);
    }
    this.broadcast();
    return null;
  }

  seatOf(clientId: string): number | null {
    const i = this.seats.findIndex((s) => s.kind === 'human' && s.clientId === clientId);
    return i < 0 ? null : i;
  }

  // ---------- connection lifecycle

  /** People the host removed: they can't come back to this table. */
  private removed = new Set<string>();

  isRemoved(id: string): boolean {
    return this.removed.has(id);
  }

  /** Host only. A seated player's seat becomes a bot (a running game carries on); a watcher just goes. */
  remove(clientId: string, target: string): string | null {
    if (clientId !== this.hostId) return 'Only the host can remove people.';
    if (target === clientId) return "You can't remove yourself.";
    const c = this.clients.get(target);
    if (!c) return 'That person has already left.';
    if (this.ranked && !this.ranked.done && this.seatOf(target) !== null)
      return "Players can't be removed from a ranked game (the timer and bots cover anyone who stops playing).";
    this.removed.add(target);
    const seat = this.seatOf(target);
    if (seat !== null) {
      this.seats[seat] = this.botSeat(seat);
      this.awaySince.delete(seat);
    }
    this.clients.delete(target);
    if (c.connected) {
      c.send({ t: 'noRoom', message: 'The host removed you from this table.' });
      c.close?.();
    }
    this.broadcast();
    this.scheduleBots();
    return null;
  }

  /** Is there room for this client (a returning client always fits)? */
  canJoin(id: string, accountId?: string): boolean {
    if (this.removed.has(id)) return false;
    if (this.clients.has(id)) return true;
    if (this.reserved && (this.calledOff || !accountId || !this.reserved.includes(accountId))) return false;
    return [...this.clients.values()].filter((x) => x.connected).length < MAX_CLIENTS_PER_ROOM;
  }

  join(c: Client) {
    const existing = this.clients.get(c.id);
    if (existing) {
      existing.send = c.send;
      existing.name = c.name || existing.name;
      existing.connected = true;
      existing.eventCursor = 0; // resend the full event history on reconnect
    } else {
      this.clients.set(c.id, c);
    }
    if (!this.hostId || !this.clients.get(this.hostId)?.connected) this.hostId = c.id;
    const seat = this.seatOf(c.id);
    if (seat !== null) {
      this.seats[seat]!.connected = true;
      this.seats[seat]!.name = this.clients.get(c.id)!.name;
      this.awaySince.delete(seat);
    }
    this.broadcast();
    this.seatReserved(this.clients.get(c.id)!);
  }

  /**
   * `send` identifies the connection that closed: if the client has already reconnected on a new connection
   * (the old one's close can arrive late on flaky networks), the stale close is ignored.
   */
  leave(clientId: string, send?: Client['send']) {
    const c = this.clients.get(clientId);
    if (!c) return;
    if (send && c.send !== send) return;
    c.connected = false;
    const seat = this.seatOf(clientId);
    // Watchers who leave are forgotten (seated players are kept so they can come back to their seat).
    if (seat === null && this.hostId !== clientId) this.clients.delete(clientId);
    if (seat !== null) this.seats[seat]!.connected = false;
    if (!this.game && seat !== null) this.standUp(clientId);
    if (this.game && seat !== null) {
      this.awaySince.set(seat, Date.now());
      setTimeout(() => !this.disposed && this.scheduleBots(), STAND_IN_AFTER_MS + 50);
    }
    if (this.hostId === clientId) {
      const next = [...this.clients.values()].find((x) => x.connected);
      this.hostId = next ? next.id : null;
    }
    this.broadcast();
  }

  // ---------- lobby

  private standUp(clientId: string) {
    const seat = this.seatOf(clientId);
    if (seat === null) return;
    // a Quick table keeps the seat open for the next person (D273); others get a bot
    this.seats[seat] = this.quick ? this.openSeat(seat) : this.botSeat(seat);
    this.quickSchedule();
  }

  private openSeat(seat: number): LobbySeat {
    return { kind: 'human', clientId: null, name: 'Open seat', connected: false, color: this.colors[seat]! };
  }

  // ---------- Quick play (D273)

  /**
   * A Quick table: public, casual, standard rules, 4 open seats. The server starts it: QUICK_WAIT_MS after the
   * first person sits, empty seats become bots (QUICK_FULL_MS once all four are people). Later arrivals may take a
   * bot's seat early in the game (`quickSeat`).
   */
  private quick: { startsAt: number | null } | null = null;
  private quickTimer: ReturnType<typeof setTimeout> | null = null;

  makeQuick() {
    this.options = { ...DEFAULT_ROOM_OPTIONS, listed: true, playerCount: QUICK_PLAYERS };
    this.resetSeats();
    this.seats = this.seats.map((_, i) => this.openSeat(i));
    this.quick = { startsAt: null };
    this.broadcast();
  }

  /**
   * How welcome a Quick play arrival is here: higher is better, null if not at all. A waiting table with people
   * beats a game in progress (taking a bot's seat), which beats an empty waiting table.
   */
  quickScore(): number | null {
    if (!this.quick || this.reserved || this.code === 'LAN') return null;
    if ([...this.clients.values()].filter((x) => x.connected).length >= MAX_CLIENTS_PER_ROOM) return null;
    if (!this.game) {
      const open = this.seats.filter((s) => s.kind === 'human' && !s.clientId).length;
      const people = this.seats.length - open - this.seats.filter((s) => s.kind === 'bot').length;
      return open ? 10 + people : null;
    }
    const st = this.game.state;
    if (st.winner !== null || st.turn.number > QUICK_JOIN_TURNS || this.pauser.paused) return null;
    return this.seats.some((s) => s.kind === 'bot') ? 5 : null;
  }

  /** The seat a Quick play arrival takes: an open seat while waiting, a bot's in a game. */
  quickSeat(clientId: string): string | null {
    if (this.seatOf(clientId) !== null) return null;
    const seat = this.game
      ? this.seats.findIndex((s) => s.kind === 'bot')
      : this.seats.findIndex((s) => s.kind === 'human' && !s.clientId);
    return seat < 0 ? 'That table just filled up.' : this.sit(clientId, seat);
  }

  /** When the waiting Quick table starts, from who is sitting now. */
  private quickSchedule() {
    if (!this.quick || this.game) return;
    const people = this.seats.filter((s) => s.kind === 'human' && s.clientId).length;
    const open = this.seats.filter((s) => s.kind === 'human' && !s.clientId).length;
    const now = Date.now();
    let at = this.quick.startsAt;
    if (!people) at = null;
    else if (!open) at = Math.min(at ?? Infinity, now + QUICK_FULL_MS);
    else at ??= now + QUICK_WAIT_MS;
    if (at === this.quick.startsAt && (at === null || this.quickTimer)) return;
    this.quick.startsAt = at;
    if (this.quickTimer) clearTimeout(this.quickTimer);
    this.quickTimer = at === null ? null : setTimeout(() => this.quickGo(), Math.max(0, at - now));
  }

  private quickGo() {
    this.quickTimer = null;
    if (!this.quick || this.game || this.disposed) return;
    this.quick.startsAt = null;
    const seated = this.seats.filter((s) => s.kind === 'human' && s.clientId);
    if (!seated.length) return this.broadcast();
    this.seats = this.seats.map((s, i) => (s.kind === 'human' && !s.clientId ? this.botSeat(i) : s));
    // the game starts in the host's name; the host is whoever has been here longest and is still connected
    if (!this.seats.some((s) => s.clientId === this.hostId)) this.hostId = seated[0]!.clientId;
    const why = this.start(this.hostId!);
    if (why) console.error(`Quick table ${this.code} could not start: ${why}`);
  }

  /**
   * A matchmade ranked table (D161): only these accounts may come in, each has their seat waiting, and the game
   * starts by itself once all of them are here. If anyone hasn't arrived within RESERVE_WAIT_MS it is called off
   * (no penalty: the game never started) and everyone goes back to the queue.
   */
  reserve(accounts: string[], cup?: Cup) {
    const playerCount = accounts.length === 3 ? 3 : 4;
    this.options = cup
      ? // a weekly cup match (D219): the cup's map and rules, not rated
        {
          ...DEFAULT_ROOM_OPTIONS,
          ...cupRules(cup, playerCount),
          playerCount,
          mapKind: cup.mapKind,
          cardTracker: false,
          cup: cup.id,
        }
      : {
          ...DEFAULT_ROOM_OPTIONS,
          ranked: true,
          playerCount,
          cardTracker: false,
          mapKind: featuredRanked(Date.now()).mapKind,
        };
    this.resetSeats();
    this.seats = this.seats.map((s, i) => ({
      kind: 'human',
      clientId: null,
      name: 'Waiting for a player',
      connected: false,
      color: s.color ?? this.colors[i]!,
    }));
    this.reserved = [...accounts];
    this.reserveTimer = setTimeout(() => {
      this.reserveTimer = null;
      if (this.game || this.disposed) return;
      this.calledOff = true;
      for (const c of this.clients.values())
        if (c.connected) {
          c.send({
            t: 'noRoom',
            message: 'Not everyone arrived, so the game was called off. Join the queue again.',
          });
          c.close?.();
        }
    }, RESERVE_WAIT_MS);
    this.reserveTimer.unref?.();
  }

  /** Matchmade: the accounts this table is for (null for a normal table). */
  private reserved: string[] | null = null;
  private reserveTimer: ReturnType<typeof setTimeout> | null = null;
  private calledOff = false;

  /** Matchmade table: seat an arriving player in their own seat, and start when everyone is here. */
  private seatReserved(c: Client) {
    if (!this.reserved || this.game || this.calledOff || !c.accountId) return;
    const seat = this.reserved.indexOf(c.accountId);
    if (seat < 0 || this.seats[seat]!.clientId === c.id) return;
    this.sit(c.id, seat);
    const all = this.seats.every((s) => s.clientId && this.clients.get(s.clientId)?.connected);
    if (all) {
      this.hostId = this.seats[0]!.clientId;
      const why = this.start(this.hostId!);
      if (why) {
        for (const x of this.clients.values()) x.send({ t: 'error', message: why });
      }
    }
  }

  sit(clientId: string, seat: number): string | null {
    if (seat < 0 || seat >= this.seats.length) return 'No such seat.';
    const s = this.seats[seat]!;
    if (s.kind === 'human' && s.clientId && s.clientId !== clientId)
      return 'Someone is already sitting there.';
    if (this.game) {
      // Mid-game you may only take over a seat that is a bot or whose human left.
      if (this.seatOf(clientId) !== null) return 'You already have a seat.';
      if (s.kind === 'human' && s.connected) return 'That seat is taken.';
      if (
        this.ranked &&
        !this.ranked.done &&
        this.ranked.accounts[seat] !== this.clients.get(clientId)?.accountId
      )
        return 'Only the player whose seat this is can take it back in a ranked game.';
    } else {
      this.standUp(clientId);
    }
    const c = this.clients.get(clientId)!;
    this.seats[seat] = {
      kind: 'human',
      clientId,
      name: c.name,
      connected: true,
      color: this.colors[seat]!,
      ...(c.platform ? { platform: c.platform } : {}),
      ...(c.phone ? { phone: true } : {}),
    };
    this.quickSchedule();
    this.broadcast();
    this.scheduleBots();
    return null;
  }

  stand(clientId: string): string | null {
    if (this.reserved && !this.game) return 'Your seat at a matchmade table waits for you.';
    if (this.game) return "You can't leave your seat during a game (the host can turn it into a bot).";
    this.standUp(clientId);
    this.broadcast();
    return null;
  }

  setSeat(clientId: string, seat: number, kind: 'human' | 'bot'): string | null {
    if (this.reserved) return 'A matchmade table has its seats set.';
    if (clientId !== this.hostId) return 'Only the host can change seats.';
    if (this.quick && !this.game)
      return 'Quick play seats are for anyone who comes; bots take the empty ones at the start.';
    const s = this.seats[seat];
    if (!s) return 'No such seat.';
    if (kind === 'bot') {
      this.seats[seat] = this.botSeat(seat);
      this.scheduleBots();
    } else if (s.kind === 'bot') {
      // An empty human seat waiting for someone to sit.
      this.seats[seat] = {
        kind: 'human',
        clientId: null,
        name: 'Open seat',
        connected: false,
        color: this.colors[seat]!,
      };
    }
    this.broadcast();
    return null;
  }

  /** One bot's own difficulty (D195): host only, before the game starts. */
  setBotLevel(clientId: string, seat: number, level: BotLevel): string | null {
    if (this.reserved) return 'A matchmade table has its seats set.';
    if (clientId !== this.hostId) return 'Only the host can change seats.';
    if (this.game) return 'The game has started.';
    const s = this.seats[seat];
    if (!s || s.kind !== 'bot') return 'That seat is not a bot.';
    if (!isBotLevel(level)) return 'Bad bot difficulty.';
    s.level = level;
    this.broadcast();
    return null;
  }

  /** A bot seat's difficulty; stand-ins for people who left use the table's. */
  private levelOf(p: number): BotLevel {
    const s = this.seats[p];
    return s?.kind === 'bot' && s.level ? s.level : this.options.botLevel;
  }

  setOptions(clientId: string, o: Partial<RoomOptions>): string | null {
    if (this.reserved) return 'A matchmade table uses the standard ranked rules.';
    if (clientId !== this.hostId) return 'Only the host can change options.';
    if (this.game) return 'The game has already started.';
    if (this.quick) return 'Quick play tables use the standard game.';
    const next = { ...this.options, ...o };
    const problem = optionsProblem(next);
    if (problem) return problem;
    if (next.ranked && (!this.rankedHooks || this.code === 'LAN'))
      return 'Ranked games are only on the online server.';
    // ranked tables keep the card tracker off: remembering cards is part of the skill (D145)
    if (next.ranked) next.cardTracker = false;
    // only the cup queue makes cup tables (D219)
    next.cup = this.options.cup ?? '';
    // ranked plays this fortnight's featured map on the standard tiles (D218)
    if (next.ranked) Object.assign(next, rankedMap(Date.now()));
    // ranked tables come from the queue, and the LAN table is local: neither goes on the open list (D171)
    if (next.ranked || this.code === 'LAN') next.listed = false;
    next.botDelayMs = Math.min(5000, Math.max(0, next.botDelayMs));
    // the table's bot skill is "all bots": changing it resets each bot's own (D195)
    const allBots = next.botLevel !== this.options.botLevel;
    this.options = next;
    this.resetSeats();
    if (allBots) for (const s of this.seats) delete s.level;
    this.broadcast();
    return null;
  }

  start(clientId: string): string | null {
    if (clientId !== this.hostId) return 'Only the host can start the game.';
    if (this.game) return 'Already started.';
    const empty = this.seats.findIndex((s) => s.kind === 'human' && !s.clientId);
    if (empty >= 0) return `Seat ${empty + 1} is open: someone must sit there, or make it a bot.`;
    let rankedAccounts: string[] | null = null;
    if (this.options.ranked) {
      const why = rankedProblem(this.options);
      if (why) return why;
      if (this.seats.some((s) => s.kind !== 'human'))
        return 'Ranked games have no bots: every seat a person.';
      const accts = this.seats.map((s) => this.clients.get(s.clientId!)?.accountId);
      const missing = accts.findIndex((a) => !a);
      if (missing >= 0) return `${this.seats[missing]!.name} must be signed in to play ranked.`;
      if (new Set(accts).size !== accts.length) return 'One account is sitting in two seats.';
      rankedAccounts = accts as string[];
      const banned = this.rankedHooks!.check(
        rankedAccounts,
        this.seats.map((s) => s.name),
      );
      if (banned) return banned;
      // a table made before the fortnight turned over still plays the map of the day it starts (D218)
      this.options = { ...this.options, ...rankedMap(Date.now()) };
    } else if (this.options.cup) {
      // a cup match (D219): exactly the matched accounts, in their own seats
      const accts = this.seats.map((s) => (s.clientId ? this.clients.get(s.clientId)?.accountId : undefined));
      if (!this.reserved || accts.some((a, i) => a !== this.reserved![i]))
        return 'A cup match is for the players the cup matched.';
      rankedAccounts = accts as string[];
    }
    this.clock.newGame();
    this.pauser.reset();
    // D33/D96: the seed mixes the server's committed secret (OS random) with every seated player's own random
    // string, so neither the server nor any player could have chosen it.
    const entropies = this.seats
      .map((s) => (s.kind === 'human' && s.clientId ? this.entropy.get(s.clientId) : undefined))
      .filter((x): x is string => !!x);
    const seed = fairSeed(this.secret, entropies);
    const proof: FairnessProof = {
      gameId: this.gameId + 1,
      commit: this.commit,
      secret: this.secret,
      entropies,
    };
    this.secret = randomBytes(16).toString('hex');
    this.commit = sha256(this.secret);
    this.entropy.clear();
    const config = gameConfigFor(this.options);
    const coded = this.options.mapCode ? decodeMap(this.options.mapCode) : null;
    const map =
      coded ??
      generateMap(this.options.mapKind, seed, {
        biome: this.options.biome,
        size: mapSizeFor(this.options.playerCount, this.options.islandSize),
      });
    this.gameId++;
    this.awaySince.clear();
    this.timeouts.clear();
    this.idle.clear();
    this.game = { state: createGame(config, map, seed), log: newLog(config, map, seed), events: [] };
    this.ranked = rankedAccounts
      ? { accounts: rankedAccounts, done: false, ...(this.options.cup ? { cup: this.options.cup } : {}) }
      : null;
    this.rankedResult = null;
    this.lastProof = proof;
    this.rankedHooks?.reliability?.('started', this.seatedAccounts());
    for (const c of this.clients.values()) c.eventCursor = 0;
    this.broadcast();
    this.scheduleBots();
    return null;
  }

  backToLobby(clientId: string): string | null {
    if (clientId !== this.hostId) return 'Only the host can end the game.';
    if (this.ranked && !this.ranked.done) return 'A ranked game plays to the end.';
    this.quick = null; // after its first game a Quick table is an ordinary table: the host starts the next one
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = null;
    if (this.game) this.lastBoard = encodeMap(this.game.log.map);
    if (this.game && this.game.state.winner === null)
      this.rankedHooks?.reliability?.('cancelled', this.seatedAccounts());
    this.game = null;
    this.pauser.reset();
    if (this.pauseTimer) clearTimeout(this.pauseTimer);
    this.pauseTimer = null;
    this.awaySince.clear();
    this.timeouts.clear();
    this.idle.clear();
    // People who left during the game free their seats.
    for (const [i, s] of this.seats.entries()) {
      if (s.kind === 'human' && s.clientId && !this.clients.get(s.clientId)?.connected) {
        this.seats[i] = this.botSeat(i);
      }
    }
    this.broadcast();
    return null;
  }

  // ---------- game

  act(clientId: string, action: Action): string | null {
    const g = this.game;
    if (!g) return 'The game has not started.';
    if (this.pauser.paused) return 'The game is paused.';
    const seat = this.seatOf(clientId);
    if (seat === null) return 'You are not sitting at this game.';
    if (!action || action.player !== seat) return 'You can only act for your own seat.';
    const err = this.apply(action);
    if (err === null) this.noteActive(seat);
    return err;
  }

  private apply(action: Action): string | null {
    const g = this.game!;
    const r = applyAction(g.state, action);
    if (!r.ok) return r.error.message;
    g.state = r.state;
    g.log.actions.push(action);
    g.events.push(...r.events);
    this.onLog({ ...g.log, names: this.seats.map((s) => s.name) }, this.gameId);
    if (g.state.winner !== null) {
      this.finishRanked();
      this.countProgress();
    }
    this.broadcast();
    this.scheduleBots();
    return null;
  }

  /** Seats a bot is playing for right now: dropped past the grace time, AFK, or gone. */
  private standIns(): Set<number> {
    const now = Date.now();
    const out = new Set<number>();
    this.seats.forEach((s, p) => {
      const away = this.awaySince.get(p);
      const c = s.clientId ? this.clients.get(s.clientId) : undefined;
      if (this.idle.has(p) || (away !== undefined && now - away >= STAND_IN_AFTER_MS) || !c?.connected)
        out.add(p);
    });
    return out;
  }

  /**
   * Counts a ranked game (D148): when someone wins, or when the table is thrown away unfinished (everyone left).
   * Places come from the points on the board; anyone a bot is playing for at that moment abandoned.
   */
  finishRanked() {
    const g = this.game;
    if (!g || !this.ranked || this.ranked.done || !this.rankedHooks) return;
    this.ranked.done = true;
    const abandoned = this.standIns();
    const points = this.seats.map((_, p) => totalPoints(g.state, p));
    const place = placements(points, g.state.winner, abandoned);
    const seats = this.ranked.accounts.map((accountId, p) => ({
      accountId,
      place: place[p]!,
      won: g.state.winner === p,
      abandoned: abandoned.has(p),
    }));
    if (this.ranked.cup) {
      // a cup match: placings go on each player's run; ratings are untouched (D219)
      const runs = this.rankedHooks.cup?.(this.ranked.cup, seats) ?? [];
      this.rankedResult = seats.map((s, p) => ({
        seat: p,
        name: this.seats[p]!.name,
        place: s.place,
        before: 0,
        after: 0,
        abandoned: s.abandoned,
        ...(runs[p] ? { cup: { outcome: runs[p].outcome, ...runs[p].run } } : {}),
      }));
      if (!this.disposed) this.broadcast();
      return;
    }
    const r = this.rankedHooks.record(this.code, seats);
    this.rankedHooks.trades?.(this.ranked.accounts, g.events);
    this.rankedResult = seats.map((s, p) => ({
      seat: p,
      name: this.seats[p]!.name,
      place: s.place,
      before: r[p]!.before,
      after: r[p]!.after,
      abandoned: s.abandoned,
    }));
    if (!this.disposed) this.broadcast();
  }

  /** This table as the open-tables list shows it, or null when it isn't listed or can't be joined (D171). */
  openListing(): OpenTable | null {
    if (!this.options.listed || this.options.ranked || this.game || this.reserved || this.code === 'LAN')
      return null;
    const humans = this.seats.filter((s) => s.kind === 'human');
    const open = humans.filter((s) => !s.clientId).length;
    if (!open) return null;
    const host =
      this.seats.find((s) => s.clientId === this.hostId)?.name ?? this.clients.get(this.hostId ?? '')?.name;
    if (!host || !this.clients.get(this.hostId ?? '')?.connected) return null;
    const hostAccount = this.clients.get(this.hostId ?? '')?.accountId;
    return {
      code: this.code,
      host,
      people: humans.length - open,
      open,
      playerCount: this.options.playerCount,
      victoryPoints: this.options.victoryPoints,
      biome: this.options.biome,
      badges: ruleBadges(this.options),
      ...(hostAccount && this.rankedHooks?.reliabilityOf
        ? { hostReliability: this.rankedHooks.reliabilityOf(hostAccount) }
        : {}),
    };
  }

  // ---------- quick chat (D169)

  private lastChat = new Map<string, number>();

  /** A seated player sends a set phrase to everyone at the table; at most one every 2 seconds. */
  chat(clientId: string, phrase: number): string | null {
    if (!Number.isInteger(phrase) || phrase < 0 || phrase >= QUICK_CHAT.length) return 'Unknown phrase.';
    return this.say(clientId, (seat) => ({ t: 'chat', seat, phrase }));
  }

  /** An emote (D192): same rules and the same 2-second limit as chat, shared, so the two can't be alternated. */
  emote(clientId: string, emote: number): string | null {
    if (!Number.isInteger(emote) || emote < 0 || emote >= EMOTES.length) return 'Unknown emote.';
    return this.say(clientId, (seat) => ({ t: 'emote', seat, emote }));
  }

  private say(clientId: string, msg: (seat: number) => ServerMessage): string | null {
    const seat = this.seatOf(clientId);
    if (seat === null) return 'Only players can chat.';
    const now = Date.now();
    if (now - (this.lastChat.get(clientId) ?? 0) < 2000) return null; // quietly dropped: no spam
    this.lastChat.set(clientId, now);
    const m = msg(seat);
    for (const c of this.clients.values()) if (c.connected) c.send(m);
    return null;
  }

  // ---------- vote to pause (D165)

  private pauser = new PauseVote();
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;

  /** People who vote: seated humans who are here and playing (not stood in for). */
  private people(): number[] {
    const out = this.standIns();
    return this.seats.flatMap((s, i) => (s.kind === 'human' && !out.has(i) ? [i] : []));
  }

  pause(clientId: string, what: 'ask' | 'yes' | 'no' | 'resume'): string | null {
    const g = this.game;
    if (!g || g.state.winner !== null) return 'There is no game to pause.';
    const seat = this.seatOf(clientId);
    if (seat === null) return 'Only players can pause.';
    const people = this.people();
    const now = Date.now();
    const why =
      what === 'ask'
        ? this.pauser.ask(seat, people, now)
        : what === 'resume'
          ? this.pauser.resume(seat, people)
          : this.pauser.vote(seat, what === 'yes', people, now);
    if (why) return why;
    this.afterPause();
    return null;
  }

  /** After any pause change: clock, bots and the timer that ends the vote or pause by itself. */
  private afterPause() {
    if (this.pauseTimer) clearTimeout(this.pauseTimer);
    this.pauseTimer = null;
    const info = this.pauser.info;
    if (info && !this.disposed) {
      this.pauseTimer = setTimeout(
        () => {
          this.pauseTimer = null;
          if (this.pauser.tick(Date.now())) this.afterPause();
        },
        Math.max(0, info.until - Date.now()) + 5,
      );
      this.pauseTimer.unref?.();
    }
    this.syncClock();
    this.scheduleBots();
    this.broadcast();
  }

  /** Signed-in people sitting at the table now. */
  private seatedAccounts(): string[] {
    return this.seats.flatMap((s) => {
      const id = s.kind === 'human' && s.clientId ? this.clients.get(s.clientId)?.accountId : undefined;
      return id ? [id] : [];
    });
  }

  /** Counts the finished game toward each signed-in player's server-side XP and achievements (D162). */
  private countProgress() {
    this.rankedHooks?.reliability?.('finished', this.seatedAccounts());
    const g = this.game;
    if (!g || !this.rankedHooks?.progress) return;
    const seats = this.seats.flatMap((s, seat) => {
      const accountId = s.clientId ? this.clients.get(s.clientId)?.accountId : undefined;
      if (s.kind !== 'human' || !accountId) return [];
      const opponents = this.seats.flatMap((o, i): Opponent[] =>
        i === seat ? [] : [o.kind === 'bot' ? this.levelOf(i) : 'online'],
      );
      return [{ accountId, seat, opponents }];
    });
    if (seats.length) this.rankedHooks.progress(g.log, seats);
  }

  /** Runs the turn clock only while a person (not a bot or a stand-in) is being waited on. */
  private syncClock() {
    const g = this.game;
    if (!g || this.pauser.paused) return this.clock.stop();
    const now = Date.now();
    const person = (p: number) =>
      this.seats[p]?.kind === 'human' &&
      !this.idle.has(p) &&
      !(now - (this.awaySince.get(p) ?? now) >= STAND_IN_AFTER_MS);
    this.clock.update(g.state, this.options.turnSeconds, person, now);
  }

  /** The next bot that should act now, if any (discards and trade replies can happen in parallel). */
  private botToAct(): PlayerId | null {
    const s = this.game?.state;
    if (!s) return null;
    const now = Date.now();
    const isBot = (p: number) => {
      if (this.seats[p]?.kind === 'bot' || this.idle.has(p)) return true;
      const away = this.awaySince.get(p);
      return away !== undefined && now - away >= STAND_IN_AFTER_MS; // stand-in for a dropped player
    };
    const actors = actorsFor(s);
    const others = actors.filter(
      (p) => p !== s.turn.active || s.phase.kind === 'discard' || s.phase.kind === 'bidding',
    );
    if (others.length > 0) return others.find(isBot) ?? null;
    return actors.find(isBot) ?? null;
  }

  private scheduleBots() {
    if (this.botTimer || !this.game || this.pauser.paused) return;
    const p = this.botToAct();
    if (p === null) return;
    this.botTimer = setTimeout(
      () => {
        this.botTimer = null;
        const g = this.game;
        if (!g || this.pauser.paused) return; // a move already queued waits for the pause to end
        const who = this.botToAct();
        if (who === null) return;
        let action: Action;
        try {
          action = BOT_LEVELS[this.levelOf(who)](
            viewFor(g.state, who),
            legalActions(g.state, who),
            this.botRng,
          );
        } catch (e) {
          console.error('Bot crashed:', e);
          return;
        }
        const err = this.apply(action);
        if (err) console.error(`Bot ${who} made an illegal move (${err}):`, JSON.stringify(action));
      },
      botPauseMs(this.game.state, p, this.options.botDelayMs, Math.random),
    );
  }

  // ---------- sending

  /** Seed placeholder in logs handed out before the game is over. */
  static readonly HIDDEN_SEED = 'hidden-until-game-over';

  /**
   * The log as players may see it. Security pass 2026-12-01: the seed decides every future roll, steal and card,
   * so it is withheld until the game is over (the server's own copy in logs/ always has it).
   */
  /**
   * A player's random string for the *next* game. Accepted any time: the next game's commitment is already public,
   * and the running game's seed was fixed at its start.
   */
  setEntropy(clientId: string, value: string): string | null {
    this.entropy.set(clientId, value);
    return null;
  }

  publicLog(): GameLog | null {
    if (!this.game) return null;
    const log = this.game.log;
    return this.game.state.winner === null ? { ...log, seed: Room.HIDDEN_SEED } : log;
  }

  lobbyState(): LobbyState {
    return {
      code: this.code,
      started: !!this.game,
      gameId: this.gameId,
      hostId: this.hostId,
      seats: this.seats.map((s) => ({ ...s })),
      clients: [...this.clients.values()].map((c) => ({
        id: c.id,
        name: c.name,
        connected: c.connected,
        seat: this.seatOf(c.id),
        ...(c.profile ? { profile: c.profile } : {}),
        ...(!this.game && c.accountId && this.rankedHooks?.reliabilityOf
          ? { reliability: this.rankedHooks.reliabilityOf(c.accountId) }
          : {}),
      })),
      options: { ...this.options },
      ...(this.quick
        ? {
            quick: {
              startsInMs: this.quick.startsAt === null ? null : Math.max(0, this.quick.startsAt - Date.now()),
            },
          }
        : {}),
      lastBoard: this.lastBoard,
      rankedResult: this.rankedResult,
      fairness: {
        commit: this.commit,
        // the secret is revealed only once its game is over (or abandoned)
        last: this.lastProof && (!this.game || this.game.state.winner !== null) ? this.lastProof : null,
      },
    };
  }

  broadcast() {
    this.syncClock();
    const lobby = this.lobbyState();
    for (const c of this.clients.values()) {
      if (!c.connected) continue;
      c.send({ t: 'lobby', lobby, you: c.id });
      const g = this.game;
      if (!g) continue;
      const seat = this.seatOf(c.id);
      const viewer = seat ?? 'spectator';
      const from = c.eventCursor;
      c.send({
        t: 'game',
        view: viewFor(g.state, viewer),
        legal: seat === null ? null : legalActions(g.state, seat),
        mySeat: seat,
        seats: this.seats.map((s, i) => ({
          name: s.name,
          kind: s.kind,
          connected: s.connected && !this.idle.has(i),
          color: s.color,
          ...(s.platform ? { platform: s.platform } : {}),
          ...(s.phone ? { phone: true } : {}),
        })),
        pause: this.pauser.info && {
          state: this.pauser.info.state,
          by: this.pauser.info.by,
          yes: this.pauser.info.yes,
          leftMs: Math.max(0, this.pauser.info.until - Date.now()),
        },
        events: g.events.slice(from).map((e) => eventFor(e, viewer)),
        from,
        remainingMs: this.clock.deadline === null ? null : Math.max(0, this.clock.deadline - Date.now()),
        turnSeconds: this.options.turnSeconds,
        periodMs: this.clock.periodMs,
      });
      c.eventCursor = g.events.length;
    }
  }
}
