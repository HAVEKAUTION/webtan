/**
 * LAN smoke test: two WebSocket clients join a running server, take seats 0 and 1, the host starts a 4-player
 * game (2 server bots), and both clients play with the heuristic bot until someone wins.
 *
 *   pnpm host            (in one terminal)
 *   pnpm lan-smoke       (in another; SMOKE_URL=ws://host:port/ws to point elsewhere)
 *
 * SMOKE_DROP=1 makes Bob drop out mid-game; start the server with STAND_IN_MS=1000 so a stand-in bot takes
 * his seat quickly. The game must still finish.
 */
import { WebSocket } from 'ws';
import { Rng, heuristicBot, seedRng, type PlayerView } from '@webtan/engine';
import { PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '@webtan/protocol';

const url = process.env.SMOKE_URL ?? `ws://localhost:${process.env.PORT ?? 8787}/ws`;
const deadline = Date.now() + Number(process.env.SMOKE_TIMEOUT_MS ?? 240_000);

function client(name: string, seat: number, host: boolean, dropAfter = Infinity): Promise<PlayerView | null> {
  let seen = 0;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const rng = new Rng(seedRng(`smoke-${name}`));
    const send = (m: ClientMessage) => ws.send(JSON.stringify(m));
    let sat = false;
    let started = false;
    let lastActed = -1;
    let errors = 0;
    ws.on('open', () =>
      send({ t: 'hello', clientId: `smoke-${name}-${Date.now()}`, name, protocol: PROTOCOL_VERSION }),
    );
    ws.on('message', (data) => {
      if (Date.now() > deadline) reject(new Error(`${name}: timed out`));
      const m = JSON.parse(String(data)) as ServerMessage;
      if (m.t === 'error') {
        errors++;
        if (errors > 20) reject(new Error(`${name}: too many errors, last: ${m.message}`));
        return;
      }
      if (m.t === 'lobby') {
        if (!sat && !m.lobby.started) {
          sat = true;
          if (host) {
            send({ t: 'options', options: { botDelayMs: 5 } });
            send({ t: 'setSeat', seat: 1, kind: 'human' });
          }
          send({ t: 'sit', seat });
        }
        const ready = m.lobby.seats[0]?.clientId && m.lobby.seats[1]?.clientId;
        if (host && ready && !started && !m.lobby.started) {
          started = true;
          send({ t: 'start' });
        }
        return;
      }
      if (m.t === 'game') {
        if (++seen > dropAfter) {
          console.log(`${name} drops out at action ${m.view.actionCount}`);
          ws.terminate();
          resolve(null);
          return;
        }
        if (m.view.winner !== null) {
          ws.close();
          resolve(m.view);
          return;
        }
        if (m.mySeat !== seat) return reject(new Error(`${name}: expected seat ${seat}, got ${m.mySeat}`));
        if (m.view.players.some((p, i) => i !== seat && p.resources)) {
          return reject(new Error(`${name}: can see another player's hand!`));
        }
        if (m.legal?.mustAct && m.view.actionCount !== lastActed) {
          lastActed = m.view.actionCount;
          send({ t: 'action', action: heuristicBot(m.view, m.legal, rng) });
        }
      }
    });
    ws.on('error', reject);
  });
}

// The first to join is the host, so Bob connects a moment after Alice.
const alice = client('Alice', 0, true);
await new Promise((r) => setTimeout(r, 500));
const drop = process.env.SMOKE_DROP ? 40 : Infinity;
const [a] = await Promise.all([alice, client('Bob', 1, false, drop)]);
if (!a) throw new Error('Alice never saw the end of the game');
console.log(`Game over after ${a.actionCount} actions, turn ${a.turn.number}. Winner: seat ${a.winner}.`);
process.exit(0);
