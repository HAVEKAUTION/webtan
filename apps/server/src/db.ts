/**
 * The database the server's stores use (D245), kept to the small part of SQLite they need, so the same stores run
 * on the home server (Node's built-in SQLite, a `DatabaseSync` fits this as it is) and on Cloudflare (a Durable
 * Object's SQLite storage, through `durableDb` below).
 */
export type SqlValue = string | number | bigint | null | Uint8Array;

export interface Statement {
  get(...params: SqlValue[]): unknown;
  all(...params: SqlValue[]): unknown[];
  run(...params: SqlValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

export interface Db {
  exec(sql: string): void;
  prepare(sql: string): Statement;
  /** Cloudflare's own transactions (SQL BEGIN is refused there); Node uses BEGIN/COMMIT. */
  transactionSync?<T>(fn: () => T): T;
}

/** Runs `fn` as one transaction: everything or nothing. */
export function inTransaction<T>(db: Db, fn: () => T): T {
  if (db.transactionSync) return db.transactionSync(fn);
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** The part of a Durable Object's `ctx.storage.sql` and `ctx.storage` we use (Cloudflare's SqlStorage). */
export interface SqlCursor {
  toArray(): Record<string, unknown>[];
}
export interface DurableSql {
  exec(query: string, ...bindings: unknown[]): SqlCursor;
}

/**
 * A Durable Object's SQLite as a `Db`. Differences it hides: PRAGMA lines are dropped (Cloudflare manages the
 * journal, and enforces foreign keys itself); there are no prepared statements, so each call runs the query;
 * `changes` and `lastInsertRowid` are asked of SQLite straight after the write, in the same synchronous step.
 */
export function durableDb(sql: DurableSql, transactionSync: <T>(fn: () => T) => T): Db {
  const one = (q: string) => sql.exec(q).toArray()[0] ?? {};
  return {
    exec(text) {
      const kept = text
        .split('\n')
        .filter((l) => !/^\s*PRAGMA\b/i.test(l))
        .join('\n');
      if (kept.trim()) sql.exec(kept);
    },
    prepare(q) {
      return {
        get: (...p) => sql.exec(q, ...p).toArray()[0],
        all: (...p) => sql.exec(q, ...p).toArray(),
        run: (...p) => {
          sql.exec(q, ...p).toArray();
          const r = one('SELECT changes() AS c, last_insert_rowid() AS id') as { c?: number; id?: number };
          return { changes: r.c ?? 0, lastInsertRowid: r.id ?? 0 };
        },
      };
    },
    transactionSync: (fn) => transactionSync(fn),
  };
}
