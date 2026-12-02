/**
 * Ranked matchmaking (RELEASE_PLAN 1.4, D161). Signed-in players join a queue; the server seats players of similar
 * rating together on standard rules, no host needed. The rating range starts narrow and widens the longer the
 * oldest player has waited, so nobody waits forever on a quiet server:
 *   - 4 players within the range make a table;
 *   - after THREE_AFTER_MS, 3 players are enough (3-player ranked is allowed, D148).
 * The page asks for its status every couple of seconds; anyone who stops asking for STALE_MS has closed the page
 * and is dropped, so a table is never made for someone who's gone. Pure logic: the caller supplies the clock and
 * makes the tables.
 */

export const STALE_MS = 15_000;
export const THREE_AFTER_MS = 60_000;

/** Rating range around the oldest waiting player: ±150 at first, +50 every 10 s, at most ±800. */
export function rangeFor(waitedMs: number): number {
  return Math.min(800, 150 + Math.floor(waitedMs / 10_000) * 50);
}

interface Entry {
  accountId: string;
  rating: number;
  since: number;
  seen: number;
}

export type QueueStatus =
  { state: 'waiting'; waitedMs: number; range: number; inQueue: number } | { state: 'found'; table: string };

export class Matchmaker {
  private waiting = new Map<string, Entry>();
  /** Tables made recently: the account's next status call tells them where to go. */
  private found = new Map<string, { table: string; at: number }>();

  constructor(private makeTable: (accountIds: string[]) => string | null) {}

  join(accountId: string, rating: number, now: number) {
    this.found.delete(accountId);
    const e = this.waiting.get(accountId);
    if (e) e.seen = now;
    else this.waiting.set(accountId, { accountId, rating, since: now, seen: now });
  }

  leave(accountId: string) {
    this.waiting.delete(accountId);
    this.found.delete(accountId);
  }

  /** Where this player stands (and a sign that their page is still open). Null when not queued. */
  status(accountId: string, now: number): QueueStatus | null {
    const f = this.found.get(accountId);
    if (f) return { state: 'found', table: f.table };
    const e = this.waiting.get(accountId);
    if (!e) return null;
    e.seen = now;
    return {
      state: 'waiting',
      waitedMs: now - e.since,
      range: rangeFor(now - e.since),
      inQueue: this.waiting.size,
    };
  }

  get size() {
    return this.waiting.size;
  }

  /** Drop closed pages, then make every table that can be made, oldest waiters first. */
  tick(now: number) {
    for (const [id, e] of this.waiting) if (now - e.seen > STALE_MS) this.waiting.delete(id);
    for (const [id, f] of this.found) if (now - f.at > 120_000) this.found.delete(id);
    for (;;) {
      const group = this.nextGroup(now);
      if (!group) return;
      const ids = group.map((e) => e.accountId);
      const table = this.makeTable(ids);
      if (!table) return; // server full: try again next tick
      for (const id of ids) {
        this.waiting.delete(id);
        this.found.set(id, { table, at: now });
      }
    }
  }

  private nextGroup(now: number): Entry[] | null {
    const byAge = [...this.waiting.values()].sort((a, b) => a.since - b.since);
    for (const oldest of byAge) {
      const waited = now - oldest.since;
      const range = rangeFor(waited);
      const near = byAge
        .filter((e) => Math.abs(e.rating - oldest.rating) <= range)
        .sort((a, b) => Math.abs(a.rating - oldest.rating) - Math.abs(b.rating - oldest.rating));
      const want = near.length >= 4 ? 4 : waited >= THREE_AFTER_MS && near.length >= 3 ? 3 : 0;
      if (want) return near.slice(0, want); // `near` includes the oldest player (distance 0)
    }
    return null;
  }
}
