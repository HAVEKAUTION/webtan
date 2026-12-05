/** Online (local network) session: the server owns the game; we send actions and render our own view. */
import { deviceId } from '../account/presence';
import { isDiscord } from '../discord/discord';
import type { Action, BotLevel, GameLog, PlayerView } from '@webtan/engine';
import {
  PROTOCOL_VERSION,
  type ClientMessage,
  type LobbyState,
  type RoomOptions,
  type ServerMessage,
} from '@webtan/protocol';
import { Emitter, secureSeed, type ChatLine, type FeedItem, type Session, type Snapshot } from './types';

const ID_KEY = 'webtan.clientId';
const NAME_KEY = 'webtan.name';
const AT_TABLE_KEY = 'webtan.atTable';

/** If this tab was at a table before a reload, its code ("LAN" or a join code): rejoin automatically. */
export function wasAtTable(): string | null {
  try {
    const at = sessionStorage.getItem(AT_TABLE_KEY);
    if (!at || !savedName()) return null;
    return at === '1' ? 'LAN' : at;
  } catch {
    return null;
  }
}

/** Per-tab id (sessionStorage): reloads keep your seat; a second tab is a second player. */
function clientId(): string {
  try {
    let id = sessionStorage.getItem(ID_KEY);
    if (!id) {
      // Not crypto.randomUUID: it only exists on https/localhost, and LAN players use http://192.168.x.x
      id = secureSeed();
      sessionStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return secureSeed(); // storage blocked: a new id per page load (a reload rejoins as a new player)
  }
}

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export type ConnStatus = 'connecting' | 'open' | 'closed';

export class NetSession extends Emitter implements Session {
  readonly mode = 'net' as const;
  /** Secret reconnect token: never shown to anyone (the server shows others a fingerprint). */
  readonly clientId = clientId();
  /** Our public id at the table, as the server tells us (compare seats with this, not with clientId). */
  me: string | null = null;
  /** Our random string per server commitment (provable fairness): what we must find in the revealed proof. */
  private entropyFor = new Map<string, string>();

  /** Our contribution to the game with this commitment, if we sent one. */
  myEntropy(commit: string): string | null {
    return this.entropyFor.get(commit) ?? null;
  }
  status: ConnStatus = 'connecting';
  lobby: LobbyState | null = null;
  private snapshot: Snapshot | null = null;
  private feed: FeedItem[] = [];
  private board: { key: string; board: PlayerView['board'] } | null = null;
  private error: Snapshot['error'] = null;
  private ws: WebSocket | null = null;
  private version = 0;
  private nextId = 0;
  private closed = false;
  private logWaiters: ((l: GameLog) => void)[] = [];
  lastError: { id: number; message: string } | null = null;

  /** Set when the server says the table doesn't exist (or is full); the session stops reconnecting. */
  noRoom: string | null = null;

  /**
   * `room`: 'LAN' for the local-network table, a join code, or 'new' to open a new table. Once joined, the real
   * code is remembered so reconnects (and reloads) come back to the same table.
   */
  constructor(
    private name: string,
    private room: string = 'LAN',
    /**
     * Discord (discord/discord.ts): `base` is the proxy prefix for our server, `session` the sign-in token sent in
     * hello (cookies may be blocked there), `autoSit` takes the first free seat so the lobby fills by itself.
     */
    private opts: { base?: string; session?: string; autoSit?: boolean } = {},
  ) {
    super();
    try {
      localStorage.setItem(NAME_KEY, name);
      if (room !== 'new' && room !== 'quick' && !room.startsWith('discord:'))
        sessionStorage.setItem(AT_TABLE_KEY, room);
    } catch {
      // storage blocked (e.g. some iframes): no auto-rejoin after a reload
    }
    this.connect();
  }

  private connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}${this.opts.base ?? ''}/ws`);
    this.ws = ws;
    this.status = 'connecting';
    this.emit();
    ws.onopen = () => {
      this.status = 'open';
      this.send({
        t: 'hello',
        clientId: this.clientId,
        name: this.name,
        protocol: PROTOCOL_VERSION,
        ...(this.room === 'LAN' ? {} : { room: this.room }),
        ...(this.opts.session ? { session: this.opts.session } : {}),
        platform: isDiscord() ? 'discord' : 'web',
        device: deviceId(), // one place at a time (D252)
        // a touch screen whose short side is phone-sized
        phone: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600,
      });
      this.emit();
    };
    ws.onmessage = (ev) => this.onMessage(JSON.parse(String(ev.data)) as ServerMessage);
    ws.onclose = () => {
      this.status = 'closed';
      this.emit();
      if (!this.closed && !this.noRoom) setTimeout(() => this.connect(), 1500); // keep trying: reconnect keeps your seat
    };
  }

  private onMessage(m: ServerMessage) {
    switch (m.t) {
      case 'lobby':
        this.lobby = m.lobby;
        this.me = m.you;
        if (this.opts.autoSit && !m.lobby.started) {
          // once: someone who stands up on purpose stays standing
          const mine = m.lobby.seats.some((s) => s.clientId === m.you);
          const free = m.lobby.seats.findIndex((s) => s.kind === 'human' && !s.clientId);
          if (mine) this.opts.autoSit = false;
          else if (free >= 0) this.sit(free);
        }
        {
          // a new commitment (the next game): add our own randomness to it, once
          const c = m.lobby.fairness.commit;
          if (!this.entropyFor.has(c)) {
            const value = secureSeed();
            this.entropyFor.set(c, value);
            this.send({ t: 'entropy', value });
          }
        }
        if (this.room !== m.lobby.code) {
          this.room = m.lobby.code;
          try {
            sessionStorage.setItem(AT_TABLE_KEY, m.lobby.code);
          } catch {
            // no auto-rejoin
          }
        }
        if (!m.lobby.started) this.snapshot = null;
        break;
      case 'game': {
        if (m.from === 0) this.feed = [];
        const now = m.from === 0 && m.events.length > 1 ? 0 : Date.now();
        for (const e of m.events) this.feed.push({ id: this.nextId++, event: e, at: now });
        const legal = m.view.players.map((_, i) => (i === m.mySeat ? m.legal : null));
        // Every message carries a fresh copy of the board; keep one object while it is the same island so the
        // screens don't redraw the whole board for each move (owner 2026-12-01: flashing).
        const key = JSON.stringify([m.view.board.hexes, m.view.board.ports]);
        if (!this.board || key !== this.board.key) this.board = { key, board: m.view.board };
        this.snapshot = {
          view: { ...m.view, board: this.board.board },
          legal,
          seats: m.seats,
          mySeat: m.mySeat,
          feed: this.feed.slice(),
          table: {
            cardTracker: this.lobby?.options.cardTracker ?? false,
            showBank: this.lobby?.options.showBank ?? true,
          },
          error: this.error,
          version: ++this.version,
          clock: m.remainingMs === null ? null : { deadline: Date.now() + m.remainingMs, ms: m.periodMs },
          pause: m.pause ? { ...m.pause, until: Date.now() + m.pause.leftMs } : null,
        };
        break;
      }
      case 'error':
        this.error = { id: this.nextId++, message: m.message };
        this.lastError = this.error;
        if (this.snapshot) this.snapshot = { ...this.snapshot, error: this.error, version: ++this.version };
        break;
      case 'noRoom':
        this.noRoom = m.message;
        try {
          sessionStorage.removeItem(AT_TABLE_KEY);
        } catch {
          // nothing stored
        }
        break;
      case 'log':
        for (const w of this.logWaiters.splice(0)) w(m.log);
        break;
      case 'chat':
      case 'emote':
        if (this.muted.has(m.seat)) break;
        this.chats = [
          ...this.chats,
          m.t === 'chat'
            ? { id: this.nextId++, seat: m.seat, phrase: m.phrase, at: Date.now() }
            : { id: this.nextId++, seat: m.seat, emote: m.emote, at: Date.now() },
        ].slice(-6);
        break;
    }
    this.emit();
  }

  send(m: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  getSnapshot = () => this.snapshot;

  canControl(seat: number) {
    return this.snapshot?.mySeat === seat;
  }

  dispatch(action: Action) {
    this.error = null;
    this.send({ t: 'action', action });
  }

  /** Tell the table you are here again (a bot was playing for you after you ran out of time). */
  back() {
    this.send({ t: 'back' });
  }

  getLog(): Promise<GameLog> {
    return new Promise((resolve) => {
      this.logWaiters.push(resolve);
      this.send({ t: 'getLog' });
    });
  }

  // Lobby commands
  sit(seat: number) {
    this.send({ t: 'sit', seat });
  }
  setColor(color: number) {
    this.send({ t: 'color', color });
  }
  stand() {
    this.send({ t: 'stand' });
  }
  remove(clientId: string) {
    this.send({ t: 'remove', clientId });
  }
  setSeat(seat: number, kind: 'human' | 'bot') {
    this.send({ t: 'setSeat', seat, kind });
  }
  setBotLevel(seat: number, level: BotLevel) {
    this.send({ t: 'botLevel', seat, level });
  }
  setOptions(options: Partial<RoomOptions>) {
    this.send({ t: 'options', options });
  }
  start() {
    this.send({ t: 'start' });
  }
  /** Quick chat (D169): recent messages (newest last), and seats you've muted this game. */
  chats: ChatLine[] = [];
  muted = new Set<number>();

  emote(emote: number) {
    this.send({ t: 'emote', emote });
  }

  chat(phrase: number) {
    this.send({ t: 'chat', phrase });
  }

  mute(seat: number) {
    this.muted.add(seat);
    this.chats = this.chats.filter((c) => c.seat !== seat);
    this.emit();
  }

  /** Vote to pause (D165). */
  pause(what: 'ask' | 'yes' | 'no' | 'resume') {
    this.send({ t: 'pause', do: what });
  }

  backToLobby() {
    this.send({ t: 'backToLobby' });
  }

  close() {
    try {
      sessionStorage.removeItem(AT_TABLE_KEY);
    } catch {
      // nothing stored
    }
    this.closed = true;
    this.ws?.close();
  }
}
