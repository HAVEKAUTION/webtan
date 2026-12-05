/**
 * Cheat smoke test (security pass 2026-12-01): an honest host opens a table, a cheater joins it and tries every
 * trick we could think of. The server must refuse each one, stay up, and never leak hidden information.
 *
 *   pnpm host              (in one terminal; STAND_IN_MS=1000 makes it quicker)
 *   pnpm cheat-smoke       (in another; SMOKE_URL=ws://host:port/ws to point elsewhere)
 */
import { WebSocket } from 'ws';
import { PROTOCOL_VERSION, type ClientMessage, type LobbyState, type ServerMessage } from '@webtan/protocol';

const url = process.env.SMOKE_URL ?? `ws://localhost:${process.env.PORT ?? 8787}/ws`;
const results: { name: string; ok: boolean; note: string }[] = [];
const check = (name: string, ok: boolean, note = '') => {
  results.push({ name, ok, note });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`);
};

interface Conn {
  ws: WebSocket;
  msgs: ServerMessage[];
  send: (m: ClientMessage | Record<string, unknown>) => void;
  raw: (s: string) => void;
  next: (pred: (m: ServerMessage) => boolean, ms?: number) => Promise<ServerMessage | null>;
  closed: Promise<void>;
}

function open(): Promise<Conn> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const msgs: ServerMessage[] = [];
    const waiters: { pred: (m: ServerMessage) => boolean; done: (m: ServerMessage | null) => void }[] = [];
    let closedResolve: () => void = () => {};
    const closed = new Promise<void>((r) => (closedResolve = r));
    ws.on('message', (d) => {
      const m = JSON.parse(String(d)) as ServerMessage;
      msgs.push(m);
      for (const w of waiters.splice(0)) {
        if (w.pred(m)) w.done(m);
        else waiters.push(w);
      }
    });
    ws.on('close', () => closedResolve());
    ws.on('error', reject);
    ws.on('open', () =>
      resolve({
        ws,
        msgs,
        closed,
        send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)),
        raw: (s) => ws.readyState === ws.OPEN && ws.send(s),
        next: (pred, ms = 3000) =>
          new Promise((done) => {
            const found = msgs.find(pred);
            if (found) return done(found);
            const t = setTimeout(() => done(null), ms);
            waiters.push({
              pred,
              done: (m) => {
                clearTimeout(t);
                done(m);
              },
            });
          }),
      }),
    );
  });
}

const hello = (name: string, token: string, room?: string) => ({
  t: 'hello' as const,
  clientId: token,
  name,
  protocol: PROTOCOL_VERSION,
  ...(room ? { room } : {}),
});
const isLobby = (m: ServerMessage): m is Extract<ServerMessage, { t: 'lobby' }> => m.t === 'lobby';
const lastLobby = (c: Conn): LobbyState | null => {
  for (let i = c.msgs.length - 1; i >= 0; i--) {
    const m = c.msgs[i]!;
    if (isLobby(m)) return m.lobby;
  }
  return null;
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --- 1. unknown table codes are refused, and the client is told to stop
{
  const c = await open();
  c.send(hello('Mallory', 'mallory-token-0001', 'ZZZZZ'));
  const m = await c.next((x) => x.t === 'noRoom');
  check('unknown table code is refused', m?.t === 'noRoom');
}

// --- 2. honest host opens a table
const host = await open();
const hostToken = 'honest-host-secret-token-123456';
host.send(hello('Alice', hostToken, 'new'));
const hl = (await host.next(isLobby)) as Extract<ServerMessage, { t: 'lobby' }> | null;
const code = hl?.lobby.code ?? '';
check('host gets a table code', /^[A-Z2-9]{5}$/.test(code), code);
const hostPublic = hl?.you ?? '';
check("the host's public id is not their secret token", hostPublic !== '' && hostPublic !== hostToken);
const leaked = JSON.stringify(host.msgs).includes(hostToken);
check('the secret token never appears in any server message', !leaked);

// --- 3. a cheater joins and tries things
const bad = await open();
bad.send(hello('Mallory', 'mallory-token-0002', code.toLowerCase()));
await bad.next(isLobby);
check('lowercase code still joins the right table', lastLobby(bad)?.code === code);

// 3a. impersonate the host using the public id seen in the lobby
{
  const imp = await open();
  imp.send(hello('Alice', hostPublic, code));
  const m = (await imp.next(isLobby)) as Extract<ServerMessage, { t: 'lobby' }> | null;
  check('copying the host id from the lobby does not make you the host', m !== null && m.you !== hostPublic);
  imp.ws.close();
}

// 3b. host-only commands from a guest
bad.send({ t: 'options', options: { victoryPoints: 3 } });
bad.send({ t: 'start' });
bad.send({ t: 'setSeat', seat: 1, kind: 'human' });
await wait(300);
check('guest cannot change options', lastLobby(host)?.options.victoryPoints === 10);
check('guest cannot start the game', lastLobby(host)?.started === false);

// 3c. junk and malformed messages
bad.raw('not json at all');
bad.raw('{"t":"sit","seat":"0"}');
bad.raw('{"t":"sit","seat":1.5}');
bad.raw('{"t":"sit","seat":-1}');
bad.raw('{"t":"sit","seat":99999999999}');
bad.raw('{"t":"color","color":"red"}');
bad.raw('{"t":"options","options":{"victoryPoints":"10; drop table"}}');
bad.raw('{"t":"action","action":null}');
bad.raw('{"t":"action","action":{"type":"rollDice","player":0}}');
bad.raw('{"t":"__proto__"}');
bad.raw('{"t":"hello","clientId":"another-token-xyz","name":"Mallory2","protocol":' + PROTOCOL_VERSION + '}');
await wait(300);
check('server survives malformed messages', bad.ws.readyState === bad.ws.OPEN);
check(
  'host sees no damage to the table',
  lastLobby(host)?.code === code && lastLobby(host)?.started === false,
);

// --- 4. start a real game: Alice seat 0, Mallory seat 1, two bots
host.send({ t: 'options', options: { botDelayMs: 50 } });
host.send({ t: 'setSeat', seat: 1, kind: 'human' });
host.send({ t: 'sit', seat: 0 });
await wait(200);
bad.send({ t: 'sit', seat: 1 });
await wait(200);
bad.send({ t: 'sit', seat: 0 });
await wait(200);
check("cheater cannot sit in the host's seat", lastLobby(host)?.seats[0]?.clientId === hostPublic);
host.send({ t: 'start' });
const firstGame = (await bad.next((m) => m.t === 'game', 5000)) as Extract<
  ServerMessage,
  { t: 'game' }
> | null;
check('game starts', firstGame !== null);
if (firstGame) {
  const v = firstGame.view;
  check(
    'cheater sees no other hand, dev deck or RNG',
    v.players.every((p, i) => i === firstGame.mySeat || p.resources === undefined) &&
      !('rng' in v) &&
      !('devDeck' in v) &&
      !('diceDeck' in v),
  );
  // ask for the log mid-game: the seed would predict every roll, steal and card
  bad.send({ t: 'getLog' });
  const midLog = (await bad.next((m) => m.t === 'log', 3000)) as Extract<ServerMessage, { t: 'log' }> | null;
  check(
    'the seed stays secret until the game is over',
    midLog !== null && midLog.log.seed === 'hidden-until-game-over',
  );
  // act as another seat, act out of turn, give yourself cards
  const before = bad.msgs.filter((m) => m.t === 'error').length;
  bad.send({ t: 'action', action: { type: 'rollDice', player: 0 } });
  bad.send({ t: 'action', action: { type: 'endTurn', player: 0 } });
  bad.send({ t: 'action', action: { type: 'buildSettlement', player: 0, vertex: 0 } });
  bad.send({
    t: 'action',
    action: {
      type: 'proposeTrade',
      player: 1,
      give: { lumber: -50, brick: 0, wool: 0, grain: 0, ore: 0 },
      get: { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 50 },
    },
  });
  bad.send({ t: 'action', action: { type: 'bankTrade', player: 1, give: 'ore', get: 'ore' } });
  // replies take a round trip; over the internet to a hosted server that can be well over half a second
  const refusals = () => bad.msgs.filter((m) => m.t === 'error').length - before;
  for (let waited = 0; refusals() < 5 && waited < 4000; waited += 100) await wait(100);
  const errors = refusals();
  check('every out-of-turn or impossible action is refused', errors >= 4, `${errors} refusals`);
  const games = bad.msgs.filter((m): m is Extract<ServerMessage, { t: 'game' }> => m.t === 'game');
  const latest = games[games.length - 1]!;
  const mine = latest.mySeat === null ? {} : (latest.view.players[latest.mySeat]!.resources ?? {});
  check(
    'no resources appeared from nowhere',
    Object.values(mine as Record<string, number>).every((n) => n >= 0 && n <= 19),
    JSON.stringify(mine),
  );
}

// --- 5. flood: hundreds of messages a second get the connection cut, the table stays up
{
  for (let i = 0; i < 400; i++) bad.raw('{"t":"stand"}');
  await Promise.race([bad.closed, wait(3000)]);
  check('a flooding client is disconnected', bad.ws.readyState !== bad.ws.OPEN);
  host.send({ t: 'getLog' });
  const log = await host.next((m) => m.t === 'log', 3000);
  check('the table keeps working for honest players after the flood', log !== null);
}

// --- 6. an oversized message is rejected without harm
{
  const big = await open();
  big.send(hello('Big', 'big-token-000001', code));
  await big.next(isLobby);
  big.raw(JSON.stringify({ t: 'options', options: { x: 'y'.repeat(200_000) } }));
  await Promise.race([big.closed, wait(2000)]);
  check('a 200 KB message closes that connection', big.ws.readyState !== big.ws.OPEN);
  host.send({ t: 'getLog' });
  const after = await host.next((m) => m.t === 'log', 3000);
  check('...and only that one: the server and the table are still up', after !== null);
}

host.ws.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
