import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { Rng, actorsFor, heuristicBot, legalActions, seedRng, viewFor } from '@webtan/engine';
import { CUP_MAX_LOSSES, weeklyCup } from '@webtan/protocol';
import { Room } from '../room';
import { CupStore } from './store';

const IDS = ['ann', 'ben', 'cat', 'dan'];
let rooms: Room[] = [];
afterEach(() => {
  for (const r of rooms) r.dispose();
  rooms = [];
});

function db() {
  const d = new DatabaseSync(':memory:');
  d.exec('CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT, friend_code TEXT)');
  for (const id of IDS)
    d.prepare('INSERT INTO accounts VALUES (?, ?, ?)').run(`acct-${id}`, id.toUpperCase(), id);
  return d;
}

const CUP = weeklyCup(Date.UTC(2026, 11, 2));

describe('weekly cup (D219)', () => {
  it('a matchmade cup table plays the cup map and rules, and the result goes on each run', () => {
    const store = new CupStore(db());
    for (const id of IDS) store.activeOrNew(`acct-${id}`, CUP.id);
    const room = new Room(() => {}, 'CUPPY', {
      check: () => null,
      record: () => [],
      cup: (cup, seats) => store.record(cup, seats),
    });
    rooms.push(room);
    room.reserve(
      IDS.map((id) => `acct-${id}`),
      CUP,
    );
    for (const id of IDS)
      room.join({ id, name: id, connected: true, send: () => {}, eventCursor: 0, accountId: `acct-${id}` });
    expect(room.game).not.toBeNull();
    const o = room.lobbyState().options;
    expect(o.cup).toBe(CUP.id);
    expect(o.mapKind).toBe(CUP.mapKind);
    expect(o.ranked).toBe(false);
    expect(room.lobbyState().options.turnSeconds).toBeGreaterThan(0);
    expect(room.backToLobby(room.lobbyState().seats[0]!.clientId!)).toMatch(/plays to the end/);

    const rng = new Rng(seedRng('cup-test'));
    for (let i = 0; i < 20_000 && room.game!.state.winner === null; i++) {
      const s = room.game!.state;
      const p = actorsFor(s)[0]!;
      expect(room.act(IDS[p]!, heuristicBot(viewFor(s, p), legalActions(s, p), rng))).toBeNull();
    }
    const winner = room.game!.state.winner!;
    const result = room.lobbyState().rankedResult!;
    expect(result.find((r) => r.seat === winner)!.cup).toMatchObject({ outcome: 'win', wins: 1, losses: 0 });
    // places come from points, so a tie for second makes both safe: losses are exactly the places below second
    for (const r of result)
      expect(r.cup!.outcome).toBe(r.place === 1 ? 'win' : r.place === 2 ? 'safe' : 'loss');
    expect(store.active(`acct-${IDS[winner]}`, CUP.id)).toMatchObject({ wins: 1, games: 1 });
    expect(store.top(CUP.id)[0]!.name).toBe(IDS[winner]!.toUpperCase());
  });

  it('a host cannot turn a normal table into a cup table', () => {
    const room = new Room(() => {}, 'NORML');
    rooms.push(room);
    room.join({ id: 'ann', name: 'ann', connected: true, send: () => {}, eventCursor: 0 });
    expect(room.setOptions('ann', { cup: CUP.id })).toBeNull();
    expect(room.lobbyState().options.cup).toBe('');
  });

  it('runs end at three losses; a new run starts fresh; the board keeps each player best run', () => {
    const store = new CupStore(db());
    const a = 'acct-ann';
    store.activeOrNew(a, CUP.id);
    store.record(CUP.id, [{ accountId: a, place: 1, abandoned: false }]);
    for (let i = 0; i < CUP_MAX_LOSSES; i++)
      store.record(CUP.id, [{ accountId: a, place: 4, abandoned: false }]);
    expect(store.active(a, CUP.id)).toBeNull();
    const fresh = store.activeOrNew(a, CUP.id);
    expect(fresh).toMatchObject({ wins: 0, losses: 0, games: 0 });
    store.record(CUP.id, [{ accountId: a, place: 3, abandoned: false }]);
    expect(store.top(CUP.id)).toEqual([{ name: 'ANN', friendCode: 'ann', wins: 1, losses: 3, games: 4 }]);
    // a result for someone with no run open changes nothing
    expect(store.record(CUP.id, [{ accountId: 'acct-ben', place: 1, abandoned: false }])[0]!.run.games).toBe(
      0,
    );
  });
});
