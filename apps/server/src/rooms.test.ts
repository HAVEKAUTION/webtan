import { afterEach, describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  EMPTY_ROOM_TTL_MS,
  LAN_CODE,
  Rooms,
  accountSeatId,
  normaliseCode,
  publicId,
} from './rooms';
import { PerKeyLimit, RateLimit } from './rateLimit';

let rooms: Rooms | null = null;
afterEach(() => rooms?.dispose());

describe('tables with join codes (O1)', () => {
  it('codes are 5 easy-to-read characters, typed in any case', () => {
    rooms = new Rooms(() => {});
    const { code } = rooms.create()!;
    expect(code).toHaveLength(CODE_LENGTH);
    for (const ch of code) expect(CODE_ALPHABET).toContain(ch);
    expect(normaliseCode(` ${code.toLowerCase()} `)).toBe(code);
    expect(normaliseCode('O0I1L')).toBeNull(); // look-alike characters are never used
    expect(normaliseCode('lan')).toBe(LAN_CODE);
    expect(normaliseCode(42)).toBeNull();
  });

  it('each table is its own room and remembers its code', () => {
    rooms = new Rooms(() => {});
    const a = rooms.create()!;
    const b = rooms.create()!;
    expect(a.code).not.toBe(b.code);
    expect(rooms.get(a.code)).toBe(a.room);
    expect(a.room.lobbyState().code).toBe(a.code);
    expect(rooms.get('ZZZZZ')).toBeNull();
  });

  it('empty tables expire; tables with someone connected and the LAN table stay', () => {
    let t = 0;
    rooms = new Rooms(
      () => {},
      () => t,
    );
    const lan = rooms.lan();
    const empty = rooms.create()!;
    const busy = rooms.create()!;
    busy.room.join({ id: 'c1', name: 'Sam', connected: true, send: () => {}, eventCursor: 0 });
    rooms.touch(busy.code);
    t = EMPTY_ROOM_TTL_MS + 1;
    rooms.sweep();
    expect(rooms.get(empty.code)).toBeNull();
    expect(rooms.get(busy.code)).toBe(busy.room);
    expect(rooms.lan()).toBe(lan);
    // once everyone leaves, the busy table expires too
    busy.room.leave('c1');
    rooms.touch(busy.code);
    t += EMPTY_ROOM_TTL_MS + 1;
    rooms.sweep();
    expect(rooms.get(busy.code)).toBeNull();
  });
});

describe('flood guard', () => {
  it('allows bursts and normal clicking, drops a flood, then cuts it off', () => {
    let t = 0;
    const rl = new RateLimit(20, 40, () => t);
    for (let i = 0; i < 40; i++) expect(rl.take()).toBe('ok');
    expect(rl.take()).toBe('drop');
    t += 1000; // a second later, 20 more are fine
    for (let i = 0; i < 20; i++) expect(rl.take()).toBe('ok');
    let last = 'ok';
    for (let i = 0; i < 200; i++) last = rl.take();
    expect(last).toBe('kick');
  });
});

describe('new-table limit per address', () => {
  it('allows 5 new tables a minute from one address, then waits; other addresses are unaffected', () => {
    let t = 0;
    const lim = new PerKeyLimit(5, 60_000, () => t);
    for (let i = 0; i < 5; i++) expect(lim.take('1.2.3.4')).toBe(true);
    expect(lim.take('1.2.3.4')).toBe(false);
    expect(lim.take('5.6.7.8')).toBe(true);
    t += 60_001;
    expect(lim.take('1.2.3.4')).toBe(true);
  });
});

describe('reconnect by player identity (ROADMAP online)', () => {
  it('a signed-in player has the same id at the table on every device', () => {
    expect(accountSeatId('acc-1')).toBe(accountSeatId('acc-1'));
    expect(accountSeatId('acc-1')).not.toBe(accountSeatId('acc-2'));
  });
  it("no guest token can produce an account's id", () => {
    const a = accountSeatId('acc-1');
    for (const token of ['acc-1', 'account:acc-1', a, a.slice(1)]) expect(publicId(token)).not.toBe(a);
    expect(a.startsWith('a')).toBe(true);
    expect(publicId('anything-long').startsWith('p')).toBe(true);
  });
});
