import type { ServerMessage } from '@webtan/protocol';
import { describe, expect, it } from 'vitest';
import { AccountStore, newAccountId } from './accounts/store';
import { Friends } from './accounts/friends';
import { Activity } from './activity';
import { Presence } from './presence';
import { openDb } from './sqlite';
import { Watchers, type Watcher } from './watch';

function setup() {
  const store = new AccountStore(openDb(':memory:'));
  let t = 1_000_000;
  const now = () => t;
  const friends = new Friends(store.db, now);
  const presence = new Presence(now);
  const activity = new Activity(now);
  const watchers = new Watchers({ friends, presence, activity, playing: () => 3 });
  const make = (name: string) => {
    const id = newAccountId();
    return store.create(id, name, {
      id: `k-${id}`,
      publicKey: new Uint8Array([1]),
      counter: 0,
      transports: [],
    }).account;
  };
  let n = 0;
  const page = (accountId: string | null, where: 'web' | 'discord' = 'web') => {
    const got: ServerMessage[] = [];
    const w: Watcher = {
      accountId,
      device: `device-${String(++n).padStart(12, '0')}`,
      where,
      region: 'oce',
      visitor: `visitor${n}xx`,
      send: (m) => got.push(m),
    };
    watchers.add(w);
    return { w, got, last: (k: string) => got.filter((m) => m.t === k).at(-1) };
  };
  return { friends, presence, watchers, make, page, tick: (ms: number) => (t += ms) };
}

describe('watch sockets (D271): news pushed to open pages instead of polling', () => {
  it('a page gets the counts, its place and its friends list as soon as it connects', () => {
    const { make, page } = setup();
    const a = make('Ann');
    const p = page(a.id);
    expect(p.last('activity')).toMatchObject({ t: 'activity', online: 1, inRegion: 1, playing: 3 });
    expect(p.last('here')).toEqual({ t: 'here', ok: true });
    expect(p.last('friends')).toMatchObject({ t: 'friends' });
    const out = page(null);
    expect(out.got.map((m) => m.t)).toEqual(['activity']); // signed out: counts only
  });

  it('an invite reaches the friend at once, without waiting for a tick', () => {
    const { friends, make, page } = setup();
    const a = make('Ann');
    const b = make('Bob');
    friends.request(a.id, b.id);
    friends.accept(b.id, a.id);
    const bob = page(b.id);
    const before = bob.got.length;
    expect(friends.invite(a, b.id, 'ABCDE')).toBeNull();
    expect(bob.got.length).toBe(before + 1);
    const list = (bob.last('friends') as { list: { invites: { table: string }[] } }).list;
    expect(list.invites.map((i) => i.table)).toEqual(['ABCDE']);
  });

  it('a friend request and a friend sitting down at a table are pushed too; nothing is sent twice', () => {
    const { friends, make, page, watchers } = setup();
    const a = make('Ann');
    const b = make('Bob');
    const bob = page(b.id);
    friends.request(a.id, b.id);
    expect((bob.last('friends') as { list: { incoming: unknown[] } }).list.incoming).toHaveLength(1);
    friends.accept(b.id, a.id);
    const n = bob.got.length;
    friends.atTable(a.id, 'QWERT');
    expect(bob.got.length).toBe(n + 1);
    const news = () => bob.got.filter((m) => m.t !== 'activity').length;
    const before = news();
    watchers.tick(); // nothing changed: no new list and no new place
    expect(news()).toBe(before);
  });

  it('one place at a time: a second page is told the account is elsewhere; Play here moves it and both hear', () => {
    const { make, page, watchers } = setup();
    const a = make('Ann');
    const web = page(a.id, 'web');
    const discord = page(a.id, 'discord');
    expect(discord.last('here')).toEqual({ t: 'here', ok: false, where: 'web' });
    watchers.here(discord.w, true);
    expect(discord.last('here')).toEqual({ t: 'here', ok: true });
    expect(web.last('here')).toEqual({ t: 'here', ok: false, where: 'discord' });
  });

  it('closing the page lets go of the account at once', () => {
    const { make, page, watchers, presence } = setup();
    const a = make('Ann');
    const first = page(a.id);
    watchers.remove(first.w);
    expect(presence.here(a.id, 'device-other-000000', 'discord').ok).toBe(true);
    expect(watchers.size).toBe(0);
  });

  it('every tick keeps a quiet page online for its friends and sends the counts every third tick', () => {
    const { friends, make, page, watchers, tick } = setup();
    const a = make('Ann');
    const p = page(a.id);
    for (let i = 0; i < 9; i++) {
      tick(10_000);
      watchers.tick();
    }
    expect(friends.isOnline(a.id)).toBe(true); // 90 s with no request: still online thanks to the socket
    expect(p.got.filter((m) => m.t === 'activity')).toHaveLength(1 + 3);
  });
});

describe('watch sockets and the old check-in (D271)', () => {
  it('Play here through /api/here still tells the other open page at once', () => {
    const { make, page, presence } = setup();
    const a = make('Ann');
    const web = page(a.id, 'web');
    expect(web.last('here')).toEqual({ t: 'here', ok: true });
    presence.here(a.id, 'device-from-http-0001', 'discord', true);
    expect(web.last('here')).toEqual({ t: 'here', ok: false, where: 'discord' });
  });
});
