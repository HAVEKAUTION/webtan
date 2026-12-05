/**
 * Reporting players (RELEASE_PLAN 1.6, D163). A signed-in player reports another from their player card: a reason
 * and an optional note. The owner (accounts listed in OWNER_FRIEND_CODES on the server) sees open reports in
 * Profile > Account and can dismiss one, reset a bad name, or ban the player from ranked. Nothing is automatic:
 * people decide. Its own HTTP routes, so api.ts stays small.
 */
import { randomBytes } from 'node:crypto';
import type { HttpReq, HttpRes } from '../http';
import type { Db } from '../db';
import type { Account, AccountStore } from './store';

export const REPORT_REASONS = ['name', 'cheating', 'abuse', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_ACTIONS = ['dismiss', 'resetName', 'rankedBan', 'rankedUnban'] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];
/** Cards given net to one other player in a ranked game that count as lopsided, and such games before a flag (D170). */
export const LOPSIDED_CARDS = 4;
export const FLAG_GAMES = 3;

export interface CollusionFlag {
  a: { id: string; name: string; friendCode: string };
  b: { id: string; name: string; friendCode: string };
  games: number;
  cards: number;
}
/** Most reports one player may file in a day. */
export const REPORTS_PER_DAY = 10;

export interface ReportRow {
  id: string;
  created: number;
  reason: ReportReason;
  note: string;
  reporter: { name: string; friendCode: string };
  target: { id: string; name: string; friendCode: string; rankedBanned: boolean; reports: number };
}

export class Reports {
  constructor(
    private db: Db,
    private now: () => number = Date.now,
  ) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        target_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        note TEXT NOT NULL,
        created INTEGER NOT NULL,
        closed INTEGER
      );
      CREATE INDEX IF NOT EXISTS reports_open ON reports(closed, created);
      CREATE TABLE IF NOT EXISTS collusion (
        a TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        b TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        games INTEGER NOT NULL,
        cards INTEGER NOT NULL,
        last INTEGER NOT NULL,
        cleared INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (a, b)
      );
      CREATE TABLE IF NOT EXISTS ranked_bans (
        account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        since INTEGER NOT NULL
      );
    `);
  }

  /** File a report; a message for the reporter if it can't be. Reporting the same player twice a day is one report. */
  add(reporterId: string, targetId: string, reason: string, note: string): string | null {
    if (reporterId === targetId) return "You can't report yourself.";
    if (!(REPORT_REASONS as readonly string[]).includes(reason)) return 'Pick a reason.';
    const day = this.now() - 86_400_000;
    const filed = this.db
      .prepare('SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? AND created > ?')
      .get(reporterId, day) as { n: number };
    if (filed.n >= REPORTS_PER_DAY) return "You've sent a lot of reports today. Try again tomorrow.";
    const dup = this.db
      .prepare('SELECT 1 FROM reports WHERE reporter_id = ? AND target_id = ? AND created > ?')
      .get(reporterId, targetId, day);
    if (dup) return null; // already reported: quietly the same
    this.db
      .prepare(
        'INSERT INTO reports (id, reporter_id, target_id, reason, note, created) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(randomBytes(8).toString('hex'), reporterId, targetId, reason, note.slice(0, 300), this.now());
    return null;
  }

  /** Open reports, newest first, with how many open reports each target has. */
  open(limit = 100): ReportRow[] {
    const rows = this.db
      .prepare(
        `SELECT r.id, r.created, r.reason, r.note,
                a.name AS rName, a.friend_code AS rCode,
                t.id AS tId, t.name AS tName, t.friend_code AS tCode,
                (SELECT COUNT(*) FROM reports x WHERE x.target_id = r.target_id AND x.closed IS NULL) AS tReports,
                (SELECT 1 FROM ranked_bans b WHERE b.account_id = r.target_id) AS banned
         FROM reports r JOIN accounts a ON a.id = r.reporter_id JOIN accounts t ON t.id = r.target_id
         WHERE r.closed IS NULL ORDER BY r.created DESC LIMIT ?`,
      )
      .all(limit) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      created: Number(r.created),
      reason: r.reason as ReportReason,
      note: String(r.note),
      reporter: { name: String(r.rName), friendCode: String(r.rCode) },
      target: {
        id: String(r.tId),
        name: String(r.tName),
        friendCode: String(r.tCode),
        rankedBanned: !!r.banned,
        reports: Number(r.tReports),
      },
    }));
  }

  /** The owner's decision on a report. Acting on a player closes every open report about them. */
  act(reportId: string, action: string, store: AccountStore): string | null {
    if (!(REPORT_ACTIONS as readonly string[]).includes(action)) return 'Unknown action.';
    const r = this.db.prepare('SELECT target_id FROM reports WHERE id = ?').get(reportId) as
      { target_id: string } | undefined;
    if (!r) return 'No such report.';
    const target = r.target_id;
    if (action === 'dismiss') {
      this.db.prepare('UPDATE reports SET closed = ? WHERE id = ?').run(this.now(), reportId);
      return null;
    }
    if (action === 'resetName') store.setName(target, `Player ${target.slice(-4).toUpperCase()}`);
    if (action === 'rankedBan')
      this.db
        .prepare('INSERT OR IGNORE INTO ranked_bans (account_id, since) VALUES (?, ?)')
        .run(target, this.now());
    if (action === 'rankedUnban') this.db.prepare('DELETE FROM ranked_bans WHERE account_id = ?').run(target);
    this.db
      .prepare('UPDATE reports SET closed = ? WHERE target_id = ? AND closed IS NULL')
      .run(this.now(), target);
    return null;
  }

  /**
   * Anti-collusion (RELEASE_PLAN 2.5, D170): after a ranked game, note each pair where one player gave the other
   * LOPSIDED_CARDS or more cards net in trades. `net`: [giver seat, taker seat, net cards].
   */
  noteRankedTrades(accounts: string[], net: [number, number, number][]) {
    for (const [from, to, cards] of net) {
      if (cards < LOPSIDED_CARDS || !accounts[from] || !accounts[to]) continue;
      const [a, b] = [accounts[from], accounts[to]].sort() as [string, string];
      this.db
        .prepare(
          `INSERT INTO collusion (a, b, games, cards, last) VALUES (?, ?, 1, ?, ?)
           ON CONFLICT(a, b) DO UPDATE SET games = games + 1, cards = cards + excluded.cards, last = excluded.last`,
        )
        .run(a, b, cards, this.now());
    }
  }

  /** Pairs lopsided in FLAG_GAMES or more ranked games since the owner last cleared them. */
  flags(): CollusionFlag[] {
    const rows = this.db
      .prepare(
        `SELECT c.a, c.b, c.games - c.cleared AS games, c.cards,
                x.name AS an, x.friend_code AS ac, y.name AS bn, y.friend_code AS bc
         FROM collusion c JOIN accounts x ON x.id = c.a JOIN accounts y ON y.id = c.b
         WHERE c.games - c.cleared >= ? ORDER BY c.last DESC LIMIT 50`,
      )
      .all(FLAG_GAMES) as Record<string, unknown>[];
    return rows.map((r) => ({
      a: { id: String(r.a), name: String(r.an), friendCode: String(r.ac) },
      b: { id: String(r.b), name: String(r.bn), friendCode: String(r.bc) },
      games: Number(r.games),
      cards: Number(r.cards),
    }));
  }

  /** The owner looked at a flagged pair: clear it, or ban both from ranked. */
  actOnFlag(a: string, b: string, action: string): string | null {
    if (!this.db.prepare('SELECT 1 FROM collusion WHERE a = ? AND b = ?').get(a, b)) return 'No such flag.';
    if (action === 'banBoth')
      for (const id of [a, b])
        this.db
          .prepare('INSERT OR IGNORE INTO ranked_bans (account_id, since) VALUES (?, ?)')
          .run(id, this.now());
    else if (action !== 'clear') return 'Unknown action.';
    this.db.prepare('UPDATE collusion SET cleared = games WHERE a = ? AND b = ?').run(a, b);
    return null;
  }

  rankedBanned(accountId: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM ranked_bans WHERE account_id = ?').get(accountId);
  }

  /** /api/reports (file one) and /api/admin/reports (owner). False when the path isn't ours. */
  async handle(
    req: HttpReq,
    res: HttpRes,
    ctx: {
      me: Account | null;
      store: AccountStore;
      owners: Set<string>;
      take: (key: string) => boolean;
      body: () => Promise<unknown>;
    },
  ): Promise<boolean> {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path !== '/api/reports' && !path.startsWith('/api/admin/reports') && path !== '/api/admin/flags')
      return false;
    const send = (status: number, value: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    const { me } = ctx;
    if (!me) return (send(401, { error: 'Sign in first.' }), true);
    if (path === '/api/reports' && req.method === 'POST') {
      if (!ctx.take(`report:${me.id}`)) return (send(429, { error: 'Slow down a little.' }), true);
      const b = (await ctx.body()) as { friendCode?: unknown; reason?: unknown; note?: unknown } | null;
      const target = typeof b?.friendCode === 'string' ? ctx.store.byFriendCode(b.friendCode) : null;
      if (!target) return (send(404, { error: 'No player with that code.' }), true);
      const why = this.add(
        me.id,
        target.id,
        String(b?.reason ?? ''),
        typeof b?.note === 'string' ? b.note : '',
      );
      return (why ? send(400, { error: why }) : send(200, { ok: true }), true);
    }
    // owner only from here on; others are told nothing exists
    if (!ctx.owners.has(me.friendCode)) return (send(404, { error: 'Not found.' }), true);
    const all = () => ({ reports: this.open(), flags: this.flags() });
    if (path === '/api/admin/reports' && req.method === 'GET') return (send(200, all()), true);
    if (path === '/api/admin/flags' && req.method === 'POST') {
      const b = (await ctx.body()) as { a?: unknown; b?: unknown; action?: unknown } | null;
      const why = this.actOnFlag(String(b?.a ?? ''), String(b?.b ?? ''), String(b?.action ?? ''));
      return (why ? send(400, { error: why }) : send(200, all()), true);
    }
    const one = /^\/api\/admin\/reports\/([0-9a-f]{16})$/.exec(path);
    if (one && req.method === 'POST') {
      const b = (await ctx.body()) as { action?: unknown } | null;
      const why = this.act(one[1]!, String(b?.action ?? ''), ctx.store);
      return (why ? send(400, { error: why }) : send(200, all()), true);
    }
    return (send(404, { error: 'Not found.' }), true);
  }
}

/** OWNER_FRIEND_CODES="ABCD1234,EFGH5678": the accounts that can see and act on reports. */
const list = (raw: string | undefined) =>
  (raw ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

/**
 * The game's owners (owner panel, report inbox, gifts), set on the server only, never in code: by friend code
 * (OWNER_FRIEND_CODES) and, since D265, by Discord account (OWNER_DISCORD_IDS), so the owner stays the owner on
 * whichever account their Discord sign-in uses. `has(friendCode)` everywhere, as before.
 */
export class Owners extends Set<string> {
  constructor(
    codes: string[],
    private discordIds: Set<string> = new Set(),
    private discordOf: (friendCode: string) => string | null = () => null,
  ) {
    super(codes);
  }
  override has(friendCode: string): boolean {
    if (super.has(friendCode)) return true;
    if (!this.discordIds.size) return false;
    const d = this.discordOf(friendCode);
    return !!d && this.discordIds.has(d);
  }
}

export const readOwners = (
  raw: string | undefined,
  discordRaw?: string,
  discordOf?: (friendCode: string) => string | null,
) => new Owners(list(raw), new Set(list(discordRaw)), discordOf);

/** Net cards each player gave another in completed trades this game: [giver, taker, cards], givers only (D170). */
export function lopsidedTrades(events: readonly { type: string }[]): [number, number, number][] {
  const sum = (c?: object) => Object.values(c ?? {}).reduce((x: number, y) => x + Number(y), 0);
  const net = new Map<string, number>(); // "a>b": cards a gave b, net
  const add = (x: number, y: number, v: number) => net.set(`${x}>${y}`, (net.get(`${x}>${y}`) ?? 0) + v);
  for (const ev of events) {
    const e = ev as { type: string; from?: number; with?: number; give?: object; get?: object };
    if (e.type !== 'TradeCompleted' || e.from === undefined || e.with === undefined) continue;
    const d = sum(e.give) - sum(e.get); // the proposer gave this many more than they got
    add(e.from, e.with, d);
    add(e.with, e.from, -d);
  }
  return [...net].flatMap(([k, v]) => {
    const [a, b] = k.split('>').map(Number) as [number, number];
    return v > 0 ? [[a, b, v] as [number, number, number]] : [];
  });
}
