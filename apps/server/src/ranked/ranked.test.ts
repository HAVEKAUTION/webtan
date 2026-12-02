import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { Rng, actorsFor, heuristicBot, legalActions, seedRng, viewFor } from '@webtan/engine';
import { Room } from '../room';
import { RankedStore } from './store';

const IDS = ['ann', 'ben', 'cat', 'dan'];
let rooms: Room[] = [];
afterEach(() => {
  for (const r of rooms) r.dispose();
  rooms = [];
});

function table(opts: { signedIn?: boolean; now?: () => number } = {}) {
  const db = new DatabaseSync(':memory:');
  // the real database has the accounts table (accounts/store.ts); ratings point at it
  db.exec('CREATE TABLE accounts (id TEXT PRIMARY KEY)');
  for (const id of IDS) db.prepare('INSERT INTO accounts (id) VALUES (?)').run(`acct-${id}`);
  const store = new RankedStore(db, opts.now);
  const room = new Room(() => {}, 'RANKD', {
    check: (ids, names) => store.check(ids, names),
    record: (code, seats) => store.record(code, seats),
  });
  rooms.push(room);
  IDS.forEach((id, i) => {
    room.join({
      id,
      name: id,
      connected: true,
      send: () => {},
      eventCursor: 0,
      ...(opts.signedIn === false && i === 2 ? {} : { accountId: `acct-${id}` }),
    });
    room.sit(id, i);
  });
  return { room, store };
}

/** Everyone plays the Normal bot's moves through the table, as players would. */
function playOut(room: Room) {
  const rng = new Rng(seedRng('ranked-test'));
  for (let i = 0; i < 20_000 && room.game!.state.winner === null; i++) {
    const s = room.game!.state;
    const p = actorsFor(s)[0]!;
    const a = heuristicBot(viewFor(s, p), legalActions(s, p), rng);
    expect(room.act(IDS[p]!, a)).toBeNull();
  }
}

describe('ranked tables (D148)', () => {
  it('only the standard game with four signed-in people can be ranked', () => {
    const { room } = table({ signedIn: false });
    expect(room.setOptions('ann', { ranked: true })).toBeNull();
    expect(room.start('ann')).toMatch(/signed in/);
    expect(room.setOptions('ann', { victoryPoints: 12 })).toBeNull();
    expect(room.start('ann')).toMatch(/10 points/);
    expect(room.setOptions('ann', { victoryPoints: 10, robberToll: true })).toBeNull();
    expect(room.start('ann')).toMatch(/standard rules/);
    expect(room.setOptions('ann', { robberToll: false, turnSeconds: 0 })).toBeNull();
    expect(room.start('ann')).toMatch(/turn timer/);
  });

  it('the LAN table and servers without accounts cannot be ranked', () => {
    const lan = new Room(() => {});
    rooms.push(lan);
    lan.join({ id: 'ann', name: 'ann', connected: true, send: () => {}, eventCursor: 0 });
    expect(lan.setOptions('ann', { ranked: true })).toMatch(/online server/);
  });

  it('a finished ranked game is rated on the server: the winner gains, last place loses, everyone has a game', () => {
    const { room, store } = table();
    expect(room.setOptions('ann', { ranked: true })).toBeNull();
    expect(room.start('ann')).toBeNull();
    expect(room.backToLobby('ann')).toMatch(/plays to the end/);
    expect(room.remove('ann', 'ben')).toMatch(/can't be removed/);
    playOut(room);
    const winner = room.game!.state.winner!;
    const result = room.lobbyState().rankedResult!;
    expect(result).toHaveLength(4);
    const w = result.find((r) => r.seat === winner)!;
    expect(w.place).toBe(1);
    expect(w.after).toBeGreaterThan(w.before);
    expect(result.some((r) => r.after < r.before)).toBe(true);
    for (const id of IDS) expect(store.get(`acct-${id}`).games).toBe(1);
    expect(store.get(`acct-${IDS[winner]}`).wins).toBe(1);
    expect(result.every((r) => !r.abandoned)).toBe(true);
  });

  it('leaving a ranked game places you last and costs a cooldown; leaving everyone still counts the game', () => {
    let t = 1_000_000;
    const { room, store } = table({ now: () => t });
    expect(room.setOptions('ann', { ranked: true })).toBeNull();
    expect(room.start('ann')).toBeNull();
    room.leave('cat');
    // the table is thrown away unfinished (everyone else left too, rooms.ts sweep)
    room.finishRanked();
    const cat = room.lobbyState().rankedResult!.find((r) => r.seat === 2)!;
    expect(cat.abandoned).toBe(true);
    expect(cat.place).toBe(4);
    expect(cat.after).toBeLessThan(cat.before);
    expect(store.get('acct-cat').abandons).toBe(1);
    expect(store.check(['acct-cat'], ['cat'])).toMatch(/15 minutes/);
    t += 16 * 60_000;
    expect(store.check(['acct-cat'], ['cat'])).toBeNull();
  });
  it('the leaderboard lists players with 3+ ranked games, best rating first (D149)', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT, friend_code TEXT)');
    for (const id of IDS)
      db.prepare('INSERT INTO accounts VALUES (?, ?, ?)').run(id, id.toUpperCase(), `FC${id}`);
    const store = new RankedStore(db);
    for (let g = 0; g < 3; g++)
      store.record(
        'X',
        IDS.slice(0, 3).map((accountId, i) => ({ accountId, place: i + 1, won: i === 0, abandoned: false })),
      );
    store.record('X', [{ accountId: 'dan', place: 1, won: true, abandoned: false }]);
    const top = store.top();
    expect(top.map((p) => p.name)).toEqual(['ANN', 'BEN', 'CAT']);
    expect(top[0]!.wins).toBe(3);
  });
});
