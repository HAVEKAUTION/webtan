/**
 * One place at a time (owner 2026-12-05, D252): a signed-in account plays on one device at a time. The server
 * decides, so two places can't both act for one account (double seats, a solo game on each, rewards counted twice).
 *
 * Each open page is a "device" (a random id made per tab or Discord launch). A signed-in page checks in every
 * 20 s (`POST /api/here`). The first device to check in holds the account; another one is told where the account
 * is in use and may take over ("Play here"), which closes the first one's game connection and tells it on its next
 * check-in. A device that stops checking in (closed, crashed, offline) lets go after STALE_MS, and closing a page
 * lets go at once (`POST /api/here/leave`, sent as the page closes). Signed-out players are not affected.
 * Since D271 an open page is kept here by its watch socket (watch.ts) instead, and told at once when the account
 * changes hands (`onChange`); the HTTP check-ins remain for when that socket is down.
 */
import type { Platform } from '@webtan/protocol';

export const STALE_MS = 60_000;
const DEVICE = /^[\w-]{16,64}$/;

interface Holder {
  device: string;
  where: Platform;
  seen: number;
}

export type HereAnswer = { ok: true } | { ok: false; where: Platform };

export class Presence {
  private held = new Map<string, Holder>();
  /** device -> account, so a page can let go by its (secret, random) device id alone */
  private owners = new Map<string, string>();
  /** game connections per account, to close the old place's when another takes over */
  private sockets = new Map<string, Set<{ device: string; kick: () => void }>>();

  /** Told when an account changes hands (D271), so its open pages hear at once (watch.ts). */
  onChange: (account: string) => void = () => {};

  constructor(private now: () => number = Date.now) {}

  static validDevice(d: unknown): d is string {
    return typeof d === 'string' && DEVICE.test(d);
  }

  /** A check-in. `take`: "Play here" was pressed. */
  here(account: string, device: string, where: Platform, take = false): HereAnswer {
    const t = this.now();
    const h = this.held.get(account);
    if (h && h.device !== device && t - h.seen < STALE_MS && !take) return { ok: false, where: h.where };
    const moved = !h || h.device !== device;
    if (h && h.device !== device) {
      this.owners.delete(h.device);
      this.kick(account, device);
    }
    this.held.set(account, { device, where, seen: t });
    this.owners.set(device, account);
    this.sweep(t);
    if (moved) this.onChange(account);
    return { ok: true };
  }

  /** The page closed: let go at once (only the holder's own device can). */
  leave(device: string) {
    const account = this.owners.get(device);
    if (!account) return;
    this.owners.delete(device);
    if (this.held.get(account)?.device === device) {
      this.held.delete(account);
      this.onChange(account);
    }
  }

  /**
   * May this device's game connection play for the account? A device nobody holds for (the server restarted, an
   * older page without a device id) is let in and becomes the holder only if no other place is active.
   */
  mayPlay(account: string, device: string | undefined, where: Platform): boolean {
    const h = this.held.get(account);
    if (!device) return !h || this.now() - h.seen >= STALE_MS;
    return this.here(account, device, where).ok;
  }

  /** Remember a game connection; returns how to forget it when it closes. */
  attach(account: string, device: string | undefined, kick: () => void): () => void {
    const entry = { device: device ?? '', kick };
    let set = this.sockets.get(account);
    if (!set) this.sockets.set(account, (set = new Set()));
    set.add(entry);
    return () => {
      set.delete(entry);
      if (!set.size) this.sockets.delete(account);
    };
  }

  private kick(account: string, keep: string) {
    for (const s of [...(this.sockets.get(account) ?? [])]) if (s.device !== keep) s.kick();
  }

  private sweep(t: number) {
    if (this.held.size < 5_000) return;
    for (const [a, h] of this.held)
      if (t - h.seen >= STALE_MS) {
        this.held.delete(a);
        this.owners.delete(h.device);
      }
  }
}
