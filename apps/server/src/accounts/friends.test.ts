import { openDb } from '../sqlite';
import { describe, expect, it } from 'vitest';
import { AccountStore, newAccountId } from './store';
import { Friends } from './friends';

function setup() {
  const store = new AccountStore(openDb(':memory:'));
  let t = 1_000_000;
  const friends = new Friends(store.db, () => t);
  const make = (name: string) => {
    const id = newAccountId();
    const { account } = store.create(id, name, {
      id: `k-${id}`,
      publicKey: new Uint8Array([1]),
      counter: 0,
      transports: [],
    });
    return account;
  };
  return { store, friends, make, tick: (ms: number) => (t += ms) };
}

describe('friends (ROADMAP: friends list)', () => {
  it('a request then an accept makes friends; asking back accepts', () => {
    const { friends, make } = setup();
    const a = make('Ann');
    const b = make('Bob');
    expect(friends.request(a.id, b.id).ok).toBe(true);
    expect(friends.list(b.id).incoming.map((x) => x.name)).toEqual(['Ann']);
    expect(friends.list(a.id).outgoing.map((x) => x.name)).toEqual(['Bob']);
    expect(friends.request(b.id, a.id)).toMatchObject({ ok: true, message: "You're now friends." });
    expect(friends.areFriends(a.id, b.id)).toBe(true);
    expect(friends.request(a.id, a.id).ok).toBe(false);
  });

  it('a block is silent and total: no requests, no friendship, looks like a wrong code', () => {
    const { friends, make } = setup();
    const a = make('Ann');
    const b = make('Bob');
    friends.request(a.id, b.id);
    friends.accept(b.id, a.id);
    friends.block(b.id, a.id);
    expect(friends.areFriends(a.id, b.id)).toBe(false);
    expect(friends.request(a.id, b.id)).toEqual({ ok: false, message: 'No player with that code.' });
    expect(friends.invite(a, b.id, 'ABCDE')).not.toBeNull();
    expect(friends.list(b.id).blocked.map((x) => x.name)).toEqual(['Ann']);
    friends.unblock(b.id, a.id);
    expect(friends.request(a.id, b.id).ok).toBe(true);
  });

  it('online shows to friends; invites only between friends and expire', () => {
    const { friends, make, tick } = setup();
    const a = make('Ann');
    const b = make('Bob');
    expect(friends.invite(a, b.id, 'ABCDE')).toBe('You can only invite friends.');
    friends.request(a.id, b.id);
    friends.accept(b.id, a.id);
    friends.atTable(a.id, 'ABCDE');
    expect(friends.list(b.id).friends[0]).toMatchObject({ name: 'Ann', online: true, table: 'ABCDE' });
    expect(friends.invite(a, b.id, 'ABCDE')).toBeNull();
    expect(friends.list(b.id).invites).toHaveLength(1);
    friends.atTable(a.id, null);
    tick(11 * 60_000);
    expect(friends.list(b.id).invites).toHaveLength(0);
    expect(friends.list(b.id).friends[0]!.online).toBe(false);
  });

  it('deleting an account removes its friendships', () => {
    const { store, friends, make } = setup();
    const a = make('Ann');
    const b = make('Bob');
    friends.request(a.id, b.id);
    friends.accept(b.id, a.id);
    store.delete(a.id);
    expect(friends.list(b.id).friends).toEqual([]);
  });
});
