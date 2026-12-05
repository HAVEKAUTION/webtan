import { describe, expect, it } from 'vitest';
import { openDb } from '../sqlite';
import { AccountStore } from './store';
import { Kept } from './keep';

describe('My islands and rule sets with the account (D261)', () => {
  it('joins each device into one list, keeps kinds apart, and goes with the account', () => {
    const db = openDb(':memory:');
    const store = new AccountStore(db);
    const { account } = store.create('a1', 'Ann', {
      id: 'k1',
      publicKey: new Uint8Array([1]),
      counter: 0,
      transports: [],
    });
    const k = new Kept(db);
    const now = Date.UTC(2026, 11, 5);
    k.merge(account.id, 'islands', [{ id: 'pc', updated: now - 20, data: { name: 'From the PC' } }], now);
    const fromPhone = k.merge(
      account.id,
      'islands',
      [{ id: 'phone', updated: now - 10, data: { name: 'From the phone' } }],
      now,
    );
    expect(fromPhone.map((i) => i.id)).toEqual(['phone', 'pc']);
    expect(k.list(account.id, 'rulesets')).toEqual([]);
    k.merge(account.id, 'islands', [{ id: 'pc', updated: now - 5, deleted: true }], now);
    expect(
      k
        .list(account.id, 'islands')
        .filter((i) => !i.deleted)
        .map((i) => i.id),
    ).toEqual(['phone']);
    store.delete(account.id);
    expect(k.list(account.id, 'islands')).toEqual([]);
  });
});
