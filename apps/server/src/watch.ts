/**
 * Open pages kept up to date over one connection (D271), instead of each page asking every few seconds. A page
 * opens a socket and says `watch`; from then on the server sends what changed:
 * - `friends`: the friends list, the moment it changes (a request, an accept, an invite to a table, a friend
 *   sitting down at a table), and when a friend comes online or goes away (checked every TICK_MS);
 * - `here`: one place at a time (D252): whether this page holds the account, at once and when that changes;
 * - `activity`: how many people are on, every ACTIVITY_MS (it also keeps the connection from looking idle).
 * Signed-out pages get only `activity`. Why: on the free hosting plan every request counts (100,000 a day), and a
 * page that polled cost about 660 requests an hour; a socket costs one request when it opens.
 */
import type { Platform, ServerMessage } from '@webtan/protocol';
import type { Activity, Region } from './activity';
import type { Friends } from './accounts/friends';
import type { Presence } from './presence';

export const TICK_MS = 10_000;
export const ACTIVITY_MS = 30_000;

export interface Watcher {
  accountId: string | null;
  device: string;
  where: Platform;
  region: Region;
  visitor: string;
  send: (m: ServerMessage) => void;
  /** What was last sent, to send only changes. */
  lastFriends?: string;
  lastHere?: string;
}

export class Watchers {
  private all = new Set<Watcher>();
  private byAccount = new Map<string, Set<Watcher>>();
  private ticks = 0;
  /** pushHere checks in, which can itself change hands: no echo loops */
  private pushing = false;

  constructor(
    private deps: {
      friends: Friends;
      presence: Presence;
      activity: Activity;
      playing: () => number;
    },
  ) {
    deps.friends.onChange = (ids) => {
      for (const id of ids) for (const w of this.byAccount.get(id) ?? []) this.pushFriends(w);
    };
    // the account changed hands (Play here, from a socket or the old /api/here; or a page let go): tell its pages
    deps.presence.onChange = (account) => {
      if (this.pushing) return;
      this.pushing = true;
      try {
        for (const w of this.byAccount.get(account) ?? []) this.pushHere(w);
      } finally {
        this.pushing = false;
      }
    };
  }

  get size() {
    return this.all.size;
  }

  add(w: Watcher) {
    this.all.add(w);
    if (w.accountId) {
      const set = this.byAccount.get(w.accountId) ?? new Set();
      set.add(w);
      this.byAccount.set(w.accountId, set);
    }
    this.checkIn(w);
    this.pushActivity(w);
    if (w.accountId) {
      this.pushHere(w);
      this.pushFriends(w);
    }
  }

  remove(w: Watcher) {
    if (!this.all.delete(w)) return;
    if (w.accountId) {
      const set = this.byAccount.get(w.accountId);
      set?.delete(w);
      if (set && !set.size) this.byAccount.delete(w.accountId);
      // the page closed: it lets go of the account at once (the old leave call did the same)
      this.deps.presence.leave(w.device);
    }
  }

  /** "Play here" (take) or a plain check-in from the page; every page of that account hears the result. */
  here(w: Watcher, take: boolean) {
    if (!w.accountId) return;
    if (take) this.deps.presence.here(w.accountId, w.device, w.where, true); // the others hear via onChange
    this.pushHere(w, true);
  }

  /** Every TICK_MS: keep presence and "online" fresh, send what changed, and the counts now and then. */
  tick() {
    this.ticks++;
    const counts = this.ticks % Math.round(ACTIVITY_MS / TICK_MS) === 0;
    for (const w of this.all) {
      this.checkIn(w);
      if (w.accountId) {
        this.pushHere(w);
        this.pushFriends(w);
      }
      if (counts) this.pushActivity(w);
    }
  }

  private checkIn(w: Watcher) {
    this.deps.activity.checkIn(w.visitor, w.region);
    if (w.accountId) this.deps.friends.touch(w.accountId);
  }

  private pushActivity(w: Watcher) {
    w.send({
      t: 'activity',
      ...this.deps.activity.counts(w.region),
      playing: this.deps.playing(),
    });
  }

  private pushHere(w: Watcher, always = false) {
    if (!w.accountId) return;
    const r = this.deps.presence.here(w.accountId, w.device, w.where, false);
    const key = JSON.stringify(r);
    if (!always && key === w.lastHere) return;
    w.lastHere = key;
    w.send(r.ok ? { t: 'here', ok: true } : { t: 'here', ok: false, where: r.where });
  }

  private pushFriends(w: Watcher) {
    if (!w.accountId) return;
    const list = this.deps.friends.list(w.accountId);
    const key = JSON.stringify(list);
    if (key === w.lastFriends) return;
    w.lastFriends = key;
    w.send({ t: 'friends', list });
  }
}
