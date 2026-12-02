/**
 * Ranked records (D148), in the accounts database: one rating row per player who has played ranked, every
 * abandon (for the cooldown), and every finished ranked game. Results are counted here on the server from the
 * game the server itself ran, so no client can report a fake result.
 */
import type { DatabaseSync } from 'node:sqlite';
import { START_RATING, cooldownMs, rate } from './rating';

const DAY = 86_400_000;

export interface RankedRecord {
  rating: number;
  games: number;
  wins: number;
  abandons: number;
  /** Not allowed into ranked games before this time (ms); 0 = free. */
  bannedUntil: number;
}

export interface SeatResult {
  accountId: string;
  place: number;
  won: boolean;
  abandoned: boolean;
}

export class RankedStore {
  constructor(
    private db: DatabaseSync,
    private now: () => number = Date.now,
  ) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ratings (
        account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        rating INTEGER NOT NULL,
        games INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        abandons INTEGER NOT NULL DEFAULT 0,
        banned_until INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS ranked_abandons (
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ranked_matches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        finished INTEGER NOT NULL,
        table_code TEXT NOT NULL,
        result TEXT NOT NULL
      );
    `);
  }

  get(accountId: string): RankedRecord {
    const r = this.db
      .prepare('SELECT rating, games, wins, abandons, banned_until FROM ratings WHERE account_id = ?')
      .get(accountId) as
      { rating: number; games: number; wins: number; abandons: number; banned_until: number } | undefined;
    return r
      ? { rating: r.rating, games: r.games, wins: r.wins, abandons: r.abandons, bannedUntil: r.banned_until }
      : { rating: START_RATING, games: 0, wins: 0, abandons: 0, bannedUntil: 0 };
  }

  /**
   * The leaderboard: the best `n` ratings among players with at least `minGames` ranked games (fewer and a
   * rating is still settling).
   */
  top(
    n = 50,
    minGames = 3,
  ): { name: string; friendCode: string; rating: number; games: number; wins: number }[] {
    return this.db
      .prepare(
        `SELECT a.name AS name, a.friend_code AS friendCode, r.rating AS rating, r.games AS games, r.wins AS wins
         FROM ratings r JOIN accounts a ON a.id = r.account_id
         WHERE r.games >= ? ORDER BY r.rating DESC, r.games DESC LIMIT ?`,
      )
      .all(minGames, n) as {
      name: string;
      friendCode: string;
      rating: number;
      games: number;
      wins: number;
    }[];
  }

  /** Why these players can't start a ranked game now, or null. `names` label each account in the message. */
  check(accountIds: string[], names: string[]): string | null {
    const t = this.now();
    for (const [i, id] of accountIds.entries()) {
      const until = this.get(id).bannedUntil;
      if (until > t) {
        const mins = Math.ceil((until - t) / 60_000);
        return `${names[i]} left a ranked game recently and can play ranked again in ${mins} minute${mins > 1 ? 's' : ''}.`;
      }
    }
    return null;
  }

  /** Counts a finished (or abandoned) ranked game: new ratings, records and cooldowns, in one transaction. */
  record(code: string, seats: SeatResult[]): { before: number; after: number }[] {
    const t = this.now();
    const before = seats.map((s) => this.get(s.accountId));
    const after = rate(
      seats.map((s, i) => ({ rating: before[i]!.rating, games: before[i]!.games, place: s.place })),
    );
    const upsert = this.db.prepare(`
      INSERT INTO ratings (account_id, rating, games, wins, abandons, banned_until) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(account_id) DO UPDATE SET rating = excluded.rating, games = excluded.games, wins = excluded.wins,
        abandons = excluded.abandons, banned_until = excluded.banned_until`);
    this.db.exec('BEGIN');
    try {
      seats.forEach((s, i) => {
        const b = before[i]!;
        let banned = b.bannedUntil;
        if (s.abandoned) {
          this.db.prepare('INSERT INTO ranked_abandons (account_id, at) VALUES (?, ?)').run(s.accountId, t);
          const today = (
            this.db
              .prepare('SELECT COUNT(*) AS n FROM ranked_abandons WHERE account_id = ? AND at > ?')
              .get(s.accountId, t - DAY) as { n: number }
          ).n;
          banned = Math.max(banned, t + cooldownMs(today));
        }
        upsert.run(
          s.accountId,
          after[i]!,
          b.games + 1,
          b.wins + (s.won ? 1 : 0),
          b.abandons + (s.abandoned ? 1 : 0),
          banned,
        );
      });
      this.db
        .prepare('INSERT INTO ranked_matches (finished, table_code, result) VALUES (?, ?, ?)')
        .run(
          t,
          code,
          JSON.stringify(seats.map((s, i) => ({ ...s, before: before[i]!.rating, after: after[i] }))),
        );
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return seats.map((_, i) => ({ before: before[i]!.rating, after: after[i]! }));
  }
}
