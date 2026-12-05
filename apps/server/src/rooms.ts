/**
 * Many tables on one server (O1): each Room has a short join code. The LAN table keeps the fixed code "LAN" so
 * the old "join the table" flow still works. Rooms with nobody connected expire after a while.
 */
import type { OpenTable } from '@webtan/protocol';
import { createHash, randomInt } from 'node:crypto';
import type { GameLog } from '@webtan/engine';
import { Room, type RankedHooks, type SavedRoom } from './room';

/** No 0/O, 1/I/L: codes are read out loud and typed on phones. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
export const LAN_CODE = 'LAN';
export const EMPTY_ROOM_TTL_MS = Number(process.env.ROOM_TTL_MS ?? 15 * 60_000);
export const MAX_ROOMS = Number(process.env.MAX_ROOMS ?? 500);

export function normaliseCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const c = raw.trim().toUpperCase();
  if (c === LAN_CODE) return c;
  if (c.length !== CODE_LENGTH) return null;
  for (const ch of c) if (!CODE_ALPHABET.includes(ch)) return null;
  return c;
}

/** The public id others see for a client: a one-way fingerprint of its secret reconnect token. */
export function publicId(token: string): string {
  return 'p' + createHash('sha256').update(token.slice(0, 128)).digest('hex').slice(0, 16);
}

/**
 * A signed-in player's id at the table, from their account (ROADMAP: reconnect by player identity, not just the
 * browser). The same on every device and tab, so closing the tab, switching to a phone or reopening Discord gets
 * your own seat back. Starts with "a", never "p": no reconnect token a guest sends can produce one.
 */
export function accountSeatId(accountId: string): string {
  return (
    'a' +
    createHash('sha256')
      .update('account:' + accountId)
      .digest('hex')
      .slice(0, 16)
  );
}

export class Rooms {
  private rooms = new Map<string, { room: Room; emptySince: number | null }>();
  private sweeper: ReturnType<typeof setInterval>;

  constructor(
    private onLog: (code: string, log: GameLog & { names: string[] }, gameId: number) => void,
    private now: () => number = Date.now,
    private ranked: RankedHooks | null = null,
  ) {
    this.sweeper = setInterval(() => this.sweep(), 60_000);
    this.sweeper.unref?.();
  }

  get size() {
    return this.rooms.size;
  }

  /** People seated at games in progress right now (for "N playing"). */
  playing(): number {
    let n = 0;
    for (const { room } of this.rooms.values())
      if (room.game) n += room.seats.filter((s) => s.kind === 'human' && s.connected).length;
    return n;
  }

  /** Tables waiting for players that their host listed (D171), fullest first, at most 50. */
  openTables(): OpenTable[] {
    const out: OpenTable[] = [];
    for (const { room } of this.rooms.values()) {
      const t = room.openListing();
      if (t) out.push(t);
    }
    return out.sort((a, b) => b.people - a.people).slice(0, 50);
  }

  get(code: string): Room | null {
    return this.rooms.get(code)?.room ?? null;
  }

  /** The LAN table always exists (created on first use). */
  lan(): Room {
    return this.get(LAN_CODE) ?? this.add(LAN_CODE);
  }

  /** A new table with a fresh, unused code; null if the server is full. */
  create(): { code: string; room: Room } | null {
    if (this.rooms.size >= MAX_ROOMS) this.sweep();
    if (this.rooms.size >= MAX_ROOMS) return null;
    let code: string;
    do {
      code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(
        '',
      );
    } while (this.rooms.has(code));
    return { code, room: this.add(code) };
  }

  /**
   * Quick play (D273): the best Quick table to drop into (waiting with people, then a game just started with a bot
   * seat, then an empty waiting one), or a new Quick table. Null when the server is full.
   */
  quick(): { code: string; room: Room; made: boolean } | null {
    let best: { code: string; room: Room; score: number } | null = null;
    for (const [code, { room }] of this.rooms) {
      const score = room.quickScore();
      if (score !== null && (!best || score > best.score)) best = { code, room, score };
    }
    if (best) return { code: best.code, room: best.room, made: false };
    const made = this.create();
    if (!made) return null;
    made.room.makeQuick();
    return { ...made, made: true };
  }

  private instances = new Map<string, string>();

  /**
   * The table for a Discord Activity instance (everyone who launched it together shares one instanceId): made on
   * the first join, the same table for everyone after. Null when the server is full.
   */
  forInstance(instanceId: string): { code: string; room: Room } | null {
    const known = this.instances.get(instanceId);
    const room = known ? this.get(known) : null;
    if (known && room) return { code: known, room };
    const made = this.create();
    if (made) this.instances.set(instanceId, made.code);
    for (const [k, c] of this.instances) if (!this.get(c)) this.instances.delete(k); // tidy expired tables
    return made;
  }

  /** Call after anyone joins or leaves, so empty tables start (or stop) their expiry clock. */
  touch(code: string) {
    const r = this.rooms.get(code);
    if (!r) return;
    const anyone = [...r.room.clients.values()].some((c) => c.connected);
    r.emptySince = anyone ? null : (r.emptySince ?? this.now());
  }

  /** Throw away a table nobody has used (a Quick table refused by the rate limit). */
  drop(code: string) {
    const r = this.rooms.get(code);
    if (!r || code === LAN_CODE) return;
    r.room.dispose();
    this.rooms.delete(code);
  }

  sweep() {
    const t = this.now();
    for (const [code, r] of this.rooms) {
      if (code === LAN_CODE) continue;
      if (r.emptySince !== null && t - r.emptySince >= EMPTY_ROOM_TTL_MS) {
        // everyone left an unfinished ranked game: count it (they all abandoned), so leaving never dodges a loss
        r.room.finishRanked();
        r.room.dispose();
        this.rooms.delete(code);
      }
    }
  }

  /** Every table, for writing to disk (RELEASE_PLAN 1.3, D159). Empty tables past their expiry are left out. */
  save(): SavedRooms {
    this.sweep();
    return {
      v: 1,
      savedAt: this.now(),
      rooms: [...this.rooms.values()].map((r) => r.room.toSaved()),
      instances: [...this.instances],
    };
  }

  /** save() as JSON text, reusing each game's already-serialised moves (D186). */
  saveJson(): string {
    this.sweep();
    const rooms = [...this.rooms.values()].map((r) => r.room.toSavedJson()).join(',');
    return `{"v":1,"savedAt":${this.now()},"rooms":[${rooms}],"instances":${JSON.stringify([...this.instances])}}`;
  }

  /** Bring back saved tables (start-up). Returns how many came back; a table whose game won't replay is dropped. */
  restore(saved: SavedRooms | null): number {
    if (saved?.v !== 1) return 0;
    let n = 0;
    for (const sr of saved.rooms) {
      if (this.rooms.has(sr.code)) continue;
      const room = Room.restore(sr, (log, gameId) => this.onLog(sr.code, log, gameId), this.ranked);
      if (!room) continue;
      // empty until people reconnect: the normal expiry clock starts now, not from before the restart
      this.rooms.set(sr.code, { room, emptySince: this.now() });
      n++;
    }
    for (const [k, c] of saved.instances) if (this.rooms.has(c)) this.instances.set(k, c);
    return n;
  }

  dispose() {
    clearInterval(this.sweeper);
    for (const r of this.rooms.values()) r.room.dispose();
    this.rooms.clear();
  }

  private add(code: string): Room {
    const room = new Room((log, gameId) => this.onLog(code, log, gameId), code, this.ranked);
    this.rooms.set(code, { room, emptySince: this.now() });
    return room;
  }
}

export interface SavedRooms {
  v: 1;
  savedAt: number;
  rooms: SavedRoom[];
  instances: [string, string][];
}
