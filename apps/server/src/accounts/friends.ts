/**
 * Friends, blocks, who's online and table invites (ROADMAP: friends list, owner 2026-11-30). Friendship is mutual
 * (a request, then an accept). A block is one-way, silent and total: the blocked player can't find, add or invite
 * you, and isn't told. Online status is shown to friends only. Invites live in memory for 10 minutes.
 */
import type { Db } from '../db';

export const MAX_FRIENDS = 200;
const ONLINE_MS = 75_000;
const INVITE_MS = 10 * 60_000;

export interface FriendView {
  name: string;
  friendCode: string;
  online: boolean;
  /** The table a friend is at, if any (friends only). */
  table: string | null;
}
export interface Invite {
  from: string;
  fromCode: string;
  table: string;
  at: number;
}

export class Friends {
  private seen = new Map<string, number>();
  private tables = new Map<string, string>();
  private invites = new Map<string, Invite[]>();
  /** Told whose friends list just changed (D271): open pages get the new list at once (watch.ts). */
  onChange: (ids: string[]) => void = () => {};

  constructor(
    private db: Db,
    private now: () => number = Date.now,
  ) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS friends (
        a TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        b TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        accepted INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL,
        PRIMARY KEY (a, b)
      );
      CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
      CREATE TABLE IF NOT EXISTS blocks (
        blocker TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        blocked TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        PRIMARY KEY (blocker, blocked)
      );
    `);
  }

  // ---------- presence

  touch(id: string) {
    this.seen.set(id, this.now());
  }
  atTable(id: string, table: string | null) {
    const was = this.tables.get(id) ?? null;
    if (table) this.tables.set(id, table);
    else this.tables.delete(id);
    this.touch(id);
    // friends see the table at once (to join you); everyone of theirs is told
    if (was !== table) this.onChange(this.friendIds(id));
  }
  /** Accepted friends of `id`. */
  friendIds(id: string): string[] {
    return (
      this.db
        .prepare(
          'SELECT CASE WHEN a = ? THEN b ELSE a END AS other FROM friends WHERE (a = ? OR b = ?) AND accepted = 1',
        )
        .all(id, id, id) as { other: string }[]
    ).map((r) => r.other);
  }
  isOnline(id: string) {
    return this.now() - (this.seen.get(id) ?? 0) < ONLINE_MS || this.tables.has(id);
  }

  // ---------- relationships

  blocked(a: string, b: string): boolean {
    return !!this.db
      .prepare('SELECT 1 FROM blocks WHERE (blocker = ? AND blocked = ?) OR (blocker = ? AND blocked = ?)')
      .get(a, b, b, a);
  }

  private link(a: string, b: string): { a: string; b: string; accepted: number } | undefined {
    return this.db
      .prepare('SELECT a, b, accepted FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)')
      .get(a, b, b, a) as { a: string; b: string; accepted: number } | undefined;
  }

  areFriends(a: string, b: string): boolean {
    return this.link(a, b)?.accepted === 1;
  }

  private count(id: string): number {
    return (
      this.db
        .prepare('SELECT COUNT(*) AS n FROM friends WHERE (a = ? OR b = ?) AND accepted = 1')
        .get(id, id) as {
        n: number;
      }
    ).n;
  }

  /** Ask to be friends; if they already asked you, this accepts. Returns a message for the asker. */
  request(from: string, to: string): { ok: true; message: string } | { ok: false; message: string } {
    if (from === to) return { ok: false, message: "That's your own code." };
    if (this.blocked(from, to)) return { ok: false, message: 'No player with that code.' };
    const l = this.link(from, to);
    if (l?.accepted) return { ok: false, message: "You're already friends." };
    if (l && l.a === to) return this.accept(from, to);
    if (l) return { ok: false, message: 'Request already sent.' };
    if (this.count(from) >= MAX_FRIENDS)
      return { ok: false, message: `You can have up to ${MAX_FRIENDS} friends.` };
    this.db
      .prepare('INSERT INTO friends (a, b, accepted, created) VALUES (?, ?, 0, ?)')
      .run(from, to, this.now());
    this.onChange([from, to]);
    return { ok: true, message: 'Request sent.' };
  }

  accept(me: string, them: string): { ok: true; message: string } | { ok: false; message: string } {
    const l = this.link(me, them);
    if (!l || l.a !== them) return { ok: false, message: 'No request from that player.' };
    if (this.count(me) >= MAX_FRIENDS)
      return { ok: false, message: `You can have up to ${MAX_FRIENDS} friends.` };
    this.db.prepare('UPDATE friends SET accepted = 1 WHERE a = ? AND b = ?').run(them, me);
    this.onChange([me, them]);
    return { ok: true, message: "You're now friends." };
  }

  /** Decline a request, cancel your own, or end a friendship: all the same to the database. */
  remove(me: string, them: string) {
    this.db
      .prepare('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)')
      .run(me, them, them, me);
    this.dropInvites(me, them);
    this.onChange([me, them]);
  }

  block(me: string, them: string) {
    if (me === them) return;
    this.remove(me, them);
    this.db.prepare('INSERT OR IGNORE INTO blocks (blocker, blocked) VALUES (?, ?)').run(me, them);
    this.onChange([me]);
  }

  unblock(me: string, them: string) {
    this.db.prepare('DELETE FROM blocks WHERE blocker = ? AND blocked = ?').run(me, them);
    this.onChange([me]);
  }

  // ---------- lists

  list(me: string): {
    friends: FriendView[];
    incoming: { name: string; friendCode: string }[];
    outgoing: { name: string; friendCode: string }[];
    blocked: { name: string; friendCode: string }[];
    invites: Invite[];
  } {
    const rows = this.db
      .prepare(
        `SELECT f.a, f.b, f.accepted, acc.id, acc.name, acc.friend_code FROM friends f
         JOIN accounts acc ON acc.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END
         WHERE f.a = ? OR f.b = ? ORDER BY acc.name COLLATE NOCASE`,
      )
      .all(me, me, me) as unknown as {
      a: string;
      accepted: number;
      id: string;
      name: string;
      friend_code: string;
    }[];
    const friends: FriendView[] = [];
    const incoming: { name: string; friendCode: string }[] = [];
    const outgoing: { name: string; friendCode: string }[] = [];
    for (const r of rows) {
      const who = { name: r.name, friendCode: r.friend_code };
      if (r.accepted)
        friends.push({ ...who, online: this.isOnline(r.id), table: this.tables.get(r.id) ?? null });
      else if (r.a === me) outgoing.push(who);
      else incoming.push(who);
    }
    friends.sort((x, y) => Number(y.online) - Number(x.online));
    const blocked = (
      this.db
        .prepare(
          'SELECT acc.name, acc.friend_code FROM blocks b JOIN accounts acc ON acc.id = b.blocked WHERE b.blocker = ?',
        )
        .all(me) as unknown as { name: string; friend_code: string }[]
    ).map((r) => ({ name: r.name, friendCode: r.friend_code }));
    const t = this.now();
    const invites = (this.invites.get(me) ?? []).filter((i) => t - i.at < INVITE_MS);
    return { friends, incoming, outgoing, blocked, invites };
  }

  // ---------- invites

  invite(from: { id: string; name: string; friendCode: string }, to: string, table: string): string | null {
    if (!this.areFriends(from.id, to)) return 'You can only invite friends.';
    const t = this.now();
    const list = (this.invites.get(to) ?? []).filter(
      (i) => t - i.at < INVITE_MS && i.fromCode !== from.friendCode,
    );
    list.push({ from: from.name, fromCode: from.friendCode, table, at: t });
    this.invites.set(to, list.slice(-10));
    this.onChange([to]); // the invite pops up on their screen at once
    return null;
  }

  dismissInvite(me: string, fromCode: string) {
    this.invites.set(
      me,
      (this.invites.get(me) ?? []).filter((i) => i.fromCode !== fromCode),
    );
    this.onChange([me]);
  }

  private dropInvites(a: string, b: string) {
    // invites are keyed by recipient and hold the sender's code; dropping by id needs the codes, so just let them
    // expire unless a friendship is ended: then clear both inboxes of anything from the other
    for (const [me, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const code = (
        this.db.prepare('SELECT friend_code FROM accounts WHERE id = ?').get(other) as
          { friend_code: string } | undefined
      )?.friend_code;
      if (code) this.dismissInvite(me, code);
    }
  }
}
