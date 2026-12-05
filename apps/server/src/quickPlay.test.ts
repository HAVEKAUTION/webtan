import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ServerMessage } from '@webtan/protocol';
import { Rooms } from './rooms';
import type { Room } from './room';
import { QUICK_FULL_MS, QUICK_WAIT_MS } from './roomTypes';

function arrive(rooms: Rooms, id: string): Room {
  const found = rooms.quick()!;
  const inbox: ServerMessage[] = [];
  found.room.join({ id, name: id, connected: true, send: (m) => inbox.push(m), eventCursor: 0 });
  expect(found.room.quickSeat(id)).toBeNull();
  return found.room;
}
const people = (r: Room) => r.seats.filter((s) => s.kind === 'human' && s.clientId).length;

describe('Quick play (D273): public casual tables the server starts by itself', () => {
  afterEach(() => vi.useRealTimers());

  it('arrivals share one waiting table; after the wait, bots take the empty seats and the game starts', () => {
    vi.useFakeTimers();
    const rooms = new Rooms(() => {});
    const a = arrive(rooms, 'ann');
    const b = arrive(rooms, 'ben');
    expect(b).toBe(a);
    expect(people(a)).toBe(2);
    expect(a.lobbyState().quick?.startsInMs).toBeGreaterThan(QUICK_WAIT_MS - 1000);
    expect(a.lobbyState().options.listed).toBe(true); // shows in Open tables too
    expect(a.setOptions(a.hostId!, { ranked: true })).not.toBeNull();
    vi.advanceTimersByTime(QUICK_WAIT_MS + 10);
    expect(a.game).not.toBeNull();
    expect(a.seats.map((s) => s.kind)).toEqual(['human', 'human', 'bot', 'bot']);
    rooms.dispose();
  });

  it('a full table starts at once; a later arrival takes a bot seat early in a game', () => {
    vi.useFakeTimers();
    const rooms = new Rooms(() => {});
    const a = arrive(rooms, 'p1');
    arrive(rooms, 'p2');
    arrive(rooms, 'p3');
    arrive(rooms, 'p4');
    vi.advanceTimersByTime(QUICK_FULL_MS + 10);
    expect(a.game).not.toBeNull();
    expect(people(a)).toBe(4);
    // nobody to replace there: the next person gets a new table
    const b = arrive(rooms, 'p5');
    expect(b).not.toBe(a);
    vi.advanceTimersByTime(QUICK_WAIT_MS + 10);
    expect(b.game).not.toBeNull();
    expect(people(b)).toBe(1);
    // a game with bots, just started: the next arrival sits in a bot's place
    const c = arrive(rooms, 'p6');
    expect(c).toBe(b);
    expect(people(b)).toBe(2);
    rooms.dispose();
  });

  it('someone who leaves a waiting table frees the seat; an empty table never starts', () => {
    vi.useFakeTimers();
    const rooms = new Rooms(() => {});
    const a = arrive(rooms, 'ann');
    a.leave('ann');
    expect(a.seats.every((s) => s.kind === 'human' && !s.clientId)).toBe(true);
    expect(a.lobbyState().quick?.startsInMs).toBeNull();
    vi.advanceTimersByTime(QUICK_WAIT_MS * 2);
    expect(a.game).toBeNull();
    rooms.dispose();
  });

  it('after its first game a Quick table is an ordinary table', () => {
    vi.useFakeTimers();
    const rooms = new Rooms(() => {});
    const a = arrive(rooms, 'ann');
    vi.advanceTimersByTime(QUICK_WAIT_MS + 10);
    expect(a.backToLobby('ann')).toBeNull();
    expect(a.lobbyState().quick).toBeUndefined();
    vi.advanceTimersByTime(QUICK_WAIT_MS * 2);
    expect(a.game).toBeNull();
    expect(rooms.quick()!.room).not.toBe(a);
    rooms.dispose();
  });
});

describe('Quick play seats (D273)', () => {
  it('the host cannot turn waiting seats into bots (they are for whoever comes)', () => {
    const rooms = new Rooms(() => {});
    const a = arrive(rooms, 'ann');
    expect(a.setSeat('ann', 1, 'bot')).not.toBeNull();
    expect(a.seats[1]!.kind).toBe('human');
    rooms.dispose();
  });
});
