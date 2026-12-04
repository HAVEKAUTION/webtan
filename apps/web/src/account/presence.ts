/**
 * One place at a time (D252, owner 2026-12-05): while signed in, this page checks in with the server every 20 s.
 * If the account is already playing in another window or in Discord, the page shows "Play here instead?"; if
 * another place takes over, it shows "You opened Webtan somewhere else". The server decides; see
 * apps/server/src/presence.ts.
 */
import { useSyncExternalStore } from 'react';
import { account, call } from './account';
import { apiBase, isDiscord } from '../discord/discord';

export type PresenceState =
  | { status: 'free' } // signed out, or nothing heard yet
  | { status: 'here' }
  | { status: 'elsewhere'; where: 'web' | 'discord' } // the account was already in use elsewhere
  | { status: 'taken'; where: 'web' | 'discord' }; // this page played, then another place took over

const CHECK_MS = 20_000;
let device = '';

/** This page's id (one per tab or Discord launch), kept for reloads of the same tab. */
export function deviceId(): string {
  if (device) return device;
  try {
    device = sessionStorage.getItem('webtan.device') ?? '';
  } catch {
    /* storage blocked */
  }
  if (!/^[\w-]{16,64}$/.test(device)) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    device = 'd-' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    try {
      sessionStorage.setItem('webtan.device', device);
    } catch {
      /* this visit only */
    }
  }
  return device;
}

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
      if (document.visibilityState === 'visible' && this.timer) void this.check();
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
      this.timer = setInterval(() => void this.check(), CHECK_MS);
      void this.check();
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
      if (r.ok) {
        this.held = true;
        if (this.state.status !== 'here') this.set({ status: 'here' });
      } else {
        const where = r.where === 'discord' ? 'discord' : 'web';
        this.set({ status: this.held ? 'taken' : 'elsewhere', where });
      }
    } catch {
      // the server could not be reached: keep playing as before, the next check-in tries again
    }
  }

  playHere() {
    return this.check(true);
  }

  private leave() {
    if (!this.held) return;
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
