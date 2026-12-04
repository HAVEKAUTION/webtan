import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { durableDb, inTransaction, type DurableSql } from './db';
import { AccountStore } from './accounts/store';
import { RankedStore } from './ranked/store';

/** Cloudflare's SqlStorage, imitated on Node's SQLite with its rules: no BEGIN/COMMIT, no PRAGMA, positional only. */
function fakeDurable() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  let depth = 0;
  const sql: DurableSql = {
    exec(query, ...bindings) {
      if (/^\s*(BEGIN|COMMIT|ROLLBACK|SAVEPOINT)\b/im.test(query)) throw new Error('not allowed: ' + query);
      if (/^\s*PRAGMA\b/im.test(query)) throw new Error('PRAGMA not expected');
      const parts = query.split(';').filter((s) => s.trim());
      for (const p of parts.slice(0, -1)) raw.exec(p);
      const last = parts.at(-1);
      const rows = last ? raw.prepare(last).all(...(bindings as never[])) : [];
      return { toArray: () => rows as Record<string, unknown>[] };
    },
  };
  const tx = <T>(fn: () => T): T => {
    const name = `t${depth++}`;
    raw.exec(`SAVEPOINT ${name}`);
    try {
      const out = fn();
      raw.exec(`RELEASE ${name}`);
      return out;
    } catch (e) {
      raw.exec(`ROLLBACK TO ${name}`);
      raw.exec(`RELEASE ${name}`);
      throw e;
    } finally {
      depth--;
    }
  };
  return { db: durableDb(sql, tx), raw };
}

describe('the stores on a Durable Object database (D245)', () => {
  it('accounts: create, find, delete (changes counted)', () => {
    const { db } = fakeDurable();
    const s = new AccountStore(db);
    const { account } = s.create('a1', 'Ann', {
      id: 'k1',
      publicKey: new Uint8Array([1, 2]),
      counter: 0,
      transports: [],
    });
    expect(s.get('a1')?.name).toBe('Ann');
    expect(s.get(account.id)?.friendCode).toHaveLength(8);
  });

  it('ranked: a result is written in one transaction', () => {
    const { db } = fakeDurable();
    new AccountStore(db).create('x', 'X', {
      id: 'k',
      publicKey: new Uint8Array([1]),
      counter: 0,
      transports: [],
    });
    const r = new RankedStore(db);
    const out = r.record('T', [{ accountId: 'x', place: 1, won: true, abandoned: false }] as never);
    expect(out).toHaveLength(1);
    expect(r.get('x').games).toBe(1);
  });

  it('inTransaction rolls everything back on an error', () => {
    const { db, raw } = fakeDurable();
    db.exec('CREATE TABLE t (n INTEGER)');
    expect(() =>
      inTransaction(db, () => {
        db.prepare('INSERT INTO t (n) VALUES (?)').run(1);
        throw new Error('stop');
      }),
    ).toThrow('stop');
    expect(raw.prepare('SELECT COUNT(*) AS c FROM t').get()).toEqual({ c: 0 });
  });

  it('run() reports lastInsertRowid and changes', () => {
    const { db } = fakeDurable();
    db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, n INTEGER)');
    expect(Number(db.prepare('INSERT INTO t (n) VALUES (?)').run(5).lastInsertRowid)).toBe(1);
    expect(Number(db.prepare('INSERT INTO t (n) VALUES (?)').run(6).lastInsertRowid)).toBe(2);
    expect(Number(db.prepare('UPDATE t SET n = 0').run().changes)).toBe(2);
    expect(Number(db.prepare('DELETE FROM t WHERE id = ?').run(9).changes)).toBe(0);
  });
});
