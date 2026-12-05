/**
 * One place at a time (D252, owner 2026-12-05): while signed in, the server tells this page over the watch connection
 * whether it holds the account (D271); only while that is down does the page check in every 20 s itself.
 * If the account is already playing in another window or in Discord, the page shows "Play here instead?"; if
 * another place takes over, it shows "You opened Webtan somewhere else". The server decides; see
 * apps/server/src/presence.ts.
 */
import { useSyncExternalStore } from 'react';
import { account, call } from './account';
import { apiBase, isDiscord } from '../discord/discord';
import { watch } from '../online/watch';
import { deviceId } from './device';

export type PresenceState =
  | { status: 'free' } // signed out, or nothing heard yet
  | { status: 'here' }
  | { status: 'elsewhere'; where: 'web' | 'discord' } // the account was already in use elsewhere
  | { status: 'taken'; where: 'web' | 'discord' }; // this page played, then another place took over

const CHECK_MS = 20_000;
export { deviceId } from './device';

class PresenceClient {
  state: PresenceState = { status: 'free' };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private held = false;

  constructor() {
    if (typeof window === 'undefined') return;
    account.subscribe(() => this.follow());
    this.follow();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.timer && !watch.isOpen()) void this.check();
    });
    watch.on((m) => {
      if (m.t !== 'here' || account.state.status !== 'in') return;
      this.answer(m.ok, m.ok ? undefined : m.where);
    });
    // closing the page lets go at once, so another place doesn't have to wait a minute
    addEventListener('pagehide', () => this.leave());
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  private set(s: PresenceState) {
    this.state = s;
    for (const fn of this.listeners) fn();
  }

  private follow() {
    const signedIn = account.state.status === 'in';
    if (signedIn && !this.timer) {
      this.timer = setInterval(() => !watch.isOpen() && void this.check(), CHECK_MS);
      void this.check(); // claim the account at once on sign-in; the watch connection carries on from there
    } else if (!signedIn && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.leave();
      this.held = false;
      this.set({ status: 'free' });
    }
  }

  /** A check-in; `take` is "Play here". */
  async check(take = false) {
    try {
      const r = await call<{ ok: boolean; where?: 'web' | 'discord' }>('/api/here', {
        device: deviceId(),
        where: isDiscord() ? 'discord' : 'web',
        ...(take ? { take: true } : {}),
      });
      this.answer(r.ok, r.where);
    } catch {
      // the server could not be reached: keep playing as before, the next check-in tries again
    }
  }

  private answer(ok: boolean, where?: 'web' | 'discord') {
    if (ok) {
      this.held = true;
      if (this.state.status !== 'here') this.set({ status: 'here' });
    } else
      this.set({ status: this.held ? 'taken' : 'elsewhere', where: where === 'discord' ? 'discord' : 'web' });
  }

  playHere() {
    if (watch.playHere()) return Promise.resolve();
    return this.check(true);
  }

  private leave() {
    // over the watch connection the server lets go as soon as the page closes
    if (!this.held || watch.isOpen()) return;
    try {
      navigator.sendBeacon(
        `${apiBase()}/api/here/leave`,
        new Blob([JSON.stringify({ device: deviceId() })], { type: 'application/json' }),
      );
    } catch {
      /* the server lets go after a minute anyway */
    }
  }
}

export const presence = new PresenceClient();

export function usePresence(): PresenceState {
  return useSyncExternalStore(presence.subscribe, () => presence.state);
}
