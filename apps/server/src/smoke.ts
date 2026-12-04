/**
 * LAN smoke test: two WebSocket clients join a running server, take seats 0 and 1, the host starts a 4-player
 * game (2 server bots), and both clients play with the heuristic bot until someone wins.
 *
 *   pnpm host            (in one terminal)
 *   pnpm lan-smoke       (in another; SMOKE_URL=ws://host:port/ws to point elsewhere)
 *
 * SMOKE_DROP=1 makes Bob drop out mid-game; start the server with STAND_IN_MS=1000 so a stand-in bot takes
 * his seat quickly. The game must still finish.
 *
 * SMOKE_ROOM=new: Alice creates a new table and Bob joins it with the code Alice sees (O1 tables).
 */
import { constants, createDeflateRaw, deflateRawSync } from 'node:zlib';
import { WebSocket } from 'ws';
import { Rng, heuristicBot, seedRng, type PlayerView } from '@webtan/engine';
import {
  PROTOCOL_VERSION,
  verifyFairness,
  type ClientMessage,
  type LobbyState,
  type ServerMessage,
} from '@webtan/protocol';

const url = process.env.SMOKE_URL ?? `ws://localhost:${process.env.PORT ?? 8787}/ws`;
const deadline = Date.now() + Number(process.env.SMOKE_TIMEOUT_MS ?? 240_000);

let gotCode: (c: string) => void = () => {};
const tableCode = new Promise<string>((r) => (gotCode = r));

function client(
  name: string,
  seat: number,
  host: boolean,
  dropAfter = Infinity,
  room?: string,
): Promise<PlayerView | null> {
  let seen = 0;
  const traffic = { messages: 0, bytes: 0, packed: 0, streamed: 0 };
  const stream = createDeflateRaw();
  stream.on('data', (c: Buffer) => (traffic.streamed += c.length));
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const rng = new Rng(seedRng(`smoke-${name}`));
    const send = (m: ClientMessage) => ws.send(JSON.stringify(m));
    let sat = false;
    let started = false;
    let lastActed = -1;
    let errors = 0;
    const entropyFor = new Map<string, string>();
    let lobby: LobbyState | null = null;
    let final: PlayerView | null = null;
    ws.on('open', () =>
      send({
        t: 'hello',
        clientId: `smoke-${name}-${Date.now()}`,
        name,
        protocol: PROTOCOL_VERSION,
        ...(room ? { room } : {}),
      }),
    );
    ws.on('message', (data) => {
      // how much a player downloads in a game, and what compression would save (D251)
      const raw = data as Buffer;
      traffic.messages++;
      traffic.bytes += raw.length;
      traffic.packed += deflateRawSync(raw).length;
      // as the WebSocket compression browsers offer (one stream that remembers earlier messages)
      stream.write(raw);
      stream.flush(constants.Z_SYNC_FLUSH);
      if (Date.now() > deadline) reject(new Error(`${name}: timed out`));
      const m = JSON.parse(String(data)) as ServerMessage;
      if (m.t === 'error') {
        // Over the internet a move can arrive just after the game moved on (an offer already withdrawn): the server
        // rightly refuses it. Only errors without progress in between mean a stuck player (D245, Cloudflare run).
        errors++;
        if (errors > 20) reject(new Error(`${name}: 20 errors with no progress, last: ${m.message}`));
        return;
      }
      if (m.t === 'noRoom') return reject(new Error(`${name}: ${m.message}`));
      if (m.t === 'log' && final) {
        // provable fairness: the revealed secret must match the commitment and include our random string
        const proof = lobby?.fairness.last;
        if (!proof) return reject(new Error(`${name}: no fairness proof after the game`));
        const r = verifyFairness(proof, m.log.seed, entropyFor.get(proof.commit) ?? null);
        if (!r.ok) return reject(new Error(`${name}: fairness check failed: ${r.reason}`));
        console.log(
          `${name}: ${traffic.messages} messages, ${Math.round(traffic.bytes / 1024)} KB` +
            ` (${Math.round(traffic.packed / 1024)} KB if each were compressed alone,` +
            ` ${Math.round(traffic.streamed / 1024)} KB with WebSocket compression)`,
        );
        console.log(`${name}: fair dice verified (${proof.entropies.length} player strings mixed in)`);
        ws.close();
        resolve(final);
        return;
      }
      if (m.t === 'lobby') {
        lobby = m.lobby;
        if (!entropyFor.has(m.lobby.fairness.commit)) {
          const value = `${name}-${Math.random().toString(36).slice(2, 12)}`;
          entropyFor.set(m.lobby.fairness.commit, value);
          send({ t: 'entropy', value });
        }
        if (host) gotCode(m.lobby.code);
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
        if (m.view.actionCount > lastActed) errors = 0;
        if (++seen > dropAfter) {
          console.log(`${name} drops out at action ${m.view.actionCount}`);
          ws.terminate();
          resolve(null);
          return;
        }
        if (m.view.winner !== null) {
          if (!final) {
            final = m.view;
            send({ t: 'getLog' });
          }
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
const newTable = process.env.SMOKE_ROOM === 'new';
const alice = client('Alice', 0, true, Infinity, newTable ? 'new' : undefined);
const code = await tableCode;
if (newTable) console.log(`Alice opened table ${code}; Bob joins with it.`);
const drop = process.env.SMOKE_DROP ? 40 : Infinity;
const [a] = await Promise.all([alice, client('Bob', 1, false, drop, newTable ? code : undefined)]);
if (!a) throw new Error('Alice never saw the end of the game');
console.log(`Game over after ${a.actionCount} actions, turn ${a.turn.number}. Winner: seat ${a.winner}.`);
process.exit(0);
