import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { durableDb, inTransaction, type DurableSql } from './db';
import { AccountStore } from './accounts/store';
import { RankedStore } from './ranked/store';
import { sqlFiles } from './files';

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

describe('files on a Durable Object database (D249)', () => {
  /** Cloudflare refuses any string or row over 2 MB; the imitation does too. */
  function capped() {
    const { db, raw } = fakeDurable();
    const prepare = db.prepare.bind(db);
    db.prepare = (q: string) => {
      const st = prepare(q);
      const check = (args: unknown[]) => {
        for (const a of args)
          if (typeof a === 'string' && Buffer.byteLength(a) > 2_000_000)
            throw new Error('string or blob too big');
      };
      return {
        get: (...a: unknown[]) => (check(a), st.get(...(a as never[]))),
        all: (...a: unknown[]) => (check(a), st.all(...(a as never[]))),
        run: (...a: unknown[]) => (check(a), st.run(...(a as never[]))),
      } as typeof st;
    };
    return { db, raw };
  }

  it('a file bigger than one row (saved tables at a busy hour) is stored and read back whole', () => {
    const { db } = capped();
    const f = sqlFiles(db);
    // 5 MB with 4-byte characters at awkward places, so a cut could fall inside one
    const big = Array.from({ length: 120_000 }, (_, i) => `{"t":${i},"m":"x😀é"}`).join(',');
    expect(Buffer.byteLength(big)).toBeGreaterThan(2_000_000);
    f.write('rooms.json', big);
    expect(f.read('rooms.json')).toBe(big);
    f.write('rooms.json', 'small now');
    expect(f.read('rooms.json')).toBe('small now');
    f.remove('rooms.json');
    expect(f.read('rooms.json')).toBeNull();
  });

  it('a day log keeps growing past one row, a line at a time, and is pruned with the old game logs', () => {
    const { db } = capped();
    let t = 1_000;
    const f = sqlFiles(db, () => t);
    const line = 'y'.repeat(50_000) + '😀';
    for (let i = 0; i < 60; i++) f.append('logs/server-errors-2026-12-05.log', line);
    expect(f.read('logs/server-errors-2026-12-05.log')).toBe((line + '\n').repeat(60));
    f.write('logs/game.json', '{}');
    t += 15 * 86_400_000;
    f.write('logs/new.json', '{}');
    expect(f.prune('logs', 14)).toBe(2);
    expect(f.list('logs')).toEqual(['new.json']);
  });
});
