import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyFairness, type ServerMessage } from '@webtan/protocol';
import { IDLE_STAND_IN, MAX_CLIENTS_PER_ROOM, Room } from './room';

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

describe('provable fairness (D96)', () => {
  it('the seed mixes the committed secret with the players’ random strings; the secret is revealed after', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    const before = room.lobbyState().fairness;
    expect(before.last).toBeNull();
    room.setEntropy('ann', 'ann-random-1234');
    expect(room.start('ann')).toBeNull();
    const during = room.lobbyState().fairness;
    expect(during.last).toBeNull(); // still secret while the game runs
    expect(during.commit).not.toBe(before.commit); // next game has a fresh commitment
    room.setEntropy('ann', 'ann-random-next'); // accepted for the next game, mid-game
    const seed = room.game!.log.seed;
    expect(room.backToLobby('ann')).toBeNull();
    const proof = room.lobbyState().fairness.last!;
    expect(proof.commit).toBe(before.commit);
    expect(verifyFairness(proof, seed, 'ann-random-1234').ok).toBe(true);
    room.dispose();
  });
});

describe('RULES §1.8 online tables for 5–6 players', () => {
  it('the host can set 6 players; the game starts on the large island with a 24-card bank', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.setOptions('ann', { playerCount: 6 })).toBeNull();
    expect(room.seats).toHaveLength(6);
    expect(new Set(room.seats.map((s) => s.color)).size).toBe(6);
    expect(room.start('ann')).toBeNull();
    expect(room.game!.state.board.hexes).toHaveLength(30);
    expect(room.game!.state.bank.ore).toBe(24);
    expect(room.setOptions('ann', { playerCount: 7 as 6 })).not.toBeNull();
    room.dispose();
  });
});

describe('security pass: connections', () => {
  it('a late close from an old connection does not mark a reconnected player offline', () => {
    const room = new Room(() => {});
    const oldSend = () => {};
    room.join({ id: 'ann', name: 'ann', connected: true, send: oldSend, eventCursor: 0 });
    room.sit('ann', 0);
    const newSend = () => {};
    room.join({ id: 'ann', name: 'ann', connected: true, send: newSend, eventCursor: 0 }); // reconnect
    room.leave('ann', oldSend); // the old socket's close arrives late
    expect(room.clients.get('ann')!.connected).toBe(true);
    expect(room.seats[0]!.connected).toBe(true);
    room.leave('ann', newSend);
    expect(room.clients.get('ann')!.connected).toBe(false);
    room.dispose();
  });

  it('watchers who leave are forgotten; a table holds at most MAX_CLIENTS_PER_ROOM people', () => {
    const room = new Room(() => {});
    join(room, 'host');
    for (let i = 0; i < MAX_CLIENTS_PER_ROOM - 1; i++)
      room.join({ id: `w${i}`, name: 'w', connected: true, send: () => {}, eventCursor: 0 });
    expect(room.canJoin('one-too-many')).toBe(false);
    expect(room.canJoin('w3')).toBe(true); // returning people always fit
    room.leave('w3');
    expect(room.clients.has('w3')).toBe(false);
    expect(room.canJoin('one-too-many')).toBe(true);
    room.dispose();
  });
});

describe('one clock per turn online (owner 2026-12-01, D124)', () => {
  afterEach(() => vi.useRealTimers());
  it('reconnecting mid-turn never refills the clock, and when it runs out the turn ends (no bank, no retries)', () => {
    vi.useFakeTimers({ now: 0 });
    const room = new Room(() => {});
    let inbox = join(room, 'ann');
    expect(room.setOptions('ann', { turnSeconds: 60 })).toBeNull();
    expect(room.start('ann')).toBeNull();
    const me = room.seatOf('ann')!;
    const state = () => inbox.filter((m) => m.t === 'game').at(-1) as Extract<ServerMessage, { t: 'game' }>;
    // let the bots play until my first real turn (past setup) and my clock runs
    const g = () => room.game!.state;
    for (
      let i = 0;
      i < 4000 && !(g().phase.kind === 'preRoll' && g().turn.active === me && state().remainingMs !== null);
      i++
    )
      vi.advanceTimersByTime(250);
    expect(g().phase.kind).toBe('preRoll');
    const turn = g().turn.number;
    expect(state().periodMs).toBe(60_000);
    vi.advanceTimersByTime(30_000);
    room.leave('ann');
    vi.advanceTimersByTime(5_000);
    inbox = [];
    room.join({ id: 'ann', name: 'ann', connected: true, send: (m) => inbox.push(m), eventCursor: 0 });
    const left = state().remainingMs!;
    expect(left).toBeLessThanOrEqual(25_000); // 60 s minus the 35 s already used: not refilled
    expect(left).toBeGreaterThan(24_000);
    vi.advanceTimersByTime(left);
    for (let i = 0; i < 40 && g().turn.number === turn; i++) vi.advanceTimersByTime(250); // bots discard on a 7
    expect(g().turn.number).toBe(turn + 1);
    expect(
      room.game!.log.actions.filter((a) => a.type === 'rollDice' && a.player === me).length,
    ).toBeGreaterThan(0);
    room.dispose();
  });
});

describe('idle players online (ROADMAP turn clock)', () => {
  afterEach(() => vi.useRealTimers());
  it(`after ${IDLE_STAND_IN} timed-out turns in a row a bot plays for you; "I'm back" takes the seat back`, () => {
    vi.useFakeTimers({ now: 0 });
    const room = new Room(() => {});
    const inbox = join(room, 'ann');
    expect(room.setOptions('ann', { turnSeconds: 60 })).toBeNull();
    expect(room.start('ann')).toBeNull();
    const me = room.seatOf('ann')!;
    const last = () => inbox.filter((m) => m.t === 'game').at(-1) as Extract<ServerMessage, { t: 'game' }>;
    // nobody touches anything: the clock (and time bank) runs out on each of my turns
    for (let i = 0; i < 4000 && last().seats[me]!.connected; i++) vi.advanceTimersByTime(1000);
    expect(last().seats[me]!.connected).toBe(false);
    const turnWhenIdle = room.game!.state.turn.number;
    // the stand-in now plays my turns without waiting for the clock
    for (let i = 0; i < 200 && room.game!.state.turn.number < turnWhenIdle + 8; i++)
      vi.advanceTimersByTime(1000);
    expect(room.game!.state.turn.number).toBeGreaterThanOrEqual(turnWhenIdle + 8);
    room.back('ann');
    expect(last().seats[me]!.connected).toBe(true);
    room.dispose();
  });
});

describe('RULES §1.9 duel tables online', () => {
  it('the host can make a 2-player table with the duel switches; the game uses them', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(
      room.setOptions('ann', { playerCount: 2, victoryPoints: 15, discardLimit: 9, friendlyRobber: true }),
    ).toBeNull();
    expect(room.seats).toHaveLength(2);
    expect(room.start('ann')).toBeNull();
    expect(room.game!.state.config).toMatchObject({ playerCount: 2, victoryPoints: 15, discardLimit: 9 });
    expect(room.setOptions('ann', { discardLimit: 8 as 9 })).not.toBeNull();
    room.dispose();
  });
});

describe('RULES §1.8 island size online', () => {
  it('a 4-player table can choose the large island; unknown sizes are refused', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.setOptions('ann', { islandSize: 'large' })).toBeNull();
    expect(room.start('ann')).toBeNull();
    expect(room.game!.state.board.hexes).toHaveLength(30);
    expect(room.game!.state.players).toHaveLength(4);
    room.dispose();
    const r2 = new Room(() => {});
    join(r2, 'bo');
    expect(r2.setOptions('bo', { islandSize: 'huge' as 'large' })).not.toBeNull();
    r2.dispose();
  });
});

describe('the host can remove someone (release plan, stage 1)', () => {
  it('only the host; never themselves; the seat becomes a bot; they cannot come back', () => {
    const room = new Room(() => {});
    join(room, 'host');
    let closed = false;
    const inbox: ServerMessage[] = [];
    room.join({
      id: 'troll',
      name: 'troll',
      connected: true,
      send: (m) => inbox.push(m),
      eventCursor: 0,
      close: () => (closed = true),
    });
    room.sit('troll', 1);
    expect(room.remove('troll', 'host')).not.toBeNull();
    expect(room.remove('host', 'host')).not.toBeNull();
    expect(room.remove('host', 'troll')).toBeNull();
    expect(room.seats[1]!.kind).toBe('bot');
    expect(closed).toBe(true);
    expect(inbox.some((m) => m.t === 'noRoom')).toBe(true);
    expect(room.isRemoved('troll')).toBe(true);
    expect(room.canJoin('troll')).toBe(false);
    expect(room.lobbyState().clients.some((c) => c.id === 'troll')).toBe(false);
    expect(room.remove('host', 'nobody')).not.toBeNull();
  });
});

describe('cross-play (D155)', () => {
  it("a player's platform (Discord or web, phone or not) shows on their seat", () => {
    const room = new Room(() => {});
    room.join({
      id: 'ann',
      name: 'ann',
      connected: true,
      send: () => {},
      eventCursor: 0,
      platform: 'discord',
      phone: true,
    });
    room.join({ id: 'ben', name: 'ben', connected: true, send: () => {}, eventCursor: 0, platform: 'web' });
    room.sit('ann', 0);
    room.sit('ben', 1);
    expect(room.seats[0]).toMatchObject({ platform: 'discord', phone: true });
    expect(room.seats[1]).toMatchObject({ platform: 'web' });
    expect(room.seats[1]!.phone).toBeUndefined();
  });
});

describe('games survive a server restart (RELEASE_PLAN 1.3, D159)', () => {
  afterEach(() => vi.useRealTimers());
  it('a saved table comes back with the same game, and the player returns to their own seat', () => {
    vi.useFakeTimers();
    const room = new Room(() => {}, 'ABCDE');
    join(room, 'ann');
    room.setEntropy('ann', 'ann-random-1234');
    expect(room.start('ann')).toBeNull();
    vi.advanceTimersByTime(30_000); // bots take their setup turns
    const seat = room.seatOf('ann')!;
    const saved = JSON.parse(JSON.stringify(room.toSaved()));
    const before = room.game!;
    room.dispose();

    const back = Room.restore(saved, () => {}, null)!;
    expect(back).not.toBeNull();
    expect(back.code).toBe('ABCDE');
    expect(back.game!.log.actions.length).toBe(before.log.actions.length);
    expect(back.game!.state).toEqual(before.state);
    expect(back.seats[seat]!.connected).toBe(false); // away until they reconnect

    const inbox: ServerMessage[] = [];
    back.join({ id: 'ann', name: 'ann', connected: true, send: (m) => inbox.push(m), eventCursor: 0 });
    expect(back.seatOf('ann')).toBe(seat);
    expect(back.seats[seat]!.connected).toBe(true);
    expect(inbox.length).toBeGreaterThan(0);
    back.dispose();
  });

  it('the fast save text (D186) matches a full save, before and after more moves', () => {
    vi.useFakeTimers();
    const room = new Room(() => {}, 'ABCDE');
    join(room, 'ann');
    expect(JSON.parse(room.toSavedJson())).toEqual(JSON.parse(JSON.stringify(room.toSaved())));
    room.setEntropy('ann', 'ann-random-1234');
    expect(room.start('ann')).toBeNull();
    vi.advanceTimersByTime(10_000);
    expect(JSON.parse(room.toSavedJson())).toEqual(JSON.parse(JSON.stringify(room.toSaved())));
    vi.advanceTimersByTime(30_000); // more bot moves: only the new ones are added to the kept text
    const saved = JSON.parse(room.toSavedJson());
    expect(saved).toEqual(JSON.parse(JSON.stringify(room.toSaved())));
    expect(saved.log.actions.length).toBe(room.game!.log.actions.length);
    room.dispose();
  });

  it('a saved game that no longer replays is dropped, not half-restored', () => {
    const room = new Room(() => {}, 'ABCDE');
    join(room, 'ann');
    expect(room.start('ann')).toBeNull();
    const saved = room.toSaved();
    saved.log!.actions.push({ type: 'endTurn', player: 3 });
    room.dispose();
    expect(Room.restore(saved, () => {}, null)).toBeNull();
  });
});

describe('matchmade ranked tables (D161)', () => {
  afterEach(() => vi.useRealTimers());
  const hooks = { check: () => null, record: () => [0, 1, 2, 3].map(() => ({ before: 1200, after: 1200 })) };
  const arrive = (room: Room, id: string) => {
    const inbox: ServerMessage[] = [];
    room.join({
      id: `seat-${id}`,
      name: id,
      connected: true,
      send: (m) => inbox.push(m),
      eventCursor: 0,
      accountId: id,
    });
    return inbox;
  };

  it('each matched player is seated on arrival and the game starts once all are here; strangers stay out', () => {
    const room = new Room(() => {}, 'MATCH', hooks);
    room.reserve(['a', 'b', 'c', 'd']);
    expect(room.canJoin('seat-x', 'x')).toBe(false);
    expect(room.canJoin('guest')).toBe(false);
    expect(room.canJoin('seat-a', 'a')).toBe(true);
    for (const id of ['a', 'b', 'c']) arrive(room, id);
    expect(room.game).toBeNull();
    expect(room.setOptions(room.hostId!, { ranked: false })).not.toBeNull();
    arrive(room, 'd');
    expect(room.game).not.toBeNull();
    expect(room.options.ranked).toBe(true);
    expect(room.seats.map((s) => s.clientId)).toEqual(['seat-a', 'seat-b', 'seat-c', 'seat-d']);
    room.dispose();
  });

  it('if someone never arrives the table is called off, with nobody penalised', () => {
    vi.useFakeTimers();
    const record = vi.fn(hooks.record);
    const room = new Room(() => {}, 'MATCH', { ...hooks, record });
    room.reserve(['a', 'b', 'c']);
    const inbox = arrive(room, 'a');
    vi.advanceTimersByTime(91_000);
    expect(room.game).toBeNull();
    expect(inbox.some((m) => m.t === 'noRoom')).toBe(true);
    expect(room.canJoin('seat-b', 'b')).toBe(false);
    room.finishRanked();
    expect(record).not.toHaveBeenCalled();
    room.dispose();
  });

  it("in a ranked game nobody but the seat's own account can take over a dropped player's seat", () => {
    const room = new Room(() => {}, 'MATCH', hooks);
    room.reserve(['a', 'b', 'c']);
    for (const id of ['a', 'b', 'c']) arrive(room, id);
    room.leave('seat-b');
    room.join({ id: 'seat-x', name: 'x', connected: true, send: () => {}, eventCursor: 0, accountId: 'a' });
    expect(room.sit('seat-x', 1)).not.toBeNull();
    expect(room.seats[1]!.clientId).toBe('seat-b'); // still held for its own player
    room.dispose();
  });
});

describe('server-counted progress (D162)', () => {
  afterEach(() => vi.useRealTimers());
  it('a finished game is counted once for each signed-in player, with what they played against', async () => {
    vi.useFakeTimers();
    const calls: { accountId: string; seat: number; opponents: string[] }[][] = [];
    const room = new Room(() => {}, 'PROGR', {
      check: () => null,
      record: () => [],
      progress: (_log, seats) => calls.push(seats),
    });
    room.join({
      id: 'ann',
      name: 'ann',
      connected: true,
      send: () => {},
      eventCursor: 0,
      accountId: 'acct-ann',
    });
    room.sit('ann', 0);
    room.setOptions('ann', { botDelayMs: 0 });
    expect(room.start('ann')).toBeNull();
    // let bots (and the turn timer standing in for ann) play the game out
    for (let i = 0; i < 4000 && room.game!.state.winner === null; i++) vi.advanceTimersByTime(60_000);
    expect(room.game!.state.winner).not.toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual([{ accountId: 'acct-ann', seat: 0, opponents: ['normal', 'normal', 'normal'] }]);
    room.dispose();
  });
});

describe('vote to pause at the table (D165)', () => {
  afterEach(() => vi.useRealTimers());
  it('while paused nothing moves: no bots, no clock, no actions; resume carries on', () => {
    vi.useFakeTimers();
    const inbox: ServerMessage[] = [];
    const room = new Room(() => {});
    room.join({ id: 'ann', name: 'ann', connected: true, send: (m) => inbox.push(m), eventCursor: 0 });
    room.sit('ann', 0);
    expect(room.start('ann')).toBeNull();
    vi.advanceTimersByTime(5_000);
    expect(room.pause('ann', 'ask')).toBeNull(); // alone with bots: paused at once
    const last = inbox.filter((m) => m.t === 'game').at(-1) as Extract<ServerMessage, { t: 'game' }>;
    expect(last.pause?.state).toBe('paused');
    expect(last.remainingMs).toBeNull();
    const actions = room.game!.log.actions.length;
    vi.advanceTimersByTime(60_000);
    expect(room.game!.log.actions.length).toBe(actions); // bots wait too
    expect(room.act('ann', { type: 'endTurn', player: 0 })).toMatch(/paused/);
    expect(room.pause('ann', 'resume')).toBeNull();
    vi.advanceTimersByTime(200_000); // the clock runs again (ann's own turn times out) and the bots play on
    expect(room.game!.log.actions.length).toBeGreaterThan(actions);
    room.dispose();
  });

  it('a pause ends by itself after five minutes', () => {
    vi.useFakeTimers();
    const room = new Room(() => {});
    join(room, 'ann');
    room.start('ann');
    room.pause('ann', 'ask');
    vi.advanceTimersByTime(5 * 60_000 + 100);
    expect(room.act('ann', { type: 'endTurn', player: 0 })).not.toMatch(/paused/);
    room.dispose();
  });
});

describe('quick chat (D169)', () => {
  it('a seated player sends a set phrase to everyone, at most one every 2 seconds; watchers cannot', () => {
    const room = new Room(() => {});
    const ann = join(room, 'ann');
    const ben: ServerMessage[] = [];
    room.join({ id: 'ben', name: 'ben', connected: true, send: (m) => ben.push(m), eventCursor: 0 });
    expect(room.chat('ann', 3)).toBeNull();
    expect(room.chat('ann', 4)).toBeNull(); // too soon: dropped quietly
    expect(ben.filter((m) => m.t === 'chat')).toEqual([{ t: 'chat', seat: room.seatOf('ann'), phrase: 3 }]);
    expect(ann.some((m) => m.t === 'chat')).toBe(true);
    expect(room.chat('ben', 0)).toMatch(/Only players/);
    expect(room.chat('ann', 999)).toMatch(/Unknown/);
  });
  it('emotes go to everyone and share the chat limit, so chat and emotes cannot be alternated (D192)', () => {
    const room = new Room(() => {});
    const ann = join(room, 'ann');
    expect(room.emote('ann', 1)).toBeNull();
    expect(room.chat('ann', 0)).toBeNull(); // too soon after the emote: dropped
    expect(ann.filter((m) => m.t === 'emote' || m.t === 'chat')).toEqual([
      { t: 'emote', seat: room.seatOf('ann'), emote: 1 },
    ]);
    expect(room.emote('ann', 999)).toMatch(/Unknown/);
  });
});

describe('open tables (D171)', () => {
  it('a listed table with a free seat for a person shows; started, full, unlisted or LAN tables do not', () => {
    const room = new Room(() => {}, 'ABCDE');
    join(room, 'ann');
    expect(room.openListing()).toBeNull(); // not listed
    expect(room.setOptions('ann', { listed: true })).toBeNull();
    expect(room.openListing()).toBeNull(); // every other seat is a bot: nothing to join
    room.setSeat('ann', 1, 'human');
    expect(room.openListing()).toMatchObject({
      code: 'ABCDE',
      host: 'ann',
      people: 1,
      open: 1,
      playerCount: 4,
    });
    room.join({ id: 'ben', name: 'ben', connected: true, send: () => {}, eventCursor: 0 });
    room.sit('ben', 1);
    expect(room.openListing()).toBeNull(); // full
    const lan = new Room(() => {});
    join(lan, 'cat');
    lan.setOptions('cat', { listed: true });
    expect(lan.options.listed).toBe(false);
  });
});

describe('each bot its own difficulty (owner 2026-12-05, D195)', () => {
  it('the host sets one bot; the others keep the table level', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.setBotLevel('ann', 1, 'expert')).toBeNull();
    expect(room.seats[1]!.level).toBe('expert');
    expect(room.seats[2]!.level).toBeUndefined();
  });

  it('only the host, only bot seats, only known levels', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    room.join({ id: 'bob', name: 'bob', connected: true, send: () => {}, eventCursor: 0 });
    expect(room.setBotLevel('bob', 1, 'easy')).not.toBeNull();
    expect(room.setBotLevel('ann', room.seatOf('ann')!, 'easy')).not.toBeNull();
    expect(room.setBotLevel('ann', 1, 'godlike' as never)).not.toBeNull();
  });

  it('changing "All bots" resets every bot to the table level', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    room.setBotLevel('ann', 1, 'expert');
    expect(room.setOptions('ann', { botLevel: 'easy' })).toBeNull();
    expect(room.seats[1]!.level).toBeUndefined();
  });
});

describe('board codes online (D212)', () => {
  it('a table set to a board code plays exactly that board; nonsense codes are refused', async () => {
    const { encodeMap, generateMap } = await import('@webtan/engine');
    const board = generateMap('fullyRandom', 'shared', { biome: 'jungle' });
    const code = encodeMap(board);
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.setOptions('ann', { mapCode: 'NOT-A-BOARD' })).not.toBeNull();
    expect(room.setOptions('ann', { mapCode: code })).toBeNull();
    expect(room.start('ann')).toBeNull();
    expect(encodeMap(room.game!.log.map)).toBe(code);
    room.dispose();
  });
});

describe('same board again (D214)', () => {
  it('after a game, the lobby offers its board as a code that plays the same island', async () => {
    const { encodeMap } = await import('@webtan/engine');
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.lobbyState().lastBoard).toBeNull();
    expect(room.start('ann')).toBeNull();
    const first = encodeMap(room.game!.log.map);
    expect(room.backToLobby('ann')).toBeNull();
    expect(room.lobbyState().lastBoard).toBe(first);
    expect(room.setOptions('ann', { mapCode: first })).toBeNull();
    expect(room.start('ann')).toBeNull();
    expect(encodeMap(room.game!.log.map)).toBe(first);
    room.dispose();
  });
});

describe('featured ranked map (D218)', () => {
  it("ranked tables play this fortnight's map on standard tiles, whatever the host picked", async () => {
    const { featuredRanked } = await import('@webtan/protocol');
    const { rankedMap } = await import('./room');
    const now = Date.UTC(2026, 11, 20);
    expect(rankedMap(now)).toEqual({
      mapKind: featuredRanked(now).mapKind,
      mapCode: '',
      biome: 'standard',
      islandSize: 'auto',
    });
  });
});

describe('rule extras (D220)', () => {
  it('a table can turn on the extras; a bad deck is refused; the game is played with them', () => {
    const room = new Room(() => {});
    join(room, 'ann');
    expect(room.setOptions('ann', { devCardMix: { knight: 99 } as never })).toMatch(/0 to 25/);
    const deck = { knight: 2, roadBuilding: 0, yearOfPlenty: 0, monopoly: 0, victoryPoint: 1 };
    expect(
      room.setOptions('ann', { pairedExtremes: true, startingResources: 'both', devCardMix: deck }),
    ).toBeNull();
    expect(room.lobbyState().options.devCardMix).toEqual(deck);
    expect(room.start('ann')).toBeNull();
    expect(room.game!.state.config).toMatchObject({ pairedExtremes: true, startingResources: 'both' });
    expect(room.game!.state.devDeck).toHaveLength(3);
    room.dispose();
  });
});
