/**
 * Webtan local-network server. Serves the built web client and hosts one game room over WebSockets.
 *
 *   pnpm host            (builds the web app, then starts this on port 8787)
 *   PORT=9000 pnpm host  (another port)
 *
 * Other computers on the same network open http://<this computer's IP>:8787
 */
import { createReadStream, existsSync, mkdirSync, statSync, writeFile } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import type { GameLog } from '@webtan/engine';
import { PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '@webtan/protocol';
import { Room } from './room';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..', '..');
const dist = join(root, 'apps', 'web', 'dist');
const logDir = join(root, 'logs');
const port = Number(process.env.PORT ?? 8787);

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const server = createServer((req, res) => {
  if (!existsSync(dist)) {
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('The web app has not been built. Run "pnpm host" (it builds first).');
    return;
  }
  const url = new URL(req.url ?? '/', 'http://x');
  let file = normalize(join(dist, decodeURIComponent(url.pathname)));
  if (!file.startsWith(dist)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});

// Game logs are saved after every action, so a bug in an online game can always be replayed.
mkdirSync(logDir, { recursive: true });
// One file per game: lan-<server start time>-game<N>.json (the theatre can open any of them).
const runStamp = new Date().toISOString().replace(/[:.]/g, '-');
let pending: { log: GameLog; file: string } | null = null;
let writing = false;
function saveLog(log: GameLog, gameId: number) {
  pending = { log, file: join(logDir, `lan-${runStamp}-game${gameId}.json`) };
  flush();
}
function flush() {
  if (writing || !pending) return;
  writing = true;
  const { log, file } = pending;
  pending = null;
  writeFile(file, JSON.stringify(log), () => {
    writing = false;
    flush();
  });
}

const room = new Room(saveLog);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws: WebSocket) => {
  let clientId: string | null = null;
  const send = (m: ServerMessage) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
  };
  const fail = (message: string | null) => {
    if (message) send({ t: 'error', message });
  };

  ws.on('message', (data) => {
    try {
      handle(data);
    } catch (e) {
      // Never let one bad message take the table down.
      console.error('Error handling message:', e);
      fail('The server hit an error doing that (it has been logged).');
    }
  });

  const handle = (data: unknown) => {
    let m: ClientMessage;
    try {
      m = JSON.parse(String(data)) as ClientMessage;
    } catch {
      return fail('Bad message.');
    }
    if (m.t === 'hello') {
      if (m.protocol !== PROTOCOL_VERSION) return fail('Version mismatch: refresh the page.');
      clientId = String(m.clientId).slice(0, 64);
      const name = String(m.name || 'Player').slice(0, 20);
      room.join({ id: clientId, name, connected: true, send, eventCursor: 0 });
      console.log(`${name} joined`);
      return;
    }
    if (!clientId) return fail('Say hello first.');
    switch (m.t) {
      case 'sit':
        return fail(room.sit(clientId, m.seat));
      case 'stand':
        return fail(room.stand(clientId));
      case 'color':
        return fail(room.setColor(clientId, m.color));
      case 'setSeat':
        return fail(room.setSeat(clientId, m.seat, m.kind));
      case 'options':
        return fail(room.setOptions(clientId, m.options));
      case 'start':
        return fail(room.start(clientId));
      case 'backToLobby':
        return fail(room.backToLobby(clientId));
      case 'action':
        return fail(room.act(clientId, m.action));
      case 'getLog':
        if (room.game) send({ t: 'log', log: room.game.log });
        return;
    }
  };

  ws.on('close', () => {
    if (clientId) room.leave(clientId);
  });
});

server.listen(port, '0.0.0.0', () => {
  // Virtual adapters (VirtualBox, Hyper-V/WSL, VPNs) also have addresses; show the real Wi-Fi/Ethernet first.
  const virtual = /virtual|vbox|vethernet|wsl|hyper-v|tailscale|zerotier|vpn|vmware|docker|loopback/i;
  const addrs = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, ip: i.address })),
  );
  // 192.168.56.x is the VirtualBox host-only network, even when Windows calls the adapter "Ethernet".
  const isVirtual = (a: { name: string; ip: string }) =>
    virtual.test(a.name) || a.ip.startsWith('192.168.56.');
  const likely = addrs.filter((a) => !isVirtual(a));
  const other = addrs.filter(isVirtual);
  console.log('\nWebtan server is running.');
  console.log(`  On this computer:   http://localhost:${port}`);
  for (const a of likely)
    console.log(`  Other computers:    http://${a.ip}:${port}   <- try this one (${a.name})`);
  for (const a of other) console.log(`  (also)              http://${a.ip}:${port}   (${a.name})`);
  console.log(`\nGame logs are saved in ${logDir}`);
  console.log('Press Ctrl+C to stop.\n');
});
