import { describe, expect, it } from 'vitest';
import { openDb } from '../sqlite';
import { AccountStore, newAccountId } from './store';
import { Friends } from './friends';
import { RankedStore } from '../ranked/store';
import { freshStart, planFreshStart } from './freshStart';
import { importData } from '../admin';

function setup() {
  const db = openDb(':memory:');
  const store = new AccountStore(db);
  const friends = new Friends(db);
  new RankedStore(db);
  const make = (name: string) =>
    store.create(newAccountId(), name, {
      id: `k-${name}`,
      publicKey: new Uint8Array([1, 2]),
      counter: 0,
      transports: [],
    }).account;
  return { db, store, friends, make };
}

describe('the fresh start before launch (D274)', () => {
  it('looking changes nothing; doing it keeps only the named accounts and their friendship', () => {
    const { db, store, friends, make } = setup();
    const ri = make('riannaj');
    const td = make('tdQau');
    const test = make('Tester');
    friends.request(ri.id, td.id);
    friends.accept(td.id, ri.id);
    friends.request(test.id, ri.id);
    db.prepare('INSERT INTO ratings (account_id, rating) VALUES (?, 1200), (?, 1300)').run(ri.id, test.id);

    const plan = planFreshStart(db, [ri.friendCode, td.friendCode]);
    expect(plan.keep.map((k) => k.name)).toEqual(['riannaj', 'tdQau']);
    expect(plan.remove.map((k) => k.name)).toEqual(['Tester']);
    expect(store.byFriendCode(test.friendCode)).toBeTruthy(); // only looked

    const r = freshStart(db, [ri.friendCode, td.friendCode]);
    expect(r.ok).toBe(true);
    expect(store.byFriendCode(test.friendCode)).toBeFalsy();
    expect(store.byFriendCode(ri.friendCode)).toBeTruthy();
    expect(friends.areFriends(ri.id, td.id)).toBe(true);
    expect(friends.list(ri.id).incoming).toEqual([]); // the tester's request went with them
    expect((db.prepare('SELECT COUNT(*) AS n FROM ratings').get() as { n: number }).n).toBe(0);
  });

  it('refuses when a kept code matches nobody, and changes nothing', () => {
    const { db, store, make } = setup();
    const a = make('Ann');
    const r = freshStart(db, ['ZZZZZZZZ']);
    expect(r.ok).toBe(false);
    expect(store.byFriendCode(a.friendCode)).toBeTruthy();
  });

  it('the backup it returns brings everything back into an empty server', () => {
    const { db, make } = setup();
    const ri = make('riannaj');
    make('Tester');
    const r = freshStart(db, [ri.friendCode]);
    if (!r.ok) throw new Error(r.error);
    const fresh = setup();
    const files = { write: () => {} } as unknown as Parameters<typeof importData>[1];
    expect(importData(fresh.db, files, r.backup)).toBeNull();
    const names = (
      fresh.db.prepare('SELECT name FROM accounts ORDER BY name').all() as { name: string }[]
    ).map((x) => x.name);
    expect(names).toEqual(['Tester', 'riannaj']);
  });
});
