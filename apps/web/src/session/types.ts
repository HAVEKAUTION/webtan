/**
 * A Session is where the game lives. The UI only reads snapshots and dispatches actions; it never decides
 * legality (CLAUDE.md). LocalSession runs the engine in the browser; NetSession talks to the LAN server.
 */
import type { Action, BotLevel, GameEvent, GameLog, LegalSummary, PlayerView } from '@webtan/engine';

export interface SeatInfo {
  name: string;
  kind: 'human' | 'bot';
  /** A bot's own difficulty (D195); missing = the table's level. */
  level?: BotLevel;
  connected: boolean;
  /** Colour id (PLAYER_COLOR_NAMES); missing in old saves = the seat number. */
  color?: number;
  /** Online: where they play from (D155). */
  platform?: 'discord' | 'web';
  phone?: boolean;
}

export interface FeedItem {
  id: number;
  event: GameEvent;
  /** Arrival time (ms), for short-lived activity toasts. */
  at: number;
}

export interface Snapshot {
  view: PlayerView;
  /** Legal summaries for seats this client controls (others null). */
  legal: (LegalSummary | null)[];
  seats: SeatInfo[];
  /** Online: your seat (null = spectating). Local hot-seat: null. */
  mySeat: number | null;
  feed: FeedItem[];
  error: { id: number; message: string } | null;
  version: number;
  /** Turn timer: when it runs out (ms, this machine's clock) and its full length; null when none is running. */
  clock: { deadline: number; ms: number } | null;
  /** Online: a pause vote or the game paused (D165); `until` on this machine's clock. */
  pause?: { state: 'vote' | 'paused'; by: number; yes: number[]; until: number } | null;
  /** Table info the host chose (online, D140); missing = everything shown (solo games, replays). */
  table?: { cardTracker: boolean; showBank: boolean };
}

export interface Session {
  readonly mode: 'local' | 'net' | 'replay';
  subscribe(fn: () => void): () => void;
  getSnapshot(): Snapshot | null;
  dispatch(action: Action): void;
  /** Can this client act for that seat? */
  canControl(seat: number): boolean;
  getLog(): Promise<GameLog>;
  close(): void;
}

/** Tiny observable base used by both sessions. */
/** Quick chat and emotes (D169, D192): what a table has said lately, and how to say something. */
export interface ChatLine {
  id: number;
  seat: number;
  phrase?: number;
  emote?: number;
  at: number;
}
export interface Chatter {
  chats: ChatLine[];
  chat(phrase: number): void;
  emote(emote: number): void;
  mute(seat: number): void;
  subscribe(fn: () => void): () => void;
}

export class Emitter {
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  protected emit() {
    for (const fn of this.listeners) fn();
  }
}

export function secureSeed(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
