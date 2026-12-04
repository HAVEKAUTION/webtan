import { describe, expect, it } from 'vitest';
import { openDb } from '../sqlite';
import { AccountStore } from './store';
import { KEEP, MatchHistory, cleanMatch } from './matches';

const game = (i: number) => ({
  key: `g${i}`,
  date: new Date(Date.UTC(2026, 11, 5, 10, i)).toISOString(),
  placement: 1,
  players: 2,
  points: 10,
  winner: 'Ann',
  names: ['Ann', 'Bot'],
  log: { seed: `s${i}`, actions: [] },
});

describe('recent matches with the account (D253)', () => {
  it('keeps the newest games, each once, and they go with the account', () => {
    const db = openDb(':memory:');
    const store = new AccountStore(db);
    const { account } = store.create('a1', 'Ann', {
      id: 'k1',
      publicKey: new Uint8Array([1]),
      counter: 0,
      transports: [],
    });
    const h = new MatchHistory(db);
    for (let i = 0; i < KEEP + 3; i++) h.add(account.id, cleanMatch(game(i))!);
    h.add(account.id, cleanMatch(game(KEEP + 2))!); // sent twice (two tabs, a retry)
    expect(h.list(account.id).map((g) => g.key)).toEqual(['g7', 'g6', 'g5', 'g4', 'g3']);
    store.delete(account.id);
    expect(h.list(account.id)).toEqual([]);
  });

  it('refuses things that are not a game record', () => {
    expect(cleanMatch(game(1))).not.toBeNull();
    expect(cleanMatch({ ...game(1), placement: 0 })).toBeNull();
    expect(cleanMatch({ ...game(1), date: 'soon' })).toBeNull();
    expect(cleanMatch({ ...game(1), names: Array(9).fill('x') })).toBeNull();
    expect(cleanMatch({ ...game(1), log: 'x'.repeat(10) })).toBeNull();
    expect(cleanMatch({ ...game(1), log: { big: 'x'.repeat(400_000) } })).toBeNull();
  });
});
