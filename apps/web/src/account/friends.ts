/**
 * Friends (server: apps/server/src/accounts/friends.ts). Add by friend code, accept, see who is online and at which
 * table, invite to yours, block. Signed-in players only. New lists arrive over the watch connection the moment they
 * change (D271); only while that is down does the list refresh every 10 s while anything shows it.
 */
import { account, call } from './account';
import { watch } from '../online/watch';

export interface Friend {
  name: string;
  friendCode: string;
  online: boolean;
  /** The table they are at (a join code), if any. */
  table: string | null;
}
export interface Person {
  name: string;
  friendCode: string;
}
export interface Invite {
  from: string;
  fromCode: string;
  table: string;
  at: number;
}
export interface FriendsList {
  friends: Friend[];
  incoming: Person[];
  outgoing: Person[];
  blocked: Person[];
  invites: Invite[];
}

const EMPTY: FriendsList = { friends: [], incoming: [], outgoing: [], blocked: [], invites: [] };
const POLL_MS = 10_000; // invites should pop up quickly (owner 2026-12-05)

class FriendsStore {
  state: FriendsList = EMPTY;
  error: string | null = null;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastStatus = account.state.status;

  constructor() {
    // pushed by the server as it changes (D271)
    watch.on((m) => {
      if (m.t !== 'friends' || account.state.status !== 'in') return;
      this.state = m.list as FriendsList;
      this.error = null;
      this.emit();
    });
    // signing in (or the page finding out you already are) loads the list at once, not on the next poll
    account.subscribe(() => {
      const now = account.state.status;
      if (now === this.lastStatus) return;
      this.lastStatus = now;
      if (this.listeners.size) void this.refresh();
    });
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    if (this.listeners.size === 1) {
      void this.refresh();
      // a hidden page (another tab, Discord in the background) skips the poll and catches up when shown again:
      // every request counts against the free hosting allowance (D269)
      this.timer = setInterval(() => !document.hidden && !watch.isOpen() && void this.refresh(), POLL_MS);
      document.addEventListener('visibilitychange', this.onShow);
    }
    return () => {
      this.listeners.delete(fn);
      if (!this.listeners.size && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
        document.removeEventListener('visibilitychange', this.onShow);
      }
    };
  };

  private onShow = () => {
    if (!document.hidden && !watch.isOpen()) void this.refresh();
  };

  private emit() {
    for (const l of this.listeners) l();
  }

  async refresh() {
    if (account.state.status !== 'in') {
      if (this.state !== EMPTY) {
        this.state = EMPTY;
        this.emit();
      }
      return;
    }
    try {
      this.state = await call<FriendsList>('/api/friends');
      this.error = null;
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Could not load friends.';
    }
    this.emit();
  }

  /** add | accept | remove | block | unblock | invite | dismiss, by friend code. Returns a message to show. */
  async act(
    action: 'add' | 'accept' | 'remove' | 'block' | 'unblock' | 'invite' | 'dismiss',
    code: string,
    table?: string,
  ): Promise<string | null> {
    try {
      const r = await call<{ message?: string }>(`/api/friends/${action}`, {
        code,
        ...(table ? { table } : {}),
      });
      await this.refresh();
      return r.message ?? null;
    } catch (e) {
      await this.refresh();
      throw e;
    }
  }
}

export const friends = new FriendsStore();
