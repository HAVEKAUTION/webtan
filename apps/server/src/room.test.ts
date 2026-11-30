import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '@webtan/protocol';
import { Room } from './room';

function join(room: Room, id: string) {
  const inbox: ServerMessage[] = [];
  room.join({ id, name: id, connected: true, send: (m) => inbox.push(m), eventCursor: 0 });
  room.sit(id, 0);
  return inbox;
}

describe('player colours (owner: pick your own colour)', () => {
  it('seats start with colours 0..3 and bots are named after them', () => {
    const room = new Room(() => {});
    expect(room.seats.map((s) => s.color)).toEqual([0, 1, 2, 3]);
    expect(room.seats[1]!.name).toBe('Blue bot');
  });

  it('picking a free colour changes only your seat', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    const seat = room.seatOf('ann')!;
    expect(room.setColor('ann', 4)).toBeNull();
    expect(room.seats[seat]!.color).toBe(4);
    expect(new Set(room.seats.map((s) => s.color)).size).toBe(room.seats.length);
  });

  it('picking a colour another seat has swaps the two, and the bot is renamed', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    const seat = room.seatOf('ann')!;
    const mine = room.seats[seat]!.color;
    const other = seat === 1 ? 2 : 1;
    const theirs = room.seats[other]!.color;
    expect(room.setColor('ann', theirs)).toBeNull();
    expect(room.seats[seat]!.color).toBe(theirs);
    expect(room.seats[other]!.color).toBe(mine);
    expect(room.seats[other]!.name).toMatch(/ bot$/);
    expect(room.seats[other]!.name.startsWith(['Red', 'Blue', 'Orange', 'White'][mine]!)).toBe(true);
  });

  it('rejects bad colours and people without a seat', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.setColor('ann', 99)).not.toBeNull();
    expect(room.setColor('nobody', 1)).not.toBeNull();
  });
});

describe('security: hidden information over the network', () => {
  it('the log handed to players hides the seed until the game is over', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.start('ann')).toBeNull();
    const log = room.publicLog()!;
    expect(log.seed).toBe(Room.HIDDEN_SEED);
    expect(room.game!.log.seed).not.toBe(Room.HIDDEN_SEED); // the server's own copy is complete
    room.dispose();
  });
});
