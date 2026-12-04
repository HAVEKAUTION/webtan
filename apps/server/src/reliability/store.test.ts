import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ReliabilityStore } from './store';

function store() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE accounts (id TEXT PRIMARY KEY)');
  for (const id of ['a', 'b']) db.prepare('INSERT INTO accounts VALUES (?)').run(id);
  return new ReliabilityStore(db);
}

describe('reliability mark (D227)', () => {
  it('shows after 5 games; leaving lowers it; a game the host ends early counts for nobody seated', () => {
    const r = store();
    for (let i = 0; i < 4; i++) {
      r.started(['a', 'b']);
      r.finished(['a', 'b']);
    }
    expect(r.get('a').percent).toBeNull();
    r.started(['a', 'b']);
    r.finished(['a']); // b left
    expect(r.get('a')).toMatchObject({ started: 5, finished: 5, percent: 100, band: 'steady' });
    expect(r.get('b')).toMatchObject({ percent: 80, band: 'fair' });
    r.started(['a', 'b']);
    r.cancelled(['a', 'b']); // the host ended it
    expect(r.get('a').started).toBe(5);
    expect(r.get('nobody')).toMatchObject({ started: 0, percent: null });
  });
});
