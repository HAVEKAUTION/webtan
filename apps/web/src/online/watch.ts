/**
 * One connection per open page that brings news as it happens (D271; server: apps/server/src/watch.ts): the friends
 * list and invites, one place at a time, and how many people are on. It replaces three timers that asked the server
 * every 10 to 30 seconds (each ask counted against the free hosting allowance). friends.ts, presence.ts and
 * activity.ts listen here, and fall back to asking now and then only while this connection is down (the local dev
 * server without a backend, a network that blocks sockets).
 */
import { PROTOCOL_VERSION, type ServerMessage } from '@webtan/protocol';
import { account } from '../account/account';
import { deviceId } from '../account/device';
import { apiBase, discordStart, isDiscord } from '../discord/discord';
import { myRegion, visitorId } from './region';

type News = Extract<ServerMessage, { t: 'friends' | 'here' | 'activity' }>;
const NEWS = new Set(['friends', 'here', 'activity']);
const MAX_WAIT_MS = 60_000;

class WatchClient {
  private ws: WebSocket | null = null;
  private live = false;
  private started = false;
  private tries = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private who = '';
  private listeners = new Set<(m: News) => void>();
  /** The last counts, for a menu opened between two updates. */
  lastActivity: Extract<News, { t: 'activity' }> | null = null;

  /** Called once from main.tsx. */
  start() {
    if (this.started || typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    this.started = true;
    // signing in or out: reconnect as the new person
    account.subscribe(() => {
      if (identity() === this.who) return;
      // signed in or out: reconnect at once as the new person (no back-off: nothing is wrong)
      const old = this.ws;
      this.ws = null;
      this.live = false;
      old?.close();
      this.connect();
    });
    // back from the background after a drop: try at once rather than waiting out the back-off
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !this.ws) this.connect();
    });
    this.connect();
  }

  /** Whether news is arriving over the connection right now (else the old polling stands in). */
  isOpen() {
    return this.live;
  }

  on(fn: (m: News) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  /** "Play here" (one place at a time). False if the connection is down. */
  playHere(): boolean {
    if (!this.live || !this.ws) return false;
    this.ws.send(JSON.stringify({ t: 'here', take: true }));
    return true;
  }

  private connect() {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${proto}://${location.host}${apiBase()}/ws`);
    } catch {
      return this.later();
    }
    this.ws = ws;
    this.who = identity();
    ws.onopen = () => {
      const session = discordStart()?.session;
      ws.send(
        JSON.stringify({
          t: 'watch',
          protocol: PROTOCOL_VERSION,
          device: deviceId(),
          where: isDiscord() ? 'discord' : 'web',
          region: myRegion(),
          visitor: visitorId(),
          ...(session ? { session } : {}),
        }),
      );
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      let m: { t?: unknown } | null;
      try {
        m = JSON.parse(String(e.data)) as { t?: unknown };
      } catch {
        return;
      }
      if (!m || typeof m.t !== 'string' || !NEWS.has(m.t)) return;
      // the first news means the server took the watch: from now on the timers stand down
      this.live = true;
      this.tries = 0;
      if (m.t === 'activity') this.lastActivity = m as Extract<News, { t: 'activity' }>;
      for (const fn of this.listeners) fn(m as News);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return; // replaced on purpose (signed in or out)
      this.live = false;
      this.ws = null;
      this.later();
    };
  }

  /** Try again after 2, 4, 8 ... seconds (up to a minute); a page in the background waits until it is shown. */
  private later() {
    const wait = Math.min(MAX_WAIT_MS, 2000 * 2 ** this.tries++);
    this.retry = setTimeout(() => {
      this.retry = null;
      if (!document.hidden) this.connect();
    }, wait);
  }
}

/** Who this connection speaks for: a change means reconnecting. */
function identity(): string {
  // only who it is matters (loading, out and offline are all "nobody"; a name change is the same person)
  const s = account.state;
  return `${s.status === 'in' ? s.account.friendCode : ''}:${discordStart()?.session ?? ''}`;
}

export const watch = new WatchClient();
