/**
 * Load test (RELEASE_PLAN 1.9, D168): many tables playing at once against a running server, to see whether the
 * home server copes before launch. Each table: one client creates it, sits, starts a 4-player game against three
 * server bots, and plays its own seat with the normal bot, at human-like speed. Reports how quickly the server
 * answers each move (the time from sending a move to seeing the new state) while all the tables play.
 *
 *   TABLES_PER_MINUTE=1000 CONNECTIONS_PER_IP=1000 pnpm host   (a local server that lets one address open many)
 *   LOAD_TABLES=100 pnpm load-test             tables at once (default 50)
 *   LOAD_THINK_MS=800                          a player's thinking time per move (default 600)
 *   LOAD_SECONDS=120                           how long to run (default 90)
 *
 * Never point it at the public server without the owner's say-so: it is real load.
 */
import { WebSocket } from 'ws';
import { Rng, heuristicBot, seedRng } from '@webtan/engine';
import { PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '@webtan/protocol';

const url = process.env.LOAD_URL ?? `ws://localhost:${process.env.PORT ?? 8787}/ws`;
const tables = Number(process.env.LOAD_TABLES ?? 50);
const think = Number(process.env.LOAD_THINK_MS ?? 600);
const seconds = Number(process.env.LOAD_SECONDS ?? 90);

const latencies: number[] = [];
let games = 0;
let moves = 0;
let errors = 0;
let failedTables = 0;
const closes: string[] = [];

function table(i: number): Promise<void> {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    const rng = new Rng(seedRng(`load-${i}`));
    const send = (m: ClientMessage) => ws.send(JSON.stringify(m));
    let sat = false;
    let started = false;
    let acted = -1;
    let sentAt = 0;
    const end = Date.now() + seconds * 1000;
    ws.on('open', () =>
      send({
        t: 'hello',
        clientId: `load-${i}-${Date.now()}`,
        name: `Load ${i}`,
        protocol: PROTOCOL_VERSION,
        room: 'new',
      }),
    );
    ws.on('message', (data) => {
      const m = JSON.parse(String(data)) as ServerMessage;
      if (m.t === 'error') return void errors++;
      if (m.t === 'noRoom') {
        failedTables++;
        return finish(true);
      }
      if (m.t === 'lobby') {
        if (!sat && !m.lobby.started) {
          sat = true;
          send({ t: 'options', options: { botDelayMs: 700 } });
          send({ t: 'sit', seat: 0 });
        } else if (!started && !m.lobby.started && m.lobby.seats[0]?.clientId) {
          started = true;
          send({ t: 'start' });
        }
        return;
      }
      if (m.t !== 'game') return;
      if (sentAt && m.view.actionCount > acted) {
        latencies.push(Date.now() - sentAt);
        if (Date.now() - sentAt > 500) slowAt.push(Math.round((sentAt - t0) / 1000));
        sentAt = 0;
      }
      if (m.view.winner !== null || Date.now() > end) {
        if (m.view.winner !== null) games++;
        return finish(false);
      }
      if (m.legal?.mustAct && m.view.actionCount !== acted) {
        acted = m.view.actionCount;
        const action = heuristicBot(m.view, m.legal, rng);
        setTimeout(
          () => {
            if (ws.readyState !== ws.OPEN) return;
            sentAt = Date.now();
            moves++;
            send({ t: 'action', action });
          },
          think * (0.5 + rng.int(1000) / 1000),
        );
      }
    });
    let done = false;
    const finish = (failed: boolean) => {
      if (done) return;
      done = true;
      if (failed) failedTables++;
      if (ws.readyState === ws.OPEN) ws.close();
      resolve();
    };
    ws.on('error', () => finish(true));
    // the server hung up before our time was up: count it (it says why in its log)
    ws.on('close', (code, why) => {
      if (Date.now() < end && !done) closes.push(`${code} ${String(why)}`);
      finish(Date.now() < end);
    });
    setTimeout(() => finish(false), seconds * 1000 + 5000);
  });
}

const pct = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]! : 0;
};

const t0 = Date.now();
/** Seconds into the run when a move took over half a second: bunched at the start means table opening, every
 * 5 s means saving. */
const slowAt: number[] = [];
console.log(`Load test: ${tables} tables against ${url} for ${seconds} s (think ${think} ms)`);
const runs: Promise<void>[] = [];
for (let i = 0; i < tables; i++) {
  runs.push(table(i));
  await new Promise((r) => setTimeout(r, 30)); // tables open over a moment, like real people
}
await Promise.all(runs);
const secs = (Date.now() - t0) / 1000;
if (slowAt.length)
  console.log(
    `Moves over 500 ms: ${slowAt.length}, at seconds ${[...new Set(slowAt)].slice(0, 20).join(', ')}`,
  );
console.log(
  `\n${moves} moves from players (${(moves / secs).toFixed(1)}/s), ${games} games finished, ${errors} refused moves`,
);
console.log(
  `Server answer time per move: median ${pct(latencies, 50)} ms, 95% under ${pct(latencies, 95)} ms, slowest ${pct(latencies, 100)} ms`,
);
if (closes.length) console.log(`Server closed ${closes.length} connection(s), e.g. ${closes[0]}`);
if (failedTables) console.log(`${failedTables} table(s) could not be opened or dropped`);
const ok = !failedTables && pct(latencies, 95) < 250;
console.log(ok ? 'OK: the server keeps up.' : 'SLOW or FAILING: see above.');
process.exit(ok ? 0 : 1);
