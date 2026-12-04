/**
 * Weekly cup runs (D219), in the accounts database. Each finished cup match updates the run of every account at
 * it, from the game the server itself ran, so no client can report a result. One active run per account per cup;
 * a finished run stays for the week's board, and a new one can start straight away.
 */
import type { DatabaseSync } from 'node:sqlite';
import { addToRun, cupOutcome, type CupOutcome, type CupRun } from '@webtan/protocol';

export interface CupRunRow extends CupRun {
  id: number;
}

export interface CupBoardRow {
  name: string;
  friendCode: string;
  wins: number;
  losses: number;
  games: number;
}

export class CupStore {
  constructor(
    private db: DatabaseSync,
    private now: () => number = Date.now,
  ) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS cup_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        cup TEXT NOT NULL,
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        games INTEGER NOT NULL DEFAULT 0,
        done INTEGER NOT NULL DEFAULT 0,
        updated INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS cup_runs_by_cup ON cup_runs (cup, done);
    `);
  }

  private row(r: Record<string, unknown> | undefined): CupRunRow | null {
    if (!r) return null;
    return {
      id: Number(r.id),
      wins: Number(r.wins),
      losses: Number(r.losses),
      games: Number(r.games),
      done: Number(r.done) === 1,
    };
  }

  /** The account's run in progress for this cup, if any. */
  active(accountId: string, cup: string): CupRunRow | null {
    return this.row(
      this.db
        .prepare(
          'SELECT * FROM cup_runs WHERE account_id = ? AND cup = ? AND done = 0 ORDER BY id DESC LIMIT 1',
        )
        .get(accountId, cup) as Record<string, unknown> | undefined,
    );
  }

  /** The account's run in progress, starting a new one when there is none. */
  activeOrNew(accountId: string, cup: string): CupRunRow {
    const a = this.active(accountId, cup);
    if (a) return a;
    this.db
      .prepare('INSERT INTO cup_runs (account_id, cup, updated) VALUES (?, ?, ?)')
      .run(accountId, cup, this.now());
    return this.active(accountId, cup)!;
  }

  /** The account's best run this cup (most wins, then fewest losses). */
  best(accountId: string, cup: string): CupRunRow | null {
    return this.row(
      this.db
        .prepare(
          'SELECT * FROM cup_runs WHERE account_id = ? AND cup = ? AND games > 0 ORDER BY wins DESC, losses ASC, id ASC LIMIT 1',
        )
        .get(accountId, cup) as Record<string, unknown> | undefined,
    );
  }

  /**
   * A cup match ended: each seat's outcome goes on that account's active run (a run that was somehow finished
   * meanwhile is left alone). Returns the new run per seat, in seat order.
   */
  record(
    cup: string,
    seats: { accountId: string; place: number; abandoned: boolean }[],
  ): { outcome: CupOutcome; run: CupRun }[] {
    return seats.map((s) => {
      const outcome = cupOutcome(s.place, s.abandoned);
      const run = this.active(s.accountId, cup);
      if (!run) return { outcome, run: { wins: 0, losses: 0, games: 0, done: true } };
      const next = addToRun(run, outcome);
      this.db
        .prepare('UPDATE cup_runs SET wins = ?, losses = ?, games = ?, done = ?, updated = ? WHERE id = ?')
        .run(next.wins, next.losses, next.games, next.done ? 1 : 0, this.now(), run.id);
      return { outcome, run: next };
    });
  }

  /** The week's board: each player's best run, best first (ties: fewer losses, then whoever got there first). */
  top(cup: string, n = 50): CupBoardRow[] {
    return this.db
      .prepare(
        `SELECT a.name AS name, a.friend_code AS friendCode, r.wins AS wins, r.losses AS losses, r.games AS games
         FROM cup_runs r JOIN accounts a ON a.id = r.account_id
         WHERE r.cup = ? AND r.games > 0 AND r.id = (
           SELECT r2.id FROM cup_runs r2 WHERE r2.account_id = r.account_id AND r2.cup = r.cup AND r2.games > 0
           ORDER BY r2.wins DESC, r2.losses ASC, r2.updated ASC LIMIT 1)
         ORDER BY r.wins DESC, r.losses ASC, r.updated ASC LIMIT ?`,
      )
      .all(cup, n) as unknown as CupBoardRow[];
  }
}
